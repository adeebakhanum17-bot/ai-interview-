import { Redirect, router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Button, Card, ErrorText, Screen, Title, colors } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/providers/session';

type JourneySummary = { journeyId: string; role?: string; status: string; currentLevel: string; levels: Record<string, { status: string; score?: number | null }> };

export default function JourneyListScreen() {
  const { user, loading: sessionLoading } = useSession();
  const [journeys, setJourneys] = useState<JourneySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try { const { data } = await api.get<JourneySummary[]>('/api/journey/history'); setJourneys(data); setError(''); }
    catch (err: any) { setError(err?.response?.data?.message || 'Could not load your journeys.'); }
    finally { setLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function createJourney() {
    setBusy(true); setError('');
    try { const { data } = await api.post('/api/journey', {}); router.push(`/journey/${data.journeyId}`); }
    catch (err: any) { setError(err?.response?.data?.message || 'Could not start a new journey.'); }
    finally { setBusy(false); }
  }

  if (!sessionLoading && !user) return <Redirect href="/login" />;
  return <Screen><ScrollView contentContainerStyle={styles.content}>
    <Title subtitle="Complete each level to move forward. Your results stay saved with your account.">Your Interview Journey</Title>
    <Card style={styles.intro}><Text style={styles.introTitle}>A step-by-step interview path</Text><Text style={styles.copy}>Aptitude comes first. Technical and HR unlock automatically only after you qualify.</Text></Card>
    <ErrorText>{error}</ErrorText>
    <Button title="Start a new journey" onPress={createJourney} loading={busy} />
    <Text style={styles.section}>Previous journeys</Text>
    {loading ? <ActivityIndicator color={colors.green} /> : journeys.length ? journeys.map((journey) => <Pressable key={journey.journeyId} onPress={() => router.push(`/journey/${journey.journeyId}`)}><Card><Text style={styles.role}>{journey.role || 'Role not set yet'}</Text><Text style={styles.copy}>Current step: {journey.currentLevel} · {journey.status}</Text><Text style={styles.link}>Open journey →</Text></Card></Pressable>) : <Text style={styles.empty}>No journey attempts yet.</Text>}
    <Button title="Back to home" secondary onPress={() => router.replace('/home')} />
  </ScrollView></Screen>;
}

const styles = StyleSheet.create({ content: { paddingBottom: 35 }, intro: { backgroundColor: colors.pale, borderColor: '#bdebd7' }, introTitle: { color: colors.greenDark, fontSize: 17, fontWeight: '800' }, copy: { color: colors.muted, fontSize: 13, lineHeight: 20, marginTop: 6 }, section: { color: colors.ink, fontSize: 17, fontWeight: '800', marginTop: 26, marginBottom: 12 }, role: { color: colors.ink, fontWeight: '800', fontSize: 17 }, link: { color: colors.greenDark, fontWeight: '800', fontSize: 13, marginTop: 10 }, empty: { color: colors.muted, textAlign: 'center', padding: 20 },
});
