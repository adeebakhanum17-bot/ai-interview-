import { Redirect } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSession } from '@/providers/session';

export default function HomeScreen() {
  const { user, loading } = useSession();
  if (loading) return <View style={styles.loading}><ActivityIndicator color="#00996b" size="large" /></View>;
  return <Redirect href={user ? '/home' : '/login'} />;
}

const styles = StyleSheet.create({
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
