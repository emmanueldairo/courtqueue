import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { api } from '../../api/client';

interface Props {
  courtId: string;
  courtName: string;
  onScanned: (sessionToken: string) => void;
  onCancel: () => void;
}

export function QrScanner({ courtId, courtName, onScanned, onCancel }: Props) {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!__DEV__) return;
    const t = setTimeout(async () => {
      if (!scanning) return;
      setScanning(false);
      try {
        const res = await api.get<{ qr_token: string }>(`/dev/courts/${courtId}/qr-token`);
        const scan = await api.post<{ session_token: string }>(`/courts/${courtId}/scan`, { qr_token: res.qr_token });
        onScanned(scan.session_token);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Dev auto-scan failed');
        setTimeout(() => { setError(''); setScanning(true); }, 2000);
      }
    }, 1500);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!permission?.granted) {
    return (
      <View style={styles.container}>
        <Text style={styles.text}>Camera permission is required to scan QR codes.</Text>
        <TouchableOpacity style={styles.button} onPress={requestPermission}>
          <Text style={styles.buttonText}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const handleBarcode = async ({ data }: { data: string }) => {
    if (!scanning) return;
    setScanning(false);
    try {
      const res = await api.post<{ session_token: string; court_id: string; court_name: string }>(
        `/courts/${courtId}/scan`,
        { qr_token: data }
      );
      onScanned(res.session_token);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Invalid QR code');
      setTimeout(() => { setError(''); setScanning(true); }, 2000);
    }
  };

  const devBypassScan = async () => {
    if (!scanning) return;
    setScanning(false);
    try {
      const res = await api.get<{ qr_token: string }>(`/dev/courts/${courtId}/qr-token`);
      await handleBarcode({ data: res.qr_token });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Dev bypass failed');
      setTimeout(() => { setError(''); setScanning(true); }, 2000);
    }
  };

  return (
    <View style={styles.container}>
      <CameraView style={StyleSheet.absoluteFill} onBarcodeScanned={scanning ? handleBarcode : undefined} barcodeScannerSettings={{ barcodeTypes: ['qr'] }} />
      <View style={styles.overlay}>
        <Text style={styles.courtName}>{courtName}</Text>
        <View style={styles.frame} />
        {error ? <Text style={styles.error}>{error}</Text> : <Text style={styles.hint}>Point camera at court QR code</Text>}
        {!scanning && !error && <ActivityIndicator color="#00E5A0" style={{ marginTop: 16 }} />}
        {__DEV__ && (
          <TouchableOpacity style={styles.devButton} onPress={devBypassScan}>
            <Text style={styles.devButtonText}>Dev: Simulate Scan</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={styles.cancel} onPress={onCancel}>
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' },
  overlay: { position: 'absolute', width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' },
  courtName: { color: '#00E5A0', fontSize: 14, letterSpacing: 3, fontWeight: '700', marginBottom: 32, textAlign: 'center' },
  frame: { width: 240, height: 240, borderWidth: 2, borderColor: '#00E5A0', borderRadius: 12 },
  hint: { color: '#ccc', marginTop: 20, fontSize: 13 },
  error: { color: '#EF4444', marginTop: 20, fontSize: 13, fontWeight: '600' },
  devButton: { position: 'absolute', bottom: 120, backgroundColor: '#00E5A0', borderRadius: 8, paddingHorizontal: 24, paddingVertical: 14 },
  devButtonText: { color: '#000', fontSize: 14, fontWeight: '700' },
  cancel: { position: 'absolute', bottom: 60 },
  cancelText: { color: '#fff', fontSize: 16 },
  text: { color: '#fff', textAlign: 'center', padding: 32, marginBottom: 16 },
  button: { backgroundColor: '#00E5A0', borderRadius: 8, padding: 14, marginHorizontal: 32 },
  buttonText: { color: '#000', fontWeight: '700', textAlign: 'center' },
});
