import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { FocusSession } from '../lib/api/sessions';

export interface TimerState {
  /** Absolute epoch ms when the current segment ends. */
  endsAt: number | null;
  /** Total length of the session in seconds (for the progress ring). */
  total: number;
  /** Remaining seconds when paused (or before starting). */
  remaining: number;
  /** Whether the countdown is currently ticking. */
  running: boolean;
}

const EMPTY_TIMER: TimerState = {
  endsAt: null,
  total: 25 * 60,
  remaining: 25 * 60,
  running: false,
};

interface AppStore {
  selectedTask: any | null;
  setSelectedTask: (task: any | null) => void;
  activeSession: FocusSession | null;
  setActiveSession: (session: FocusSession | null) => void;
  timer: TimerState;
  startTimer: (endsAt: number, total: number) => void;
  setTimerRemaining: (remaining: number) => void;
  pauseTimer: (remaining: number) => void;
  resetTimer: () => void;
  setTimerPreset: (seconds: number) => void;
  clearTimer: () => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  theme: 'dark' | 'light' | 'system';
  setTheme: (theme: 'dark' | 'light' | 'system') => void;
  locale: 'en' | 'pt';
  setLocale: (locale: 'en' | 'pt') => void;
  notificationsEnabled: boolean;
  setNotificationsEnabled: (enabled: boolean) => void;
  defaultDuration: number;
  setDefaultDuration: (seconds: number) => void;
  hasOnboarded: boolean;
  completeOnboarding: () => void;
}

export const useAppStore = create<AppStore>()(
  persist(
    (set) => ({
      selectedTask: null,
      setSelectedTask: (task) => set({ selectedTask: task }),
      activeSession: null,
      setActiveSession: (session) => set({ activeSession: session }),
      timer: EMPTY_TIMER,
      startTimer: (endsAt, total) =>
        set({ timer: { endsAt, total, remaining: total, running: true } }),
      setTimerRemaining: (remaining) =>
        set((state) => ({ timer: { ...state.timer, remaining } })),
      pauseTimer: (remaining) =>
        set((state) => ({
          timer: { ...state.timer, remaining, endsAt: null, running: false },
        })),
      resetTimer: () =>
        set((state) => ({
          timer: {
            ...state.timer,
            running: false,
            endsAt: null,
            remaining: state.timer.total,
          },
        })),
      setTimerPreset: (seconds) =>
        set((state) =>
          state.timer.running
            ? state
            : { timer: { ...state.timer, total: seconds, remaining: seconds } },
        ),
      clearTimer: () => set({ timer: EMPTY_TIMER }),
      sidebarOpen: true,
      setSidebarOpen: (open) => set({ sidebarOpen: open }),
      theme: 'dark',
      setTheme: (theme) => set({ theme }),
      locale: 'en',
      setLocale: (locale) => set({ locale }),
      notificationsEnabled: true,
      setNotificationsEnabled: (notificationsEnabled) => set({ notificationsEnabled }),
      defaultDuration: 25 * 60,
      setDefaultDuration: (defaultDuration) => set({ defaultDuration }),
      hasOnboarded: false,
      completeOnboarding: () => set({ hasOnboarded: true }),
    }),
    {
      name: 'focusflow-app',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        activeSession: state.activeSession,
        timer: state.timer,
        selectedTask: state.selectedTask,
        theme: state.theme,
        locale: state.locale,
        notificationsEnabled: state.notificationsEnabled,
        defaultDuration: state.defaultDuration,
        hasOnboarded: state.hasOnboarded,
      }),
    },
  ),
);
