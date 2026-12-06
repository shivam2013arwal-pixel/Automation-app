import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:workmanager/workmanager.dart';
import 'background.dart';
import 'dashboard.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Firebase.initializeApp();
  await initNotifications();
  await Workmanager().initialize(callbackDispatcher);
  await scheduleUploadMonitor();
  runApp(const PilotApp());
}

class PilotApp extends StatelessWidget {
  const PilotApp({super.key});
  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'Auto Video Pilot', debugShowCheckedModeBanner: false,
    theme: ThemeData.dark(useMaterial3: true).copyWith(
      scaffoldBackgroundColor: const Color(0xff080b0a),
      colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xffc9ff4a), brightness: Brightness.dark, surface: const Color(0xff101512)),
      appBarTheme: const AppBarTheme(backgroundColor: Color(0xff080b0a), elevation: 0),
      cardTheme: const CardThemeData(color: Color(0xff101512), margin: EdgeInsets.symmetric(horizontal: 16, vertical: 6)),
    ),
    home: StreamBuilder<User?>(
      stream: FirebaseAuth.instance.authStateChanges(),
      builder: (context, snapshot) => snapshot.data == null ? const SignInScreen() : const DashboardScreen(),
    ),
  );
}

class SignInScreen extends StatefulWidget {
  const SignInScreen({super.key});
  @override State<SignInScreen> createState() => _SignInScreenState();
}
class _SignInScreenState extends State<SignInScreen> {
  bool busy = false; String? error;
  Future<void> signIn() async {
    setState(() { busy = true; error = null; });
    try {
      final account = await GoogleSignIn().signIn();
      if (account == null) return;
      final auth = await account.authentication;
      await FirebaseAuth.instance.signInWithCredential(GoogleAuthProvider.credential(accessToken: auth.accessToken, idToken: auth.idToken));
    } catch (e) { setState(() => error = e.toString()); }
    finally { if (mounted) setState(() => busy = false); }
  }
  @override
  Widget build(BuildContext context) => Scaffold(body: SafeArea(child: Padding(padding: const EdgeInsets.all(28), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
    const Spacer(), const Icon(Icons.rocket_launch, color: Color(0xffc9ff4a), size: 42), const SizedBox(height: 24),
    const Text('Auto Video\nPilot', style: TextStyle(fontSize: 48, height: .98, letterSpacing: -2)),
    const SizedBox(height: 18), const Text('Indian tech trends to finished YouTube uploads, on a schedule.', style: TextStyle(color: Colors.white60, height: 1.6)),
    if (error != null) Padding(padding: const EdgeInsets.only(top: 16), child: Text(error!, style: const TextStyle(color: Colors.redAccent))),
    const Spacer(), FilledButton.icon(onPressed: busy ? null : signIn, icon: busy ? const SizedBox.square(dimension: 16, child: CircularProgressIndicator(strokeWidth: 2)) : const Icon(Icons.login), label: const Text('Continue with Google'), style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(54))),
    const SizedBox(height: 12), const Text('Firebase Authentication secures app access. YouTube channel upload permission is connected separately with OAuth 2.0.', style: TextStyle(fontSize: 11, color: Colors.white38, height: 1.5)),
  ]))));
}
