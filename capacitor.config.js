/// <reference types="@capacitor-firebase/authentication" />

const config = {
  appId: 'com.clutchd.app',
  appName: 'ClutchD',
  webDir: 'out',
  server: {
    androidScheme: 'https',
    cleartext: false,
  },
  plugins: {
    // Native shell chrome. Colours here are only the pre-hydration defaults;
    // NativeShell re-applies them at runtime so dark mode matches the app.
    StatusBar: {
      overlaysWebView: false,
      style: 'LIGHT',
      backgroundColor: '#F5F7FB',
    },
    SplashScreen: {
      launchShowDuration: 800,
      launchAutoHide: true,
      backgroundColor: '#1A73E8',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: false,
    },
    Keyboard: {
      // adjustResize keeps the focused field above the keyboard instead of
      // letting the keyboard cover it (the default webview behaviour).
      resize: 'native',
      resizeOnFullScreen: true,
    },
    PushNotifications: {
      // Show a real Android notification (with channel sound) even while the
      // app is in the foreground. Background pushes use the system tray as usual.
      presentationOptions: ['alert', 'sound', 'badge'],
    },
    FirebaseAuthentication: {
      skipNativeAuth: true,
      providers: ['google.com'],
      // The WEB client of our Firebase project (client_type 3 in
      // google-services.json). The native sign-in mints its idToken for this
      // audience — WITHOUT this the token carries an uncontrolled/absent aud
      // and our backend (which checks `aud` against its trusted list) rejects
      // it with 401 "Invalid Google token" on EVERY native Google login.
      serverClientId:
        '198695262834-mhkn0smu2mqqdfj4toer7a8ld8q5nm63.apps.googleusercontent.com',
    },
  },
};

module.exports = config;
