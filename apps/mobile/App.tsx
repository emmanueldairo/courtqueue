import React, { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import { useAuthStore } from './src/store/auth';
import { PhoneEntry } from './src/screens/auth/PhoneEntry';
import { OtpVerify } from './src/screens/auth/OtpVerify';
import { CourtList } from './src/screens/courts/CourtList';
import { QrScanner } from './src/screens/queue/QrScanner';
import { QueuePosition } from './src/screens/queue/QueuePosition';
import { CheckIn } from './src/screens/queue/CheckIn';
import { ActiveSession } from './src/screens/session/ActiveSession';
import type { Court } from '../../packages/shared/src/types';

const queryClient = new QueryClient();

type Screen =
  | { name: 'phone' }
  | { name: 'otp'; phone: string }
  | { name: 'courts' }
  | { name: 'scanner'; court: Court }
  | { name: 'position'; court: Court; sessionToken: string }
  | { name: 'checkin'; court: Court; sessionToken: string }
  | { name: 'session'; sessionId: string };

function AppNavigator() {
  const user = useAuthStore((s) => s.user);
  const [screen, setScreen] = useState<Screen>(user ? { name: 'courts' } : { name: 'phone' });

  if (screen.name === 'phone') {
    return <PhoneEntry onOtpSent={(phone) => setScreen({ name: 'otp', phone })} />;
  }
  if (screen.name === 'otp') {
    return <OtpVerify phone={screen.phone} onVerified={() => setScreen({ name: 'courts' })} />;
  }
  if (screen.name === 'courts') {
    return <CourtList onSelect={(court) => setScreen({ name: 'scanner', court })} />;
  }
  if (screen.name === 'scanner') {
    return (
      <QrScanner
        courtId={screen.court.id}
        courtName={screen.court.name}
        onScanned={(token) => setScreen({ name: 'position', court: screen.court, sessionToken: token })}
        onCancel={() => setScreen({ name: 'courts' })}
      />
    );
  }
  if (screen.name === 'position') {
    return (
      <QueuePosition
        courtId={screen.court.id}
        sessionToken={screen.sessionToken}
        onCheckIn={() => setScreen({ name: 'checkin', court: screen.court, sessionToken: screen.sessionToken })}
        onLeave={() => setScreen({ name: 'courts' })}
      />
    );
  }
  if (screen.name === 'checkin') {
    return (
      <CheckIn
        courtId={screen.court.id}
        sessionToken={screen.sessionToken}
        onCheckedIn={(sessionId) => setScreen({ name: 'session', sessionId })}
        onExpired={() => setScreen({ name: 'courts' })}
      />
    );
  }
  if (screen.name === 'session') {
    return <ActiveSession sessionId={screen.sessionId} onSessionEnded={() => setScreen({ name: 'courts' })} />;
  }

  return null;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="light" />
      <AppNavigator />
    </QueryClientProvider>
  );
}
