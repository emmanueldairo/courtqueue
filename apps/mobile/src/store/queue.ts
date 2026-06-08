import { create } from 'zustand';

interface ActiveQueueEntry {
  courtId: string;
  courtName: string;
  position: number;
  status: string;
  checkinDeadline: string | null;
  sessionId: string | null;
}

interface QueueState {
  activeEntry: ActiveQueueEntry | null;
  setActiveEntry: (entry: ActiveQueueEntry | null) => void;
  setSessionId: (id: string) => void;
}

export const useQueueStore = create<QueueState>((set) => ({
  activeEntry: null,
  setActiveEntry: (entry) => set({ activeEntry: entry }),
  setSessionId: (id) =>
    set((s) => s.activeEntry ? { activeEntry: { ...s.activeEntry, sessionId: id } } : {}),
}));
