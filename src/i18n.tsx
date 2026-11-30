import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { applyLanguageSeo } from './lib/seo';

// A tiny, local, standalone stand-in for the bigger app's translation system.
// It only covers the strings this Pomodoro app actually uses. Language
// choice is stored in localStorage only — no account, no server.

type Lang = 'ru' | 'en';

type Dict = Record<string, string>;

const RU: Dict = {
  'pomodoro.ambientControl.title': 'Фоновые звуки',
  'pomodoro.ambientControl.description': 'Включите звуки для концентрации:',
  'pomodoro.ambientControl.status': 'Статус',
  'pomodoro.ambientControl.trackSelection': 'Выбор трека',
  'pomodoro.ambientControl.mySounds': 'Мои звуки',
  'pomodoro.ambientControl.addCustomSound': 'Добавить свой звук',
  'pomodoro.ambientControl.addCustomSoundDescription': 'Загрузите короткий аудиофайл (до 5 минут) — он останется только в этом браузере.',
  'pomodoro.ambientControl.uploadSound': 'Загрузить звук',
  'pomodoro.ambientControl.uploading': 'Загрузка…',
  'pomodoro.ambientControl.deleteSound': 'Удалить звук',
  'pomodoro.ambientControl.volume': 'Громкость',
  'pomodoro.ambientControl.close': 'Закрыть',
  'pomodoro.ambientControl.source': 'Звуки взяты из проекта',
  'pomodoro.buttons.start': 'Старт',
  'pomodoro.buttons.pause': 'Пауза',
  'pomodoro.buttons.reset': 'Сброс',
  'pomodoro.buttons.resetTimer': 'Сбросить таймер',
  'pomodoro.buttons.skip': 'Далее',
  'pomodoro.buttons.skipSession': 'Пропустить сессию',
  'pomodoro.focusMode.title': 'Режим фокуса',
  'pomodoro.focusMode.exit': 'Выйти из режима фокуса',
  'pomodoro.settings.title': 'Настройки таймера',
  'pomodoro.settings.description': 'Длительности сессий и поведение уведомлений.',
  'pomodoro.settings.sessionDuration': 'Длительность сессий',
  'pomodoro.settings.work': 'Работа',
  'pomodoro.settings.shortBreak': 'Короткий перерыв',
  'pomodoro.settings.longBreak': 'Длинный перерыв',
  'pomodoro.settings.minutes': 'мин',
  'pomodoro.settings.notifications': 'Уведомления',
  'pomodoro.settings.browserNotifications': 'Уведомления браузера',
  'pomodoro.settings.timerSound': 'Звук по завершении',
  'pomodoro.settings.automation': 'Автоматизация',
  'pomodoro.settings.autoStartBreaks': 'Автостарт перерывов',
  'pomodoro.settings.autoStartWork': 'Автостарт следующей сессии',
  'pomodoro.taskSelector.title': 'Выбор задачи',
  'pomodoro.taskSelector.subtitle': 'Свяжите таймер с задачей',
  'pomodoro.taskSelector.close': 'Закрыть',
  'pomodoro.taskSelector.searchPlaceholder': 'Поиск задач…',
  'pomodoro.taskSelector.selectTask': 'Выбрать задачу',
  'pomodoro.taskSelector.selectTaskLabel': 'Выбор задачи для таймера',
  'pomodoro.taskSelector.noActiveTasks': 'Нет активных задач',
  'pomodoro.taskSelector.noTasksFound': 'Задачи не найдены',
  'pomodoro.taskSelector.openTasks': 'Открыть задачи',
  'pomodoro.taskSelector.totalTasks': 'Всего задач',
  'pomodoro.taskSelector.unbindTask': 'Отвязать задачу',
  'widgets.pomodoroTutorial.title': 'Как работает Помодоро-таймер',
  'widgets.pomodoroTutorial.subtitle': 'Три простых шага: выберите задачу, сфокусируйтесь и отдохните.',
  'widgets.pomodoroTutorial.button': 'Понятно',
  'widgets.pomodoroTutorial.step1.title': 'Выберите задачу',
  'widgets.pomodoroTutorial.step1.description': 'Свяжите таймер с задачей, чтобы учитывать время работы.',
  'widgets.pomodoroTutorial.step1.taskLabel': 'Задача',
  'widgets.pomodoroTutorial.step1.taskExample': 'Подготовить отчёт',
  'widgets.pomodoroTutorial.step2.title': 'Работайте 25 минут',
  'widgets.pomodoroTutorial.step2.description': 'Запустите таймер и сосредоточьтесь только на одной задаче.',
  'widgets.pomodoroTutorial.step3.title': 'Сделайте перерыв',
  'widgets.pomodoroTutorial.step3.description': 'После каждой сессии отдохните 5 минут. После четвёртой — 15 минут.',
  'widgets.pomodoroTutorial.step3.breakLabel': 'Перерыв',
  'widgets.pomodoroTutorial.step3.shortBreakLabel': 'Короткий перерыв',
  'widgets.pomodoroTutorial.step3.longBreakLabel': 'Длинный перерыв',
  'widgets.pomodoroTutorial.step3.afterSessions': 'После 4 сессий',
  'widgets.timeBasedSections.status.today': 'Сегодня',
  'widgets.timeBasedSections.status.yesterday': 'Вчера',
};

const EN: Dict = {
  'pomodoro.ambientControl.title': 'Ambient sounds',
  'pomodoro.ambientControl.description': 'Turn on a calm background for focus.',
  'pomodoro.ambientControl.status': 'Status',
  'pomodoro.ambientControl.trackSelection': 'Track selection',
  'pomodoro.ambientControl.mySounds': 'My sounds',
  'pomodoro.ambientControl.addCustomSound': 'Add your own sound',
  'pomodoro.ambientControl.addCustomSoundDescription': 'Upload a short audio file (under 5 minutes) — it stays only in this browser.',
  'pomodoro.ambientControl.uploadSound': 'Upload sound',
  'pomodoro.ambientControl.uploading': 'Uploading…',
  'pomodoro.ambientControl.deleteSound': 'Delete sound',
  'pomodoro.ambientControl.volume': 'Volume',
  'pomodoro.ambientControl.close': 'Close',
  'pomodoro.ambientControl.source': 'Sounds sourced from',
  'pomodoro.buttons.start': 'Start',
  'pomodoro.buttons.pause': 'Pause',
  'pomodoro.buttons.reset': 'Reset',
  'pomodoro.buttons.resetTimer': 'Reset timer',
  'pomodoro.buttons.skip': 'Skip',
  'pomodoro.buttons.skipSession': 'Skip session',
  'pomodoro.focusMode.title': 'Focus mode',
  'pomodoro.focusMode.exit': 'Exit focus mode',
  'pomodoro.settings.title': 'Timer settings',
  'pomodoro.settings.description': 'Session durations and notification behavior.',
  'pomodoro.settings.sessionDuration': 'Session duration',
  'pomodoro.settings.work': 'Work',
  'pomodoro.settings.shortBreak': 'Short break',
  'pomodoro.settings.longBreak': 'Long break',
  'pomodoro.settings.minutes': 'min',
  'pomodoro.settings.notifications': 'Notifications',
  'pomodoro.settings.browserNotifications': 'Browser notifications',
  'pomodoro.settings.timerSound': 'Sound on completion',
  'pomodoro.settings.automation': 'Automation',
  'pomodoro.settings.autoStartBreaks': 'Auto-start breaks',
  'pomodoro.settings.autoStartWork': 'Auto-start next session',
  'pomodoro.taskSelector.title': 'Select task',
  'pomodoro.taskSelector.subtitle': 'Link the timer to a task',
  'pomodoro.taskSelector.close': 'Close',
  'pomodoro.taskSelector.searchPlaceholder': 'Search tasks…',
  'pomodoro.taskSelector.selectTask': 'Select task',
  'pomodoro.taskSelector.selectTaskLabel': 'Select a task for the timer',
  'pomodoro.taskSelector.noActiveTasks': 'No active tasks',
  'pomodoro.taskSelector.noTasksFound': 'No tasks found',
  'pomodoro.taskSelector.openTasks': 'Open tasks',
  'pomodoro.taskSelector.totalTasks': 'Total tasks',
  'pomodoro.taskSelector.unbindTask': 'Unbind task',
  'widgets.pomodoroTutorial.title': 'How the Pomodoro timer works',
  'widgets.pomodoroTutorial.subtitle': 'Three simple steps: pick a task, focus, and rest.',
  'widgets.pomodoroTutorial.button': 'Got it',
  'widgets.pomodoroTutorial.step1.title': 'Pick a task',
  'widgets.pomodoroTutorial.step1.description': 'Link the timer to a task to track time spent on it.',
  'widgets.pomodoroTutorial.step1.taskLabel': 'Task',
  'widgets.pomodoroTutorial.step1.taskExample': 'Write the report',
  'widgets.pomodoroTutorial.step2.title': 'Focus for 25 minutes',
  'widgets.pomodoroTutorial.step2.description': 'Start the timer and focus on just one task.',
  'widgets.pomodoroTutorial.step3.title': 'Take a break',
  'widgets.pomodoroTutorial.step3.description': 'Rest 5 minutes after each session. After the fourth — 15 minutes.',
  'widgets.pomodoroTutorial.step3.breakLabel': 'Break',
  'widgets.pomodoroTutorial.step3.shortBreakLabel': 'Short break',
  'widgets.pomodoroTutorial.step3.longBreakLabel': 'Long break',
  'widgets.pomodoroTutorial.step3.afterSessions': 'After 4 sessions',
  'widgets.timeBasedSections.status.today': 'Today',
  'widgets.timeBasedSections.status.yesterday': 'Yesterday',
};

const DICTS: Record<Lang, Dict> = { ru: RU, en: EN };

const STORAGE_KEY = 'pomodoro-language';

const showLanguageLoadingScreen = (language: Lang) => {
  const existing = document.getElementById('app-loading-screen');
  if (existing) {
    const existingBrandName = existing.querySelector('.app-loading-screen__brand span:last-child');
    if (existingBrandName) existingBrandName.textContent = language === 'en' ? 'LifeKPI Pomodoro' : 'LifeKPI Помодоро';
    existing.classList.remove('app-loading-screen--hidden');
    return;
  }

  const loader = document.createElement('div');
  loader.id = 'app-loading-screen';
  loader.setAttribute('aria-hidden', 'true');

  const spinner = document.createElement('div');
  spinner.className = 'app-loading-screen__spinner';

  const brand = document.createElement('div');
  brand.className = 'app-loading-screen__brand';
  const logo = document.createElement('span');
  logo.className = 'app-loading-screen__logo';
  logo.setAttribute('aria-hidden', 'true');
  logo.textContent = '🍅';
  const brandName = document.createElement('span');
  brandName.textContent = language === 'en' ? 'LifeKPI Pomodoro' : 'LifeKPI Помодоро';
  brand.append(logo, brandName);

  loader.append(spinner, brand);
  document.body.appendChild(loader);
};

interface LanguageContextValue {
  t: (key: string) => string;
  language: Lang;
  setLanguage: (lang: Lang) => void;
  toggleLanguage: () => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

// A single shared language state for the whole app. Every component that
// calls useLanguage() reads from (and re-renders off) this one context, so
// toggling the language anywhere updates every translated string at once —
// tutorial modal, ambient sound list, toasts, etc included.
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language] = useState<Lang>(() => {
    try {
      const requested = new URLSearchParams(window.location.search).get('lang');
      if (requested === 'en' || requested === 'ru') return requested;
      if (/^\/en(?:\/|$)/.test(window.location.pathname)) return 'en';

      // An installed PWA always starts at /app/. Preserve the language the
      // person last selected on the site, then applyLanguageSeo will keep the
      // visible URL clean (/app/ for RU or /en/app/ for EN).
      if (/^\/app(?:\/|\/index\.html)?$/.test(window.location.pathname)) {
        return window.localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'ru';
      }

      return 'ru';
    } catch {
      return 'ru';
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, language);
    } catch {
      /* ignore */
    }
    applyLanguageSeo(language);
  }, [language]);

  const t = useCallback(
    (key: string): string => {
      return DICTS[language][key] ?? DICTS.ru[key] ?? key;
    },
    [language]
  );

  const navigateToLanguage = useCallback((lang: Lang) => {
    const pathWithoutLanguage = window.location.pathname.replace(/^\/en(?=\/|$)/, '') || '/';
    const cleanPath = pathWithoutLanguage === '/index.html' ? '/' : pathWithoutLanguage;
    const targetPath = lang === 'en' ? `/en${cleanPath === '/' ? '/' : cleanPath}` : cleanPath;
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* ignore */
    }
    showLanguageLoadingScreen(lang);
    window.setTimeout(() => window.location.assign(`${targetPath}${window.location.hash}`), 40);
  }, []);

  const setLanguage = useCallback((lang: Lang) => navigateToLanguage(lang), [navigateToLanguage]);
  const toggleLanguage = useCallback(() => navigateToLanguage(language === 'ru' ? 'en' : 'ru'), [language, navigateToLanguage]);

  const value = useMemo(() => ({ t, language, setLanguage, toggleLanguage }), [t, language, setLanguage, toggleLanguage]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
