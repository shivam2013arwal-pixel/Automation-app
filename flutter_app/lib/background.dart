import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:workmanager/workmanager.dart';
import 'api.dart';

final notifications = FlutterLocalNotificationsPlugin();
const notificationDetails = NotificationDetails(
  android: AndroidNotificationDetails('pilot_uploads', 'Pilot uploads', channelDescription: 'Video pipeline completion alerts', importance: Importance.high, priority: Priority.high),
);

Future<void> initNotifications() async {
  const settings = InitializationSettings(android: AndroidInitializationSettings('@mipmap/ic_launcher'));
  await notifications.initialize(settings);
  await notifications.resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>()?.requestNotificationsPermission();
}

Future<void> notifyPilot(String title, String body) async => notifications.show(DateTime.now().millisecondsSinceEpoch ~/ 1000, title, body, notificationDetails);

Future<void> scheduleNextRun(DateTime? nextRunAt) async {
  if (nextRunAt == null) return;
  final delay = nextRunAt.difference(DateTime.now());
  await Workmanager().registerOneOffTask('avp-scheduled-pipeline', 'scheduledPipeline',
    initialDelay: delay.isNegative ? Duration.zero : delay,
    existingWorkPolicy: ExistingWorkPolicy.replace,
    constraints: Constraints(networkType: NetworkType.connected),
    backoffPolicy: BackoffPolicy.exponential,
  );
}

Future<void> scheduleUploadMonitor() async {
  await Workmanager().registerPeriodicTask('avp-upload-monitor', 'uploadMonitor',
    frequency: const Duration(minutes: 15), existingWorkPolicy: ExistingWorkPolicy.keep,
    constraints: Constraints(networkType: NetworkType.connected),
  );
}

@pragma('vm:entry-point')
void callbackDispatcher() {
  Workmanager().executeTask((task, inputData) async {
    WidgetsFlutterBinding.ensureInitialized();
    DartPluginRegistrant.ensureInitialized();
    await initNotifications();
    final api = PilotApi();
    try {
      if (task == 'scheduledPipeline') {
        final result = await api.tick();
        if (result['due'] == true && result['job'] != null) {
          final job = result['job'];
          if (job['provider'] == 'cloud') await api.handoff(job['id']);
          await notifyPilot('Auto Video Pilot', job['provider'] == 'cloud' ? 'Trend selected and video prompt dispatched.' : 'Scheduled video needs a WhatsApp handoff. Open the app.');
        }
        if (result['schedule'] != null) await scheduleNextRun(DateTime.tryParse(result['schedule']['nextRunAt'] ?? ''));
      } else if (task == 'uploadMonitor') {
        final dashboard = await api.dashboard();
        final preferences = await SharedPreferences.getInstance();
        final seen = preferences.getStringList('notifiedUploads') ?? <String>[];
        for (final upload in dashboard.uploads) {
          if (upload.status == 'uploaded' && !seen.contains(upload.id)) {
            await notifyPilot('Video uploaded ✅', upload.title);
            seen.add(upload.id);
          }
        }
        for (final job in dashboard.jobs) {
          if (job.autoUpload && job.status == 'ready' && dashboard.channel['connected'] == true) {
            try { await api.publishBackground(job.id); } catch (_) { /* surfaced in job history */ }
          }
        }
        await preferences.setStringList('notifiedUploads', seen);
      }
      return true;
    } catch (error) {
      await notifyPilot('Pilot run needs attention', error.toString());
      return false;
    }
  });
}
