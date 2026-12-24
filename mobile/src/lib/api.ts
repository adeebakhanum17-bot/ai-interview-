import axios from 'axios';
import * as SecureStore from 'expo-secure-store';

export const SERVER_URL = (process.env.EXPO_PUBLIC_SERVER_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
const tokenKey = 'interviewiq_mobile_api_token';

export const api = axios.create({ baseURL: SERVER_URL, timeout: 30000 });

api.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync(tokenKey);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export async function saveApiToken(token: string) {
  await SecureStore.setItemAsync(tokenKey, token);
}

export async function clearApiToken() {
  await SecureStore.deleteItemAsync(tokenKey);
}
