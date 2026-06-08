import * as Application from 'expo-application';
import * as Device from 'expo-device';
import * as Crypto from 'expo-crypto';

export async function getDeviceFingerprint(): Promise<string> {
  const parts = [
    Application.applicationId ?? 'unknown-app',
    Application.nativeApplicationVersion ?? 'unknown-version',
    Device.modelId ?? Device.modelName ?? 'unknown-model',
    Device.osInternalBuildId ?? Device.osBuildId ?? 'unknown-build',
  ];
  const raw = parts.join('|');
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, raw);
}
