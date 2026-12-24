# AI Interview Platform mobile app

Native Expo app in the existing project. It calls the existing Express API and shares MongoDB users, credits, interview history, and journey progress with the website.

## Local configuration

1. Copy `.env.example` to `.env`.
2. Set `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` to the Web OAuth client ID for the existing Firebase project.
3. Set `EXPO_PUBLIC_SERVER_URL` to the API URL reachable by the phone. For USB development, use `http://127.0.0.1:8000` and run `adb reverse tcp:8000 tcp:8000`.
4. Register Android package `com.interviewiq.platform` and the development signing SHA-1 with the existing Firebase Google provider.

The app sends a native Google ID token to the backend. The server verifies it against the configured Web OAuth client ID and returns a bearer session, while preserving the same email-linked user and MongoDB records used by the website.

## Build an installable APK

The `development` EAS profile creates an internal Android APK with the native sign-in module and development tools:

```powershell
npx eas-cli login
npx eas-cli build --platform android --profile development
```

Download the APK from the build page. Install it on the connected phone with `adb install path\to\app.apk` or open the downloaded APK on the phone.

## Cable development

Install Android Platform Tools, enable Developer options and USB debugging on the Android phone, and connect the cable. Then:

```powershell
adb devices
adb reverse tcp:8081 tcp:8081
adb reverse tcp:8000 tcp:8000
npx expo start --dev-client --localhost
```

The installed development APK connects to Metro on the computer through the USB reverse tunnel. Keep the Express API running on port 8000. For an iPhone, local native builds require macOS/Xcode; this Windows workflow targets Android.

Set the same `GOOGLE_WEB_CLIENT_ID` in the server `.env` and `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` in the app `.env`. Use a deployed HTTPS API URL for an APK used away from the USB development tunnel. Do not add Firebase Admin keys, JWT secrets, or `.env` files to the repository.
