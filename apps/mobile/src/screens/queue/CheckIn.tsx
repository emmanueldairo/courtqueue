import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { api } from '../../api/client';
import { useQueueStore } from '../../store/queue';

interface Props {
  courtId: string;
  sessionToken: string;
  onCheckedIn: (sessionId: string) => void;
  onExpired: () => void;
}

export function CheckIn({ courtId, sessionToken, onCheckedIn, onExpired }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const setSessionId = useQueueStore((s) => s.setSessionId);

  useEffect(() => {
    if (!__DEV__) return;
    const t = setTimeout(() => checkin(), 1500);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const checkin = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.post<{ session_id: string; court_id: string }>(
        '/queue/checkin',
        { session_token: sessionToken, court_id: courtId }
      );
      setSessionId(res.session_id);
      onCheckedIn(res.session_id);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Check-in failed';
      if (msg.includes('expired') || msg.includes('DEADLINE')) {
        onExpired();
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.icon}>🎾</Text>
      <Text style={styles.title}>You're up!</Text>
      <Text style={styles.subtitle}>Tap below to check in and start your session.</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <TouchableOpacity style={styles.button} onPress={checkin} disabled={loading}>
        {loading ? <ActivityIndicator color="#000" /> : <Text style={styles.buttonText}>I'm Here →</Text>}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#060606', justifyContent: 'center', alignItems: 'center', padding: 32 },
  icon: { fontSize: 64, marginBottom: 24 },
  title: { color: '#00E5A0', fontSize: 32, fontWeight: '700', marginBottom: 12 },
  subtitle: { color: '#888', textAlign: 'center', marginBottom: 40, lineHeight: 22 },
  error: { color: '#EF4444', marginBottom: 16, textAlign: 'center' },
  button: { backgroundColor: '#00E5A0', borderRadius: 10, paddingVertical: 18, paddingHorizontal: 48 },
  buttonText: { color: '#000', fontWeight: '700', fontSize: 18 },
});
