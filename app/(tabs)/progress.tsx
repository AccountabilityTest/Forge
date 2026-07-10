import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';

export default function ProgressScreen() {
  return (
    <ThemedView style={styles.screen}>
      <ThemedText style={styles.title}>Progress</ThemedText>
      <ThemedText style={styles.message}>Your progress history will live here.</ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  title: { fontSize: 30, fontWeight: '800' },
  message: { fontSize: 16, opacity: 0.6, marginTop: 8, textAlign: 'center' },
});
