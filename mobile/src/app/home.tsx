import { Redirect, router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Screen, Title, colors } from '@/components/ui';
import { useSession } from '@/providers/session';

export default function HomeScreen() {
  const { user, loading, signOut } = useSession();
  if (!loading && !user) return <Redirect href="/login" />;

  return <Screen>
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.top}><View><Text style={styles.brand}>InterviewIQ.AI</Text><Text style={styles.welcome}>Hi {user?.name?.split(' ')[0] || 'there'}, ready to practice?</Text></View><Text style={styles.avatar}>{user?.name?.slice(0, 1)?.toUpperCase() || 'I'}</Text></View>
      <Card style={styles.balance}><Text style={styles.small}>CREDIT BALANCE</Text><View style={styles.balanceRow}><Text style={styles.credits}>{user?.credits ?? '—'}</Text><Text style={styles.creditLabel}>credits</Text></View><Text style={styles.note}>50 credits per started interview</Text></Card>
      <Title subtitle="Choose how you want to prepare today.">Your preparation</Title>
      <Card style={styles.actionCard}><View style={styles.actionIcon}><Text style={styles.icon}>▦</Text></View><View style={styles.actionText}><Text style={styles.actionTitle}>Interview Setup</Text><Text style={styles.actionCopy}>Start an independent aptitude, technical, or HR attempt.</Text></View><Button title="Open setup" onPress={() => router.push('/interview-setup')} /></Card>
      <Card style={styles.actionCard}><View style={[styles.actionIcon, styles.blueIcon]}><Text style={styles.icon}>↗</Text></View><View style={styles.actionText}><Text style={styles.actionTitle}>Your Interview Journey</Text><Text style={styles.actionCopy}>Complete Aptitude, then unlock Technical and HR.</Text></View><Button title="Open journey" onPress={() => router.push('/journey')} /></Card>
      <Card style={styles.actionCard}><View style={[styles.actionIcon, styles.purpleIcon]}><Text style={styles.icon}>◷</Text></View><View style={styles.actionText}><Text style={styles.actionTitle}>Interview History</Text><Text style={styles.actionCopy}>Review your completed attempts and previous results.</Text></View><Button title="View history" secondary onPress={() => router.push('/history')} /></Card>
      <Button title="Sign out" secondary onPress={signOut} />
    </ScrollView>
  </Screen>;
}

const styles = StyleSheet.create({
  content: { paddingBottom: 30 }, top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }, brand: { fontSize: 15, color: colors.greenDark, fontWeight: '800' }, welcome: { color: colors.ink, fontSize: 22, fontWeight: '800', marginTop: 4 }, avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#d9f5e9', textAlign: 'center', textAlignVertical: 'center', color: colors.greenDark, fontSize: 18, fontWeight: '800' },
  balance: { backgroundColor: '#e8f8f1', borderColor: '#b9ead7' }, small: { color: colors.greenDark, fontSize: 11, letterSpacing: 1.4, fontWeight: '800' }, balanceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 5 }, credits: { color: colors.ink, fontSize: 32, fontWeight: '900' }, creditLabel: { color: colors.muted, fontSize: 15 }, note: { color: colors.muted, fontSize: 13, marginTop: 2 },
  actionCard: { padding: 15 }, actionIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#ddf7eb', justifyContent: 'center', alignItems: 'center', marginBottom: 10 }, blueIcon: { backgroundColor: '#e7f0ff' }, purpleIcon: { backgroundColor: '#f0e8ff' }, icon: { color: colors.greenDark, fontSize: 24, fontWeight: '800' }, actionText: { marginBottom: 13 }, actionTitle: { color: colors.ink, fontSize: 17, fontWeight: '800' }, actionCopy: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 5 },
});
