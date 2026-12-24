import React from 'react';
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';

export const colors = { ink: '#12263a', muted: '#617183', green: '#00996b', greenDark: '#007b57', pale: '#eaf8f2', border: '#dce6e2', white: '#ffffff', red: '#b42318', blue: '#2867c7', purple: '#7539c6' };

export function Screen({ children, style }: React.PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return <View style={[styles.screen, style]}>{children}</View>;
}

export function Title({ children, subtitle }: React.PropsWithChildren<{ subtitle?: string }>) {
  return <View style={styles.titleBlock}><Text style={styles.title}>{children}</Text>{subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}</View>;
}

export function Button({ title, onPress, disabled, loading, secondary }: { title: string; onPress: () => void; disabled?: boolean; loading?: boolean; secondary?: boolean }) {
  return <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled || loading} style={({ pressed }) => [styles.button, secondary && styles.secondaryButton, (disabled || loading) && styles.disabled, pressed && styles.pressed]}>
    {loading ? <ActivityIndicator color={secondary ? colors.green : '#fff'} /> : <Text style={[styles.buttonText, secondary && styles.secondaryText]}>{title}</Text>}
  </Pressable>;
}

export function Field({ label, multiline, ...props }: TextInputProps & { label: string }) {
  return <View style={styles.fieldWrap}><Text style={styles.label}>{label}</Text><TextInput placeholderTextColor="#87949f" {...props} multiline={multiline} style={[styles.field, multiline && styles.multiline, props.style]} /></View>;
}

export function Card({ children, style }: React.PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function ErrorText({ children }: React.PropsWithChildren) {
  return children ? <Text accessibilityRole="alert" style={styles.error}>{children}</Text> : null;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f4f8f6', paddingHorizontal: 20, paddingTop: 18, paddingBottom: 24 },
  titleBlock: { marginBottom: 22 }, title: { color: colors.ink, fontSize: 28, fontWeight: '800' }, subtitle: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: 7 },
  card: { backgroundColor: colors.white, borderRadius: 20, borderWidth: 1, borderColor: colors.border, padding: 18, marginBottom: 14 },
  button: { minHeight: 52, borderRadius: 15, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 }, secondaryButton: { borderWidth: 1, borderColor: colors.green, backgroundColor: colors.white }, disabled: { opacity: 0.55 }, pressed: { opacity: 0.86 }, buttonText: { color: '#fff', fontWeight: '800', fontSize: 16 }, secondaryText: { color: colors.greenDark },
  fieldWrap: { marginBottom: 14 }, label: { color: colors.ink, fontSize: 13, fontWeight: '700', marginBottom: 7 }, field: { minHeight: 50, borderWidth: 1, borderColor: colors.border, borderRadius: 13, paddingHorizontal: 14, color: colors.ink, backgroundColor: '#fff', fontSize: 15 }, multiline: { minHeight: 105, paddingTop: 12, textAlignVertical: 'top' }, error: { color: colors.red, fontSize: 14, lineHeight: 20, marginVertical: 9 },
});
