import { Redirect, router } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, Pressable } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Button, Card, ErrorText, Screen, Title, colors } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/providers/session';

type Attempt = { _id: string; interviewId?: string; role: string; mode: string; status: string; finalScore?: number; qualificationStatus?: string; createdAt?: string; journeyId?: string };
type Transaction = { _id?: string; type?: string; amount?: number; description?: string; createdAt?: string };

export default function HistoryScreen() {
  const { user, loading: sessionLoading } = useSession();
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      const [interviews, credits] = await Promise.all([api.get('/api/interview/get-interview'), api.get('/api/interview/credit-history')]);
      setAttempts(Array.isArray(interviews.data) ? interviews.data : []);
      setTransactions(Array.isArray(credits.data) ? credits.data : []);
      setError('');
    } catch (err: any) { setError(err?.response?.data?.message || 'Could not load your history.'); }
    finally { setLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  if (!sessionLoading && !user) return <Redirect href="/login" />;

  return <Screen><ScrollView contentContainerStyle={styles.content}>
    <Title subtitle="Your past attempts and credit activity are saved with your account.">Interview History</Title>
    <ErrorText>{error}</ErrorText>
    {loading ? <ActivityIndicator color={colors.green} /> : attempts.length ? attempts.map((attempt) => {
      const id = attempt.interviewId || attempt._id;
      const type = attempt.mode === 'Aptitude' ? 'aptitude' : 'interview';
      return <Pressable key={id} onPress={() => router.push({ pathname: '/report/[id]', params: { id, type } })}><Card><Text style={styles.mode}>{attempt.mode}</Text><Text style={styles.role}>{attempt.role}</Text><Text style={styles.meta}>{attempt.qualificationStatus || attempt.status} · Score {attempt.finalScore ?? '—'}</Text><Text style={styles.open}>Open result →</Text></Card></Pressable>;
    }) : <Card><Text style={styles.empty}>No completed interviews yet.</Text></Card>}
    <Text style={styles.section}>Credit activity</Text>
    {transactions.length ? transactions.map((item, index) => <Card key={item._id || `${item.createdAt}-${index}`} style={styles.transaction}><Text style={styles.role}>{item.description || item.type || 'Credit update'}</Text><Text style={styles.meta}>{item.amount === undefined ? '' : `${item.amount > 0 ? '+' : ''}${item.amount} credits`}{item.createdAt ? ` · ${new Date(item.createdAt).toLocaleDateString()}` : ''}</Text></Card>) : <Text style={styles.empty}>No credit activity to show.</Text>}
    <Button title="Back to home" secondary onPress={() => router.replace('/home')} />
  </ScrollView></Screen>;
}

const styles = StyleSheet.create({ content: { paddingBottom: 35 }, mode: { color: colors.greenDark, fontSize: 11, letterSpacing: 1, fontWeight: '900' }, role: { color: colors.ink, fontSize: 16, fontWeight: '800', marginTop: 4 }, meta: { color: colors.muted, fontSize: 13, marginTop: 5 }, open: { color: colors.greenDark, fontSize: 13, fontWeight: '800', marginTop: 11 }, section: { color: colors.ink, fontSize: 18, fontWeight: '900', marginTop: 20, marginBottom: 10 }, empty: { color: colors.muted, fontSize: 14, textAlign: 'center', paddingVertical: 10 }, transaction: { paddingVertical: 13 },
});
