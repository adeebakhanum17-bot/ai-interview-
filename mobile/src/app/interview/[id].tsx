import { CameraView, useCameraPermissions } from 'expo-camera';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, Card, ErrorText, Screen, colors } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/providers/session';

type Question = { question: string; options?: string[]; answer?: string; submittedAt?: string | null; timeLimit?: number };
type ActiveInterview = { interviewId: string; mode: 'Aptitude' | 'Technical' | 'HR'; status: string; startedAt: string; timeLimitSeconds: number; warningCount: number; totalQuestions: number; questions: Question[]; aptitudeResults?: { correct?: number }; qualified?: boolean };

const formatTime = (seconds: number) => `${Math.floor(Math.max(0, seconds) / 60).toString().padStart(2, '0')}:${(Math.max(0, seconds) % 60).toString().padStart(2, '0')}`;

export default function InterviewSessionScreen() {
  const { id, mode: modeParam } = useLocalSearchParams<{ id: string; mode?: string }>();
  const { user, loading: sessionLoading } = useSession();
  const [session, setSession] = useState<ActiveInterview | null>(null);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [recognizing, setRecognizing] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [questionSeconds, setQuestionSeconds] = useState(60);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const appState = useRef(AppState.currentState);
  const voiceBase = useRef('');
  const warningCount = useRef(0);
  const mode = (session?.mode || modeParam || 'Aptitude') as ActiveInterview['mode'];
  const isAptitude = mode === 'Aptitude';
  const question = session?.questions[index];
  const maxWarnings = mode === 'Aptitude' ? 5 : mode === 'Technical' ? 2 : 1;

  const loadSession = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      if (modeParam === 'Aptitude') {
        const { data } = await api.get<ActiveInterview>(`/api/interview/aptitude/session/${id}`);
        setSession(data);
        setAnswers(Object.fromEntries(data.questions.map((item, i) => [i, item.answer || ''])));
        setIndex(Math.max(0, data.questions.findIndex((item) => !item.answer)));
        warningCount.current = data.warningCount || 0;
        if (data.status === 'completed' || data.status === 'terminated') router.replace({ pathname: '/report/[id]', params: { id, type: 'aptitude' } });
      } else {
        const { data } = await api.get<ActiveInterview>(`/api/interview/session/${id}`);
        if (data.status === 'completed' || data.status === 'terminated') { router.replace({ pathname: '/report/[id]', params: { id, type: 'interview' } }); return; }
        if (!data.startedAt) {
          const started = await api.post(`/api/interview/begin`, { interviewId: id });
          data.startedAt = started.data.startedAt;
          data.timeLimitSeconds = started.data.timeLimitSeconds;
        }
        setSession(data);
        warningCount.current = data.warningCount || 0;
        const nextIndex = Math.max(0, data.questions.findIndex((item) => !item.submittedAt));
        setIndex(nextIndex);
        setAnswer(data.questions[nextIndex]?.answer || '');
        setQuestionSeconds(data.questions[nextIndex]?.timeLimit || 60);
      }
      setError('');
    } catch (err: any) { setError(err?.response?.data?.message || 'Could not open this interview.'); }
    finally { setLoading(false); }
  }, [id, modeParam]);

  useEffect(() => { loadSession(); }, [loadSession]);
  useEffect(() => {
    if (!session?.startedAt) return;
    const tick = () => {
      const deadline = new Date(session.startedAt).getTime() + session.timeLimitSeconds * 1000;
      setSeconds(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [session?.startedAt, session?.timeLimitSeconds]);
  useEffect(() => {
    if (isAptitude || !question) return;
    setQuestionSeconds(question.timeLimit || 60);
    const timer = setInterval(() => setQuestionSeconds((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [index, isAptitude, question?.question]);

  useSpeechRecognitionEvent('start', () => setRecognizing(true));
  useSpeechRecognitionEvent('end', () => setRecognizing(false));
  useSpeechRecognitionEvent('result', (event) => {
    const transcript = event.results[0]?.transcript;
    if (transcript) setAnswer([voiceBase.current, transcript].filter(Boolean).join(' '));
  });
  useSpeechRecognitionEvent('error', (event) => {
    setRecognizing(false);
    if (event.error !== 'aborted') setError(event.message || 'Speech recognition is unavailable. You can type your answer.');
  });

  const recordWarning = useCallback(async () => {
    if (!session || warningCount.current >= maxWarnings) return;
    const incidentId = `${session.interviewId}-${Date.now()}`;
    try {
      const body = isAptitude
        ? { interviewId: session.interviewId, incidentId, answers: Object.entries(answers).map(([questionIndex, value]) => ({ questionIndex: Number(questionIndex), answer: value })) }
        : { interviewId: session.interviewId, incidentId, questionIndex: index, answer };
      const { data } = await api.post('/api/interview/warning', body);
      warningCount.current = data.warningCount;
      setSession((old) => old ? { ...old, warningCount: data.warningCount } : old);
      if (data.terminated) router.replace({ pathname: '/report/[id]', params: { id: session.interviewId, type: isAptitude ? 'aptitude' : 'interview' } });
    } catch { /* the server remains authoritative for warnings */ }
  }, [session, maxWarnings, isAptitude, answers, index, answer]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (appState.current === 'active' && nextState !== 'active') recordWarning();
      appState.current = nextState;
    });
    return () => subscription.remove();
  }, [recordWarning]);

  const saveAptitude = useCallback(async (next: Record<number, string>) => {
    if (!session) return;
    try { await api.post('/api/interview/aptitude/save', { interviewId: session.interviewId, answers: Object.entries(next).map(([questionIndex, value]) => ({ questionIndex: Number(questionIndex), answer: value })) }); }
    catch (err: any) { setError(err?.response?.data?.message || 'Could not save your answer.'); }
  }, [session]);

  const chooseAnswer = (option: string) => {
    const next = { ...answers, [index]: option };
    setAnswers(next);
    void saveAptitude(next);
  };

  async function finishAptitude() {
    if (!session) return;
    setSubmitting(true); setError('');
    try {
      const payload = Object.entries(answers).map(([questionIndex, value]) => ({ questionIndex: Number(questionIndex), answer: value }));
      await api.post('/api/interview/aptitude/finish', { interviewId: session.interviewId, answers: payload });
      router.replace({ pathname: '/report/[id]', params: { id: session.interviewId, type: 'aptitude' } });
    } catch (err: any) { setError(err?.response?.data?.message || 'Could not submit the aptitude test.'); }
    finally { setSubmitting(false); }
  }

  async function finishInterview() {
    if (!session) return;
    setSubmitting(true); setError('');
    try {
      const { data } = await api.post('/api/interview/finish', { interviewId: session.interviewId });
      router.replace({ pathname: '/report/[id]', params: { id: data.interviewId || session.interviewId, type: 'interview' } });
    } catch (err: any) { setError(err?.response?.data?.message || 'Could not finish this interview.'); }
    finally { setSubmitting(false); }
  }

  async function submitAnswer() {
    if (!session) return;
    setSubmitting(true); setError('');
    try {
      const { data } = await api.post('/api/interview/submit-answer', { interviewId: session.interviewId, questionIndex: index, answer: answer.trim(), timeTaken: Math.max(0, (question?.timeLimit || 60) - questionSeconds) });
      setFeedback(data.feedback || 'Answer saved.');
      if (data.isComplete) { await finishInterview(); return; }
      const nextIndex = data.nextQuestionIndex ?? index + 1;
      const refreshed = await api.get<ActiveInterview>(`/api/interview/session/${session.interviewId}`);
      setSession(refreshed.data);
      setIndex(nextIndex);
      setAnswer(refreshed.data.questions[nextIndex]?.answer || '');
      setQuestionSeconds(refreshed.data.questions[nextIndex]?.timeLimit || 60);
    } catch (err: any) { setError(err?.response?.data?.message || 'Could not submit this answer.'); }
    finally { setSubmitting(false); }
  }

  async function toggleSpeech() {
    if (recognizing) { ExpoSpeechRecognitionModule.stop(); return; }
    const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!permission.granted) { setError('Microphone and speech recognition permission are needed for voice answers.'); return; }
    voiceBase.current = answer.trim();
    setError('');
    ExpoSpeechRecognitionModule.start({ lang: 'en-US', interimResults: true, continuous: false });
  }

  useEffect(() => {
    if (!session || submitting || loading || seconds > 0) return;
    if (isAptitude) void finishAptitude();
    else void finishInterview();
  }, [seconds, session, submitting, loading, isAptitude]);

  useEffect(() => {
    if (!isAptitude && questionSeconds <= 0 && question && !submitting) void submitAnswer();
  }, [questionSeconds, isAptitude, question?.question, submitting]);

  const camera = useMemo(() => mode === 'HR' && cameraPermission?.granted, [mode, cameraPermission?.granted]);
  if (sessionLoading) return <Screen><ActivityIndicator color={colors.green} /></Screen>;
  if (!user) return <Redirect href="/login" />;
  if (loading) return <Screen><ActivityIndicator color={colors.green} size="large" /></Screen>;
  if (!session || !question) return <Screen><ErrorText>{error || 'This interview has no active questions.'}</ErrorText><Button title="Return home" secondary onPress={() => router.replace('/home')} /></Screen>;

  return <Screen style={styles.screen}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <View style={styles.header}><View><Text style={styles.mode}>{mode === 'Aptitude' ? 'Aptitude Test' : `${mode} Interview`}</Text><Text style={styles.count}>Question {index + 1} of {session.totalQuestions}</Text></View><View style={styles.timer}><Text style={styles.timerLabel}>TIME LEFT</Text><Text style={styles.timerText}>{formatTime(seconds)}</Text></View></View>
    <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${((index + 1) / session.totalQuestions) * 100}%` }]} /></View>
    <Card style={styles.warning}><Text style={styles.warningText}>Malpractice warnings: {warningCount.current} / {maxWarnings}</Text><Text style={styles.warningHelp}>Keep the assessment open and focused while you answer.</Text></Card>
    {camera ? <View style={styles.camera}><CameraView style={StyleSheet.absoluteFill} facing="front" /></View> : mode === 'HR' ? <Button title={cameraPermission?.granted ? 'Camera enabled' : 'Enable camera for HR practice'} secondary onPress={() => requestCameraPermission()} /> : null}
    <Card style={styles.question}><Text style={styles.questionText}>{question.question}</Text>{isAptitude && question.options?.map((option, optionIndex) => <Pressable key={`${optionIndex}-${option}`} onPress={() => chooseAnswer(String(optionIndex))} style={[styles.option, answers[index] === String(optionIndex) && styles.optionSelected]}><Text style={[styles.optionLetter, answers[index] === String(optionIndex) && styles.selectedText]}>{String.fromCharCode(65 + optionIndex)}</Text><Text style={[styles.optionText, answers[index] === String(optionIndex) && styles.selectedText]}>{option}</Text></Pressable>)}
      {!isAptitude ? <><View style={styles.questionTimer}><Text style={styles.questionTimerLabel}>Question timer</Text><Text style={styles.questionTimerValue}>{formatTime(questionSeconds)}</Text></View><TextInput value={answer} onChangeText={setAnswer} placeholder="Type or speak your answer" placeholderTextColor="#87949f" multiline style={styles.answerInput} /><View style={{ marginTop: 10 }}><Button title={recognizing ? 'Stop voice answer' : 'Speak answer'} secondary onPress={toggleSpeech} /></View></> : null}
    </Card>
    <ErrorText>{error}</ErrorText>
    {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}
    {isAptitude ? <View style={styles.actions}><Button title="Previous" secondary disabled={index === 0} onPress={() => setIndex((value) => Math.max(0, value - 1))} /><Button title={index === session.totalQuestions - 1 ? 'Review and submit' : 'Next'} onPress={() => index === session.totalQuestions - 1 ? finishAptitude() : setIndex((value) => Math.min(session.totalQuestions - 1, value + 1))} loading={submitting} /></View> : <Button title={submitting ? 'Submitting…' : index === session.totalQuestions - 1 ? 'Submit final answer' : 'Submit answer'} onPress={submitAnswer} loading={submitting} disabled={!answer.trim() && questionSeconds > 0} />}
    {isAptitude ? <Text style={styles.answerCount}>{Object.values(answers).filter(Boolean).length} of {session.totalQuestions} answered</Text> : null}
  </ScrollView></Screen>;
}

const styles = StyleSheet.create({ screen: { paddingTop: 8 }, content: { paddingBottom: 40 }, header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }, mode: { color: colors.ink, fontSize: 22, fontWeight: '900' }, count: { color: colors.muted, fontSize: 13, marginTop: 4 }, timer: { borderRadius: 13, backgroundColor: colors.ink, paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center' }, timerLabel: { color: '#b9cbd8', letterSpacing: 1, fontSize: 9, fontWeight: '800' }, timerText: { color: '#fff', fontSize: 18, fontWeight: '900', marginTop: 2 }, progressTrack: { height: 7, borderRadius: 5, backgroundColor: '#dfe9e5', overflow: 'hidden', marginBottom: 13 }, progressFill: { height: 7, backgroundColor: colors.green }, warning: { padding: 12, backgroundColor: '#fff8e6', borderColor: '#f3d795' }, warningText: { color: '#7a5200', fontWeight: '800', fontSize: 13 }, warningHelp: { color: '#856c35', fontSize: 11, marginTop: 3 }, camera: { height: 160, borderRadius: 18, overflow: 'hidden', marginBottom: 14 }, question: { padding: 17 }, questionText: { color: colors.ink, fontSize: 18, lineHeight: 27, fontWeight: '800', marginBottom: 13 }, option: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, borderRadius: 13, borderWidth: 1, borderColor: colors.border, marginTop: 8, padding: 10 }, optionSelected: { borderColor: colors.green, backgroundColor: colors.pale }, optionLetter: { width: 27, height: 27, borderRadius: 14, textAlign: 'center', textAlignVertical: 'center', color: colors.ink, backgroundColor: '#edf2f0', fontWeight: '800' }, optionText: { color: colors.ink, flex: 1, fontSize: 14, lineHeight: 20 }, selectedText: { color: colors.greenDark, fontWeight: '800' }, questionTimer: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }, questionTimerLabel: { color: colors.muted, fontSize: 12 }, questionTimerValue: { color: colors.greenDark, fontSize: 12, fontWeight: '900' }, answerInput: { borderWidth: 1, borderColor: colors.border, borderRadius: 13, minHeight: 135, padding: 13, color: colors.ink, fontSize: 15, textAlignVertical: 'top' }, actions: { flexDirection: 'row', gap: 10 }, feedback: { color: colors.greenDark, fontSize: 13, fontWeight: '700', marginBottom: 12 }, answerCount: { textAlign: 'center', color: colors.muted, fontSize: 12, marginTop: 10 },
});
