import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../theme';

interface Props {
  visible: boolean;
  onCancel: () => void;
  onAccept: () => void;
}

/**
 * Google Play requires an explicit, informed consent before an app asks the
 * user to enable an accessibility service. This explains exactly what the
 * service does (and what it does not do) before opening the system settings.
 */
export function AccessibilityConsentModal({ visible, onCancel, onAccept }: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>Serviço de acessibilidade</Text>
          <Text style={styles.body}>
            O FocusFlow usa o serviço de acessibilidade apenas para detetar quando
            abres uma app que escolheste bloquear durante uma sessão de foco.
          </Text>
          <View style={styles.bullets}>
            <Text style={styles.bullet}>• Não lê o conteúdo do ecrã nem o teu texto.</Text>
            <Text style={styles.bullet}>• Não recolhe nem envia dados para servidores.</Text>
            <Text style={styles.bullet}>• Podes desativar o serviço nas definições do Android a qualquer momento.</Text>
          </View>
          <Text style={styles.body}>
            Sem este serviço, o bloqueio de apps não funciona; o temporizador e o
            registo de sessões continuam a funcionar normalmente.
          </Text>
          <View style={styles.actions}>
            <Pressable style={styles.btn} onPress={onCancel}>
              <Text style={styles.btnText}>Agora não</Text>
            </Pressable>
            <Pressable style={[styles.btn, styles.btnPrimary]} onPress={onAccept}>
              <Text style={styles.btnPrimaryText}>Entendo e quero ativar</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 20,
  },
  title: { color: COLORS.text, fontSize: 17, fontWeight: '700' },
  body: { color: COLORS.muted, fontSize: 13, lineHeight: 19, marginTop: 10 },
  bullets: { marginTop: 12, gap: 6 },
  bullet: { color: COLORS.text, fontSize: 12, lineHeight: 18 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 18 },
  btn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 9,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  btnText: { color: COLORS.text, fontSize: 13, fontWeight: '600' },
  btnPrimary: { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  btnPrimaryText: { color: COLORS.bg, fontSize: 13, fontWeight: '700' },
});
