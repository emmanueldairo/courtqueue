import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { api } from '../../api/client';
import { useAuthStore } from '../../store/auth';
import { getDeviceFingerprint } from '../../utils/deviceFingerprint';

interface Props {
  phone: string;
  onVerified: () => void;
}

export function OtpVerify({ phone, onVerified }: Props) {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const setAuth = useAuthStore((s) => s.setAuth);

  const verify = async (finalCode: string) => {
    setError('');
    setLoading(true);
    try {
      const fingerprint = await getDeviceFingerprint();
      const res = await api.post<{ token: string; user: { id: string; phone_number: string; display_name: string | null; status: string } }>(
        '/auth/verify-otp',
        { phone_number: phone, code: finalCode, device_fingerprint: fingerprint }
      );
      setAuth(res.token, res.user);
      onVerified();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Invalid code');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!__DEV__) return;
    const t = setTimeout(() => verify('000000'), 800);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onChange = (val: string) => {
    setCode(val);
    if (val.length === 6) verify(val);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Enter Code</Text>
      <Text style={styles.subtitle}>Sent to {phone}</Text>
      <TextInput
        style={styles.input}
        placeholder="000000"
        value={code}
        onChangeText={onChange}
        keyboardType="number-pad"
        maxLength={6}
        autoFocus
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {loading && <ActivityIndicator color="#00E5A0" style={{ marginTop: 16 }} />}
      <Text style={styles.hint}>In dev mode, use 000000</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 32, backgroundColor: '#060606' },
  title: { fontSize: 28, color: '#fff', fontWeight: '700', textAlign: 'center', marginBottom: 8 },
  subtitle: { color: '#666', textAlign: 'center', marginBottom: 32 },
  input: { backgroundColor: '#111', color: '#fff', borderRadius: 8, padding: 16, fontSize: 28, textAlign: 'center', letterSpacing: 8, marginBottom: 12, borderWidth: 1, borderColor: '#222' },
  error: { color: '#EF4444', textAlign: 'center' },
  hint: { color: '#333', textAlign: 'center', fontSize: 12, marginTop: 24 },
});
