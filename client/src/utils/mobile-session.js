import { Capacitor } from "@capacitor/core";
import { SecureStorage } from "@aparajita/capacitor-secure-storage";

const apiTokenKey = "interviewiq_api_token";

export const isNativeApp = () => Capacitor.isNativePlatform();

export const getMobileApiToken = async () => {
  if (!isNativeApp()) return null;
  return SecureStorage.getItem(apiTokenKey);
};

export const saveMobileApiToken = async (token) => {
  if (isNativeApp() && token) await SecureStorage.setItem(apiTokenKey, token);
};

export const clearMobileApiToken = async () => {
  if (isNativeApp()) await SecureStorage.removeItem(apiTokenKey);
};
