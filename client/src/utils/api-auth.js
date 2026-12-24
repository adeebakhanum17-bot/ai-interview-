import axios from "axios";
import { getMobileApiToken, isNativeApp } from "./mobile-session";

axios.interceptors.request.use(async (config) => {
  if (isNativeApp()) {
    const token = await getMobileApiToken();
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});
