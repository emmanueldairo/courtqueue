import React from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { Court } from '../../../../../packages/shared/src/types';

interface Props {
  onSelect: (court: Court) => void;
}

export function CourtList({ onSelect }: Props) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['courts'],
    queryFn: () => api.get<Court[]>('/courts'),
  });

  if (isLoading) return <ActivityIndicator style={{ flex: 1 }} color="#00E5A0" />;
  if (error) return (
    <View style={styles.center}>
      <Text style={styles.error}>Failed to load courts</Text>
      <TouchableOpacity onPress={() => refetch()}><Text style={styles.link}>Retry</Text></TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Courts Near You</Text>
      <FlatList
        data={data ?? []}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.card} onPress={() => onSelect(item)}>
            <Text style={styles.name}>{item.name}</Text>
            <Text style={styles.meta}>Max queue: {item.max_queue_size} groups</Text>
            <Text style={styles.cta}>Scan to Join →</Text>
          </TouchableOpacity>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No active courts available</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#060606', padding: 20, paddingTop: 60 },
  heading: { color: '#00E5A0', fontSize: 14, letterSpacing: 4, fontWeight: '700', marginBottom: 20 },
  card: { backgroundColor: '#0d0d0d', borderWidth: 1, borderColor: '#1a1a1a', borderRadius: 10, padding: 16, marginBottom: 12 },
  name: { color: '#fff', fontSize: 16, fontWeight: '600', marginBottom: 4 },
  meta: { color: '#555', fontSize: 12, marginBottom: 8 },
  cta: { color: '#00E5A0', fontSize: 12, fontWeight: '700' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#060606' },
  error: { color: '#EF4444', marginBottom: 12 },
  link: { color: '#00E5A0' },
  empty: { color: '#444', textAlign: 'center', marginTop: 40 },
});
