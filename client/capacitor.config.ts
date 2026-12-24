import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.interviewiq.platform",
  appName: "AI Interview Platform",
  webDir: "dist",
  server: {
    androidScheme: "https",
  },
  plugins: {
    FirebaseAuthentication: {
      providers: ["google.com"],
      skipNativeAuth: false,
    },
    SplashScreen: {
      launchShowDuration: 1200,
      backgroundColor: "#f0fdf4",
      showSpinner: false,
    },
  },
  ios: {
    contentInset: "automatic",
  },
  android: {
    allowMixedContent: false,
  },
  experimental: {
    ios: {
      spm: {
        swiftToolsVersion: "6.1",
        packageTraits: {
          "@capacitor-firebase/authentication": ["Google"],
        },
      },
    },
  },
  includePlugins: [
    "@capacitor/app",
    "@capacitor/splash-screen",
    "@capacitor-firebase/authentication",
    "@capgo/capacitor-speech-recognition",
    "@aparajita/capacitor-secure-storage",
  ],
};

export default config;
