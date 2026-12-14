import { NativeEventEmitter, NativeModules } from 'react-native';

export interface InstalledApp {
  packageName: string;
  label: string;
  icon?: string;
}

export interface BlockState {
  active: boolean;
  unlocksUsed: number;
  unlockLimit: number;
  graceRemainingMs: number;
}

export interface SessionEndOptions {
  sessionId: string;
  endsAtMs: number;
  apiUrl: string;
  token: string;
  idempotencyKey: string;
}

export interface SessionEndEvent {
  sessionId: string;
  endedAtMs: number;
}

interface FocusBlockNative {
  startBlocking(
    packages: string[],
    options: { graceSeconds: number; unlockLimit: number },
  ): void;
  stopBlocking(): void;
  scheduleSessionEnd(options: SessionEndOptions): void;
  cancelSessionEnd(): void;
  getScheduledSessionEnd(): Promise<{ sessionId: string | null; endsAtMs: number }>;
  hasBlockedPackages(): Promise<boolean>;
  isAccessibilityServiceEnabled(): Promise<boolean>;
  getBlockState(): Promise<BlockState>;
  openAccessibilitySettings(): void;
  getInstalledApps(): Promise<InstalledApp[]>;
}

export const FocusBlock = NativeModules.FocusBlock as FocusBlockNative | undefined;

const SESSION_END_EVENT = 'FocusFlowSessionEnd';
const emitter = FocusBlock ? new NativeEventEmitter(FocusBlock as any) : null;

/** Fired when the native blocker ends a session from the background. */
export function onSessionEnd(listener: (event: SessionEndEvent) => void): (() => void) | undefined {
  if (!emitter) return undefined;
  const subscription = emitter.addListener(SESSION_END_EVENT, listener);
  return () => subscription.remove();
}

export const GRACE_SECONDS = 30;
export const UNLOCK_LIMIT = 2;
