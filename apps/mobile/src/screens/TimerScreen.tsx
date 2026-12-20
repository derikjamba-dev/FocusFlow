import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  PermissionsAndroid,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  Vibration,
  View,
} from 'react-native';
import axios from 'axios';
import { useQueryClient } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import AsyncStorage from '@react-native-async-storage/async-storage';
import beepWav from '../../assets/beep.wav';
import type { ActiveSessionConflictResponse, FocusSession } from '../api/sessions';
import { ACTIVE_SESSION_KEY, useCompleteSession, useStartSession, usePauseSession, useResumeSession, useActiveSession, useUpdateSession } from '../hooks/use-sessions';
import { useTasks } from '../hooks/use-tasks';
import { API_BASE_URL } from '../config';
import { useAppStore } from '../store/app-store';
import { useAuthStore } from '../store/auth-store';
import { FocusBlock, GRACE_SECONDS, UNLOCK_LIMIT, onSessionEnd } from '../modules/focusBlock';
import type { BlockState } from '../modules/focusBlock';
import { getBlocklist } from '../storage/blocklist';
import { grantAccessibilityConsent, hasAccessibilityConsent } from '../storage/consent';
import { AccessibilityConsentModal } from '../components/AccessibilityConsentModal';
import { COLORS } from '../theme';

const BASE_PRESETS = [
  { label: '25m', seconds: 25 * 60 },
  { label: '50m', seconds: 50 * 60 },
  { label: '90m', seconds: 90 * 60 },
  { label: 'Custom', seconds: null as number | null },
];

const RADIUS = 130 / 2 - 3.5;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const NOTIFICATION_PERMISSION_KEY = 'focusflow:notification-permission-asked';

function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Android 13+ needs an explicit runtime grant before the timer notification shows. */
async function ensureNotificationPermission(): Promise<void> {
  if (Platform.OS !== 'android' || Number(Platform.Version) < 33) {
    return;
  }
  try {
    const granted = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
    );
    if (granted) return;

    const asked = await AsyncStorage.getItem(NOTIFICATION_PERMISSION_KEY);
    if (asked === '1') {
      // Don't nag every session start; the user can grant it from system settings.
      return;
    }

    await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    await AsyncStorage.setItem(NOTIFICATION_PERMISSION_KEY, '1');
  } catch {
    // The foreground service still runs; only the notification is hidden.
  }
}

/** Reads the session returned by the API when a 409 blocks a new session. */
function getConflictingSession(err: unknown): FocusSession | null {
  if (!axios.isAxiosError(err) || err.response?.status !== 409) {
    return null;
  }

  const data = err.response?.data as Partial<ActiveSessionConflictResponse> | undefined;
  return data?.details?.code === 'ACTIVE_SESSION_EXISTS'
    ? data.details.session
    : null;
}

export default function TimerScreen({ navigation }: any) {
  const [modeIdx, setModeIdx] = useState(0);
  const [customMinutes, setCustomMinutes] = useState('');
  const [remaining, setRemaining] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [accessibilityEnabled, setAccessibilityEnabled] = useState(false);
  const [blockState, setBlockState] = useState<BlockState | null>(null);
  const [note, setNote] = useState('');
  const [taskPickerOpen, setTaskPickerOpen] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);

  const activeSession = useAppStore((s) => s.activeSession);
  const selectedTask = useAppStore((s) => s.selectedTask);
  const setSelectedTask = useAppStore((s) => s.setSelectedTask);
  const startSession = useStartSession();
  const pauseSession = usePauseSession();
  const resumeSession = useResumeSession();
  const completeSession = useCompleteSession();
  const updateSession = useUpdateSession();
  const activeSessionQuery = useActiveSession();
  const tasksQuery = useTasks({ status: 'ACTIVE', limit: 50 });

  const queryClient = useQueryClient();
  const endAtRef = useRef<number>(0);
  const playerRef = useRef<any>(null);
  const restoredRef = useRef(false);
  const finishingRef = useRef(false);
  const nativeFinishScheduledRef = useRef(false);
  const nativeEndedRef = useRef(false);

  const noteRef = useRef('');
  noteRef.current = note;

  useEffect(() => {
    setNote(activeSession?.note ?? '');
  }, [activeSession?.id, activeSession?.note]);

  const saveNote = useCallback(() => {
    const session = useAppStore.getState().activeSession;
    if (!session) return;
    const current = session.note ?? '';
    const next = noteRef.current.trim();
    if (next === current) return;
    updateSession.mutate({ id: session.id, note: next ? next : null });
  }, [updateSession]);

  const acceptConsent = async () => {
    await grantAccessibilityConsent();
    setConsentOpen(false);
    FocusBlock?.openAccessibilitySettings();
  };

  const openAccessibility = async () => {
    if (await hasAccessibilityConsent()) {
      FocusBlock?.openAccessibilitySettings();
      return;
    }
    setConsentOpen(true);
  };

  const selected = BASE_PRESETS[modeIdx];
  const total =
    selected.seconds ?? (Number(customMinutes) > 0 ? Number(customMinutes) * 60 : 25 * 60);

  const refreshBlockState = useCallback(async () => {
    if (!FocusBlock) {
      return;
    }
    try {
      const [a11y, state] = await Promise.all([
        FocusBlock.isAccessibilityServiceEnabled(),
        FocusBlock.getBlockState(),
      ]);
      setAccessibilityEnabled(a11y);
      setBlockState(state);
    } catch {
      // no-op
    }
  }, []);

  const ensurePlayer = useCallback(async () => {
    if (playerRef.current) {
      return playerRef.current;
    }
    try {
      await setAudioModeAsync({ playsInSilentMode: true });
      const player = createAudioPlayer(beepWav);
      playerRef.current = player;
      return player;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    ensurePlayer();
    return () => {
      try {
        playerRef.current?.release();
        playerRef.current = null;
      } catch {
        // no-op
      }
    };
  }, [ensurePlayer]);

  useEffect(() => {
    refreshBlockState();
    const interval = setInterval(refreshBlockState, 5000);
    return () => clearInterval(interval);
  }, [refreshBlockState]);

  const stopBlocking = useCallback(() => {
    FocusBlock?.stopBlocking();
    refreshBlockState();
  }, [refreshBlockState]);

  const cancelNativeFinish = useCallback(() => {
    nativeFinishScheduledRef.current = false;
    // When the native timer already ended, its service owns the alarm and
    // cleanup. Stopping it here would cut the alarm short.
    if (nativeEndedRef.current) {
      nativeEndedRef.current = false;
      return;
    }
    FocusBlock?.cancelSessionEnd();
  }, []);

  const scheduleNativeFinish = useCallback((session: { id: string }, endsAtMs: number) => {
    const token = useAuthStore.getState().token;
    if (!FocusBlock || !token) return;
    FocusBlock.scheduleSessionEnd({
      sessionId: session.id,
      endsAtMs,
      apiUrl: API_BASE_URL,
      token,
      idempotencyKey: `${Date.now()}-${Math.random().toString(36).slice(2)}-mobile-end`,
    });
    nativeFinishScheduledRef.current = true;
  }, []);

  const finishActiveSession = useCallback(
    async (id: string, completed: boolean, note?: string) => {
      if (finishingRef.current) return;
      finishingRef.current = true;
      cancelNativeFinish();
      try {
        await completeSession.mutateAsync({
          id,
          completed,
          note: note?.trim() ? note.trim() : undefined,
        });
      } catch (err) {
        // The native service may already have completed the session while the
        // JS thread was suspended; clear the stale local session in that case.
        const detail = axios.isAxiosError(err)
          ? String(err.response?.data?.error ?? '')
          : '';
        if (/already completed/i.test(detail)) {
          useAppStore.getState().setActiveSession(null);
          queryClient.setQueryData(ACTIVE_SESSION_KEY, null);
          queryClient.invalidateQueries({ queryKey: ['sessions'] });
          queryClient.invalidateQueries({ queryKey: ['stats'] });
        }
      } finally {
        finishingRef.current = false;
      }
    },
    [cancelNativeFinish, completeSession, queryClient],
  );

  useEffect(() => {
    const unsubscribe = onSessionEnd((event) => {
      if (activeSession?.id !== event.sessionId) return;
      nativeEndedRef.current = true;
      nativeFinishScheduledRef.current = false;
      endAtRef.current = Math.min(endAtRef.current || event.endedAtMs, event.endedAtMs);
      setRemaining(0);
      setRunning(false);
      stopBlocking();
      void finishActiveSession(event.sessionId, true, noteRef.current);
    });
    return () => unsubscribe?.();
  }, [activeSession?.id, finishActiveSession, stopBlocking]);

  // If the app was killed while a session was running, resume the countdown
  // when the native timer is still scheduled. Without a native timer the
  // session is paused so idle time is not recorded as focus time.
  useEffect(() => {
    if (restoredRef.current || !activeSessionQuery.isSuccess) {
      return;
    }
    restoredRef.current = true;
    const session = activeSessionQuery.data;
    if (!session || session.pausedAt) {
      return;
    }

    const restore = async () => {
      let scheduled: { sessionId: string | null; endsAtMs: number } | null = null;
      try {
        scheduled = (await FocusBlock?.getScheduledSessionEnd()) ?? null;
      } catch {
        scheduled = null;
      }

      if (scheduled?.sessionId === session.id && scheduled.endsAtMs > 0) {
        const left = Math.round((scheduled.endsAtMs - Date.now()) / 1000);
        if (left > 0) {
          endAtRef.current = scheduled.endsAtMs;
          nativeFinishScheduledRef.current = true;
          // Make sure the native service is alive after a process restart.
          scheduleNativeFinish(session, scheduled.endsAtMs);
          setRemaining(left);
          setRunning(true);
          return;
        }
        // The end moment passed while the app was closed.
        nativeFinishScheduledRef.current = false;
        setRemaining(0);
        setRunning(false);
        await finishActiveSession(session.id, true, session.note ?? '');
        return;
      }

      pauseSession.mutate(session.id);
    };

    void restore();
  }, [
    activeSessionQuery.isSuccess,
    activeSessionQuery.data,
    pauseSession,
    finishActiveSession,
    scheduleNativeFinish,
  ]);

  const playAlarm = useCallback(async () => {
    try {
      const player = await ensurePlayer();
      if (player) {
        player.seekTo(0);
        player.play();
      }
    } catch {
      // sound unavailable
    }
    Vibration.vibrate(800);
  }, [ensurePlayer]);

  useEffect(() => {
    if (!running) {
      return;
    }
    const interval = setInterval(() => {
      const left = Math.max(0, Math.round((endAtRef.current - Date.now()) / 1000));
      setRemaining(left);
      if (left <= 0) {
        clearInterval(interval);
        setRunning(false);
        stopBlocking();
        if (!nativeFinishScheduledRef.current) {
          playAlarm();
        }
        if (activeSession) {
          void finishActiveSession(activeSession.id, true, noteRef.current);
        }
      }
    }, 250);
    return () => clearInterval(interval);
  }, [running, activeSession, finishActiveSession, stopBlocking, playAlarm]);

  const handleStop = useCallback(() => {
    setRunning(false);
    stopBlocking();
    if (activeSession) {
      void finishActiveSession(activeSession.id, false, noteRef.current);
    }
    setRemaining(total);
  }, [activeSession, finishActiveSession, stopBlocking, total]);

  const startBlocking = useCallback(async () => {
    const blocked = await getBlocklist();
    if (blocked.length > 0 && FocusBlock) {
      if (accessibilityEnabled) {
        FocusBlock.startBlocking(
          blocked.map((a) => a.packageName),
          { graceSeconds: GRACE_SECONDS, unlockLimit: UNLOCK_LIMIT },
        );
      } else {
        setAccessibilityEnabled(false);
        Alert.alert(
          'Acessibilidade desativada',
          'Ativa o serviço de acessibilidade para bloquear apps durante o modo foco.',
        );
      }
    }
  }, [accessibilityEnabled]);

  const handleToggle = useCallback(async () => {
    // Pause: stop the countdown locally AND on the server so paused time is
    // not recorded as focus time.
    if (running) {
      const left = Math.max(0, Math.round((endAtRef.current - Date.now()) / 1000));
      setRunning(false);
      stopBlocking();
      cancelNativeFinish();
      setRemaining(left);
      if (activeSession) {
        try {
          await pauseSession.mutateAsync(activeSession.id);
        } catch {
          Alert.alert('Erro', 'Não foi possível pausar a sessão.');
        }
      }
      return;
    }

    try {
      let session = activeSession;
      if (!activeSession) {
        try {
          session = await startSession.mutateAsync(selectedTask?.id);
        } catch (err) {
          const conflictSession = getConflictingSession(err);
          if (conflictSession) {
            let adopted = conflictSession;

            // A paused session cannot simply be resumed locally: the server
            // must stop counting the paused interval first.
            if (adopted.pausedAt) {
              try {
                adopted = await resumeSession.mutateAsync(adopted.id);
              } catch {
                Alert.alert('Erro', 'Não foi possível retomar a sessão ativa.');
                return;
              }
            }

            const left = Math.max(0, Math.round(total - adopted.duration));

            useAppStore.getState().setActiveSession(adopted);
            queryClient.setQueryData(ACTIVE_SESSION_KEY, adopted);

            if (left <= 0) {
              setRemaining(0);
              setRunning(false);
              void finishActiveSession(adopted.id, true, noteRef.current);
              return;
            }

            cancelNativeFinish();
            const endsAtMs = Date.now() + left * 1000;
            endAtRef.current = endsAtMs;

            await startBlocking();
            scheduleNativeFinish(adopted, endsAtMs);
            void ensureNotificationPermission();
            setRemaining(left);
            setRunning(true);
            refreshBlockState();
            return;
          }

          const detail = axios.isAxiosError(err)
            ? (err.response?.data?.error as string | undefined) ||
              (err.response?.data?.message as string | undefined) ||
              err.message
            : 'Não foi possível iniciar a sessão de foco.';
          Alert.alert('Não foi possível iniciar a sessão', detail);
          return;
        }
      } else if (activeSession.pausedAt) {
        try {
          session = await resumeSession.mutateAsync(activeSession.id);
        } catch {
          Alert.alert('Erro', 'Não foi possível retomar a sessão.');
          return;
        }
      }

      await startBlocking();

      const remainingSeconds = remaining > 0 ? remaining : total;
      endAtRef.current = Date.now() + remainingSeconds * 1000;
      if (session) {
        scheduleNativeFinish(session, endAtRef.current);
      }
      void ensureNotificationPermission();
      setRemaining(remainingSeconds);
      setRunning(true);
      refreshBlockState();
    } catch {
      Alert.alert('Erro', 'Não foi possível iniciar a sessão de foco.');
    }
  }, [
    running,
    activeSession,
    selectedTask,
    startSession,
    pauseSession,
    resumeSession,
    remaining,
    total,
    stopBlocking,
    cancelNativeFinish,
    scheduleNativeFinish,
    finishActiveSession,
    startBlocking,
    refreshBlockState,
    queryClient,
  ]);

  const selectPreset = (idx: number) => {
    if (running || activeSession) {
      return;
    }
    setModeIdx(idx);
    if (BASE_PRESETS[idx].seconds != null) {
      setRemaining(BASE_PRESETS[idx].seconds);
    } else {
      setCustomOpen(true);
      setRemaining(Number(customMinutes) > 0 ? Number(customMinutes) * 60 : 25 * 60);
    }
  };

  const applyCustom = () => {
    const mins = Number(customMinutes);
    if (mins > 0 && mins <= 999) {
      setRemaining(mins * 60);
    }
    setCustomOpen(false);
  };

  const done = remaining === 0 && !running;
  const ringColor = done ? COLORS.amber : running ? COLORS.accent : COLORS.purple;
  const progressOffset = CIRCUMFERENCE * (1 - remaining / total);
  const statusLabel = done
    ? 'Done'
    : running
      ? 'Focusing'
      : activeSession
        ? 'Paused'
        : 'Ready';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.presets}>
          {BASE_PRESETS.map((p, idx) => (
            <Pressable
              key={p.label}
              style={[styles.presetChip, idx === modeIdx && styles.presetChipActive]}
              onPress={() => selectPreset(idx)}
            >
              <Text style={[styles.presetText, idx === modeIdx && styles.presetTextActive]}>
                {p.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {done && (
          <Text style={styles.timesUp}>Time’s up!</Text>
        )}

        <Pressable
          style={[styles.metaBtn, (running || activeSession != null) && styles.metaBtnDisabled]}
          onPress={() => setTaskPickerOpen(true)}
          disabled={running || activeSession != null}
        >
          <Text style={styles.metaLabel}>Task</Text>
          <Text style={styles.metaValue} numberOfLines={1}>
            {selectedTask?.title ?? activeSession?.task?.title ?? 'No task'}
          </Text>
        </Pressable>

        <View style={styles.ringWrap}>
          <Svg width={130} height={130}>
            <Circle
              cx={65}
              cy={65}
              r={RADIUS}
              stroke={COLORS.border}
              strokeWidth={7}
              fill="none"
            />
            <Circle
              cx={65}
              cy={65}
              r={RADIUS}
              stroke={ringColor}
              strokeWidth={7}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={progressOffset}
              transform="rotate(-90 65 65)"
            />
          </Svg>
          <View style={styles.ringCenter}>
            <Text style={styles.time}>{formatTime(remaining)}</Text>
            <Text style={styles.status}>{statusLabel}</Text>
          </View>
        </View>

        <View style={styles.controls}>
          <Pressable style={styles.roundBtn} onPress={() => selectPreset(modeIdx)}>
            <Text style={styles.roundBtnText}>↺</Text>
          </Pressable>
          <Pressable style={[styles.playBtn, running && styles.playBtnPause]} onPress={handleToggle}>
            <Text style={styles.playText}>{running ? '❚❚' : '▶'}</Text>
          </Pressable>
          {activeSession != null && (
            <Pressable style={[styles.roundBtn, styles.stopBtn]} onPress={handleStop}>
              <Text style={styles.stopText}>■</Text>
            </Pressable>
          )}
        </View>

        {activeSession != null && (
          <TextInput
            style={styles.noteInput}
            value={note}
            onChangeText={setNote}
            onBlur={saveNote}
            placeholder="Session note (optional)"
            placeholderTextColor={COLORS.muted}
            multiline
            maxLength={2000}
          />
        )}

        {!accessibilityEnabled && (
          <Pressable style={styles.warn} onPress={openAccessibility}>
            <Text style={styles.warnText}>
              ⚠ Ativa o serviço de acessibilidade para bloquear apps durante o foco
            </Text>
          </Pressable>
        )}

        {blockState?.active && (
          <View style={styles.infoCard}>
            <Text style={styles.infoText}>
              Desbloqueios usados: {blockState.unlocksUsed}/{blockState.unlockLimit}
            </Text>
            <Text style={styles.infoText}>
              App bloqueada durante o foco. Podes desbloquear temporariamente por{' '}
              {GRACE_SECONDS}s (máx {UNLOCK_LIMIT} por sessão).
            </Text>
          </View>
        )}

        <View style={styles.links}>
          <Pressable style={styles.link} onPress={() => navigation.navigate('Blocklist')}>
            <Text style={styles.linkText}>Apps bloqueadas →</Text>
          </Pressable>
        </View>
      </ScrollView>

      <Modal
        visible={customOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCustomOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Custom minutes</Text>
            <TextInput
              style={styles.customInput}
              value={customMinutes}
              onChangeText={setCustomMinutes}
              keyboardType="number-pad"
              autoFocus
              placeholder="25"
              placeholderTextColor={COLORS.muted}
            />
            <Text style={styles.modalHint}>Minutes (1-999)</Text>
            <View style={styles.modalActions}>
              <Pressable style={styles.modalBtn} onPress={() => setCustomOpen(false)}>
                <Text style={styles.modalBtnText}>Cancel</Text>
              </Pressable>
              <Pressable style={[styles.modalBtn, styles.modalBtnPrimary]} onPress={applyCustom}>
                <Text style={styles.modalBtnPrimaryText}>Apply</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={taskPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setTaskPickerOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Choose a task</Text>
            <ScrollView style={styles.taskList}>
              <Pressable
                style={styles.taskOption}
                onPress={() => {
                  setSelectedTask(null);
                  setTaskPickerOpen(false);
                }}
              >
                <Text style={styles.taskOptionText}>No task</Text>
              </Pressable>
              {(tasksQuery.data?.data ?? []).map((task) => (
                <Pressable
                  key={task.id}
                  style={styles.taskOption}
                  onPress={() => {
                    setSelectedTask(task);
                    setTaskPickerOpen(false);
                  }}
                >
                  <Text style={styles.taskOptionText} numberOfLines={1}>
                    {task.title}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            <View style={styles.modalActions}>
              <Pressable
                style={styles.modalBtn}
                onPress={() => setTaskPickerOpen(false)}
              >
                <Text style={styles.modalBtnText}>Close</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <AccessibilityConsentModal
        visible={consentOpen}
        onCancel={() => setConsentOpen(false)}
        onAccept={acceptConsent}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  container: { flexGrow: 1, padding: 24, alignItems: 'center', gap: 22 },
  presets: { flexDirection: 'row', gap: 8 },
  metaBtn: {
    width: '100%',
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  metaBtnDisabled: { opacity: 0.6 },
  metaLabel: { color: COLORS.muted, fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.4 },
  metaValue: { color: COLORS.text, fontSize: 13, marginTop: 2 },
  noteInput: {
    width: '100%',
    minHeight: 54,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    color: COLORS.text,
    fontSize: 13,
    textAlignVertical: 'top',
  },
  presetChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: 'transparent',
  },
  presetChipActive: {
    backgroundColor: 'rgba(110, 231, 183, 0.1)',
    borderColor: 'rgba(110, 231, 183, 0.3)',
  },
  presetText: { color: COLORS.muted, fontSize: 13, fontWeight: '500' },
  presetTextActive: { color: COLORS.accent },
  timesUp: { color: COLORS.accent, fontSize: 12, fontWeight: '600' },
  ringWrap: {
    width: 130,
    height: 130,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  time: {
    color: COLORS.text,
    fontSize: 24,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  status: { color: COLORS.muted, fontSize: 10, marginTop: 2 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  roundBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundBtnText: { color: COLORS.text, fontSize: 16 },
  playBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBtnPause: { backgroundColor: COLORS.amber },
  playText: { color: COLORS.bg, fontSize: 18, fontWeight: '700' },
  stopBtn: {
    backgroundColor: 'rgba(248, 113, 113, 0.1)',
    borderColor: 'rgba(248, 113, 113, 0.2)',
  },
  stopText: { color: COLORS.red, fontSize: 14 },
  warn: {
    width: '100%',
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    borderRadius: 12,
    padding: 14,
  },
  warnText: { color: COLORS.amber, fontSize: 13, textAlign: 'center' },
  infoCard: {
    width: '100%',
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 14,
    gap: 6,
  },
  infoText: { color: COLORS.muted, fontSize: 13 },
  links: { width: '100%', alignItems: 'center' },
  link: { padding: 8 },
  linkText: { color: COLORS.purple, fontSize: 14, fontWeight: '600' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 350,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 20,
  },
  modalTitle: { color: COLORS.text, fontSize: 16, fontWeight: '600' },
  customInput: {
    marginTop: 16,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    padding: 10,
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  modalHint: { color: COLORS.muted, fontSize: 12, marginTop: 6, textAlign: 'center' },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  taskList: { maxHeight: 260, marginTop: 12 },
  taskOption: {
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  taskOptionText: { color: COLORS.text, fontSize: 14 },
  modalBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modalBtnText: { color: COLORS.text, fontSize: 13, fontWeight: '600' },
  modalBtnPrimary: { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  modalBtnPrimaryText: { color: COLORS.bg, fontSize: 13, fontWeight: '700' },
});