import 'dart:io';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:url_launcher/url_launcher.dart';
import 'api.dart';
import 'background.dart';
import 'models.dart';

const acid = Color(0xffc9ff4a);
class DashboardScreen extends StatefulWidget { const DashboardScreen({super.key}); @override State<DashboardScreen> createState() => _DashboardScreenState(); }
class _DashboardScreenState extends State<DashboardScreen> with SingleTickerProviderStateMixin {
  final api = PilotApi(); late final TabController tabs = TabController(length: 4, vsync: this);
  Dashboard? data; String? error; bool loading = true; final uploadProgress = <String, int>{};
  @override void initState() { super.initState(); load(); }
  Future<void> load() async { try { final value = await api.dashboard(); if (mounted) setState(() { data = value; loading = false; error = null; }); } catch (e) { if (mounted) setState(() { error = e.toString(); loading = false; }); } }
  void message(String text) => ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));

  Future<void> compose(Trend trend) async {
    var language = 'Hinglish'; var provider = data!.capabilities['whatsappCloud'] == true ? 'cloud' : 'hyv'; var auto = true;
    final create = await showDialog<bool>(context: context, builder: (context) => StatefulBuilder(builder: (context, setDialog) => AlertDialog(
      title: const Text('Create 60-second explainer'), content: SingleChildScrollView(child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(trend.title, style: const TextStyle(fontSize: 13, height: 1.5)), const SizedBox(height: 18),
        DropdownButtonFormField<String>(value: language, decoration: const InputDecoration(labelText: 'Language'), items: ['Hinglish','Hindi','English'].map((e) => DropdownMenuItem(value: e, child: Text(e))).toList(), onChanged: (v) => setDialog(() => language = v!)), const SizedBox(height: 12),
        DropdownButtonFormField<String>(value: provider, decoration: const InputDecoration(labelText: 'Generation route'), items: [
          if (data!.capabilities['whatsappCloud'] == true) const DropdownMenuItem(value: 'cloud', child: Text('WhatsApp Business bot')),
          const DropdownMenuItem(value: 'hyv', child: Text('Hyv via WhatsApp')),
        ], onChanged: (v) => setDialog(() => provider = v!)), const SizedBox(height: 12),
        SwitchListTile(value: auto, contentPadding: EdgeInsets.zero, title: const Text('Auto-upload when ready', style: TextStyle(fontSize: 13)), onChanged: (v) => setDialog(() => auto = v)),
        Text('Create a 60-second tech explainer video about ${trend.title} in ${language == 'Hinglish' ? 'Hindi/English' : language}.', style: const TextStyle(fontSize: 11, color: Colors.white54, height: 1.5)),
      ])), actions: [TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')), FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text('Start pipeline'))],
    )));
    if (create != true) return;
    try {
      final job = await api.createJob(trend.title, trend.externalId, language, provider, auto);
      if (provider == 'cloud') await api.handoff(job.id);
      if (provider == 'hyv') await openHandoff(job);
      await load(); tabs.animateTo(1);
    } catch (e) { message(e.toString()); }
  }

  Future<void> openHandoff(VideoJob job) async {
    try {
      final result = await api.handoff(job.id);
      if (result['deepLink'] != null) await launchUrl(Uri.parse(result['deepLink']), mode: LaunchMode.externalApplication);
      message(result['note'] ?? 'Prompt dispatched. Waiting for returned video.'); await load();
    } catch (e) { message(e.toString()); }
  }
  Future<void> attach(VideoJob job) async {
    final result = await FilePicker.platform.pickFiles(type: FileType.video);
    if (result?.files.single.path == null) return;
    try { await api.attachVideo(job, File(result!.files.single.path!)); message('Returned video saved and ready.'); await load(); } catch (e) { message(e.toString()); }
  }
  Future<void> upload(VideoJob job) async {
    if (data?.channel['connected'] != true) { message('Connect YouTube with OAuth first.'); return; }
    setState(() => uploadProgress[job.id] = 0);
    try {
      await api.uploadWithProgress(job, (value) { if (mounted) setState(() => uploadProgress[job.id] = value); });
      await notifyPilot('Video uploaded ✅', job.topic); message('Video uploaded ✅'); await load();
    } catch (e) { message(e.toString()); }
    finally { if (mounted) setState(() => uploadProgress.remove(job.id)); }
  }
  Future<void> connectYoutube() async {
    await launchUrl(Uri.parse('${PilotApi.base}/api/youtube/connect'), mode: LaunchMode.externalApplication);
    message('Complete OAuth in the browser, return here and refresh.');
  }

  @override Widget build(BuildContext context) {
    if (loading) return const Scaffold(body: Center(child: CircularProgressIndicator(color: acid)));
    if (error != null && data == null) return Scaffold(body: Center(child: Padding(padding: const EdgeInsets.all(28), child: Column(mainAxisSize: MainAxisSize.min, children: [const Icon(Icons.cloud_off, size: 38), const SizedBox(height: 16), Text(error!, textAlign: TextAlign.center), const SizedBox(height: 16), FilledButton(onPressed: () { setState(() => loading = true); load(); }, child: const Text('Retry connection'))]))));
    final value = data!;
    return Scaffold(
      appBar: AppBar(title: const Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text('Auto Video Pilot', style: TextStyle(fontSize: 17, fontWeight: FontWeight.bold)), Text('YOUTUBE AUTOMATION', style: TextStyle(fontSize: 8, letterSpacing: 1.8, color: Colors.white38))]), actions: [IconButton(onPressed: load, icon: const Icon(Icons.refresh)), IconButton(onPressed: connectYoutube, icon: Icon(Icons.smart_display, color: value.channel['connected'] == true ? acid : Colors.white38))], bottom: TabBar(controller: tabs, isScrollable: true, labelColor: acid, indicatorColor: acid, tabAlignment: TabAlignment.start, tabs: const [Tab(text: 'Trending'), Tab(text: 'Video Status'), Tab(text: 'Upload History'), Tab(text: 'Schedule Settings')])),
      body: RefreshIndicator(onRefresh: load, child: TabBarView(controller: tabs, children: [
        TrendingView(trends: value.trends, live: value.capabilities['youtubeData'] == true, onUse: compose, onRefresh: () async { await api.refreshTrends(); await load(); }),
        JobsView(jobs: value.jobs, progress: uploadProgress, onHandoff: openHandoff, onSent: (job) async { await api.patchJob(job.id, {'status':'processing','stage':'Prompt confirmed sent · waiting for returned video','progress':12}); await load(); }, onAttach: attach, onUpload: upload),
        UploadsView(uploads: value.uploads, jobs: value.jobs, progress: uploadProgress, connected: value.channel['connected'] == true, onConnect: connectYoutube, onUpload: upload),
        ScheduleView(schedule: value.schedule, cloudReady: value.capabilities['whatsappCloud'] == true, onSave: (values) async { final schedule = await api.saveSchedule(values); await scheduleNextRun(schedule.nextRunAt); await scheduleUploadMonitor(); message('Schedule saved. WorkManager registered.'); await load(); }),
      ])),
    );
  }
}

class TrendingView extends StatelessWidget {
  final List<Trend> trends; final bool live; final ValueChanged<Trend> onUse; final Future<void> Function() onRefresh;
  const TrendingView({super.key, required this.trends, required this.live, required this.onUse, required this.onRefresh});
  @override Widget build(BuildContext context) => ListView(children: [
    Padding(padding: const EdgeInsets.all(16), child: Row(children: [Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(live ? 'LIVE · INDIA / TECH' : 'PRACTICE FEED · NOT LIVE', style: const TextStyle(color: acid, fontSize: 10, letterSpacing: 1.2)), const SizedBox(height: 5), const Text('Top 10 trending topics', style: TextStyle(fontSize: 22))])), IconButton(onPressed: onRefresh, icon: const Icon(Icons.refresh))])),
    ...trends.map((trend) => Card(child: Padding(padding: const EdgeInsets.all(16), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text('#${trend.rank}  ${NumberFormat.compact().format(trend.views)} views · ${trend.channel}', style: const TextStyle(fontSize: 10, color: Colors.white54)), const SizedBox(height: 9),
      Text(trend.title, style: const TextStyle(height: 1.45, fontWeight: FontWeight.w500)), const SizedBox(height: 12),
      OutlinedButton.icon(onPressed: () => onUse(trend), icon: const Icon(Icons.arrow_forward, size: 16), label: const Text('Use this topic')),
    ])))),
  ]);
}

class JobsView extends StatelessWidget {
  final List<VideoJob> jobs; final Map<String,int> progress; final ValueChanged<VideoJob> onHandoff, onAttach, onUpload; final ValueChanged<VideoJob> onSent;
  const JobsView({super.key, required this.jobs, required this.progress, required this.onHandoff, required this.onSent, required this.onAttach, required this.onUpload});
  @override Widget build(BuildContext context) => jobs.isEmpty ? const Center(child: Text('No video jobs yet. Choose a trending topic.')) : ListView(children: jobs.map((job) => Card(child: Padding(padding: const EdgeInsets.all(16), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
    Row(children: [Chip(label: Text(job.status.toUpperCase(), style: const TextStyle(fontSize: 9))), const SizedBox(width: 8), Text('${job.duration}s · ${job.language}', style: const TextStyle(fontSize: 10, color: Colors.white38))]), const SizedBox(height: 8),
    Text(job.topic, style: const TextStyle(fontWeight: FontWeight.w600, height: 1.4)), const SizedBox(height: 7), Text(job.stage, style: const TextStyle(fontSize: 11, color: Colors.white54)),
    if (job.status == 'processing' || job.status == 'uploading' || progress.containsKey(job.id)) Padding(padding: const EdgeInsets.symmetric(vertical: 12), child: LinearProgressIndicator(value: progress.containsKey(job.id) ? progress[job.id]! / 100 : job.progress / 100, color: acid)),
    if (job.error != null) Text(job.error!, style: const TextStyle(color: Colors.redAccent, fontSize: 11)),
    Wrap(spacing: 8, children: [
      if (job.status == 'handoff') FilledButton.icon(onPressed: () => onHandoff(job), icon: const Icon(Icons.send, size: 15), label: const Text('Send prompt')),
      if (job.provider == 'hyv' && job.status == 'handoff') OutlinedButton(onPressed: () => onSent(job), child: const Text('I sent it')),
      if (job.provider != 'local' && ['handoff','processing','failed'].contains(job.status)) OutlinedButton.icon(onPressed: () => onAttach(job), icon: const Icon(Icons.attach_file, size: 15), label: const Text('Attach video')),
      if (job.videoUrl != null) OutlinedButton.icon(onPressed: () => launchUrl(Uri.parse(job.videoUrl!.startsWith('http') ? job.videoUrl! : '${PilotApi.base}${job.videoUrl}'), mode: LaunchMode.externalApplication), icon: const Icon(Icons.download, size: 15), label: const Text('Download')),
      if (job.videoUrl != null && job.status != 'uploaded') FilledButton.icon(onPressed: progress.containsKey(job.id) ? null : () => onUpload(job), icon: const Icon(Icons.upload, size: 15), label: Text(progress.containsKey(job.id) ? '${progress[job.id]}%' : 'Upload')),
    ]),
  ])))).toList());
}

class UploadsView extends StatelessWidget {
  final List<UploadItem> uploads; final List<VideoJob> jobs; final Map<String,int> progress; final bool connected; final VoidCallback onConnect; final ValueChanged<VideoJob> onUpload;
  const UploadsView({super.key, required this.uploads, required this.jobs, required this.progress, required this.connected, required this.onConnect, required this.onUpload});
  @override Widget build(BuildContext context) => ListView(children: [
    Card(child: ListTile(leading: Icon(Icons.smart_display, color: connected ? acid : Colors.white38), title: Text(connected ? 'YouTube OAuth connected' : 'Connect YouTube channel'), subtitle: const Text('Required for resumable uploads'), trailing: connected ? const Icon(Icons.check, color: acid) : IconButton(icon: const Icon(Icons.link), onPressed: onConnect))),
    if (uploads.isEmpty) const Padding(padding: EdgeInsets.all(40), child: Center(child: Text('No upload history yet.'))),
    ...uploads.map((upload) { final matches = jobs.where((j) => j.id == upload.jobId); final VideoJob? job = matches.isEmpty ? null : matches.first; return Card(child: Padding(padding: const EdgeInsets.all(16), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text(upload.status.toUpperCase(), style: TextStyle(fontSize: 9, color: upload.status == 'uploaded' ? acid : Colors.white54)), const SizedBox(height: 8), Text(upload.title, style: const TextStyle(fontWeight: FontWeight.w500, height: 1.4)),
      if (progress.containsKey(upload.jobId)) Padding(padding: const EdgeInsets.only(top: 12), child: LinearProgressIndicator(value: progress[upload.jobId]! / 100, color: acid)),
      if (upload.error != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text(upload.error!, style: const TextStyle(color: Colors.redAccent, fontSize: 11))),
      Row(children: [if (upload.youtubeUrl != null) TextButton.icon(onPressed: () => launchUrl(Uri.parse(upload.youtubeUrl!), mode: LaunchMode.externalApplication), icon: const Icon(Icons.open_in_new, size: 14), label: const Text('View on YouTube')), if (job != null && upload.status != 'uploaded') TextButton(onPressed: () => onUpload(job), child: const Text('Retry upload'))]),
    ]))); }),
  ]);
}

class ScheduleView extends StatefulWidget { final Schedule schedule; final bool cloudReady; final Future<void> Function(Map<String,dynamic>) onSave; const ScheduleView({super.key, required this.schedule, required this.cloudReady, required this.onSave}); @override State<ScheduleView> createState() => _ScheduleViewState(); }
class _ScheduleViewState extends State<ScheduleView> {
  late bool enabled = widget.schedule.enabled, auto = widget.schedule.autoUpload; late String provider = widget.schedule.provider == 'local' ? (widget.cloudReady ? 'cloud' : 'hyv') : widget.schedule.provider, language = widget.schedule.language, time = widget.schedule.time;
  @override Widget build(BuildContext context) => ListView(padding: const EdgeInsets.all(16), children: [
    SwitchListTile(value: enabled, activeColor: acid, title: const Text('Enable autopilot'), subtitle: const Text('WorkManager daily trigger'), onChanged: (v) => setState(() => enabled = v)),
    Card(child: ListTile(leading: const Icon(Icons.schedule, color: acid), title: Text('Run at $time'), subtitle: const Text('Asia/Kolkata · every day'), trailing: const Icon(Icons.chevron_right), onTap: () async { final parts = time.split(':'); final picked = await showTimePicker(context: context, initialTime: TimeOfDay(hour: int.parse(parts[0]), minute: int.parse(parts[1]))); if (picked != null) setState(() => time = '${picked.hour.toString().padLeft(2,'0')}:${picked.minute.toString().padLeft(2,'0')}'); })),
    const SizedBox(height: 12), DropdownButtonFormField<String>(value: language, decoration: const InputDecoration(labelText: 'Language', border: OutlineInputBorder()), items: ['Hinglish','Hindi','English'].map((e) => DropdownMenuItem(value: e, child: Text(e))).toList(), onChanged: (v) => setState(() => language = v!)), const SizedBox(height: 12),
    DropdownButtonFormField<String>(value: provider, decoration: const InputDecoration(labelText: 'Background generation', border: OutlineInputBorder()), items: [if (widget.cloudReady) const DropdownMenuItem(value: 'cloud', child: Text('WhatsApp Business bot · unattended')), const DropdownMenuItem(value: 'hyv', child: Text('Hyv · manual handoff required'))].toList(), onChanged: (v) => setState(() => provider = v!)),
    SwitchListTile(value: auto, title: const Text('Auto-upload when ready'), subtitle: const Text('Uses server OAuth and unlisted visibility'), onChanged: (v) => setState(() => auto = v)),
    const Padding(padding: EdgeInsets.all(12), child: Text('Android WorkManager may defer exact times under Doze. Cloud generation enables the complete unattended pipeline. Hyv has no public API and always needs your WhatsApp confirmation.', style: TextStyle(fontSize: 11, color: Colors.white54, height: 1.5))),
    FilledButton.icon(onPressed: () => widget.onSave({'enabled':enabled,'time':time,'timezone':'Asia/Kolkata','frequency':'daily','language':language,'provider':provider,'autoUpload':auto}), icon: const Icon(Icons.save), label: const Text('Save & register WorkManager')),
  ]);
}
