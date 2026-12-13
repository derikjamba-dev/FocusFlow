import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { authApi } from '../api/auth';
import { authErrorMessage } from '../lib/auth-errors';
import { useAuthStore } from '../store/auth-store';
import { signOut } from '../lib/sign-out';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { TextField } from '../components/ui/TextField';
import { COLORS } from '../theme';

export default function ProfileScreen() {
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const setAuth = useAuthStore((state) => state.setAuth);

  const [name, setName] = useState(user?.name ?? '');
  const [nameError, setNameError] = useState<string | null>(null);
  const [nameSuccess, setNameSuccess] = useState<string | null>(null);
  const [nameLoading, setNameLoading] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordLoading, setPasswordLoading] = useState(false);

  // Keep the screen in sync when the account was changed elsewhere.
  useEffect(() => {
    let active = true;
    void authApi
      .me()
      .then((freshUser) => {
        if (active) setUser(freshUser);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [setUser]);

  useEffect(() => {
    setName(user?.name ?? '');
  }, [user?.id, user?.name]);

  const saveName = async () => {
    setNameError(null);
    setNameSuccess(null);

    if (!name.trim()) {
      setNameError('Name is required.');
      return;
    }

    setNameLoading(true);
    try {
      const updated = await authApi.updateProfile({ name: name.trim() });
      setUser(updated);
      setNameSuccess('Name updated.');
    } catch (error) {
      setNameError(authErrorMessage(error, 'Could not update your name'));
    } finally {
      setNameLoading(false);
    }
  };

  const changePassword = async () => {
    setPasswordError(null);
    setPasswordSuccess(null);

    if (newPassword.length < 8) {
      setPasswordError('Password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match.');
      return;
    }

    setPasswordLoading(true);
    try {
      const result = await authApi.changePassword({
        currentPassword,
        newPassword,
      });
      setAuth(result);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess('Password updated. Other devices were signed out.');
    } catch (error) {
      setPasswordError(authErrorMessage(error, 'Could not change the password'));
    } finally {
      setPasswordLoading(false);
    }
  };

  const confirmSignOut = () => {
    Alert.alert('Sign out', 'You will need to sign in again on this device.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: signOut },
    ]);
  };

  const displayName = user?.name?.trim() || user?.email?.split('@')[0] || 'Account';
  const initial = displayName.slice(0, 1).toUpperCase();
  const memberSince = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '—';

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.identity}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initial}</Text>
            </View>
            <View style={styles.identityText}>
              <Text style={styles.name} numberOfLines={1}>
                {displayName}
              </Text>
              <Text style={styles.email} numberOfLines={1}>
                {user?.email}
              </Text>
              <Text style={styles.memberSince}>Member since {memberSince}</Text>
            </View>
          </View>

          <Card header={<CardHeader title="Account details" />}>
            <View style={styles.cardBody}>
              <TextField
                label="Display name"
                value={name}
                onChangeText={(value) => {
                  setName(value);
                  setNameError(null);
                  setNameSuccess(null);
                }}
                autoCapitalize="words"
                maxLength={80}
                placeholder="Your name"
              />

              <View style={styles.readonly}>
                <Text style={styles.readonlyLabel}>Email</Text>
                <Text style={styles.readonlyValue}>{user?.email}</Text>
                <Text style={styles.helper}>Email changes are not available yet.</Text>
              </View>

              {nameError ? (
                <Text accessibilityRole="alert" style={styles.error}>
                  {nameError}
                </Text>
              ) : null}
              {nameSuccess ? (
                <Text style={styles.success}>{nameSuccess}</Text>
              ) : null}

              <Button variant="secondary" size="sm" loading={nameLoading} onPress={saveName}>
                Save name
              </Button>
            </View>
          </Card>

          <Card header={<CardHeader title="Security" />}>
            <View style={styles.cardBody}>
              <TextField
                label="Current password"
                value={currentPassword}
                onChangeText={setCurrentPassword}
                secureTextEntry
                autoComplete="current-password"
                textContentType="password"
                placeholder="••••••••"
              />
              <TextField
                label="New password"
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry
                autoComplete="new-password"
                textContentType="newPassword"
                placeholder="••••••••"
                helper="At least 8 characters. Other devices will be signed out."
              />
              <TextField
                label="Confirm new password"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
                autoComplete="new-password"
                textContentType="newPassword"
                placeholder="••••••••"
              />

              {passwordError ? (
                <Text accessibilityRole="alert" style={styles.error}>
                  {passwordError}
                </Text>
              ) : null}
              {passwordSuccess ? (
                <Text style={styles.success}>{passwordSuccess}</Text>
              ) : null}

              <Button
                variant="secondary"
                size="sm"
                loading={passwordLoading}
                onPress={changePassword}
              >
                Update password
              </Button>
            </View>
          </Card>

          <Card header={<CardHeader title="Session" />}>
            <View style={styles.cardBody}>
              <Text style={styles.helper}>You are signed in on this device.</Text>
              <Button variant="danger" size="sm" onPress={confirmSignOut}>
                Sign out
              </Button>
            </View>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  flex: { flex: 1 },
  container: { padding: 16, gap: 14, paddingBottom: 32 },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 18,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(110, 231, 183, 0.3)',
    backgroundColor: 'rgba(110, 231, 183, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: COLORS.accent, fontSize: 24, fontWeight: '700' },
  identityText: { flex: 1, minWidth: 0 },
  name: { color: COLORS.text, fontSize: 18, fontWeight: '700' },
  email: { color: COLORS.muted, fontSize: 13, marginTop: 2 },
  memberSince: { color: COLORS.muted, fontSize: 11, marginTop: 6 },
  cardBody: { padding: 16, gap: 12 },
  readonly: { gap: 4 },
  readonlyLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '500',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  readonlyValue: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: COLORS.muted,
    fontSize: 14,
  },
  helper: { color: COLORS.muted, fontSize: 11 },
  error: { color: COLORS.red, fontSize: 12 },
  success: { color: COLORS.accent, fontSize: 12 },
});
