import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { api } from '../../api/client';
import { useQueueStore } from '../../store/queue';

interface Props {
  sessionId: string;
  onSessionEnded: () => void;
}

export function ActiveSession({ sessionId, onSessionEnded }: Props) {
  const [elapsed, setElapsed] = useState(0);
  const [loading, setLoading] = useState(false);
  const setActiveEntry = useQueueStore((s) => s.setActiveEntry);

  useEffect(() => {
    const id = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);

  // Dev: auto-end session after 5s so we can screenshot the active state first
  useEffect(() => {
    if (!__DEV__) return;
    const t = setTimeout(() => end(), 15000);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const end = async () => {
    setLoading(true);
    try {
      await api.post(`/session/${sessionId}/end`, {});
      setActiveEntry(null);
      onSessionEnded();
    } finally {
      setLoading(false);
    }
  };

  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const ss = String(elapsed % 60).padStart(2, '0');

  return (
    <View style={styles.container}>
      <Text style={styles.label}>SESSION ACTIVE</Text>
      <Text style={styles.timer}>{mm}:{ss}</Text>
      <Text style={styles.sub}>Enjoy your game!</Text>
      <TouchableOpacity style={styles.button} onPress={end} disabled={loading}>
        {loading ? <ActivityIndicator color="#000" /> : <Text style={styles.buttonText}>Done Playing 🏁</Text>}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#060606', justifyContent: 'center', alignItems: 'center', padding: 32 },
  label: { color: '#10B981', fontSize: 10, letterSpacing: 4, fontWeight: '700', marginBottom: 16 },
  timer: { color: '#fff', fontSize: 72, fontWeight: '700', fontVariant: ['tabular-nums'] },
  sub: { color: '#555', marginTop: 8, marginBottom: 48 },
  button: { backgroundColor: '#10B981', borderRadius: 10, paddingVertical: 16, paddingHorizontal: 40 },
  buttonText: { color: '#000', fontWeight: '700', fontSize: 16 },
});
