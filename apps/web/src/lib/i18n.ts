'use client';
import { useAppStore } from '../store/app-store';

type Dictionary = Record<string, string>;

const en: Dictionary = {
  'nav.menu': 'Menu',
  'nav.dashboard': 'Dashboard',
  'nav.tasks': 'Tasks',
  'nav.sessions': 'Sessions',
  'nav.analytics': 'Analytics',
  'nav.settings': 'Settings',
  'settings.title': 'Settings',
  'settings.subtitle': 'Personalise FocusFlow',
  'settings.appearance': 'Appearance',
  'settings.theme': 'Theme',
  'settings.theme.dark': 'Dark',
  'settings.theme.light': 'Light',
  'settings.theme.system': 'System',
  'settings.language': 'Language',
  'settings.language.en': 'English',
  'settings.language.pt': 'Portuguese',
  'settings.timer': 'Timer',
  'settings.defaultDuration': 'Default focus duration',
  'settings.minutes': 'minutes',
  'settings.notifications': 'Notifications',
  'settings.notifications.enable': 'Notify me when a session ends',
  'settings.notifications.test': 'Send test notification',
  'settings.notifications.blocked': 'Notifications are blocked in the browser settings.',
  'settings.notifications.granted': 'Notifications are enabled.',
  'settings.notifications.default': 'Permission has not been requested yet.',
  'settings.data': 'Data',
  'settings.export': 'Export sessions (CSV)',
  'settings.saved': 'Preferences are saved automatically.',
  'common.save': 'Save',
  'common.cancel': 'Cancel',
  'common.undo': 'Undo',
  'common.delete': 'Delete',
  'timer.pause': 'Pause',
  'timer.resume': 'Resume',
  'timer.stop': 'Stop',
  'timer.startAgain': 'Start again',
  'timer.focusing': 'Focusing',
  'timer.paused': 'Paused',
  'timer.done': 'Done',
};

const pt: Dictionary = {
  'nav.menu': 'Menu',
  'nav.dashboard': 'Painel',
  'nav.tasks': 'Tarefas',
  'nav.sessions': 'Sessões',
  'nav.analytics': 'Estatísticas',
  'nav.settings': 'Definições',
  'settings.title': 'Definições',
  'settings.subtitle': 'Personaliza o FocusFlow',
  'settings.appearance': 'Aspeto',
  'settings.theme': 'Tema',
  'settings.theme.dark': 'Escuro',
  'settings.theme.light': 'Claro',
  'settings.theme.system': 'Sistema',
  'settings.language': 'Idioma',
  'settings.language.en': 'Inglês',
  'settings.language.pt': 'Português',
  'settings.timer': 'Temporizador',
  'settings.defaultDuration': 'Duração predefinida',
  'settings.minutes': 'minutos',
  'settings.notifications': 'Notificações',
  'settings.notifications.enable': 'Avisar quando uma sessão terminar',
  'settings.notifications.test': 'Enviar notificação de teste',
  'settings.notifications.blocked': 'As notificações estão bloqueadas nas definições do navegador.',
  'settings.notifications.granted': 'As notificações estão ativas.',
  'settings.notifications.default': 'A permissão ainda não foi pedida.',
  'settings.data': 'Dados',
  'settings.export': 'Exportar sessões (CSV)',
  'settings.saved': 'As preferências são guardadas automaticamente.',
  'common.save': 'Guardar',
  'common.cancel': 'Cancelar',
  'common.undo': 'Anular',
  'common.delete': 'Eliminar',
  'timer.pause': 'Pausar',
  'timer.resume': 'Retomar',
  'timer.stop': 'Parar',
  'timer.startAgain': 'Começar de novo',
  'timer.focusing': 'Em foco',
  'timer.paused': 'Em pausa',
  'timer.done': 'Concluído',
};

const dictionaries = { en, pt };

export function useTranslation() {
  const locale = useAppStore((state) => state.locale);
  const dictionary = dictionaries[locale] ?? en;
  return {
    locale,
    t: (key: string) => dictionary[key] ?? en[key] ?? key,
  };
}
