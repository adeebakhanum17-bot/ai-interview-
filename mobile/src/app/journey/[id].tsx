import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Button, Card, ErrorText, Screen, Title, colors } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/providers/session';

type Level = { status: string; score?: number | null; correct?: number | null; warningCount?: number };
type Journey = { journeyId: string; role: string; jobDescription?: string; companyName?: string; resumeText?: string; currentLevel: string; status: string; levels: { aptitude: Level; technical: Level; hr: Level } };

export default function JourneyDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, loading: sessionLoading } = useSession();
  const [journey, setJourney] = useState<Journey | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!id) return;
    try { const { data } = await api.get<Journey>(`/api/journey/${id}`); setJourney(data); setError(''); }
    catch (err: any) { setError(err?.response?.data?.message || 'Could not load this journey.'); }
    finally { setLoading(false); }
  }, [id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!sessionLoading && !user) return <Redirect href="/login" />;
  if (loading) return <Screen><ActivityIndicator color={colors.green} /></Screen>;
  if (!journey) return <Screen><ErrorText>{error || 'Journey not found.'}</ErrorText><Button title="Back" secondary onPress={() => router.back()} /></Screen>;

  const currentJourney = journey;
  const statuses = [currentJourney.levels.aptitude.status, currentJourney.levels.technical.status, currentJourney.levels.hr.status];
  const config = [
    { key: 'Aptitude', title: 'Aptitude Test', facts: '30 questions · 30 minutes · qualify with 20 correct', color: colors.greenDark },
    { key: 'Technical', title: 'Technical Interview', facts: '10 resume-based questions · 1 minute each · 2 warnings', color: colors.blue },
    { key: 'HR', title: 'HR Interview', facts: '5 questions · 1 minute each · camera and HR analysis', color: colors.purple },
  ];

  function canStart(index: number) {
    const status = statuses[index];
    return index === 0 ? ['Not Started', 'Start Available', 'In Progress'].includes(status) : ['Start Available', 'In Progress'].includes(status);
  }
  function startLevel(index: number) {
    router.push({ pathname: '/interview-setup', params: { journeyId: currentJourney.journeyId, mode: config[index].key } });
  }

  return <Screen><ScrollView contentContainerStyle={styles.content}>
    <Title subtitle={currentJourney.role ? `Role: ${currentJourney.role}` : 'Set your job role in Level 1 to begin.'}>Your Interview Journey</Title>
    <ErrorText>{error}</ErrorText>
    {config.map((level, index) => {
      const status = statuses[index] || 'Locked';
      const allowed = canStart(index);
      const complete = status === 'Qualified' || status === 'Completed';
      const locked = !allowed && !complete && status !== 'Disqualified';
      const score = index === 0 ? currentJourney.levels.aptitude.correct : currentJourney.levels[index === 1 ? 'technical' : 'hr'].score;
      return <View key={level.key}>
        <Card style={[styles.levelCard, locked && styles.locked, complete && styles.complete]}>
          <View style={styles.levelTop}><Text style={[styles.levelNumber, { color: level.color }]}>LEVEL 0{index + 1}</Text><Text style={[styles.status, locked && styles.statusLocked, complete && styles.statusComplete]}>{locked ? 'LOCKED' : status.toUpperCase()}</Text></View>
          <Text style={styles.levelTitle}>{level.title}</Text><Text style={styles.facts}>{level.facts}</Text>
          {complete ? <Text style={styles.result}>Qualified{score !== null && score !== undefined ? ` · score ${score}` : ''}</Text> : null}
          {status === 'Disqualified' ? <Text style={styles.failed}>This attempt did not qualify. Later levels stay locked.</Text> : null}
          {allowed ? <Button title={status === 'In Progress' ? 'Resume level' : 'Start level'} onPress={() => startLevel(index)} /> : null}
        </Card>
        {index < 2 ? <View style={styles.connector}><View style={styles.line} /><View style={[styles.arrow, complete && styles.arrowDone]}><Text style={styles.arrowText}>↓</Text></View><View style={styles.line} /></View> : null}
      </View>;
    })}
    {currentJourney.status === 'Completed' ? <Button title="View overall results" secondary onPress={() => router.push(`/journey/${currentJourney.journeyId}/overall` as never)} /> : null}
    <Button title="Back to journeys" secondary onPress={() => router.replace('/journey')} />
  </ScrollView></Screen>;
}

const styles = StyleSheet.create({ content: { paddingBottom: 38 }, levelCard: { borderColor: '#9be4c6' }, locked: { opacity: 0.7, borderColor: colors.border }, complete: { backgroundColor: '#e8f8f1', borderColor: '#8edeb9' }, levelTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, levelNumber: { fontSize: 11, letterSpacing: 1.4, fontWeight: '900' }, status: { borderRadius: 20, overflow: 'hidden', color: colors.greenDark, backgroundColor: '#d9f4e7', paddingHorizontal: 10, paddingVertical: 5, fontSize: 10, fontWeight: '900' }, statusLocked: { color: colors.muted, backgroundColor: '#e9edf0' }, statusComplete: { color: '#fff', backgroundColor: colors.green }, levelTitle: { color: colors.ink, fontSize: 20, fontWeight: '900', marginTop: 8 }, facts: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 5, marginBottom: 15 }, result: { color: colors.greenDark, fontWeight: '800', fontSize: 13, marginBottom: 12 }, failed: { color: colors.red, fontSize: 13, marginBottom: 12 }, connector: { alignItems: 'center', height: 27 }, line: { height: 7, width: 2, backgroundColor: '#8edeb9' }, arrow: { marginTop: -1, width: 24, height: 24, borderRadius: 12, backgroundColor: '#dce9e3', alignItems: 'center', justifyContent: 'center' }, arrowDone: { backgroundColor: colors.green }, arrowText: { color: '#fff', fontSize: 15, fontWeight: '900', lineHeight: 20 },
});
