import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import 'package:path_provider/path_provider.dart';
import 'models.dart';

class PilotApi {
  static final base = const String.fromEnvironment('BACKEND_URL', defaultValue: 'http://10.0.2.2:3000').replaceFirst(RegExp(r'/$'), '');
  final http.Client _client = http.Client();

  Uri _uri(String path) => Uri.parse('$base$path');
  Future<Map<String, dynamic>> _send(String method, String path, [Object? body]) async {
    final request = http.Request(method, _uri(path));
    if (body != null) {
      request.headers['Content-Type'] = 'application/json';
      request.body = jsonEncode(body);
    }
    final response = await _client.send(request).timeout(const Duration(seconds: 60));
    final text = await response.stream.bytesToString();
    final json = text.isEmpty ? <String, dynamic>{} : jsonDecode(text) as Map<String, dynamic>;
    if (response.statusCode >= 400) throw Exception(json['error'] ?? 'API ${response.statusCode}');
    return json;
  }

  Future<Dashboard> dashboard() async => Dashboard.fromJson(await _send('GET', '/api/dashboard'));
  Future<List<Trend>> refreshTrends() async => ((await _send('POST', '/api/trending'))['topics'] as List).map((e) => Trend.fromJson(e)).toList();
  Future<VideoJob> createJob(String topic, String externalId, String language, String provider, bool autoUpload) async =>
      VideoJob.fromJson((await _send('POST', '/api/jobs', {'topic': topic, 'topicExternalId': externalId, 'language': language, 'duration': 60, 'provider': provider, 'autoUpload': autoUpload}))['job']);
  Future<VideoJob> patchJob(String id, Map<String, dynamic> values) async => VideoJob.fromJson((await _send('PATCH', '/api/jobs/$id', values))['job']);
  Future<Map<String, dynamic>> handoff(String id) => _send('POST', '/api/whatsapp/handoff', {'jobId': id});
  Future<Schedule> saveSchedule(Map<String, dynamic> values) async => Schedule.fromJson((await _send('PATCH', '/api/schedule', values))['schedule']);
  Future<Map<String, dynamic>> tick() => _send('POST', '/api/schedule/tick');
  Future<Map<String, dynamic>> publishBackground(String jobId) => _send('POST', '/api/jobs/$jobId/publish-background');

  Future<VideoJob> attachVideo(VideoJob job, File file) async {
    final response = await http.post(_uri('/api/jobs/${job.id}/media'), headers: {'Content-Type': 'video/mp4'}, body: await file.readAsBytes()).timeout(const Duration(minutes: 5));
    final json = jsonDecode(response.body);
    if (response.statusCode >= 400) throw Exception(json['error']);
    return VideoJob.fromJson(json['job']);
  }

  Future<String> prepareUpload(VideoJob job) async {
    final result = await _send('POST', '/api/jobs/${job.id}/metadata');
    return result['upload']['id'];
  }

  Future<void> uploadWithProgress(VideoJob job, void Function(int) onProgress) async {
    if (job.videoUrl == null) throw Exception('Video is not ready');
    final uploadId = await prepareUpload(job);
    final videoUrl = job.videoUrl!.startsWith('http') ? job.videoUrl! : '$base${job.videoUrl}';
    final response = await http.get(Uri.parse(videoUrl));
    if (response.statusCode >= 400) throw Exception('Could not download rendered video');
    final file = File('${(await getTemporaryDirectory()).path}/${job.id}.mp4');
    await file.writeAsBytes(response.bodyBytes, flush: true);
    final session = await _send('POST', '/api/youtube/upload-session', {'uploadId': uploadId, 'fileSize': await file.length(), 'mimeType': 'video/mp4', 'privacyStatus': 'unlisted'});
    final request = http.StreamedRequest('PUT', Uri.parse(session['uploadUrl']));
    request.headers['Content-Type'] = 'video/mp4';
    request.contentLength = await file.length();
    var sent = 0;
    final uploadFuture = _client.send(request).timeout(const Duration(minutes: 15));
    final countedStream = file.openRead().transform(StreamTransformer<List<int>, List<int>>.fromHandlers(handleData: (chunk, sink) {
      sent += chunk.length;
      sink.add(chunk);
      onProgress((sent / request.contentLength * 99).round());
    }));
    await request.sink.addStream(countedStream);
    await request.sink.close();
    final uploadResponse = await uploadFuture;
    final payload = jsonDecode(await uploadResponse.stream.bytesToString());
    if (uploadResponse.statusCode >= 400 || payload['id'] == null) throw Exception(payload['error']?['message'] ?? 'YouTube upload failed');
    await _send('POST', '/api/youtube/upload-complete', {'uploadId': uploadId, 'videoId': payload['id']});
    onProgress(100);
    await file.delete();
  }
}
