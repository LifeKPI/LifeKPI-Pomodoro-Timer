import { useEffect } from 'react';
import PomodoroPage from './PomodoroPage';
import { LanguageProvider } from './i18n';

export default function App() {
  // Dark mode follows the system preference by default and is togglable
  // from within PomodoroPage's own state — this just seeds the initial class
  // so there's no flash of the wrong theme on first paint.
  useEffect(() => {
    const stored = (() => {
      try {
        return window.localStorage.getItem('pomodoro-theme');
      } catch {
        return null;
      }
    })();
    const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    const isDark = stored ? stored === 'dark' : prefersDark;
    document.documentElement.classList.toggle('dark', Boolean(isDark));
  }, []);

  return (
    <LanguageProvider>
      <PomodoroPage />
    </LanguageProvider>
  );
}
