import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { authApi } from '../api/auth';
import { authErrorMessage } from '../lib/auth-errors';
import { useAuthStore } from '../store/auth-store';
import { Button } from '../components/ui/Button';
import { TextField } from '../components/ui/TextField';
import { COLORS } from '../theme';

interface RegisterScreenProps {
  onSwitchToLogin: () => void;
}

export default function RegisterScreen({ onSwitchToLogin }: RegisterScreenProps) {
  const setAuth = useAuthStore((state) => state.setAuth);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError(null);
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    if (!email.trim() || !accessCode.trim()) {
      setError('Email and access code are required.');
      return;
    }

    setLoading(true);
    try {
      const result = await authApi.register({
        name: name.trim() || undefined,
        email: email.trim(),
        password,
        accessCode: accessCode.trim(),
      });
      setAuth(result);
    } catch (err) {
      setError(authErrorMessage(err, 'Could not create the account'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <View style={styles.logo}>
              <Text style={styles.logoText}>⚡</Text>
            </View>
            <Text style={styles.title}>Create your account</Text>
            <Text style={styles.subtitle}>
              Invite-only for now. Ask the workspace owner for a code.
            </Text>
          </View>

          <View style={styles.card}>
            <TextField
              label="Name"
              value={name}
              onChangeText={setName}
              autoComplete="name"
              textContentType="name"
              placeholder="Your name (optional)"
            />
            <TextField
              label="Email"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              placeholder="you@example.com"
            />
            <TextField
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="new-password"
              textContentType="newPassword"
              placeholder="At least 8 characters"
            />
            <TextField
              label="Confirm password"
              value={confirm}
              onChangeText={setConfirm}
              secureTextEntry
              autoComplete="new-password"
              textContentType="newPassword"
              placeholder="Repeat the password"
            />
            <TextField
              label="Access code"
              value={accessCode}
              onChangeText={setAccessCode}
              secureTextEntry
              placeholder="Bootstrap token or invite code"
              helper="First account: bootstrap token. Afterwards: the invite code."
            />

            {error ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {error}
              </Text>
            ) : null}

            <Button variant="primary" loading={loading} onPress={submit}>
              Create account
            </Button>

            <Pressable onPress={onSwitchToLogin} style={styles.linkRow}>
              <Text style={styles.linkMuted}>Already have an account? </Text>
              <Text style={styles.link}>Sign in</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  flex: { flex: 1 },
  container: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  header: { alignItems: 'center', marginBottom: 24 },
  logo: {
    width: 52,
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(110, 231, 183, 0.3)',
    backgroundColor: 'rgba(110, 231, 183, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  logoText: { fontSize: 24 },
  title: { color: COLORS.text, fontSize: 24, fontWeight: '700' },
  subtitle: {
    color: COLORS.muted,
    fontSize: 13,
    marginTop: 4,
    textAlign: 'center',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 18,
    gap: 14,
  },
  error: { color: COLORS.red, fontSize: 12 },
  linkRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 2 },
  linkMuted: { color: COLORS.muted, fontSize: 12 },
  link: { color: COLORS.accent, fontSize: 12, fontWeight: '700' },
});
