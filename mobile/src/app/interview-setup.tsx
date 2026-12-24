import * as DocumentPicker from 'expo-document-picker';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, Pressable, View } from 'react-native';
import { Button, Card, ErrorText, Field, Screen, Title, colors } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/providers/session';

type Mode = 'Aptitude' | 'Technical' | 'HR';
type Journey = { role?: string; experience?: string; jobDescription?: string; companyName?: string; resumeText?: string; levels?: Record<string, { status?: string }> };
type Resume = { uri: string; name: string; mimeType?: string | null };

export default function InterviewSetupScreen() {
  const params = useLocalSearchParams<{ mode?: string; journeyId?: string }>();
  const journeyId = typeof params.journeyId === 'string' ? params.journeyId : '';
  const lockedMode = ['Aptitude', 'Technical', 'HR'].includes(String(params.mode)) ? String(params.mode) as Mode : null;
  const { user, loading: sessionLoading, refreshUser } = useSession();
  const [mode, setMode] = useState<Mode>(lockedMode || 'Aptitude');
  const [role, setRole] = useState('');
  const [experience, setExperience] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [resume, setResume] = useState<Resume | null>(null);
  const [resumeText, setResumeText] = useState('');
  const [projects, setProjects] = useState<string[]>([]);
  const [skills, setSkills] = useState<string[]>([]);
  const [resumeReady, setResumeReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [journey, setJourney] = useState<Journey | null>(null);
  const [journeyLoading, setJourneyLoading] = useState(Boolean(journeyId));
  const requestKey = useMemo(() => `${Date.now()}-${Math.random().toString(36).slice(2)}`, []);

  useEffect(() => {
    if (!journeyId) return;
    api.get<Journey>(`/api/journey/${journeyId}`).then(({ data }) => {
      setJourney(data);
      setRole(data.role || '');
      setExperience(data.experience || '');
      setJobDescription(data.jobDescription || '');
      setCompanyName(data.companyName || '');
      setResumeText(data.resumeText || '');
      setResumeReady(Boolean(data.resumeText) && lockedMode !== 'Technical');
    }).catch((err) => setError(err.response?.data?.message || 'Could not load this journey.')).finally(() => setJourneyLoading(false));
  }, [journeyId, lockedMode]);

  async function pickResume() {
    const result = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'], copyToCacheDirectory: true });
    if (result.canceled) return;
    const asset = result.assets[0];
    setResume({ uri: asset.uri, name: asset.name, mimeType: asset.mimeType });
    setResumeReady(false);
    setResumeText('');
  }

  async function analyzeResume() {
    if (!resume) return;
    setError('');
    setBusy(true);
    try {
      const body = new FormData();
      body.append('resume', { uri: resume.uri, name: resume.name, type: resume.mimeType || 'application/pdf' } as unknown as Blob);
      const { data } = await api.post('/api/interview/resume', body, { headers: { 'Content-Type': 'multipart/form-data' } });
      if (!journeyId && data.role) setRole(data.role);
      if (data.experience && !experience) setExperience(data.experience);
      setResumeText(data.resumeText || '');
      setProjects(Array.isArray(data.projects) ? data.projects : []);
      setSkills(Array.isArray(data.skills) ? data.skills : []);
      setResumeReady(Boolean(data.resumeText));
      if (!data.resumeText) setError('Resume analysis did not return readable text. Try another PDF or DOCX file.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not analyze this resume.');
    } finally { setBusy(false); }
  }

  async function start() {
    if (!role.trim()) { setError('Enter the job role to continue.'); return; }
    if (mode !== 'Aptitude' && !resumeText.trim()) { setError('Upload and analyze a resume before starting this interview.'); return; }
    setError('');
    setBusy(true);
    try {
      let response;
      if (mode === 'Aptitude') {
        response = await api.post('/api/interview/aptitude/start', { role, experience, jobDescription, companyName, journeyId: journeyId || undefined, requestKey });
      } else {
        response = await api.post('/api/interview/generate-questions', { role, experience, mode, resumeText, projects, skills, journeyId: journeyId || undefined, requestKey: journeyId ? undefined : requestKey });
      }
      await refreshUser();
      router.replace({ pathname: '/interview/[id]', params: { id: String(response.data.interviewId), mode, journeyId } });
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Could not start this interview.');
    } finally { setBusy(false); }
  }

  if (sessionLoading) return null;
  if (!user) return <Redirect href="/login" />;
  if (journeyLoading) return <Screen><Text style={styles.loading}>Loading journey setup…</Text></Screen>;

  const showResume = mode !== 'Aptitude';
  const hrJourneyQuickStart = journeyId && mode === 'HR' && Boolean(journey?.resumeText);
  const modeOptions: Mode[] = ['Aptitude', 'Technical', 'HR'];

  return <Screen style={styles.screen}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <Title subtitle={journeyId ? `Journey step · ${mode}` : 'Choose one interview type for this attempt. Each attempt is saved separately.'}>{journeyId ? 'Your Interview Journey' : 'Interview Setup'}</Title>
    {journeyId ? <Card style={styles.noteCard}><Text style={styles.noteTitle}>Sequential journey</Text><Text style={styles.noteCopy}>Your role and progress carry forward. Earlier levels must be qualified before the next level can start.</Text></Card> : null}
    {!lockedMode ? <Card><Text style={styles.sectionTitle}>Interview type</Text><Text style={styles.helper}>Choose the type of independent attempt.</Text><View style={styles.modeList}>{modeOptions.map((option) => <Pressable key={option} onPress={() => { setMode(option); setError(''); }} style={[styles.mode, mode === option && styles.modeSelected]}><Text style={[styles.modeText, mode === option && styles.modeTextSelected]}>{option === 'Aptitude' ? 'Aptitude Test' : `${option} Interview`}</Text><Text style={styles.modeDetail}>{option === 'Aptitude' ? '30 questions · 30 minutes' : option === 'Technical' ? '10 resume-based questions · 1 minute each' : '5 resume-based questions · 1 minute each'}</Text></Pressable>)}</View></Card> : <Card><Text style={styles.sectionTitle}>{mode} {mode === 'Aptitude' ? 'Test' : 'Interview'}</Text><Text style={styles.helper}>{mode === 'Aptitude' ? '30 questions · 30 minutes · pass with at least 20 correct answers' : mode === 'Technical' ? '10 questions · 1 minute each · two malpractice warnings' : '5 questions · 1 minute each · camera and HR performance analysis'}</Text></Card>}
    {hrJourneyQuickStart ? <Card><Text style={styles.sectionTitle}>Setup carried forward</Text><Text style={styles.helper}>Role: {role}</Text><Text style={styles.helper}>Resume from your Technical level is ready.</Text></Card> : <Card>
      <Text style={styles.sectionTitle}>Interview details</Text>
      <Field label="Job role" placeholder="e.g. Risk Analyst" value={role} onChangeText={setRole} maxLength={120} editable={!journeyId || mode === 'Aptitude'} />
      <Field label="Experience" placeholder="e.g. 2 years" value={experience} onChangeText={setExperience} maxLength={2000} editable={!journeyId || mode === 'Aptitude'} />
      {mode === 'Aptitude' ? <><Field label="Job description (optional)" placeholder="Paste a job description" value={jobDescription} onChangeText={setJobDescription} multiline maxLength={12000} editable={!journeyId} /><Field label="Company name (optional)" placeholder="Company" value={companyName} onChangeText={setCompanyName} maxLength={120} editable={!journeyId} /></> : null}
    </Card>}
    {showResume && !hrJourneyQuickStart ? <Card><Text style={styles.sectionTitle}>Resume</Text><Text style={styles.helper}>Upload a PDF or Word document, then analyze it before starting.</Text><Button title={resume ? resume.name : 'Choose resume'} secondary onPress={pickResume} /><View style={styles.spacer} /><Button title={busy ? 'Analyzing…' : resumeReady ? 'Resume analyzed' : 'Analyze resume'} onPress={analyzeResume} disabled={!resume || resumeReady} loading={busy && Boolean(resume)} /></Card> : null}
    <ErrorText>{error}</ErrorText>
    <Button title={busy ? 'Starting…' : 'Start Interview'} onPress={start} loading={busy} disabled={journeyLoading || (showResume && !resumeText && !hrJourneyQuickStart)} />
    <Text style={styles.balance}>Current balance: {user.credits} credits · 50 credits per started interview</Text>
  </ScrollView></Screen>;
}

const styles = StyleSheet.create({ screen: { paddingTop: 8 }, content: { paddingBottom: 36 }, noteCard: { backgroundColor: colors.pale }, noteTitle: { color: colors.greenDark, fontSize: 15, fontWeight: '800' }, noteCopy: { color: colors.muted, fontSize: 13, lineHeight: 20, marginTop: 5 }, sectionTitle: { color: colors.ink, fontSize: 18, fontWeight: '800', marginBottom: 5 }, helper: { color: colors.muted, fontSize: 14, lineHeight: 20, marginBottom: 12 }, modeList: { gap: 10, marginTop: 10 }, mode: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 13 }, modeSelected: { borderColor: colors.green, backgroundColor: colors.pale }, modeText: { color: colors.ink, fontWeight: '800', fontSize: 15 }, modeTextSelected: { color: colors.greenDark }, modeDetail: { color: colors.muted, fontSize: 12, marginTop: 4 }, spacer: { height: 10 }, balance: { color: colors.muted, fontSize: 13, textAlign: 'center', marginTop: 15 }, loading: { color: colors.muted, fontSize: 16, textAlign: 'center', marginTop: 45 },
});
