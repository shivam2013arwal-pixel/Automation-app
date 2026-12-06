class Trend {
  final String id, externalId, title, channel, source;
  final int views, rank;
  Trend.fromJson(Map<String, dynamic> j)
      : id = j['id'], externalId = j['externalId'] ?? j['id'], title = j['title'], channel = j['channelTitle'],
        views = (j['viewCount'] ?? 0).toInt(), rank = j['rank'] ?? 0,
        source = j['source'] ?? 'practice';
}

class VideoJob {
  final String id, topic, status, stage, provider, language;
  final int progress, duration;
  final String? videoUrl, error;
  final bool autoUpload;
  VideoJob.fromJson(Map<String, dynamic> j)
      : id = j['id'], topic = j['topic'], status = j['status'],
        stage = j['stage'] ?? '', provider = j['provider'] ?? 'hyv',
        language = j['language'] ?? 'Hinglish', progress = j['progress'] ?? 0,
        duration = j['duration'] ?? 60, videoUrl = j['videoUrl'],
        error = j['error'], autoUpload = j['autoUpload'] ?? false;
}

class UploadItem {
  final String id, jobId, title, status;
  final int progress;
  final String? youtubeUrl, error;
  UploadItem.fromJson(Map<String, dynamic> j)
      : id = j['id'], jobId = j['jobId'], title = j['title'],
        status = j['status'], progress = j['progress'] ?? 0,
        youtubeUrl = j['youtubeUrl'], error = j['error'];
}

class Schedule {
  final bool enabled, autoUpload;
  final String time, timezone, frequency, language, provider;
  final DateTime? nextRunAt;
  Schedule.fromJson(Map<String, dynamic> j)
      : enabled = j['enabled'] ?? false, autoUpload = j['autoUpload'] ?? true,
        time = j['time'] ?? '10:00', timezone = j['timezone'] ?? 'Asia/Kolkata',
        frequency = j['frequency'] ?? 'daily', language = j['language'] ?? 'Hinglish',
        provider = j['provider'] ?? 'cloud',
        nextRunAt = j['nextRunAt'] == null ? null : DateTime.parse(j['nextRunAt']);
}

class Dashboard {
  final List<Trend> trends;
  final List<VideoJob> jobs;
  final List<UploadItem> uploads;
  final Schedule schedule;
  final Map<String, dynamic> channel, capabilities;
  Dashboard.fromJson(Map<String, dynamic> j)
      : trends = (j['topics'] as List).map((e) => Trend.fromJson(e)).toList(),
        jobs = (j['jobs'] as List).map((e) => VideoJob.fromJson(e)).toList(),
        uploads = (j['uploads'] as List).map((e) => UploadItem.fromJson(e)).toList(),
        schedule = Schedule.fromJson(j['schedule']),
        channel = j['channel'] ?? {}, capabilities = j['capabilities'] ?? {};
}
