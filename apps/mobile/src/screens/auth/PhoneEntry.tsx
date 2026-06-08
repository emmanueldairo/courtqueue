import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { api } from '../../api/client';

interface Props {
  onOtpSent: (phone: string) => void;
}

export function PhoneEntry({ onOtpSent }: Props) {
  const DEV_PHONE = '+16135550200';
  const [phone, setPhone] = useState(__DEV__ ? DEV_PHONE : '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!__DEV__) return;
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        await api.post('/auth/send-otp', { phone_number: DEV_PHONE });
        onOtpSent(DEV_PHONE);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Auto-send failed');
      } finally {
        setLoading(false);
      }
    }, 800);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const send = async () => {
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/send-otp', { phone_number: phone });
      onOtpSent(phone);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>🎾 CourtQueue</Text>
      <Text style={styles.subtitle}>Enter your phone number to continue</Text>
      <TextInput
        style={styles.input}
        placeholder="+1 613 555 0123"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        autoFocus
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <TouchableOpacity style={styles.button} onPress={send} disabled={loading || phone.length < 7}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Send Code</Text>}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 32, backgroundColor: '#060606' },
  title: { fontSize: 32, color: '#00E5A0', fontWeight: '700', textAlign: 'center', marginBottom: 8 },
  subtitle: { color: '#666', textAlign: 'center', marginBottom: 32 },
  input: { backgroundColor: '#111', color: '#fff', borderRadius: 8, padding: 16, fontSize: 18, marginBottom: 12, borderWidth: 1, borderColor: '#222' },
  button: { backgroundColor: '#00E5A0', borderRadius: 8, padding: 16, alignItems: 'center', opacity: 1 },
  buttonText: { color: '#000', fontWeight: '700', fontSize: 16 },
  error: { color: '#EF4444', marginBottom: 12, textAlign: 'center' },
});
