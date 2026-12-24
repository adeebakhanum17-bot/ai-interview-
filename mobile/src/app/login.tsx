import { Redirect } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Card, ErrorText, Screen, colors } from '@/components/ui';
import { useSession } from '@/providers/session';

export default function LoginScreen() {
  const { user, loading: sessionLoading, signInWithGoogle } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSignIn() {
    setError('');
    setBusy(true);
    try { await signInWithGoogle(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Sign-in could not be completed.'); }
    finally { setBusy(false); }
  }

  if (!sessionLoading && user) return <Redirect href="/home" />;

  return <Screen style={styles.screen}>
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.brandMark}><Text style={styles.robot}>✦</Text></View>
      <Text style={styles.brand}>InterviewIQ.AI</Text>
      <Text style={styles.heading}>Practice for your next interview</Text>
      <Text style={styles.description}>Prepare with aptitude tests, technical interviews, and HR practice. Your progress is saved to your account.</Text>
      <Card style={styles.card}>
        <Text style={styles.cardTitle}>Welcome back</Text>
        <Text style={styles.cardCopy}>Sign in to continue your interview preparation.</Text>
        <ErrorText>{error}</ErrorText>
        <Button title="Continue with Google" onPress={handleSignIn} loading={busy || sessionLoading} />
      </Card>
      <Text style={styles.footer}>Secure sign-in · Your interview history follows your account</Text>
    </ScrollView>
  </Screen>;
}

const styles = StyleSheet.create({
  screen: { paddingTop: 0 }, content: { flexGrow: 1, justifyContent: 'center', maxWidth: 480, width: '100%', alignSelf: 'center', paddingVertical: 35 },
  brandMark: { width: 66, height: 66, borderRadius: 22, backgroundColor: colors.green, justifyContent: 'center', alignItems: 'center', alignSelf: 'center', marginBottom: 12 }, robot: { fontSize: 35, color: '#fff', fontWeight: '800' }, brand: { textAlign: 'center', color: colors.ink, fontSize: 20, fontWeight: '800' },
  heading: { color: colors.ink, fontSize: 31, lineHeight: 38, fontWeight: '900', textAlign: 'center', marginTop: 30 }, description: { color: colors.muted, textAlign: 'center', fontSize: 15, lineHeight: 23, marginTop: 10, marginBottom: 24 },
  card: { padding: 22 }, cardTitle: { color: colors.ink, fontSize: 20, fontWeight: '800' }, cardCopy: { color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: 6, marginBottom: 17 }, footer: { color: colors.muted, fontSize: 12, textAlign: 'center', marginTop: 16 },
});
