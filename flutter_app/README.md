# Auto Video Pilot — Flutter Android client

This folder contains the replacement source for a Flutter project. It uses the Auto Video Pilot Next.js backend for YouTube Data API v3, Gemini, OAuth token storage, WhatsApp Cloud API handoff/webhooks, and background publishing.

## Create and run

1. Run `flutter create --org com.autovideopilot --project-name auto_video_pilot auto_video_pilot`.
2. Copy this bundle's `pubspec.yaml`, `lib/`, and `android/app/src/main/AndroidManifest.xml` over the generated project.
3. Run `flutter pub get`.
4. Install Firebase CLI and FlutterFire CLI, then run `flutterfire configure` inside the project. Add the Android SHA-1 and SHA-256 fingerprints in Firebase Console for Google sign-in.
5. Start the Next.js backend with `npm run dev` after configuring `.env` and PostgreSQL.
6. Android emulator: `flutter run --dart-define=BACKEND_URL=http://10.0.2.2:3000`.
7. Physical phone: use your computer's LAN URL, for example `--dart-define=BACKEND_URL=http://192.168.1.20:3000`.

## APK

`flutter build apk --release --dart-define=BACKEND_URL=https://your-backend.example.com`

Output: `build/app/outputs/flutter-apk/app-release.apk`. Configure your own release keystore before distribution. The default Flutter release template may use debug signing, which is fine only for local testing.

## Important integration facts

- Hyv has no documented public API. The `hyv` route opens WhatsApp with the prepared prompt and waits for the user to confirm and attach the returned video. It never simulates generation.
- True unattended background generation requires a user-owned WhatsApp Business bot configured through Meta Cloud API and a backend webhook.
- WorkManager respects Doze and battery policy, so daily triggers are not guaranteed to be exact to the minute.
- The periodic upload monitor raises the local notification `Video uploaded ✅` after observing a new completed upload.
- Use HTTPS in production. `usesCleartextTraffic` is enabled only to simplify local emulator/LAN testing; disable it for release.
- The backend writes generated files to local disk. Deploy it to a persistent Node host or replace media storage with S3/R2 before using an ephemeral serverless host.
