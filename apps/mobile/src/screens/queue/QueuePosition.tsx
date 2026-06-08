import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import { useQueueStore } from '../../store/queue';

interface Props {
  courtId: string;
  sessionToken: string;
  onCheckIn: () => void;
  onLeave: () => void;
}

export function QueuePosition({ courtId, sessionToken, onCheckIn, onLeave }: Props) {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [joinError, setJoinError] = useState('');
  const setActiveEntry = useQueueStore((s) => s.setActiveEntry);

  // Join the queue on mount (scan gave us the session_token, now join)
  useEffect(() => {
    api.post('/queue/join', { court_id: courtId, party_size: 1, session_token: sessionToken })
      .catch((e: unknown) => {
        const msg = e instanceof Error ? e.message : 'Failed to join queue';
        if (!msg.includes('ALREADY_IN_QUEUE')) setJoinError(msg);
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['queue-position', courtId],
    queryFn: () => api.get<{
      position: number;
      queue_length: number;
      estimated_wait_minutes: number;
      status: string;
      checkin_deadline: string | null;
    }>(`/queue/${courtId}/position`),
    refetchInterval: 10_000,
  });

  // Dev auto-advance: navigate to check-in as soon as notified
  useEffect(() => {
    if (!__DEV__ || data?.status !== 'notified') return;
    const t = setTimeout(() => onCheckIn(), 1500);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.status]);

  // Countdown timer for check-in window
  useEffect(() => {
    if (data?.status !== 'notified' || !data.checkin_deadline) {
      setSecondsLeft(null);
      return;
    }
    const tick = () => {
      const left = Math.max(0, Math.floor((new Date(data.checkin_deadline!).getTime() - Date.now()) / 1000));
      setSecondsLeft(left);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [data?.status, data?.checkin_deadline]);

  const leave = async () => {
    await api.delete('/queue/leave', { court_id: courtId });
    setActiveEntry(null);
    onLeave();
  };

  if (isLoading) return <ActivityIndicator style={{ flex: 1 }} color="#00E5A0" />;

  const isNotified = data?.status === 'notified';

  return (
    <View style={styles.container}>
      {joinError ? <Text style={{ color: '#EF4444', fontSize: 12, marginBottom: 8 }}>{joinError}</Text> : null}
      <Text style={styles.label}>YOUR POSITION</Text>
      <Text style={styles.position}>{data?.position ?? '–'}</Text>
      <Text style={styles.meta}>of {data?.queue_length} in queue</Text>
      <Text style={styles.wait}>~{data?.estimated_wait_minutes ?? 0} min wait</Text>

      {isNotified && (
        <View style={styles.notifyBox}>
          <Text style={styles.notifyTitle}>⚡ It's your turn!</Text>
          {secondsLeft !== null && (
            <Text style={styles.countdown}>
              {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')} remaining
            </Text>
          )}
          <TouchableOpacity style={styles.checkinBtn} onPress={onCheckIn}>
            <Text style={styles.checkinText}>I'm Here →</Text>
          </TouchableOpacity>
        </View>
      )}

      {!isNotified && (
        <TouchableOpacity style={styles.leaveBtn} onPress={leave}>
          <Text style={styles.leaveText}>Leave Queue</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#060606', justifyContent: 'center', alignItems: 'center', padding: 32 },
  label: { color: '#555', fontSize: 10, letterSpacing: 4, fontWeight: '700', marginBottom: 12 },
  position: { color: '#00E5A0', fontSize: 96, fontWeight: '700', lineHeight: 100 },
  meta: { color: '#555', fontSize: 14, marginBottom: 8 },
  wait: { color: '#888', fontSize: 13, marginBottom: 40 },
  notifyBox: { backgroundColor: '#00E5A015', borderWidth: 1, borderColor: '#00E5A0', borderRadius: 12, padding: 24, alignItems: 'center', width: '100%', marginBottom: 24 },
  notifyTitle: { color: '#00E5A0', fontSize: 18, fontWeight: '700', marginBottom: 8 },
  countdown: { color: '#fff', fontSize: 32, fontWeight: '700', marginBottom: 20 },
  checkinBtn: { backgroundColor: '#00E5A0', borderRadius: 8, paddingVertical: 14, paddingHorizontal: 32 },
  checkinText: { color: '#000', fontWeight: '700', fontSize: 16 },
  leaveBtn: { borderWidth: 1, borderColor: '#333', borderRadius: 8, paddingVertical: 12, paddingHorizontal: 24 },
  leaveText: { color: '#555', fontSize: 14 },
});
