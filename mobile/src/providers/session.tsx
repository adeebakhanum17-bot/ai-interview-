import { GoogleSignin, isSuccessResponse } from '@react-native-google-signin/google-signin';
import * as SecureStore from 'expo-secure-store';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, clearApiToken, saveApiToken } from '@/lib/api';

export type UserProfile = { _id: string; name: string; email: string; credits: number };

type SessionContextValue = {
  user: UserProfile | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);
const tokenKey = 'interviewiq_mobile_api_token';
const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
if (webClientId && !webClientId.startsWith('replace-')) GoogleSignin.configure({ webClientId, offlineAccess: false });

export function SessionProvider({ children }: React.PropsWithChildren) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const response = await api.get<UserProfile>('/api/user/current-user');
      setUser(response.data);
    } catch {
      setUser(null);
      await clearApiToken();
    }
  }, []);

  useEffect(() => {
    let active = true;
    SecureStore.getItemAsync(tokenKey).then(async (token) => {
      if (token) await refreshUser();
      if (active) setLoading(false);
    }).catch(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refreshUser]);

  const signInWithGoogle = useCallback(async () => {
    if (!webClientId || webClientId.startsWith('replace-')) throw new Error('Set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID in mobile/.env before signing in.');
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const googleResult = await GoogleSignin.signIn();
    if (!isSuccessResponse(googleResult)) return;
    const googleIdToken = googleResult.data.idToken;
    if (!googleIdToken) throw new Error('Google sign-in did not return an ID token. Check the Web OAuth client ID.');
    const response = await api.post<{ user: UserProfile; accessToken: string }>('/api/auth/google-native', { idToken: googleIdToken });
    await saveApiToken(response.data.accessToken);
    setUser(response.data.user);
  }, []);

  const signOut = useCallback(async () => {
    try { await api.get('/api/auth/logout'); } catch { /* local sign-out still completes */ }
    await clearApiToken();
    try { await GoogleSignin.signOut(); } catch { /* no Google session */ }
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, loading, signInWithGoogle, signOut, refreshUser }), [user, loading, signInWithGoogle, signOut, refreshUser]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside SessionProvider.');
  return value;
}
