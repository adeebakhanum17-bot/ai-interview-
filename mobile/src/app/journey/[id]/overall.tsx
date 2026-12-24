import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Button, Card, ErrorText, Screen, Title, colors } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/providers/session';

type Overall = { role?: string; aptitude?: { score?: number; qualificationStatus?: string }; technical?: { score?: number; qualificationStatus?: string; dashboardAnalysis?: { summary?: string; strengths?: string[]; skillGaps?: string[]; recommendations?: string[] } }; hr?: { score?: number; qualificationStatus?: string; confidence?: number; communication?: number; correctness?: number; dashboardAnalysis?: { summary?: string; strengths?: string[]; recommendations?: string[] } } };

export default function JourneyOverallScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, loading: sessionLoading } = useSession();
  const [data, setData] = useState<Overall | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try { const { data: result } = await api.get<Overall>(`/api/journey/${id}/overall`); setData(result); }
    catch (err: any) { setError(err?.response?.data?.message || 'Could not load the overall result.'); }
    finally { setLoading(false); }
  }, [id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  if (!sessionLoading && !user) return <Redirect href="/login" />;
  if (loading) return <Screen><ActivityIndicator color={colors.green} /></Screen>;
  if (!data) return <Screen><ErrorText>{error}</ErrorText><Button title="Back" secondary onPress={() => router.back()} /></Screen>;
  return <Screen><ScrollView contentContainerStyle={styles.content}><Title subtitle={data.role ? `Role: ${data.role}` : undefined}>Journey complete</Title><Card style={styles.success}><Text style={styles.successText}>All three levels qualified</Text></Card>{[['Aptitude', data.aptitude?.score, data.aptitude?.qualificationStatus], ['Technical', data.technical?.score, data.technical?.qualificationStatus], ['HR', data.hr?.score, data.hr?.qualificationStatus]].map(([title, score, status]) => <Card key={String(title)}><Text style={styles.title}>{title}</Text><Text style={styles.meta}>Score: {score ?? '—'} · {status || 'Completed'}</Text></Card>)}{data.hr ? <Card><Text style={styles.title}>HR performance</Text><Text style={styles.meta}>Confidence {data.hr.confidence ?? '—'} · Communication {data.hr.communication ?? '—'} · Correctness {data.hr.correctness ?? '—'}</Text></Card> : null}<Button title="Back to journeys" onPress={() => router.replace('/journey')} /></ScrollView></Screen>;
}

const styles = StyleSheet.create({ content: { paddingBottom: 35 }, success: { backgroundColor: '#e8f8f1', borderColor: '#a6e4c7' }, successText: { color: colors.greenDark, fontSize: 16, fontWeight: '900' }, title: { color: colors.ink, fontSize: 16, fontWeight: '800' }, meta: { color: colors.muted, fontSize: 13, lineHeight: 20, marginTop: 5 },
});
