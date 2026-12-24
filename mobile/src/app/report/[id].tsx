import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Button, Card, ErrorText, Screen, Title, colors } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/providers/session';

type Report = { interviewId?: string; journeyId?: string; role?: string; mode?: string; qualified?: boolean; qualificationStatus?: string; finalScore?: number; attemptedCount?: number; aptitudeResults?: { correct?: number; total?: number; totalScore?: number; sections?: Array<{ section: string; score?: number; total?: number }>; recommendations?: string[] }; dashboardAnalysis?: { summary?: string; strengths?: string[]; skillGaps?: string[]; recommendations?: string[] } };

export default function ReportScreen() {
  const { id, type } = useLocalSearchParams<{ id: string; type?: string }>();
  const { user, loading: sessionLoading, refreshUser } = useSession();
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    if (!id) return;
    try {
      const path = type === 'aptitude' ? `/api/interview/aptitude/report/${id}` : `/api/interview/report/${id}`;
      const { data } = await api.get<Report>(path);
      setReport(data);
      await refreshUser();
    } catch (err: any) { setError(err?.response?.data?.message || 'Could not load this report.'); }
    finally { setLoading(false); }
  }, [id, type, refreshUser]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  if (!sessionLoading && !user) return <Redirect href="/login" />;
  if (loading) return <Screen><ActivityIndicator color={colors.green} size="large" /></Screen>;
  if (!report) return <Screen><ErrorText>{error || 'Report not found.'}</ErrorText><Button title="Back to home" secondary onPress={() => router.replace('/home')} /></Screen>;
  const aptitude = type === 'aptitude';
  const score = aptitude ? report.aptitudeResults?.correct : report.finalScore;
  const passed = report.qualified || report.qualificationStatus === 'qualified';
  const sections = report.aptitudeResults?.sections || [];
  const analysis = report.dashboardAnalysis;

  return <Screen><ScrollView contentContainerStyle={styles.content}>
    <Title subtitle={report.role ? `Role: ${report.role}` : undefined}>{aptitude ? 'Aptitude Result' : `${report.mode || 'Interview'} Result`}</Title>
    <Card style={[styles.result, passed ? styles.pass : styles.fail]}><Text style={styles.status}>{passed ? 'QUALIFIED' : 'NOT QUALIFIED'}</Text><Text style={styles.score}>{score ?? '—'}{aptitude ? ` / ${report.aptitudeResults?.total || 30}` : '%'}</Text><Text style={styles.copy}>{report.attemptedCount ?? report.aptitudeResults?.correct ?? 0} answers recorded</Text></Card>
    {aptitude ? <><Text style={styles.heading}>Section results</Text>{sections.map((section) => <Card key={section.section} style={styles.section}><Text style={styles.sectionTitle}>{section.section}</Text><Text style={styles.copy}>{section.score ?? 0} / {section.total ?? 0}</Text></Card>)}{report.aptitudeResults?.recommendations?.length ? <><Text style={styles.heading}>Practice recommendations</Text>{report.aptitudeResults.recommendations.map((item, index) => <Text key={index} style={styles.bullet}>• {item}</Text>)}</> : null}</> : <><Text style={styles.heading}>Performance summary</Text><Card><Text style={styles.copy}>{analysis?.summary || 'Your interview has been saved to your history.'}</Text></Card>{analysis?.strengths?.length ? <Text style={styles.detail}>Strengths: {analysis.strengths.join(', ')}</Text> : null}{analysis?.skillGaps?.length ? <Text style={styles.detail}>Skills to practice: {analysis.skillGaps.join(', ')}</Text> : null}{analysis?.recommendations?.map((item, index) => <Text key={index} style={styles.bullet}>• {item}</Text>)}</>}
    {report.journeyId ? <Button title="Continue journey" onPress={() => router.replace(`/journey/${report.journeyId}`)} /> : null}
    <View style={styles.spacer} /><Button title="Back to home" secondary onPress={() => router.replace('/home')} />
  </ScrollView></Screen>;
}

const styles = StyleSheet.create({ content: { paddingBottom: 35 }, result: { alignItems: 'center' }, pass: { backgroundColor: '#e8f8f1', borderColor: '#a6e4c7' }, fail: { backgroundColor: '#fff1f0', borderColor: '#f2c3c0' }, status: { color: colors.greenDark, fontWeight: '900', letterSpacing: 1.3, fontSize: 12 }, score: { color: colors.ink, fontSize: 38, fontWeight: '900', marginTop: 5 }, copy: { color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: 4 }, heading: { color: colors.ink, fontSize: 18, fontWeight: '900', marginTop: 17, marginBottom: 8 }, section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, marginBottom: 8 }, sectionTitle: { color: colors.ink, flex: 1, fontSize: 14, fontWeight: '800' }, detail: { color: colors.muted, fontSize: 13, lineHeight: 20, marginVertical: 5 }, bullet: { color: colors.muted, fontSize: 14, lineHeight: 22, marginBottom: 5 }, spacer: { height: 10 },
});
