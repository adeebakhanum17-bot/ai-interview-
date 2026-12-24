# Android and iOS setup

The mobile apps wrap the existing React frontend with Capacitor and use the same Express API and MongoDB records as the website.

## Build and open

1. Copy `.env.example` to `.env.production` and set `VITE_SERVER_URL` to the deployed HTTPS API origin.
2. Add the Firebase native configuration files described below.
3. Run `npm run mobile:sync` from `client/`.
4. Run `npm run mobile:android` to open Android Studio, or `npm run mobile:ios` on macOS to open Xcode.

Android Studio can build a debug APK for device testing. Use **Build > Generate Signed Bundle / APK** to create a signed APK or Play Store AAB. iOS builds and signing require Xcode on macOS.

## Firebase Google sign-in configuration

Register Android package `com.interviewiq.platform` and iOS bundle ID `com.interviewiq.platform` in the existing Firebase project, with Google sign-in enabled.

- Download `google-services.json` into `android/app/`.
- Download `GoogleService-Info.plist` into `ios/App/App/`.
- Add the Android debug and release SHA-1 fingerprints to Firebase. For Play releases, add the Play App Signing certificate fingerprint too.
- Add the iOS reversed client ID from the plist as a URL scheme in Xcode.
- Set `FIREBASE_PROJECT_ID=ai-interview-dd39a` on the server (or keep this default).

Do not commit either native Firebase config file. They are ignored by Git.

## Device permissions and API

The native app requests camera access for the HR camera preview and microphone/speech access for voice answers. Permission text is set in each platform project. Resume PDFs use the mobile system file picker.

The API must be reachable from the device over HTTPS. Set `CORS_ORIGINS` on the server to the website origin. Capacitor origins for local content are already allowed. Android emulator builds can use `http://10.0.2.2:8000` during local development; a physical device needs the computer's LAN address and matching CORS origin.

## Store release checklist

- Google Play Console account and an upload signing key are needed for an AAB release.
- Apple Developer Program membership and an Xcode signing team are needed for TestFlight/App Store builds.
- Add the production privacy policy and support URLs in each store listing, review the generated permissions, and test on real Android and iPhone devices before submitting.
- This workspace is Windows-based and does not have Android SDK tools or Xcode available, so release builds and device tests must be completed on configured Android Studio/macOS environments.
