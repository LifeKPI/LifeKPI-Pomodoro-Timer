'use client';

import { createPortal } from 'react-dom';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AudioLines,
  Bell,
  BookOpen,
  Check,
  ChevronRight,
  CloudLightning,
  CloudRain,
  Coffee,
  Droplets,
  ExternalLink,
  Flame,
  Heart,
  HelpCircle,
  Info,
  Landmark,
  Maximize2,
  Menu,
  MessageCircle,
  Minimize2,
  Moon,
  Music,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Settings,
  Sun,
  TrainFront,
  Trash2,
  TreePine,
  Volume2,
  VolumeX,
  Waves,
  Wind,
  X,
  TimerReset,
  Languages,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useDarkMode } from './hooks/useDarkMode';
import { useLocalStorage } from './hooks/useLocalStorage';
import { AnimatePresence, motion } from 'framer-motion';
import Confetti from 'react-confetti';
import {
  AMBIENT_SOUNDS,
  DEFAULT_DURATIONS,
  DEFAULT_SETTINGS,
  DEFAULT_STATS,
  getLocalizedTrack,
  SESSION_HISTORY_LIMIT,
  SESSION_META,
  type AmbientTrack,
  type AmbientTrackId,
  type Durations,
  type FocusHistoryEntry,
  type SessionType,
  type SettingsState,
  type StatsState,
  type Task,
} from './types';
import { useTasks } from './hooks/useTasks';
import { useLanguage } from './i18n';
import { ActiveTaskSummary } from './components/TaskWidgets';
import AnimatedModal from './components/AnimatedModal';
import PomodoroTutorial from './components/PomodoroTutorial';
import { MODAL_ANIMATION, MODAL_TRANSITION, MODAL_OVERLAY_TRANSITION } from './lib/modalAnimation';
import { playAmbient, setAmbientVolume, stopAmbient } from './lib/ambientAudio';
import { playChime } from './lib/chime';
import { loadYandexMetrika, trackFirstMetrikaGoal, trackMetrikaGoal, trackMetrikaRetention } from './lib/analytics';
import { BOOSTY_URL, FOUNDER_SITE_URL } from './lib/projectLinks';

type Toast = { id: string; message: string; icon?: boolean };

// Session-type colors — shared between the timer ring and the Analytics donut,
// so a given session type always reads the same color everywhere in the app.
const SESSION_COLORS: Record<SessionType, string> = {
  work: '#3B82F6',
  shortBreak: '#EF4444',
  longBreak: '#22C55E',
};

const AMBIENT_TRACK_ICONS: Record<string, LucideIcon> = {
  waves: Waves,
  rain: CloudRain,
  'white-noise': AudioLines,
  library: BookOpen,
  'forest-wind': Wind,
  'mountain-river': Waves,
  'evening-thunder': CloudLightning,
  coffeehouse: Coffee,
  'train-ride': TrainFront,
  'pink-noise': Radio,
  'wind-chimes': Bell,
  campfire: Flame,
  waterfall: Droplets,
  underwater: Droplets,
  temple: Landmark,
  'night-village': Moon,
  jungle: TreePine,
};

const getAmbientTrackIcon = (id: string): LucideIcon => AMBIENT_TRACK_ICONS[id] ?? Music;

const STORAGE_KEYS = {
  durations: 'pomodoro-min-durations',
  settings: 'pomodoro-min-settings',
  stats: 'pomodoro-min-stats',
  state: 'pomodoro-min-ui',
  task: 'pomodoro-selected-task',
};

const CUSTOM_AMBIENT_STORAGE_KEY = 'pomodoro-custom-ambient';
const MAX_CUSTOM_SOUND_DURATION_SECONDS = 5 * 60;
const MAX_CUSTOM_SOUNDS = 10;

const DAY_NAMES_RU = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'] as const;
const DAY_NAMES_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const numberFormatterOneDecimal = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1, minimumFractionDigits: 0 });

const formatDurationFromMinutes = (minutes: number, language: string = 'ru'): string => {
  const total = Math.round(minutes);
  if (total <= 0) return language === 'en' ? '0 min' : '0 мин';
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  if (hours > 0) return language === 'en' ? `${hours} h ${mins} min` : `${hours} ч ${mins} мин`;
  return language === 'en' ? `${mins} min` : `${mins} мин`;
};

const formatRelativeDateLabel = (isoDate: string, todayLabel: string, yesterdayLabel: string, locale: 'en' | 'ru' = 'ru'): string => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${isoDate}T00:00:00`);
  const diffDays = Math.round((today.getTime() - target.getTime()) / 86400000);
  if (diffDays === 0) return todayLabel;
  if (diffDays === 1) return yesterdayLabel;
  const localeTag = locale === 'en' ? 'en-US' : 'ru-RU';
  return new Intl.DateTimeFormat(localeTag, { day: 'numeric', month: 'long', year: 'numeric' }).format(target);
};

const formatTime = (seconds: number) => {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60).toString().padStart(2, '0');
  const secs = Math.floor(safe % 60).toString().padStart(2, '0');
  return `${minutes}:${secs}`;
};

const getTodayISO = () => new Date().toISOString().slice(0, 10);
const ensurePositiveInt = (value: number, fallback: number) => (Number.isFinite(value) && value > 0 ? Math.round(value) : fallback);

type FocusTaskInfo = { title: string; description?: string; dueLabel?: string | null; priorityLabel?: string | null; overdue?: boolean };

// ---------------------------------------------------------------------------
// Timer ring
// ---------------------------------------------------------------------------
const TimerDisplay = ({
  sessionType,
  timeLeft,
  progress,
  variant = 'normal',
  focusTask,
  focusEmptyHint,
  language = 'ru',
  showLabel = true,
}: {
  sessionType: SessionType;
  timeLeft: number;
  progress: number;
  variant?: 'normal' | 'large' | 'focus';
  focusTask?: FocusTaskInfo;
  focusEmptyHint?: string;
  language?: string;
  showLabel?: boolean;
}) => {
  const [isMobile, setIsMobile] = useState(() => (typeof window === 'undefined' ? false : window.innerWidth < 640));

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Deliberately two separate, unrelated constants — not one shared map keyed
  // by variant. Focus mode's ring must be resizable without ever touching the
  // normal/large timer card, and vice versa; keeping them in different
  // objects (rather than sibling keys of the same object) makes that
  // structurally true, not just a convention to remember.
  const CARD_RING_SIZE = {
    normal: { mobile: 90, desktop: 125 },
    large: { mobile: 110, desktop: 140 },
  } as const;
  const FOCUS_RING_SIZE = { mobile: 165, desktop: 215 } as const;

  const radiusConfig = variant === 'focus' ? FOCUS_RING_SIZE : (CARD_RING_SIZE[variant] ?? CARD_RING_SIZE.normal);
  const radius = isMobile ? radiusConfig.mobile : radiusConfig.desktop;
  const CARD_STROKE_WIDTH = isMobile ? 10 : 12;
  const FOCUS_STROKE_WIDTH = isMobile ? 13 : 15;
  const strokeWidth = variant === 'focus' ? FOCUS_STROKE_WIDTH : CARD_STROKE_WIDTH;
  const normalizedRadius = radius - strokeWidth / 2;
  const circumference = 2 * Math.PI * normalizedRadius;
  const dashOffset = circumference * (1 - progress);

  const timeClass =
    variant === 'focus'
      ? 'text-6xl sm:text-6xl md:text-7xl lg:text-8xl font-bold'
      : variant === 'large'
        ? 'text-4xl sm:text-5xl md:text-6xl font-bold'
        : 'text-4xl sm:text-4xl md:text-5xl font-bold';

  return (
    <div className="flex flex-col items-center gap-3 sm:gap-4" aria-live="polite">
      {variant !== 'focus' && showLabel && (
        <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-[0.2em] sm:tracking-[0.3em] text-slate-500 dark:text-slate-400">
          {language === 'en' ? (sessionType === 'work' ? 'WORK' : sessionType === 'shortBreak' ? 'SHORT BREAK' : 'LONG BREAK') : SESSION_META[sessionType].label}
        </span>
      )}
      <div className="relative flex items-center justify-center">
        <svg width={radius * 2} height={radius * 2} className="rotate-[-90deg] transition-all duration-500 ease-in-out" role="presentation">
          <circle stroke="currentColor" className="text-slate-200 dark:text-slate-700" fill="transparent" strokeWidth={strokeWidth} r={normalizedRadius} cx={radius} cy={radius} />
          <circle
            stroke={SESSION_COLORS[sessionType]}
            fill="transparent"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={dashOffset}
            r={normalizedRadius}
            cx={radius}
            cy={radius}
            className="transition-[stroke-dashoffset] duration-500 ease-in-out transition-colors"
          />
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          <span className={`tabular-nums text-slate-900 dark:text-slate-100 ${timeClass}`}>{formatTime(timeLeft)}</span>
          {variant === 'focus' &&
            (focusTask ? (
              <div className="mt-6 flex max-w-[320px] flex-col items-center gap-2 text-center">
                <p className="line-clamp-2 break-words text-sm font-semibold text-slate-800 dark:text-slate-100">{focusTask.title}</p>
                {focusTask.description && <p className="line-clamp-2 break-words text-xs text-slate-500 dark:text-slate-400">{focusTask.description}</p>}
                {(focusTask.dueLabel || focusTask.priorityLabel) && (
                  <div className="flex flex-wrap justify-center gap-3 text-[11px] text-slate-400 dark:text-slate-500">
                    {focusTask.dueLabel && (
                      <span className={`inline-flex items-center gap-1 ${focusTask.overdue ? 'text-rose-500' : ''}`}>
                        <Bell className="h-3 w-3" />
                        {focusTask.dueLabel}
                      </span>
                    )}
                    {focusTask.priorityLabel && (
                      <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                        {focusTask.priorityLabel}
                      </span>
                    )}
                  </div>
                )}
              </div>
            ) : focusEmptyHint ? (
              <p className="mt-6 max-w-[260px] text-xs font-medium text-slate-400 dark:text-slate-500">{focusEmptyHint}</p>
            ) : null)}
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Start / pause / reset / skip
// ---------------------------------------------------------------------------
const ControlBar = ({ isRunning, onStartPause, onReset, onSkip }: { isRunning: boolean; onStartPause: () => void; onReset: () => void; onSkip: () => void }) => {
  const { t } = useLanguage();
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2">
      <button
        type="button"
        onClick={onReset}
        className="flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 text-[10px] sm:text-xs font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg transition-colors"
        aria-label={t('pomodoro.buttons.resetTimer')}
      >
        <RotateCcw className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> <span className="hidden xs:inline">{t('pomodoro.buttons.reset')}</span>
      </button>
      <button
        type="button"
        onClick={onStartPause}
        className="relative overflow-hidden rounded-lg shadow-md flex items-center justify-center gap-1 sm:gap-1.5 px-3 sm:px-5 py-1.5 sm:py-2 text-[10px] sm:text-xs font-medium text-white bg-[#4169FF] hover:bg-blue-700 transition-opacity z-0"
        aria-label={isRunning ? t('pomodoro.buttons.pause') : t('pomodoro.buttons.start')}
      >
        <div className="pointer-events-none absolute inset-0 z-0 rounded-lg bg-gradient-to-tr from-white/0 to-white opacity-30 mix-blend-hard-light"></div>
        <div className="relative z-10 flex items-center gap-1 sm:gap-1.5">
          {isRunning ? <Pause className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : <Play className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
          <span className="hidden xs:inline">{isRunning ? t('pomodoro.buttons.pause') : t('pomodoro.buttons.start')}</span>
        </div>
      </button>
      <button
        type="button"
        onClick={onSkip}
        className="flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 text-[10px] sm:text-xs font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg transition-colors"
        aria-label={t('pomodoro.buttons.skipSession')}
      >
        <TimerReset className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> <span className="hidden xs:inline">{t('pomodoro.buttons.skip')}</span>
      </button>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Ambient sound control (popover / focus-mode panel)
// ---------------------------------------------------------------------------
const AmbientControl = ({
  open,
  onOpenChange,
  settings,
  onUpdateSettings,
  customTracks,
  onUploadCustom,
  onRemoveCustom,
  isUploading,
  isInFocusMode = false,
  compactTrigger = false,
  minimalIndicator = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: SettingsState;
  onUpdateSettings: (updater: (prev: SettingsState) => SettingsState) => void;
  customTracks: AmbientTrack[];
  onUploadCustom: (file: File) => void;
  onRemoveCustom: (id: AmbientTrackId) => void;
  isUploading: boolean;
  isInFocusMode?: boolean;
  compactTrigger?: boolean;
  minimalIndicator?: boolean;
}) => {
  const { t, language } = useLanguage();
  const allTracks = useMemo(() => [...AMBIENT_SOUNDS, ...customTracks], [customTracks]);
  const activeSound = allTracks.find((sound) => sound.id === settings.ambientTrack);
  const currentSound = activeSound ? getLocalizedTrack(activeSound, language).label : t('pomodoro.ambientControl.title');
  const isCustomLimitReached = customTracks.length >= MAX_CUSTOM_SOUNDS;

  const [deleteTarget, setDeleteTarget] = useState<AmbientTrack | null>(null);

  const [isMobile, setIsMobile] = useState(() => (typeof window === 'undefined' ? false : window.innerWidth < 640));
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const trackRowClass = (isActive: boolean) =>
    `flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors ${
      isActive
        ? 'border-[#4169FF] bg-[#4169FF]/10'
        : 'border-transparent bg-slate-100/70 hover:border-slate-300 dark:bg-slate-800/70 dark:hover:border-slate-600'
    }`;

  const trackIconClass = (isActive: boolean) =>
    `flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
      isActive ? 'bg-[#4169FF]/15 text-[#4169FF]' : 'bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-300'
    }`;

  const trackList = (
    <>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">{t('pomodoro.ambientControl.title')}</h2>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{t('pomodoro.ambientControl.description')}</p>
        </div>
        <label className="relative inline-flex shrink-0 cursor-pointer items-center">
          <input type="checkbox" checked={settings.ambientEnabled} onChange={(event) => onUpdateSettings((prev) => ({ ...prev, ambientEnabled: event.target.checked }))} className="sr-only" />
          <div className={`relative h-4 w-7 rounded-full transition-colors duration-200 ${settings.ambientEnabled ? 'bg-emerald-500' : 'bg-gray-300 dark:bg-gray-700'}`}>
            <div className={`absolute top-0.5 left-0.5 h-3 w-3 rounded-full bg-white transition-transform duration-200 ${settings.ambientEnabled ? 'translate-x-3' : 'translate-x-0'}`} />
          </div>
        </label>
      </div>

      <section className="mt-3">
        <div className="max-h-64 space-y-1 overflow-y-auto pr-1 scrollbar-thin scrollbar-track-slate-100 scrollbar-thumb-slate-300 dark:scrollbar-track-slate-800 dark:scrollbar-thumb-slate-600">
          {AMBIENT_SOUNDS.map((sound) => {
            const isActive = settings.ambientTrack === sound.id;
            const Icon = getAmbientTrackIcon(sound.id);
            const localized = getLocalizedTrack(sound, language);
            return (
              <button
                key={sound.id}
                type="button"
                onClick={() => onUpdateSettings((prev) => ({ ...prev, ambientTrack: sound.id, ambientEnabled: true }))}
                className={trackRowClass(isActive)}
              >
                <span className={trackIconClass(isActive)}>
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <p className={`text-xs font-semibold truncate ${isActive ? 'text-[#4169FF]' : 'text-slate-900 dark:text-slate-100'}`}>{localized.label}</p>
                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{localized.description}</p>
                </span>
                {isActive ? (
                  <Check className="h-4 w-4 shrink-0 text-[#4169FF]" />
                ) : (
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-300 text-slate-400 dark:border-slate-600 dark:text-slate-300">
                    <Play className="ml-0.5 h-2.5 w-2.5" />
                  </span>
                )}
              </button>
            );
          })}
          {customTracks.length > 0 && (
            <div className="mt-2 space-y-1">
              <p className="px-0.5 text-[10px] font-semibold uppercase tracking-[0.15em] text-slate-400 dark:text-slate-500">{t('pomodoro.ambientControl.mySounds')}</p>
              {customTracks.map((track) => {
                const isActive = settings.ambientTrack === track.id;
                return (
                  <div key={track.id} className={trackRowClass(isActive)}>
                    <button
                      type="button"
                      onClick={() => onUpdateSettings((prev) => ({ ...prev, ambientTrack: track.id, ambientEnabled: true }))}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <span className={trackIconClass(isActive)}>
                        <Music className="h-3.5 w-3.5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <p className={`text-xs font-semibold truncate ${isActive ? 'text-[#4169FF]' : 'text-slate-900 dark:text-slate-100'}`}>{track.label}</p>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{track.description}</p>
                      </span>
                    </button>
                    {isActive ? (
                      <Check className="h-4 w-4 shrink-0 text-[#4169FF]" />
                    ) : (
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-300 text-slate-400 dark:border-slate-600 dark:text-slate-300">
                        <Play className="ml-0.5 h-2.5 w-2.5" />
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(track)}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-slate-300 dark:hover:bg-red-500/15 dark:hover:text-red-300"
                      aria-label={`${t('pomodoro.ambientControl.deleteSound')} ${track.label}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
          <div className="mt-2 space-y-1.5 rounded-lg border border-dashed border-slate-300 p-2 text-xs text-slate-600 dark:border-slate-600 dark:text-slate-300">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">{t('pomodoro.ambientControl.addCustomSound')}</p>
              <span className="shrink-0 text-[10px] font-medium text-slate-400 dark:text-slate-500">
                {customTracks.length}/{MAX_CUSTOM_SOUNDS}
              </span>
            </div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              {isCustomLimitReached
                ? language === 'en'
                  ? `Limit reached — delete a sound to add a new one.`
                  : 'Лимит достигнут — удалите звук, чтобы добавить новый.'
                : t('pomodoro.ambientControl.addCustomSoundDescription')}
            </p>
            <label
              className={`relative overflow-hidden inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-[10px] font-semibold transition-opacity z-0 ${
                isUploading || isCustomLimitReached ? 'cursor-not-allowed bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300' : 'bg-[#4169FF] text-white hover:bg-blue-700 shadow-md'
              }`}
            >
              {!isUploading && !isCustomLimitReached && <div className="pointer-events-none absolute inset-0 z-0 rounded-lg bg-gradient-to-tr from-white/0 to-white opacity-30 mix-blend-hard-light"></div>}
              <input
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    onUploadCustom(file);
                    event.target.value = '';
                  }
                }}
                disabled={isUploading || isCustomLimitReached}
              />
              <span className="relative z-10">{isUploading ? t('pomodoro.ambientControl.uploading') : t('pomodoro.ambientControl.uploadSound')}</span>
            </label>
          </div>
        </div>
      </section>

      <section className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          {!settings.ambientEnabled || settings.ambientVolume === 0 ? <VolumeX className="h-3.5 w-3.5 shrink-0 text-slate-400" /> : <Volume2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />}
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={settings.ambientVolume}
            onChange={(event) => onUpdateSettings((prev) => ({ ...prev, ambientVolume: Number(event.target.value) }))}
            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-slate-200 accent-[#4169FF] dark:bg-slate-700"
            disabled={!settings.ambientEnabled}
          />
          <span className="w-8 shrink-0 text-right text-[11px] font-semibold text-slate-500 dark:text-slate-400">{settings.ambientVolume}%</span>
        </div>
        <p className="mt-2 text-center text-[9.5px] leading-snug text-slate-400 dark:text-slate-600">
          {t('pomodoro.ambientControl.source')}{' '}
          <a
            href="https://github.com/remvze/moodist"
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-dotted underline-offset-2 hover:text-slate-500 dark:hover:text-slate-400"
          >
            Moodist
          </a>{' '}
          (GitHub, MIT / CC0)
        </p>
      </section>
    </>
  );

  const deleteConfirmModal =
    deleteTarget &&
    typeof document !== 'undefined' &&
    createPortal(
      <>
        <div className="fixed inset-0 z-[9999] bg-black/70" onClick={() => setDeleteTarget(null)} />
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-white shadow-2xl dark:bg-gray-800">
            <div className="p-6">
              <h2 className="mb-2 text-xl font-semibold text-gray-900 dark:text-white">
                {language === 'en' ? 'Delete this sound?' : 'Удалить этот звук?'}
              </h2>
              <p className="mb-4 text-gray-600 dark:text-gray-300">
                {language === 'en'
                  ? `“${deleteTarget.label}” will be permanently removed from your sound list.`
                  : `«${deleteTarget.label}» будет безвозвратно удалён из списка звуков.`}
              </p>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700 transition-colors hover:bg-gray-100 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"
                >
                  {language === 'en' ? 'Cancel' : 'Отмена'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRemoveCustom(deleteTarget.id);
                    setDeleteTarget(null);
                  }}
                  className="rounded-lg bg-red-500 px-4 py-2 text-white transition-colors hover:bg-red-600 dark:hover:bg-red-700"
                >
                  {language === 'en' ? 'Delete' : 'Удалить'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </>,
      document.body
    );

  if (minimalIndicator) {
    const Icon = settings.ambientEnabled ? Volume2 : VolumeX;
    return (
      <div className="relative">
        <button
          type="button"
          onClick={() => onOpenChange(!open)}
          className={`flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-xs font-medium transition-colors ${
            settings.ambientEnabled ? 'text-slate-600 dark:text-slate-300' : 'text-slate-400 dark:text-slate-500'
          } hover:bg-slate-900/5 dark:hover:bg-white/5`}
          aria-haspopup="dialog"
          aria-expanded={open}
        >
          <Icon className="h-3.5 w-3.5 shrink-0" />
          <span className="max-w-[140px] truncate">
            {currentSound} · {settings.ambientVolume}%
          </span>
        </button>
        <AnimatePresence initial={false}>
          {open && (
            <>
              <div className="fixed inset-0 z-[1149]" onClick={() => onOpenChange(false)} />
              <motion.div
                key="ambient-control-minimal"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.15 }}
                className="absolute right-0 top-full z-[1150] mt-2 w-[calc(100vw-2rem)] max-w-[300px] rounded-xl border border-slate-200 bg-white p-3 shadow-2xl dark:border-slate-700 dark:bg-slate-900 max-h-[70vh] overflow-y-auto"
                role="dialog"
                aria-label={t('pomodoro.ambientControl.title')}
              >
                {trackList}
              </motion.div>
            </>
          )}
        </AnimatePresence>
        {deleteConfirmModal}
      </div>
    );
  }

  if (compactTrigger) {
    return (
      <div className="relative">
        <button
          type="button"
          onClick={() => onOpenChange(!open)}
          className={`flex h-8 w-8 items-center justify-center rounded-xl border transition-colors sm:h-9 sm:w-9 ${
            open || settings.ambientEnabled
              ? 'border-[#4169FF] text-[#4169FF] bg-blue-50 dark:bg-blue-500/10'
              : 'border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
          }`}
          aria-haspopup="dialog"
          aria-expanded={open}
          title={settings.ambientEnabled ? currentSound : t('pomodoro.ambientControl.title')}
        >
          <Music className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        </button>
        <AnimatePresence initial={false}>
          {open && (
            isMobile ? (
              <AnimatedModal
                isOpen={open}
                onClose={() => onOpenChange(false)}
                isMobile
                zIndex={1100}
                className="flex w-full max-w-sm flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-800 dark:bg-slate-900 max-h-[calc(100dvh-2rem)]"
              >
                {trackList}
              </AnimatedModal>
            ) : (
              <>
                <div className="fixed inset-0 z-40" onClick={() => onOpenChange(false)} />
                <motion.div
                  key="ambient-control-compact"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.15 }}
                  className="absolute left-0 top-full z-50 mt-2 w-[calc(100vw-2rem)] max-w-[300px] rounded-xl border border-slate-200 bg-white p-3 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
                  role="dialog"
                  aria-label={t('pomodoro.ambientControl.title')}
                >
                  {trackList}
                </motion.div>
              </>
            )
          )}
        </AnimatePresence>
        {deleteConfirmModal}
      </div>
    );
  }

  return (
    <div className="relative flex items-center gap-2">
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        className={`flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4169FF] ${
          open || settings.ambientEnabled ? 'text-[#4169FF]' : 'text-slate-500 dark:text-slate-300'
        }`}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={settings.ambientEnabled ? currentSound : t('pomodoro.ambientControl.title')}
      >
        <Music className="h-4 w-4" />
        {(settings.ambientEnabled || isInFocusMode) && (
          <>
            <span className="hidden sm:flex sm:flex-col sm:items-start">
              <span className="truncate max-w-[160px]">{settings.ambientEnabled ? currentSound : t('pomodoro.ambientControl.title')}</span>
            </span>
            <span className="sm:hidden">{language === 'en' ? 'Sound' : 'Звук'}</span>
          </>
        )}
      </button>

      {isInFocusMode ? (
        <AnimatePresence initial={false}>
          {open && (
            <>
              <div className="fixed inset-0 z-[29]" onClick={() => onOpenChange(false)} />
              <motion.div
                key="ambient-control"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="fixed z-30 w-[calc(100vw-1rem)] max-w-[300px] left-1/2 top-[3.75rem] -translate-x-1/2 rounded-xl border border-slate-200 bg-white p-2.5 shadow-xl dark:border-slate-700 dark:bg-slate-900 max-h-[calc(100vh-5rem)] overflow-y-auto sm:absolute sm:w-auto sm:min-w-[280px] sm:max-w-none sm:left-auto sm:top-full sm:right-0 sm:mt-2 sm:max-h-[calc(100vh-8rem)] sm:translate-x-0"
                role="dialog"
                aria-label={t('pomodoro.ambientControl.title')}
              >
                {trackList}
              </motion.div>
            </>
          )}
        </AnimatePresence>
      ) : (
        <AnimatedModal isOpen={open} onClose={() => onOpenChange(false)} className="relative flex w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-800 dark:bg-slate-900 max-h-[calc(100vh-4rem)] sm:max-h-[80vh]" isMobile={isMobile} zIndex={1100}>
          {trackList}
        </AnimatedModal>
      )}
      {deleteConfirmModal}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Focus mode full-screen overlay
// ---------------------------------------------------------------------------
type FocusOverlayContentProps = {
  open: boolean;
  sessionType: SessionType;
  timeLeft: number;
  progress: number;
  isRunning: boolean;
  onStartPause: () => void;
  onReset: () => void;
  onSkip: () => void;
  onClose: () => void;
  settings: SettingsState;
  onUpdateSettings: (updater: (prev: SettingsState) => SettingsState) => void;
  customTracks: AmbientTrack[];
  onUploadCustom: (file: File) => void;
  onRemoveCustom: (id: AmbientTrackId) => void;
  isUploadingAmbient: boolean;
  taskOptions: Task[];
  activeTask: Task | null;
  activeTaskId: string | null;
  onSelectTask: (taskId: string) => void;
  onClearTask: () => void;
  onSetDuration?: (minutes: number) => void;
  currentDuration?: number;
  pomodorosToday: number;
};

const FocusModeOverlay = (props: FocusOverlayContentProps) => {
  const content = <AnimatePresence>{props.open && <FocusOverlayContent {...props} />}</AnimatePresence>;
  if (typeof document === 'undefined') return content;
  return createPortal(content, document.body);
};

const FocusOverlayContent = ({
  open,
  sessionType,
  timeLeft,
  progress,
  isRunning,
  onStartPause,
  onReset,
  onSkip,
  onClose,
  settings,
  onUpdateSettings,
  customTracks,
  onUploadCustom,
  onRemoveCustom,
  isUploadingAmbient,
  taskOptions,
  activeTask,
  pomodorosToday,
}: FocusOverlayContentProps) => {
  const { t, language } = useLanguage();
  const [ambientOpen, setAmbientOpen] = useState(false);

  useEffect(() => {
    if (!open) {
      setAmbientOpen(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const todayStart = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return now;
  }, []);
  const activeTaskDueDate = useMemo(() => (activeTask?.date ? new Date(`${activeTask.date}T00:00:00`) : null), [activeTask?.date]);
  const activeTaskDueLabel = useMemo(() => (activeTaskDueDate ? new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' }).format(activeTaskDueDate) : null), [activeTaskDueDate]);
  const isActiveTaskOverdue = useMemo(() => (activeTaskDueDate ? activeTaskDueDate < todayStart : false), [activeTaskDueDate, todayStart]);
  const focusEmptyHint = useMemo(
    () =>
      taskOptions.length > 0
        ? language === 'en'
          ? 'Link the timer to a task using the "Task" button at the top.'
          : 'Свяжите таймер с задачей через кнопку «Задача» наверху.'
        : language === 'en'
          ? 'Create a task in the Tasks tab to link it to the timer.'
          : 'Создайте задачу во вкладке «Задачи», чтобы привязать её к таймеру.',
    [taskOptions.length, language]
  );

  return (
    <motion.div
      className="fixed inset-0 z-[1100] flex flex-col w-screen h-[100dvh] overflow-y-auto overscroll-contain bg-slate-100 text-slate-900 transition-colors duration-300 dark:bg-slate-950 dark:text-slate-100"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      role="dialog"
      aria-modal="true"
      aria-label={t('pomodoro.focusMode.title')}
    >
      <div className="absolute inset-0 -z-[1] bg-gradient-to-b from-slate-200/70 via-slate-100/60 to-slate-200/70 transition-colors duration-300 dark:from-slate-950/85 dark:via-slate-950/70 dark:to-slate-950/90" />
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between px-4 pt-4 sm:px-6 sm:pt-6 lg:px-10">
        <span className="text-xs font-medium text-slate-400 dark:text-slate-500">{language === 'en' ? 'Esc — exit' : 'Esc — выйти'}</span>
        <div className="pointer-events-auto flex items-center gap-2 sm:gap-3">
          <AmbientControl
            open={ambientOpen}
            onOpenChange={(next: boolean) => setAmbientOpen(next)}
            settings={settings}
            onUpdateSettings={onUpdateSettings}
            customTracks={customTracks}
            onUploadCustom={onUploadCustom}
            onRemoveCustom={onRemoveCustom}
            isUploading={isUploadingAmbient}
            isInFocusMode={true}
            minimalIndicator
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-900/15 p-1.5 sm:p-2 text-slate-900 transition-transform hover:scale-105 dark:border-white/20 dark:text-white"
            aria-label={t('pomodoro.focusMode.exit')}
          >
            <Minimize2 className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>
        </div>
      </div>
      <div className="absolute inset-x-0 top-14 bottom-40 flex items-center justify-center overflow-y-auto px-4 sm:top-16 sm:bottom-44 sm:px-6 lg:bottom-52 lg:px-10">
        <TimerDisplay
          sessionType={sessionType}
          timeLeft={timeLeft}
          progress={progress}
          variant="focus"
          focusTask={
            activeTask
              ? {
                  title: activeTask.title,
                  description: activeTask.description,
                  dueLabel: activeTaskDueLabel,
                  priorityLabel:
                    activeTask.priority === 'high'
                      ? language === 'en'
                        ? 'Priority: high'
                        : 'Приоритет: высокий'
                      : activeTask.priority === 'medium'
                        ? language === 'en'
                          ? 'Priority: medium'
                          : 'Приоритет: средний'
                        : activeTask.priority === 'low'
                          ? language === 'en'
                            ? 'Priority: low'
                            : 'Приоритет: низкий'
                          : undefined,
                  overdue: isActiveTaskOverdue,
                }
              : undefined
          }
          focusEmptyHint={!activeTask ? focusEmptyHint : undefined}
          language={language}
        />
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col items-center gap-3 px-4 pb-20 sm:gap-4 sm:pb-24 lg:pb-28">
        <div className="pointer-events-auto flex items-center gap-3 sm:gap-4">
          <button
            type="button"
            onClick={onReset}
            aria-label={t('pomodoro.buttons.reset')}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-900/5 hover:text-slate-600 dark:text-slate-500 dark:hover:bg-white/5 dark:hover:text-slate-300 sm:h-9 sm:w-9"
          >
            <RotateCcw className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
          <button
            type="button"
            onClick={onStartPause}
            aria-label={isRunning ? t('pomodoro.buttons.pause') : t('pomodoro.buttons.start')}
            className="relative z-0 flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl bg-[#4169FF] text-white shadow-md transition-opacity hover:bg-blue-700 sm:h-14 sm:w-14"
          >
            <div className="pointer-events-none absolute inset-0 z-0 rounded-xl bg-gradient-to-tr from-white/0 to-white opacity-30 mix-blend-hard-light"></div>
            <div className="relative z-10">{isRunning ? <Pause className="h-4 w-4 sm:h-5 sm:w-5" /> : <Play className="h-4 w-4 sm:h-5 sm:w-5" />}</div>
          </button>
          <button
            type="button"
            onClick={onSkip}
            aria-label={t('pomodoro.buttons.skip')}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-900/5 hover:text-slate-600 dark:text-slate-500 dark:hover:bg-white/5 dark:hover:text-slate-300 sm:h-9 sm:w-9"
          >
            <TimerReset className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
        </div>

        <p className="pointer-events-auto text-xs font-medium text-slate-500 dark:text-slate-400">
          {language === 'en' ? 'Today' : 'Сегодня'}:{' '}
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            {pomodorosToday} {language === 'en' ? (pomodorosToday === 1 ? 'pomodoro' : 'pomodoros') : 'помодоро'}
          </span>
        </p>
      </div>

    </motion.div>
  );
};

// ---------------------------------------------------------------------------
// Analytics donut (time breakdown by session type)
// ---------------------------------------------------------------------------
const ANALYTICS_COLORS: Record<SessionType, string> = SESSION_COLORS;

const ANALYTICS_ORDER: SessionType[] = ['work', 'longBreak', 'shortBreak'];

const polarToCartesian = (cx: number, cy: number, r: number, angleDeg: number) => {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
};

const describeArc = (cx: number, cy: number, r: number, startAngle: number, endAngle: number) => {
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, endAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 1 ${end.x} ${end.y}`;
};

const AnalyticsDonut = ({ breakdown, language }: { breakdown: Record<SessionType, number>; language: string }) => {
  const [hovered, setHovered] = useState<SessionType | null>(null);
  const total = breakdown.work + breakdown.shortBreak + breakdown.longBreak;
  const size = 148;
  const cx = size / 2;
  const cy = size / 2;
  const r = 56;
  const strokeWidth = 13;
  const gapDeg = total > 0 ? 6 : 0;

  let cursor = 0;
  const arcs = ANALYTICS_ORDER.map((type) => {
    const minutes = breakdown[type];
    if (total <= 0 || minutes <= 0) return null;
    const rawAngle = (minutes / total) * 360;
    const start = cursor;
    const segAngle = rawAngle > gapDeg * 1.2 ? rawAngle - gapDeg : rawAngle * 0.7;
    cursor += rawAngle;
    const mid = start + segAngle / 2;
    return { type, start, end: start + segAngle, mid, minutes };
  }).filter((a): a is { type: SessionType; start: number; end: number; mid: number; minutes: number } => a !== null);

  const legendItems: { type: SessionType; label: string }[] = [
    { type: 'work', label: language === 'en' ? 'Work' : 'Работа' },
    { type: 'shortBreak', label: language === 'en' ? 'Short' : 'Короткий' },
    { type: 'longBreak', label: language === 'en' ? 'Long' : 'Длинный' },
  ];

  const hoveredArc = arcs.find((a) => a.type === hovered) ?? null;
  const tooltipPos = hoveredArc ? polarToCartesian(cx, cy, r + strokeWidth / 2 + 26, hoveredArc.mid) : null;
  const tooltipLabel: Record<SessionType, string> = {
    work: language === 'en' ? 'Work' : 'Работа',
    shortBreak: language === 'en' ? 'Short break' : 'Короткий отдых',
    longBreak: language === 'en' ? 'Long break' : 'Длинный отдых',
  };

  return (
    <div className="relative mx-auto flex w-full max-w-[210px] flex-col items-center">
      <div className="relative">
        <svg width={size} height={size} role="img" aria-label={language === 'en' ? 'Time breakdown by session type' : 'Разбивка времени по типу сессии'}>
          {total <= 0 && <circle cx={cx} cy={cy} r={r} fill="none" stroke="currentColor" className="text-slate-200 dark:text-slate-700" strokeWidth={strokeWidth} />}
          {arcs.map((arc) => (
            <path
              key={arc.type}
              d={describeArc(cx, cy, r, arc.start, arc.end)}
              fill="none"
              stroke={ANALYTICS_COLORS[arc.type]}
              strokeWidth={hovered === arc.type ? strokeWidth + 2 : strokeWidth}
              strokeLinecap="round"
              className="cursor-pointer transition-[stroke-width] duration-150"
              onMouseEnter={() => setHovered(arc.type)}
              onMouseLeave={() => setHovered((current) => (current === arc.type ? null : current))}
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <p className="text-[8px] font-semibold uppercase tracking-[0.1em] text-slate-400 dark:text-slate-500">{language === 'en' ? 'Total' : 'Всего'}</p>
          <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100">
            {total > 0 ? formatDurationFromMinutes(total, language) : '—'}
          </p>
          <p className="text-[9px] text-slate-400 dark:text-slate-500">{language === 'en' ? 'all time' : 'за всё время'}</p>
        </div>
        {hoveredArc && tooltipPos && (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[10px] font-medium text-white shadow-lg dark:bg-slate-950"
            style={{ left: tooltipPos.x, top: tooltipPos.y }}
          >
            <p className="whitespace-nowrap font-semibold">{tooltipLabel[hoveredArc.type]}</p>
            <p className="whitespace-nowrap text-slate-300">{formatDurationFromMinutes(hoveredArc.minutes, language)}</p>
          </div>
        )}
      </div>
      <div className="mt-2.5 flex flex-nowrap items-center justify-center gap-x-2 whitespace-nowrap">
        {legendItems.map((item) => (
          <span key={item.type} className="inline-flex shrink-0 items-center gap-1 text-[9px] font-medium text-slate-600 dark:text-slate-300">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: ANALYTICS_COLORS[item.type] }} />
            {item.label}
          </span>
        ))}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Stats panel
// ---------------------------------------------------------------------------
const WEEKDAY_LABELS_RU = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'] as const;
const WEEKDAY_LABELS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

const WeeklyFocusBars = ({ weekMinutes, dailyTargetMinutes, language }: { weekMinutes: number[]; dailyTargetMinutes: number; language: string }) => {
  const [hovered, setHovered] = useState<number | null>(null);
  const labels = language === 'en' ? WEEKDAY_LABELS_EN : WEEKDAY_LABELS_RU;
  const fullLabels = language === 'en' ? DAY_NAMES_EN : DAY_NAMES_RU;
  const todayIndex = (() => {
    const day = new Date().getDay();
    return day === 0 ? 6 : day - 1;
  })();
  const maxScale = Math.max(dailyTargetMinutes, ...weekMinutes, 1);

  return (
    <div className="flex items-end justify-between gap-2 sm:gap-3">
      {weekMinutes.map((minutes, index) => {
        const fillPct = Math.min(100, (minutes / maxScale) * 100);
        const isToday = index === todayIndex;
        const mondayIndex = index === 6 ? 0 : index + 1;
        return (
          <div key={index} className="relative flex flex-1 flex-col items-center gap-1.5">
            {hovered === index && (
              <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1.5 -translate-x-1/2 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[10px] font-medium text-white shadow-lg dark:bg-slate-950">
                <p className="whitespace-nowrap font-semibold">{fullLabels[mondayIndex]}</p>
                <p className="whitespace-nowrap text-slate-300">{minutes > 0 ? formatDurationFromMinutes(minutes, language) : language === 'en' ? 'No focus' : 'Нет фокуса'}</p>
              </div>
            )}
            <div
              className="relative h-24 w-full max-w-[28px] cursor-pointer overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
              onMouseEnter={() => setHovered(index)}
              onMouseLeave={() => setHovered((current) => (current === index ? null : current))}
            >
              <div
                className={`absolute bottom-0 left-0 w-full rounded-full transition-all ${isToday ? 'bg-[#4169FF]' : 'bg-slate-300 dark:bg-slate-600'}`}
                style={{ height: `${fillPct}%` }}
              />
            </div>
            <span className={`text-[10px] font-medium ${isToday ? 'text-[#4169FF]' : 'text-slate-400 dark:text-slate-500'}`}>{labels[index]}</span>
          </div>
        );
      })}
    </div>
  );
};

const StatsPanel = ({
  stats,
  language = 'ru',
  durations,
  liveSessionType,
  liveTimeLeft,
  liveDurationSeconds,
}: {
  stats: StatsState;
  language?: string;
  durations?: Durations;
  liveSessionType?: SessionType;
  liveTimeLeft?: number;
  liveDurationSeconds?: number;
}) => {
  const { t } = useLanguage();

  // Fold the current session's elapsed time into the stats live — rounded
  // down to whole minutes (not seconds) so the numbers tick forward once a
  // minute instead of jittering every second. This is based on time already
  // elapsed (duration - timeLeft), not on liveIsRunning: pausing freezes
  // timeLeft in place, so the count naturally holds steady rather than
  // vanishing back to zero while paused.
  const liveElapsedMinutes =
    liveTimeLeft !== undefined && liveDurationSeconds ? Math.max(0, Math.floor((liveDurationSeconds - liveTimeLeft) / 60)) : 0;

  const metrics = useMemo(() => {
    const workHistory = stats.sessionHistory.filter((entry) => entry.type === 'work');
    const totalWorkSessions = workHistory.length;
    const totalWorkMinutesFromHistory = workHistory.reduce((sum, entry) => sum + entry.durationSeconds, 0) / 60;
    const totalActualWorkMinutes = workHistory.reduce((sum, entry) => sum + (entry.actualDurationSeconds ?? entry.durationSeconds), 0) / 60;
    const completedSessions = workHistory.filter((entry) => entry.wasCompleted !== false);
    const completedCount = completedSessions.length;

    const uniqueDays = new Set(workHistory.map((entry) => entry.date));
    const daysCount = uniqueDays.size;
    const averagePerDay = daysCount ? totalWorkSessions / daysCount : 0;
    const productivityMinutesPerDay = daysCount ? totalActualWorkMinutes / daysCount : 0;

    const dayTotals = new Map<number, { actualMinutes: number; sessions: number }>();
    workHistory.forEach((entry) => {
      const day = new Date(`${entry.date}T00:00:00`).getDay();
      const current = dayTotals.get(day) ?? { actualMinutes: 0, sessions: 0 };
      current.actualMinutes += (entry.actualDurationSeconds ?? entry.durationSeconds) / 60;
      current.sessions += 1;
      dayTotals.set(day, current);
    });

    let bestDayLabel = '—';
    let bestDaySessions = 0;
    if (dayTotals.size > 0) {
      const [bestDayIndex, data] = [...dayTotals.entries()].sort((a, b) => b[1].actualMinutes - a[1].actualMinutes)[0];
      const DAY_NAMES = language === 'en' ? DAY_NAMES_EN : DAY_NAMES_RU;
      bestDayLabel = DAY_NAMES[bestDayIndex];
      bestDaySessions = data.sessions;
    }

    const unfinished = stats.unfinishedSessions ?? 0;
    const interruptedInHistory = workHistory.filter((entry) => entry.wasCompleted === false).length;
    // Current interruptions already live in sessionHistory. Only add older
    // counter-only interruptions that are not represented there, otherwise
    // the same reset is counted twice in the efficiency denominator.
    const legacyInterruptions = Math.max(0, unfinished - interruptedInHistory);
    const efficiencyDenominator = totalWorkSessions + legacyInterruptions;
    const efficiency = efficiencyDenominator > 0 ? Math.round((completedCount / efficiencyDenominator) * 100) : null;
    const timeEfficiency = totalWorkMinutesFromHistory > 0 ? Math.round((totalActualWorkMinutes / totalWorkMinutesFromHistory) * 100) : null;

    const pomodoroText = language === 'en' ? 'pomodoros' : 'помодоро';

    const minutesByType: Record<SessionType, number> = { work: 0, shortBreak: 0, longBreak: 0 };
    stats.sessionHistory.forEach((entry) => {
      const actualMinutes = (entry.actualDurationSeconds ?? entry.durationSeconds) / 60;
      minutesByType[entry.type] = (minutesByType[entry.type] ?? 0) + actualMinutes;
    });
    // Fold in the currently running session's elapsed time (already rounded
    // to whole minutes above) so Analytics ticks forward live, not just once
    // the session finishes and lands in sessionHistory.
    if (liveSessionType && liveElapsedMinutes > 0) {
      minutesByType[liveSessionType] = (minutesByType[liveSessionType] ?? 0) + liveElapsedMinutes;
    }
    const totalTrackedMinutes = minutesByType.work + minutesByType.shortBreak + minutesByType.longBreak;

    const now = new Date();
    const todayMondayIndex = now.getDay() === 0 ? 6 : now.getDay() - 1;
    const weekStart = new Date(now);
    weekStart.setHours(0, 0, 0, 0);
    weekStart.setDate(weekStart.getDate() - todayMondayIndex);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 7);

    const weekMinutes = [0, 0, 0, 0, 0, 0, 0];
    workHistory.forEach((entry) => {
      const entryDate = new Date(`${entry.date}T00:00:00`);
      if (entryDate >= weekStart && entryDate < weekEnd) {
        const mondayIndex = entryDate.getDay() === 0 ? 6 : entryDate.getDay() - 1;
        weekMinutes[mondayIndex] += (entry.actualDurationSeconds ?? entry.durationSeconds) / 60;
      }
    });
    // Same live fold-in for "Focus this week" — only counts toward today's
    // bar, and only while an actual work session is running.
    if (liveSessionType === 'work' && liveElapsedMinutes > 0) {
      weekMinutes[todayMondayIndex] += liveElapsedMinutes;
    }
    const totalWeekMinutes = weekMinutes.reduce((sum, value) => sum + value, 0);

    return {
      breakdown: minutesByType,
      totalTrackedMinutes,
      weekMinutes,
      totalWeekMinutes,
      totalWorkLabel: totalWorkMinutesFromHistory > 0 ? formatDurationFromMinutes(totalWorkMinutesFromHistory, language) : '—',
      totalActualWorkLabel: totalActualWorkMinutes > 0 ? formatDurationFromMinutes(totalActualWorkMinutes, language) : '—',
      timeEfficiencyLabel: timeEfficiency === null ? '—' : `${timeEfficiency}%`,
      bestDay: { label: bestDayLabel, hint: bestDaySessions > 0 ? `${bestDaySessions} ${pomodoroText}` : '—' },
      avgPerDayLabel: daysCount ? numberFormatterOneDecimal.format(averagePerDay) : '—',
      productivityLabel: daysCount ? formatDurationFromMinutes(productivityMinutesPerDay, language) : '—',
      lastActiveLabel: stats.lastActiveDate
        ? formatRelativeDateLabel(stats.lastActiveDate, t('widgets.timeBasedSections.status.today'), t('widgets.timeBasedSections.status.yesterday'), language as 'en' | 'ru')
        : '—',
      efficiencyLabel: efficiency === null ? '—' : `${efficiency}%`,
      hasEfficiencyData: efficiency !== null,
      unfinishedLabel: unfinished.toString(),
      pomodorosToday: stats.pomodorosToday,
      currentStreak: stats.currentStreak,
      bestStreak: stats.bestStreak,
    };
  }, [stats, language, t, liveSessionType, liveElapsedMinutes]);

  const StatCard = ({ label, value, hint }: { label: string; value: string | number; hint?: string }) => (
    <div className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900">
      <p className="text-[10px] font-medium uppercase tracking-[0.1em] text-slate-400">{label}</p>
      <p className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">{value}</p>
      {hint && <p className="mt-0.5 text-[10px] text-slate-400">{hint}</p>}
    </div>
  );

  return (
    <div className="grid w-full grid-cols-2 gap-2 sm:grid-cols-3">
      <StatCard label={language === 'en' ? 'Today' : 'Сегодня'} value={metrics.pomodorosToday} hint={language === 'en' ? 'pomodoros' : 'помодоро'} />
      <StatCard label={language === 'en' ? 'Streak' : 'Серия'} value={metrics.currentStreak} hint={language === 'en' ? `best: ${metrics.bestStreak}` : `лучшая: ${metrics.bestStreak}`} />
      <StatCard
        label={language === 'en' ? 'Efficiency' : 'Эффективность'}
        value={metrics.efficiencyLabel}
        hint={
          metrics.hasEfficiencyData
            ? language === 'en'
              ? `${metrics.unfinishedLabel} interrupted`
              : `${metrics.unfinishedLabel} прервано`
            : language === 'en'
              ? 'No sessions yet'
              : 'Сессий пока нет'
        }
      />
      <StatCard label={language === 'en' ? 'Total focused' : 'Всего в фокусе'} value={metrics.totalActualWorkLabel} hint={language === 'en' ? `of ${metrics.totalWorkLabel} planned` : `из ${metrics.totalWorkLabel} по плану`} />
      <StatCard label={language === 'en' ? 'Best day' : 'Лучший день'} value={metrics.bestDay.label} hint={metrics.bestDay.hint} />
      <StatCard
        label={language === 'en' ? 'Pomodoros / day' : 'Помодоро в день'}
        value={metrics.avgPerDayLabel}
        hint={metrics.productivityLabel !== '—' ? `≈ ${metrics.productivityLabel} ${language === 'en' ? 'focused' : 'в фокусе'}` : metrics.productivityLabel}
      />
      <div className="col-span-2 sm:col-span-3 rounded-lg border border-slate-200 bg-white p-2.5 text-[11px] text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
        {language === 'en' ? 'Last active session' : 'Последняя активная сессия'}: <span className="font-semibold text-slate-700 dark:text-slate-200">{metrics.lastActiveLabel}</span>
      </div>
      <div className="col-span-2 grid grid-cols-2 gap-2 sm:col-span-3">
        <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400">{language === 'en' ? 'Focus this week' : 'Фокус за неделю'}</p>
          <p className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">{formatDurationFromMinutes(metrics.totalWeekMinutes, language)}</p>
          <p className="text-[10px] text-slate-400">
            {language === 'en' ? 'of' : 'из'} {Math.round((durations?.work ?? 25) * 7)} {language === 'en' ? 'min' : 'мин'}
          </p>
          <div className="mt-4">
            <WeeklyFocusBars weekMinutes={metrics.weekMinutes} dailyTargetMinutes={durations?.work ?? 25} language={language} />
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400">{language === 'en' ? 'Analytics' : 'Аналитика'}</p>
          <AnalyticsDonut breakdown={metrics.breakdown} language={language} />
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Settings modal
// ---------------------------------------------------------------------------
const SettingsModal = ({
  open,
  onClose,
  durations,
  onUpdateDurations,
  settings,
  onUpdateSettings,
}: {
  open: boolean;
  onClose: () => void;
  durations: Durations;
  onUpdateDurations: (type: SessionType, value: number) => void;
  settings: SettingsState;
  onUpdateSettings: (updater: (prev: SettingsState) => SettingsState) => void;
}) => {
  const { t } = useLanguage();

  const getSessionLabel = (type: SessionType): string => {
    switch (type) {
      case 'work':
        return t('pomodoro.settings.work');
      case 'shortBreak':
        return t('pomodoro.settings.shortBreak');
      case 'longBreak':
        return t('pomodoro.settings.longBreak');
    }
  };

  const modalContent = (
    <AnimatePresence mode="wait">
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={MODAL_OVERLAY_TRANSITION} className="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-900/70 p-3" onClick={onClose}>
          <motion.div
            initial={MODAL_ANIMATION.initial}
            animate={MODAL_ANIMATION.animate}
            exit={MODAL_ANIMATION.exit}
            transition={MODAL_TRANSITION}
            className="relative flex w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900 max-h-[calc(100vh-4rem)] sm:max-h-[85vh] sm:p-8"
            role="dialog"
            aria-modal="true"
            aria-label={t('pomodoro.settings.title')}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-center text-sm font-bold text-slate-900 dark:text-slate-100">{t('pomodoro.settings.title')}</h2>
            <p className="mt-1 text-center text-xs text-slate-500 dark:text-slate-400">{t('pomodoro.settings.description')}</p>

            <div className="mt-2 flex-1 space-y-6 overflow-y-auto pr-1 sm:pr-2 scrollbar-thin scrollbar-track-slate-100 scrollbar-thumb-slate-300 dark:scrollbar-track-slate-800 dark:scrollbar-thumb-slate-600">
              <section className="space-y-2.5">
                <h3 className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 dark:text-slate-500">{t('pomodoro.settings.sessionDuration')}</h3>
                <div className="mt-2.5 space-y-4">
                  {(Object.keys(durations) as SessionType[]).map((type) => (
                    <div key={type}>
                      <div className="mb-1.5 flex justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
                        <span>{getSessionLabel(type)}</span>
                        <span>
                          {durations[type]} {t('pomodoro.settings.minutes')}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={type === 'work' ? 15 : 3}
                        max={type === 'work' ? 60 : 30}
                        step={1}
                        value={durations[type]}
                        onChange={(event) => onUpdateDurations(type, Number(event.target.value))}
                        className="w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-[#4169FF] dark:bg-slate-700 h-1.5"
                      />
                    </div>
                  ))}
                </div>
              </section>

              <section className="space-y-2.5">
                <h3 className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 dark:text-slate-500">{t('pomodoro.settings.notifications')}</h3>
                <div className="mt-2.5 space-y-2.5">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-xs text-slate-600 dark:text-slate-300">{t('pomodoro.settings.browserNotifications')}</span>
                    <div className="relative inline-flex items-center">
                      <input type="checkbox" checked={settings.notifications} onChange={(event) => onUpdateSettings((prev) => ({ ...prev, notifications: event.target.checked }))} className="sr-only" />
                      <div className={`relative h-4 w-7 rounded-full transition-colors duration-200 ${settings.notifications ? 'bg-emerald-500' : 'bg-gray-200 dark:bg-gray-700'}`}>
                        <div className={`absolute top-0.5 left-0.5 h-3 w-3 rounded-full bg-white border border-gray-200 dark:border-gray-600 transition-transform duration-200 ${settings.notifications ? 'translate-x-3' : 'translate-x-0'}`} />
                      </div>
                    </div>
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-xs text-slate-600 dark:text-slate-300">{t('pomodoro.settings.timerSound')}</span>
                    <div className="relative inline-flex items-center">
                      <input
                        type="checkbox"
                        checked={settings.sound !== 'mute'}
                        onChange={(event) => onUpdateSettings((prev) => ({ ...prev, sound: event.target.checked ? (prev.sound === 'mute' ? 'bell' : prev.sound) : 'mute' }))}
                        className="sr-only"
                      />
                      <div className={`relative h-4 w-7 rounded-full transition-colors duration-200 ${settings.sound !== 'mute' ? 'bg-emerald-500' : 'bg-gray-200 dark:bg-gray-700'}`}>
                        <div className={`absolute top-0.5 left-0.5 h-3 w-3 rounded-full bg-white border border-gray-200 dark:border-gray-600 transition-transform duration-200 ${settings.sound !== 'mute' ? 'translate-x-3' : 'translate-x-0'}`} />
                      </div>
                    </div>
                  </label>
                </div>
              </section>

              <section className="space-y-2.5">
                <h3 className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 dark:text-slate-500">{t('pomodoro.settings.automation')}</h3>
                <div className="mt-2.5 space-y-2.5">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-xs text-slate-600 dark:text-slate-300">{t('pomodoro.settings.autoStartBreaks')}</span>
                    <div className="relative inline-flex items-center">
                      <input type="checkbox" checked={settings.autoStartBreaks} onChange={(event) => onUpdateSettings((prev) => ({ ...prev, autoStartBreaks: event.target.checked }))} className="sr-only" />
                      <div className={`relative h-4 w-7 rounded-full transition-colors duration-200 ${settings.autoStartBreaks ? 'bg-emerald-500' : 'bg-gray-200 dark:bg-gray-700'}`}>
                        <div className={`absolute top-0.5 left-0.5 h-3 w-3 rounded-full bg-white border border-gray-200 dark:border-gray-600 transition-transform duration-200 ${settings.autoStartBreaks ? 'translate-x-3' : 'translate-x-0'}`} />
                      </div>
                    </div>
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-xs text-slate-600 dark:text-slate-300">{t('pomodoro.settings.autoStartWork')}</span>
                    <div className="relative inline-flex items-center">
                      <input type="checkbox" checked={settings.autoStartWork} onChange={(event) => onUpdateSettings((prev) => ({ ...prev, autoStartWork: event.target.checked }))} className="sr-only" />
                      <div className={`relative h-4 w-7 rounded-full transition-colors duration-200 ${settings.autoStartWork ? 'bg-emerald-500' : 'bg-gray-200 dark:bg-gray-700'}`}>
                        <div className={`absolute top-0.5 left-0.5 h-3 w-3 rounded-full bg-white border border-gray-200 dark:border-gray-600 transition-transform duration-200 ${settings.autoStartWork ? 'translate-x-3' : 'translate-x-0'}`} />
                      </div>
                    </div>
                  </label>
                </div>
              </section>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return createPortal(modalContent, typeof document !== 'undefined' ? document.body : ({} as HTMLElement));
};

// ---------------------------------------------------------------------------
// About modal
// ---------------------------------------------------------------------------
const AboutModal = ({
  open,
  onClose,
  onOpenTutorial,
  onOpenFeedback,
  language,
}: {
  open: boolean;
  onClose: () => void;
  onOpenTutorial: () => void;
  onOpenFeedback: () => void;
  language: string;
}) => {
  const modalContent = (
    <AnimatePresence mode="wait">
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={MODAL_OVERLAY_TRANSITION} className="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-900/70 p-3" onClick={onClose}>
          <motion.div
            initial={MODAL_ANIMATION.initial}
            animate={MODAL_ANIMATION.animate}
            exit={MODAL_ANIMATION.exit}
            transition={MODAL_TRANSITION}
            className="relative flex w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900 max-h-[calc(100vh-4rem)] sm:max-h-[85vh] sm:p-8"
            role="dialog"
            aria-modal="true"
            aria-label={language === 'en' ? 'About the app' : 'О приложении'}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-center text-sm font-bold text-slate-900 dark:text-slate-100">{language === 'en' ? 'About the app' : 'О приложении'}</h2>

            <div className="mt-2 flex-1 space-y-6 overflow-y-auto pr-1 sm:pr-2 scrollbar-thin scrollbar-track-slate-100 scrollbar-thumb-slate-300 dark:scrollbar-track-slate-800 dark:scrollbar-thumb-slate-600">
              <div className="flex flex-col items-center gap-3 pt-2 text-center">
                <img src="/icon-192.png?v=2" alt="" width="64" height="64" className="h-16 w-16" aria-hidden="true" />
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">{language === 'en' ? 'Pomodoro' : 'Помодоро'}</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {language === 'en' ? 'A timer for calm, focused work.' : 'Таймер для спокойной и сосредоточенной работы.'}
                </p>
              </div>

              <div className="space-y-1 border-t border-slate-100 pt-1 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onOpenTutorial}
                  className="flex w-full items-center gap-2.5 rounded-lg px-1 py-2.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60"
                >
                  <HelpCircle className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
                  <span className="flex-1 text-xs font-medium text-slate-700 dark:text-slate-200">{language === 'en' ? 'How Pomodoro works' : 'Как работает Помодоро'}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 dark:text-slate-600" />
                </button>
                <div className="border-t border-slate-100 dark:border-slate-800" />
                <button
                  type="button"
                  onClick={onOpenFeedback}
                  className="flex w-full items-center gap-2.5 rounded-lg px-1 py-2.5 text-left transition-colors hover:bg-emerald-50 dark:hover:bg-emerald-500/10"
                >
                  <MessageCircle className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span className="flex-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">{language === 'en' ? 'Leave feedback' : 'Оставить отзыв'}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-emerald-300 dark:text-emerald-500/60" />
                </button>
                <div className="border-t border-slate-100 dark:border-slate-800" />
                <a
                  href={FOUNDER_SITE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center gap-2.5 rounded-lg px-1 py-2.5 text-left transition-colors hover:bg-blue-50 dark:hover:bg-blue-500/10"
                >
                  <ExternalLink className="h-4 w-4 shrink-0 text-blue-400" />
                  <span className="flex-1 text-xs font-medium text-blue-600 dark:text-blue-400">{language === 'en' ? "Founder's website" : 'Сайт основателя'}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-blue-300 dark:text-blue-500/60" />
                </a>
                <div className="border-t border-slate-100 dark:border-slate-800" />
                <a
                  href={BOOSTY_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center gap-2.5 rounded-lg px-1 py-2.5 text-left transition-colors hover:bg-rose-50 dark:hover:bg-rose-500/10"
                >
                  <Heart className="h-4 w-4 shrink-0 text-rose-400" />
                  <span className="flex-1 text-xs font-medium text-rose-500 dark:text-rose-400">{language === 'en' ? 'Support the project' : 'Поддержать проект'}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-rose-300 dark:text-rose-500/60" />
                </a>
              </div>

              <nav className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-slate-100 pt-3 text-[11px] dark:border-slate-800" aria-label={language === 'en' ? 'Legal information' : 'Правовая информация'}>
                <a href={language === 'en' ? '/en/privacy/' : '/privacy/'} className="text-slate-500 underline-offset-4 hover:text-blue-600 hover:underline dark:text-slate-400 dark:hover:text-blue-400">
                  {language === 'en' ? 'Privacy' : 'Конфиденциальность'}
                </a>
                <a href={language === 'en' ? '/en/terms/' : '/terms/'} className="text-slate-500 underline-offset-4 hover:text-blue-600 hover:underline dark:text-slate-400 dark:hover:text-blue-400">
                  {language === 'en' ? 'Terms' : 'Условия использования'}
                </a>
              </nav>

              <div className="flex items-center justify-end border-t border-slate-100 pt-3 text-[10px] text-slate-400 dark:border-slate-800 dark:text-slate-500">
                <span>{language === 'en' ? 'Version 1.0.0' : 'Версия 1.0.0'}</span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return createPortal(modalContent, typeof document !== 'undefined' ? document.body : ({} as HTMLElement));
};

// ---------------------------------------------------------------------------
// Feedback modal
// ---------------------------------------------------------------------------
// Free, backend-less feedback delivery via Formspree (https://formspree.io).
// Create a free Formspree account, add a form, and paste your own form ID
// below — the free tier covers 50 submissions/month, which is plenty for
// in-app feedback on a small project.
const FEEDBACK_FORM_ENDPOINT = 'https://formspree.io/f/xljrkqdp';

type FeedbackStatus = 'idle' | 'submitting' | 'success' | 'error';

const FeedbackModal = ({ open, onClose, language }: { open: boolean; onClose: () => void; language: string }) => {
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<FeedbackStatus>('idle');

  const handleClose = () => {
    onClose();
    // Reset a moment after the close animation so the form doesn't visibly
    // flash back to empty while it's still fading out.
    window.setTimeout(() => {
      setMessage('');
      setEmail('');
      setStatus('idle');
    }, 250);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!message.trim() || status === 'submitting') return;
    setStatus('submitting');
    try {
      const response = await fetch(FEEDBACK_FORM_ENDPOINT, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, email: email || undefined, source: 'Pomodoro app' }),
      });
      if (!response.ok) throw new Error('Request failed');
      setStatus('success');
    } catch {
      setStatus('error');
    }
  };

  const modalContent = (
    <AnimatePresence mode="wait">
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={MODAL_OVERLAY_TRANSITION}
          className="fixed inset-0 z-[1150] flex items-center justify-center bg-slate-900/70 p-3"
          onClick={handleClose}
        >
          <motion.div
            initial={MODAL_ANIMATION.initial}
            animate={MODAL_ANIMATION.animate}
            exit={MODAL_ANIMATION.exit}
            transition={MODAL_TRANSITION}
            className="relative flex w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:p-8"
            role="dialog"
            aria-modal="true"
            aria-label={language === 'en' ? 'Leave feedback' : 'Оставить отзыв'}
            onClick={(e) => e.stopPropagation()}
          >
            {status === 'success' ? (
              <div className="flex flex-col items-center gap-3 py-4 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-500/10">
                  <Check className="h-6 w-6 text-emerald-500" />
                </span>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">{language === 'en' ? 'Thank you!' : 'Спасибо!'}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {language === 'en' ? "We've received your feedback and will take a look." : 'Мы получили ваш отзыв и обязательно его рассмотрим.'}
                </p>
                <button
                  type="button"
                  onClick={handleClose}
                  className="mt-2 rounded-lg bg-[#4169FF] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
                >
                  {language === 'en' ? 'Close' : 'Закрыть'}
                </button>
              </div>
            ) : (
              <>
                <h2 className="text-center text-sm font-bold text-slate-900 dark:text-slate-100">{language === 'en' ? 'Leave feedback' : 'Оставить отзыв'}</h2>
                <p className="mt-1 text-center text-xs text-slate-500 dark:text-slate-400">
                  {language === 'en' ? "Tell us what's working and what isn't." : 'Расскажите, что нравится, а что стоит улучшить.'}
                </p>

                <form onSubmit={handleSubmit} className="mt-4 space-y-3">
                  <textarea
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    required
                    rows={4}
                    placeholder={language === 'en' ? 'Your feedback…' : 'Ваш отзыв…'}
                    className="w-full resize-none rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700 outline-none transition-colors focus:border-[#4169FF] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  />
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder={language === 'en' ? 'Email or a link to your profile on any social network' : 'Email или ссылка на ваш профиль в любой соц.сети'}
                    className="w-full rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700 outline-none transition-colors focus:border-[#4169FF] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  />

                  {status === 'error' && (
                    <p className="text-xs font-medium text-red-500">
                      {language === 'en' ? 'Something went wrong. Please try again.' : 'Что-то пошло не так. Попробуйте ещё раз.'}
                    </p>
                  )}

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleClose}
                      className="rounded-lg px-4 py-2 text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                    >
                      {language === 'en' ? 'Cancel' : 'Отмена'}
                    </button>
                    <button
                      type="submit"
                      disabled={status === 'submitting' || !message.trim()}
                      className="relative z-0 overflow-hidden rounded-lg bg-[#4169FF] px-4 py-2 text-xs font-semibold text-white shadow-md transition-opacity hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <div className="pointer-events-none absolute inset-0 z-0 rounded-lg bg-gradient-to-tr from-white/0 to-white opacity-30 mix-blend-hard-light" />
                      <span className="relative z-10">
                        {status === 'submitting' ? (language === 'en' ? 'Sending…' : 'Отправка…') : language === 'en' ? 'Send' : 'Отправить'}
                      </span>
                    </button>
                  </div>
                </form>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return createPortal(modalContent, typeof document !== 'undefined' ? document.body : ({} as HTMLElement));
};

// ---------------------------------------------------------------------------
// Toasts
// ---------------------------------------------------------------------------
const Toasts = ({ toasts, dismiss }: { toasts: Toast[]; dismiss: (id: string) => void }) => (
  <div className="pointer-events-none fixed bottom-6 right-4 flex flex-col gap-2 sm:right-6 z-[1200]">
    <AnimatePresence>
      {toasts.map((toast) => (
        <motion.div
          key={toast.id}
          initial={{ opacity: 0, y: 10, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.95 }}
          className="pointer-events-auto flex w-[calc(100vw-2rem)] max-w-[280px] items-start gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium leading-relaxed text-slate-700 shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          {toast.icon && <span className="shrink-0 self-center text-sm leading-none" aria-hidden="true">🍅</span>}
          <span className="flex-1 whitespace-pre-line">{toast.message}</span>
          <button onClick={() => dismiss(toast.id)} className="shrink-0 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
            <X className="h-3.5 w-3.5" />
          </button>
        </motion.div>
      ))}
    </AnimatePresence>
  </div>
);

// ---------------------------------------------------------------------------
// Cookie consent — analytics only ever runs once the visitor agrees
// ---------------------------------------------------------------------------
const CookieConsentBanner = ({ onAccept, language }: { onAccept: () => void; language: string }) => {
  const [rotation, setRotation] = useState(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let frame = 0;
    const updateRotation = () => {
      frame = 0;
      setRotation(window.scrollY * 0.12);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(updateRotation);
    };

    updateRotation();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <motion.div
    initial={{ opacity: 0, y: 12 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: 12 }}
    className="pointer-events-none fixed inset-x-0 bottom-6 z-[1300] flex justify-center px-4 sm:justify-end sm:pr-6"
  >
    <div className="pointer-events-auto relative z-0 flex max-w-lg items-center gap-3 overflow-hidden rounded-2xl bg-[#4D8EF6] px-4 py-3 shadow-md">
      <div className="pointer-events-none absolute inset-0 z-0 rounded-2xl bg-gradient-to-tr from-white/0 to-white opacity-30 mix-blend-hard-light" />
      <img
        src="/cookie-XWPAT3wa.webp"
        alt=""
        className="relative z-10 h-9 w-9 shrink-0 rounded-full object-cover transition-transform duration-150 ease-out"
        style={{ transform: `rotate(${rotation}deg)` }}
      />
      <p className="relative z-10 flex-1 text-xs font-medium text-white sm:text-sm">
        {language === 'en' ? 'We use cookies.' : 'Мы используем cookies.'}
      </p>
      <div className="relative z-10 flex shrink-0">
        <button type="button" onClick={onAccept} className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#326FCF] transition-colors hover:bg-white/90">
          {language === 'en' ? 'OK' : 'Хорошо'}
        </button>
      </div>
    </div>
    </motion.div>
  );
};

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------
export default function PomodoroPage() {
  const { tasks, updateTask, toggleTaskCompletion, addTask, removeTask } = useTasks();
  const { language, toggleLanguage } = useLanguage();
  const { isDark, toggle: toggleDarkMode } = useDarkMode();

  const getInitialState = useMemo(() => {
    if (typeof window === 'undefined') {
      return {
        durations: DEFAULT_DURATIONS,
        settings: DEFAULT_SETTINGS,
        stats: DEFAULT_STATS,
        ui: { sessionType: 'work' as SessionType, timeLeft: DEFAULT_DURATIONS.work * 60, isRunning: false, durationSeconds: DEFAULT_DURATIONS.work * 60, updatedAt: Date.now() },
      };
    }
    try {
      const storedDurations = JSON.parse(localStorage.getItem(STORAGE_KEYS.durations) ?? 'null') ?? DEFAULT_DURATIONS;
      const storedSettings = JSON.parse(localStorage.getItem(STORAGE_KEYS.settings) ?? 'null') ?? DEFAULT_SETTINGS;
      const storedStatsRaw = JSON.parse(localStorage.getItem(STORAGE_KEYS.stats) ?? 'null') ?? {};
      const sessionHistory: FocusHistoryEntry[] = Array.isArray(storedStatsRaw.sessionHistory)
        ? storedStatsRaw.sessionHistory
            .map((entry: any) => {
              if (!entry || typeof entry !== 'object') return null;
              const type: SessionType = entry.type === 'shortBreak' || entry.type === 'longBreak' ? entry.type : 'work';
              const durationSeconds = Number.isFinite(entry.durationSeconds) ? Math.max(0, Number(entry.durationSeconds)) : DEFAULT_DURATIONS[type] * 60;
              const actualDurationSeconds = Number.isFinite(entry.actualDurationSeconds) ? Math.max(0, Number(entry.actualDurationSeconds)) : durationSeconds;
              const date = typeof entry.date === 'string' ? entry.date : getTodayISO();
              return {
                id: typeof entry.id === 'string' ? entry.id : `session-${date}-${durationSeconds}`,
                type,
                date,
                startedAt: typeof entry.startedAt === 'string' ? entry.startedAt : new Date().toISOString(),
                completedAt: typeof entry.completedAt === 'string' ? entry.completedAt : new Date().toISOString(),
                durationSeconds,
                actualDurationSeconds,
                taskId: typeof entry.taskId === 'string' ? entry.taskId : null,
                wasCompleted: typeof entry.wasCompleted === 'boolean' ? entry.wasCompleted : true,
              } as FocusHistoryEntry;
            })
            .filter((entry: FocusHistoryEntry | null): entry is FocusHistoryEntry => Boolean(entry))
        : [];

      const sanitizedStats: StatsState = {
        ...DEFAULT_STATS,
        ...storedStatsRaw,
        sessionHistory,
        totalSessions: storedStatsRaw.totalSessions ?? sessionHistory.length,
        bestStreak: storedStatsRaw.bestStreak ?? (typeof storedStatsRaw.currentStreak === 'number' ? storedStatsRaw.currentStreak : DEFAULT_STATS.bestStreak),
        currentStreak: typeof storedStatsRaw.currentStreak === 'number' ? storedStatsRaw.currentStreak : DEFAULT_STATS.currentStreak,
        pomodorosToday: typeof storedStatsRaw.pomodorosToday === 'number' ? storedStatsRaw.pomodorosToday : DEFAULT_STATS.pomodorosToday,
        totalFocusMinutes: typeof storedStatsRaw.totalFocusMinutes === 'number' ? storedStatsRaw.totalFocusMinutes : DEFAULT_STATS.totalFocusMinutes,
        unfinishedSessions: typeof storedStatsRaw.unfinishedSessions === 'number' ? storedStatsRaw.unfinishedSessions : DEFAULT_STATS.unfinishedSessions,
        lastActiveDate: typeof storedStatsRaw.lastActiveDate === 'string' ? storedStatsRaw.lastActiveDate : DEFAULT_STATS.lastActiveDate,
      };

      const rawUi = JSON.parse(localStorage.getItem(STORAGE_KEYS.state) ?? 'null') ?? {
        sessionType: 'work',
        timeLeft: DEFAULT_DURATIONS.work * 60,
        isRunning: false,
        updatedAt: Date.now(),
        durationSeconds: DEFAULT_DURATIONS.work * 60,
      };

      const sessionType = (rawUi.sessionType as SessionType) ?? 'work';
      const baseDuration = Math.max(ensurePositiveInt(storedDurations[sessionType], DEFAULT_DURATIONS[sessionType]), 1);
      const defaultTime = baseDuration * 60;
      const storedTime = Number.isFinite(rawUi.timeLeft) ? Math.max(0, Number(rawUi.timeLeft)) : defaultTime;
      const updatedAt = typeof rawUi.updatedAt === 'number' ? rawUi.updatedAt : Date.now();
      const wasRunning = Boolean(rawUi.isRunning);
      const now = Date.now();
      const elapsed = wasRunning ? Math.max(0, Math.floor((now - updatedAt) / 1000)) : 0;
      const adjustedTimeLeft = Math.max(0, Math.round(storedTime) - elapsed);

      return {
        durations: storedDurations,
        settings: storedSettings,
        stats: sanitizedStats,
        ui: { sessionType, timeLeft: adjustedTimeLeft, isRunning: wasRunning && adjustedTimeLeft > 0, durationSeconds: rawUi.durationSeconds ?? defaultTime, updatedAt },
      };
    } catch (error) {
      console.warn('Failed to read Pomodoro state from storage', error);
      return {
        durations: DEFAULT_DURATIONS,
        settings: DEFAULT_SETTINGS,
        stats: DEFAULT_STATS,
        ui: { sessionType: 'work' as SessionType, timeLeft: DEFAULT_DURATIONS.work * 60, isRunning: false, durationSeconds: DEFAULT_DURATIONS.work * 60, updatedAt: Date.now() },
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const initialSessionType = (getInitialState.ui.sessionType as SessionType) ?? 'work';
  const initialDurationMinutes = ensurePositiveInt(getInitialState.durations[initialSessionType], DEFAULT_DURATIONS[initialSessionType]);
  const initialDurationSeconds = initialDurationMinutes * 60;
  const initialRawTimeLeft = Number.isFinite(getInitialState.ui.timeLeft) ? Math.max(0, Number(getInitialState.ui.timeLeft)) : initialDurationSeconds;
  const initialTimeLeft = Math.min(initialDurationSeconds, initialRawTimeLeft);
  const initialIsRunning = Boolean(getInitialState.ui.isRunning) && initialTimeLeft > 0;

  const [durations, setDurations] = useState<Durations>(() => ({
    work: ensurePositiveInt(getInitialState.durations.work, DEFAULT_DURATIONS.work),
    shortBreak: ensurePositiveInt(getInitialState.durations.shortBreak, DEFAULT_DURATIONS.shortBreak),
    longBreak: ensurePositiveInt(getInitialState.durations.longBreak, DEFAULT_DURATIONS.longBreak),
  }));
  const [settings, setSettings] = useState<SettingsState>(() => {
    const merged = { ...DEFAULT_SETTINGS, ...getInitialState.settings };
    const ambientTrack = AMBIENT_SOUNDS.find((sound) => sound.id === merged.ambientTrack)?.id ?? DEFAULT_SETTINGS.ambientTrack;
    return { ...merged, volume: Math.min(Math.max(merged.volume ?? DEFAULT_SETTINGS.volume, 0), 100), ambientVolume: Math.min(Math.max(merged.ambientVolume ?? DEFAULT_SETTINGS.ambientVolume, 0), 100), ambientTrack };
  });
  const [customTracks, setCustomTracks] = useState<AmbientTrack[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const stored = JSON.parse(window.localStorage.getItem(CUSTOM_AMBIENT_STORAGE_KEY) ?? '[]');
      if (Array.isArray(stored)) {
        return stored
          .filter((track) => track && typeof track.id === 'string' && typeof track.url === 'string' && typeof track.label === 'string')
          .map((track) => ({ id: track.id as AmbientTrackId, label: track.label, description: track.description ?? 'Ваш звук', url: track.url, isCustom: true }));
      }
    } catch (error) {
      console.warn('Failed to load custom ambient sounds', error);
    }
    return [];
  });
  const [stats, setStats] = useState<StatsState>(() => ({ ...DEFAULT_STATS, ...getInitialState.stats, sessionHistory: [...getInitialState.stats.sessionHistory].slice(-SESSION_HISTORY_LIMIT) }));

  const [sessionType, setSessionType] = useState<SessionType>(initialSessionType);
  const [timeLeft, setTimeLeft] = useState<number>(initialTimeLeft);
  const [isRunning, setIsRunning] = useState<boolean>(initialIsRunning);
  const [sessionStartedAt, setSessionStartedAt] = useState<number | null>(null);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [cookieConsent, setCookieConsent] = useLocalStorage<'accepted' | 'declined' | 'pending'>('pomodoro-cookie-consent', 'pending');
  const [headerMenuOpen, setHeaderMenuOpen] = useState<boolean>(false);
  const [ambientPanelOpen, setAmbientPanelOpen] = useState<boolean>(false);
  const [focusModeOpen, setFocusModeOpen] = useState<boolean>(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [isUploadingAmbient, setIsUploadingAmbient] = useState<boolean>(false);
  const [infoTab, setInfoTab] = useLocalStorage<'task' | 'stats'>('pomodoro:infoTab', 'task');
  const [tutorialOpen, setTutorialOpen] = useState<boolean>(false);
  const [aboutOpen, setAboutOpen] = useState<boolean>(false);
  const [feedbackOpen, setFeedbackOpen] = useState<boolean>(false);
  const [showResetConfirm, setShowResetConfirm] = useState<boolean>(false);
  const [showSkipConfirm, setShowSkipConfirm] = useState<boolean>(false);
  // Remembers that the tutorial was opened from within "About the app", so
  // closing the tutorial can return the user to that modal instead of
  // dropping them back on the main screen.
  const [tutorialReturnsToAbout, setTutorialReturnsToAbout] = useState<boolean>(false);

  const [showTaskCompleteDialog, setShowTaskCompleteDialog] = useState<boolean>(false);
  const [pendingSessionType, setPendingSessionType] = useState<SessionType | null>(null);
  const [showConfetti, setShowConfetti] = useState<boolean>(false);
  const [isLargeTimer, setIsLargeTimer] = useState<boolean>(() => (typeof window === 'undefined' ? false : window.matchMedia('(min-width: 768px)').matches));
  const [activeTaskId, setActiveTaskId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const stored = window.localStorage.getItem(STORAGE_KEYS.task);
    return stored && stored !== 'null' && stored !== '' ? stored : null;
  });
  const [taskDuration, setTaskDuration] = useState<number | null>(null);

  const activeTask = useMemo<Task | null>(() => {
    if (!activeTaskId) return null;
    const task = tasks.find((task) => task.id === activeTaskId) ?? null;
    if (!task) return null;
    if (!task.pomodoroTimeSpent) {
      const taskSessions = stats.sessionHistory.filter((entry) => entry.type === 'work' && entry.taskId === activeTaskId);
      const totalMinutes = Math.round(taskSessions.reduce((sum, entry) => sum + (entry.actualDurationSeconds ?? entry.durationSeconds), 0) / 60);
      if (totalMinutes > 0) return { ...task, pomodoroTimeSpent: totalMinutes };
    }
    return task;
  }, [tasks, activeTaskId, stats.sessionHistory]);

  const pendingTasks = useMemo(() => {
    return tasks
      .filter((task) => !task.completed)
      .sort((a, b) => {
        const dateA = a.date ?? '';
        const dateB = b.date ?? '';
        if (dateA && !dateB) return -1;
        if (!dateA && dateB) return 1;
        if (dateA && dateB && dateA !== dateB) return dateA < dateB ? -1 : 1;
        return a.createdAt.localeCompare(b.createdAt);
      });
  }, [tasks]);

  const intervalRef = useRef<number | null>(null);
  // The browser may throttle or pause setInterval in a background tab. The
  // deadline is the source of truth; the interval only refreshes the screen.
  const deadlineRef = useRef<number | null>(initialIsRunning ? Date.now() + initialTimeLeft * 1000 : null);
  const sessionTypeRef = useRef<SessionType>(sessionType);
  const activeTaskIdRef = useRef<string | null>(activeTaskId);
  const timeLeftRef = useRef<number>(timeLeft);

  useEffect(() => {
    sessionTypeRef.current = sessionType;
  }, [sessionType]);
  useEffect(() => {
    activeTaskIdRef.current = activeTaskId;
  }, [activeTaskId]);
  useEffect(() => {
    timeLeftRef.current = timeLeft;
  }, [timeLeft]);

  const currentDurationSeconds = Math.max(durations[sessionType] * 60, 1);
  const progress = Math.min(Math.max(1 - timeLeft / currentDurationSeconds, 0), 1);

  const pushToast = useCallback((message: string, options?: { icon?: boolean }) => {
    setToasts((prev) => [...prev, { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, message, icon: options?.icon }]);
  }, []);

  const availableAmbientTracks = useMemo(() => [...AMBIENT_SOUNDS, ...customTracks], [customTracks]);

  useEffect(() => {
    if (availableAmbientTracks.some((track) => track.id === settings.ambientTrack)) return;
    setSettings((prev) => ({ ...prev, ambientTrack: DEFAULT_SETTINGS.ambientTrack }));
  }, [availableAmbientTracks, settings.ambientTrack]);

  // --- Persistence ---------------------------------------------------------
  useEffect(() => {
    if (typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_KEYS.durations, JSON.stringify(durations));
  }, [durations]);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
  }, [settings]);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_KEYS.stats, JSON.stringify(stats));
  }, [stats]);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const payload = customTracks.map(({ id, label, description, url }) => ({ id, label, description, url }));
    window.localStorage.setItem(CUSTOM_AMBIENT_STORAGE_KEY, JSON.stringify(payload));
  }, [customTracks]);

  // Ambient playback: synthesized for built-in tracks, real <audio> for the
  // user's own uploaded sound.
  useEffect(() => {
    if (!settings.ambientEnabled) {
      stopAmbient();
      return;
    }
    const selected = availableAmbientTracks.find((sound) => sound.id === settings.ambientTrack);
    if (!selected) {
      stopAmbient();
      return;
    }
    playAmbient(selected, Math.min(Math.max(settings.ambientVolume, 0), 100) / 100);
    return () => stopAmbient();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.ambientEnabled, settings.ambientTrack, availableAmbientTracks]);

  useEffect(() => {
    setAmbientVolume(Math.min(Math.max(settings.ambientVolume, 0), 100) / 100);
  }, [settings.ambientVolume]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const durationSeconds = Math.max(durations[sessionType] * 60, 1);
    localStorage.setItem(STORAGE_KEYS.state, JSON.stringify({ sessionType, timeLeft, isRunning, updatedAt: Date.now(), durationSeconds }));
  }, [sessionType, timeLeft, isRunning, durations]);

  // --- Timer logic ---------------------------------------------------------
  const stopTimer = useCallback(() => {
    if (intervalRef.current) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    deadlineRef.current = null;
    setIsRunning(false);
  }, []);

  const getRemainingSeconds = useCallback(() => {
    const deadline = deadlineRef.current;
    if (deadline === null) return timeLeftRef.current;
    return Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  }, []);

  const handleSessionComplete = useCallback(
    (completedType: SessionType, completionSource: 'timer' | 'skip' = 'timer') => {
      const startedAtTimestamp = sessionStartedAt;
      const completedAt = new Date();
      const today = getTodayISO();
      const plannedSeconds = Math.max(durations[completedType] * 60, 1);
      const actualSeconds = startedAtTimestamp
        ? Math.round((completedAt.getTime() - startedAtTimestamp) / 1000)
        : completionSource === 'skip'
          ? Math.max(0, plannedSeconds - timeLeftRef.current)
          : plannedSeconds;

      stopTimer();
      setSessionStartedAt(null);

      const historyEntry: FocusHistoryEntry = {
        id: `session-${completedAt.getTime()}`,
        type: completedType,
        date: today,
        startedAt: new Date(startedAtTimestamp ?? completedAt.getTime() - plannedSeconds * 1000).toISOString(),
        completedAt: completedAt.toISOString(),
        durationSeconds: plannedSeconds,
        actualDurationSeconds: actualSeconds,
        taskId: activeTaskId ?? null,
        wasCompleted: completionSource === 'timer',
      };

      const isWorkSession = completedType === 'work';

      if (isWorkSession && completionSource === 'timer') {
        trackMetrikaGoal('timer_complete', {
          actual_duration_seconds: actualSeconds,
          planned_duration_seconds: plannedSeconds,
          task_linked: Boolean(activeTaskId),
        });
        trackFirstMetrikaGoal('first_focus_session_completed', {
          actual_duration_seconds: actualSeconds,
          planned_duration_seconds: plannedSeconds,
          task_linked: Boolean(activeTaskId),
        });
      }

      if (isWorkSession && completionSource === 'timer' && activeTaskId) {
        const currentTask = tasks.find((t) => t.id === activeTaskId);
        if (currentTask) {
          const taskTimeSpentMinutes = Math.round(actualSeconds / 60);
          const currentTimeSpent = currentTask.pomodoroTimeSpent || 0;
          updateTask({ ...currentTask, pomodoroTimeSpent: currentTimeSpent + taskTimeSpentMinutes }).catch((error) => console.warn('Failed to update task time spent:', error));
        }
      }

      setStats((prev) => {
        if (completionSource === 'skip') {
          return {
            ...prev,
            unfinishedSessions: prev.unfinishedSessions + (isWorkSession ? 1 : 0),
            sessionHistory: [...prev.sessionHistory, historyEntry].slice(-SESSION_HISTORY_LIMIT),
          };
        }

        const sameDay = prev.lastActiveDate === today;
        const totalSessions = prev.totalSessions + 1;
        const totalFocusMinutes = isWorkSession ? prev.totalFocusMinutes + durations.work : prev.totalFocusMinutes;
        const updatedCurrentStreak = isWorkSession
          ? sameDay
            ? prev.currentStreak
            : prev.lastActiveDate
              ? Math.abs(Date.parse(today) - Date.parse(prev.lastActiveDate)) === 86400000
                ? prev.currentStreak + 1
                : 1
              : 1
          : prev.currentStreak;
        const sessionHistory = [...prev.sessionHistory, historyEntry].slice(-SESSION_HISTORY_LIMIT);

        return {
          ...prev,
          pomodorosToday: isWorkSession ? (sameDay ? prev.pomodorosToday + 1 : 1) : prev.pomodorosToday,
          totalFocusMinutes,
          totalSessions,
          currentStreak: updatedCurrentStreak,
          bestStreak: isWorkSession ? Math.max(prev.bestStreak, updatedCurrentStreak) : prev.bestStreak,
          lastActiveDate: isWorkSession ? today : (prev.lastActiveDate ?? today),
          sessionHistory,
        };
      });

      const lastLongBreakIndex = stats.sessionHistory.map((entry) => entry.type).lastIndexOf('longBreak');
      const completedFocusSessionsInCycle = stats.sessionHistory
        .slice(lastLongBreakIndex + 1)
        .filter((entry) => entry.type === 'work' && entry.wasCompleted !== false).length;
      const completedFocusSessionsAfterCurrent = completedFocusSessionsInCycle + (isWorkSession && completionSource === 'timer' ? 1 : 0);
      const nextType: SessionType = completedType === 'work' ? (completedFocusSessionsAfterCurrent >= 4 ? 'longBreak' : 'shortBreak') : 'work';
      setSessionType(nextType);
      const durationForNextType = nextType === 'work' && activeTaskId && taskDuration !== null ? taskDuration : durations[nextType];
      setTimeLeft(durationForNextType * 60);

      if (completionSource === 'timer' && settings.sound !== 'mute') playChime(settings.volume);

      if (settings.autoStartBreaks && completedType === 'work') setIsRunning(true);
      if (settings.autoStartWork && completedType !== 'work') setIsRunning(true);

      const getSessionLabel = (type: SessionType) =>
        language === 'en' ? (type === 'work' ? 'Work' : type === 'shortBreak' ? 'Short break' : 'Long break') : SESSION_META[type].label;

      if (completionSource === 'timer' && settings.notifications && 'Notification' in window && Notification.permission === 'granted') {
        const completedLabel = getSessionLabel(completedType);
        const nextLabel = getSessionLabel(nextType);
        const completedVerb = completedType === 'work' ? 'завершена' : 'завершён';
        new Notification(language === 'en' ? `${completedLabel} completed` : `${completedLabel} ${completedVerb}`, {
          body: language === 'en' ? `Next session: ${nextLabel}` : `Следующая сессия: ${nextLabel}`,
        });
      }

      const completedLabel = getSessionLabel(completedType);
      const nextLabel = getSessionLabel(nextType);
      const actionLabel =
        completionSource === 'skip'
          ? language === 'en'
            ? 'skipped'
            : completedType === 'work'
              ? 'пропущена'
              : 'пропущен'
          : language === 'en'
            ? 'completed'
            : completedType === 'work'
              ? 'завершена'
              : 'завершён';
      const toastLines =
        language === 'en'
          ? [`${completedLabel} ${actionLabel}`, activeTask ? `Task: ${activeTask.title}` : null, `Next: ${nextLabel}.`]
          : [`${completedLabel} ${actionLabel}`, activeTask ? `Задача: ${activeTask.title}` : null, `Далее: ${nextLabel}.`];
      pushToast(toastLines.filter(Boolean).join('\n'), { icon: true });
    },
    [activeTask, activeTaskId, durations, sessionStartedAt, settings, stats.sessionHistory, stopTimer, tasks, updateTask, taskDuration, language, pushToast]
  );

  useEffect(() => {
    if (!isRunning) return;
    if (intervalRef.current) window.clearInterval(intervalRef.current);

    if (deadlineRef.current === null) deadlineRef.current = Date.now() + timeLeftRef.current * 1000;

    const tick = () => {
      const remaining = getRemainingSeconds();
      if (remaining <= 0) {
        deadlineRef.current = null;
        window.clearInterval(intervalRef.current ?? undefined);
        intervalRef.current = null;
        timeLeftRef.current = 0;
        setTimeLeft(0);
        const currentSessionType = sessionTypeRef.current;
        const currentActiveTaskId = activeTaskIdRef.current;
        if (currentSessionType === 'work' && currentActiveTaskId) {
          setPendingSessionType(currentSessionType);
          setShowTaskCompleteDialog(true);
        } else {
          handleSessionComplete(currentSessionType);
        }
        return;
      }

      if (remaining !== timeLeftRef.current) {
        timeLeftRef.current = remaining;
        setTimeLeft(remaining);
      }
    };

    tick();
    intervalRef.current = window.setInterval(tick, 250);
    window.addEventListener('visibilitychange', tick);

    return () => {
      window.removeEventListener('visibilitychange', tick);
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [getRemainingSeconds, handleSessionComplete, isRunning]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const handleMedia = (event: MediaQueryListEvent | MediaQueryList) => setIsLargeTimer(event.matches);
    handleMedia(mq);
    mq.addEventListener('change', handleMedia);
    return () => mq.removeEventListener('change', handleMedia);
  }, []);

  useEffect(() => {
    if (!settings.notifications || typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission === 'default') Notification.requestPermission().catch(() => {});
  }, [settings.notifications]);

  // Analytics only ever loads once the visitor accepts the cookie banner.
  useEffect(() => {
    if (cookieConsent === 'accepted') {
      loadYandexMetrika();
      trackMetrikaRetention();
    }
  }, [cookieConsent]);

  const dismissToast = useCallback((id: string) => setToasts((prev) => prev.filter((toast) => toast.id !== id)), []);

  useEffect(() => {
    if (toasts.length === 0) return;
    const timers = toasts.map((toast) => setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== toast.id)), 7000));
    return () => timers.forEach((timer) => clearTimeout(timer));
  }, [toasts]);

  const handleSettingsUpdate = useCallback((updater: (prev: SettingsState) => SettingsState) => {
    setSettings((prev) => {
      const next = updater(prev);
      const changedSettings = Object.keys(next).filter((key) => next[key as keyof SettingsState] !== prev[key as keyof SettingsState]);

      if (changedSettings.length > 0) {
        // One activation goal per browser is more useful than recording every
        // slider movement, while the setting names still show what was used.
        trackFirstMetrikaGoal('settings_changed', { settings: changedSettings.join(',') });
        if (!prev.ambientEnabled && next.ambientEnabled) {
          trackFirstMetrikaGoal('sound_enabled', { sound_id: next.ambientTrack });
        }
      }

      return next;
    });
  }, []);

  const openFocusMode = useCallback(() => {
    trackMetrikaGoal('focus_mode_enabled');
    setFocusModeOpen(true);
  }, []);

  const handleDurationChange = (type: SessionType, value: number) => {
    setDurations((prev) => ({ ...prev, [type]: value }));
    trackFirstMetrikaGoal('settings_changed', { settings: `${type}_duration` });
    if (sessionType === type) setTimeLeft(value * 60);
  };

  const handleStartPause = () => {
    if (isRunning) {
      const remaining = getRemainingSeconds();
      const plannedSeconds = Math.max((sessionType === 'work' && activeTaskId && taskDuration !== null ? taskDuration : durations[sessionType]) * 60, 1);
      deadlineRef.current = null;
      timeLeftRef.current = remaining;
      setTimeLeft(remaining);
      setSessionStartedAt((current) => (current === null ? null : Date.now() - (plannedSeconds - remaining) * 1000));
      setIsRunning(false);
      return;
    }

    deadlineRef.current = Date.now() + timeLeftRef.current * 1000;
    setSessionStartedAt((current) => current ?? Date.now());
    if (sessionType === 'work' && sessionStartedAt === null) {
      const plannedDurationSeconds = Math.max((activeTaskId && taskDuration !== null ? taskDuration : durations.work) * 60, 1);
      trackMetrikaGoal('timer_start', {
        planned_duration_seconds: plannedDurationSeconds,
        task_linked: Boolean(activeTaskId),
      });
      trackFirstMetrikaGoal('first_focus_session_started', {
        planned_duration_seconds: plannedDurationSeconds,
        task_linked: Boolean(activeTaskId),
      });
    }
    setIsRunning(true);
  };

  const handleReset = () => {
    const durationForReset = sessionType === 'work' && activeTaskId && taskDuration !== null ? taskDuration : durations[sessionType];
    const plannedSeconds = durationForReset * 60;
    const hasProgress = timeLeft < plannedSeconds;
    const now = new Date();
    const today = getTodayISO();
    const actualSeconds = sessionStartedAt ? Math.round((now.getTime() - sessionStartedAt) / 1000) : plannedSeconds - timeLeft;

    if ((hasProgress || sessionStartedAt !== null) && actualSeconds > 0) {
      const historyEntry: FocusHistoryEntry = {
        id: `session-${now.getTime()}`,
        type: sessionType,
        date: today,
        startedAt: new Date(sessionStartedAt ?? now.getTime() - actualSeconds * 1000).toISOString(),
        completedAt: now.toISOString(),
        durationSeconds: plannedSeconds,
        actualDurationSeconds: actualSeconds,
        taskId: activeTaskId ?? null,
        wasCompleted: false,
      };
      setStats((prev) => ({
        ...prev,
        unfinishedSessions: prev.unfinishedSessions + (sessionType === 'work' ? 1 : 0),
        sessionHistory: [...prev.sessionHistory, historyEntry].slice(-SESSION_HISTORY_LIMIT),
      }));
    }

    stopTimer();
    setSessionStartedAt(null);
    setTimeLeft(plannedSeconds);
  };

  // Resetting throws away the current session's progress, so every reset —
  // work, short break, or long break, from any control — always asks for
  // confirmation first rather than only when time has already elapsed.
  const requestReset = () => {
    setShowResetConfirm(true);
  };

  const handleSkip = () => handleSessionComplete(sessionType, 'skip');

  const requestSkip = () => {
    setShowSkipConfirm(true);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      // Ignore any combo with a modifier held (Ctrl/Cmd/Alt) — otherwise
      // browser shortcuts like Ctrl+Shift+R (hard reload) or Cmd+R (reload)
      // also trigger our own single-letter shortcuts below.
      const hasModifier = event.ctrlKey || event.metaKey || event.altKey;
      const key = event.key.toLowerCase();
      if (event.code === 'Space' && !hasModifier) {
        event.preventDefault();
        handleStartPause();
      }
      if (key === 'r' && !hasModifier) {
        event.preventDefault();
        requestReset();
      }
      if (key === 'escape') {
        if (focusModeOpen) {
          setFocusModeOpen(false);
          return;
        }
        if (settingsOpen) setSettingsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusModeOpen, handleStartPause, requestReset, settingsOpen]);

  const handleCustomAmbientUpload = useCallback(
    async (file: File) => {
      if (isUploadingAmbient) {
        pushToast(language === 'en' ? 'Please wait for the current upload to finish.' : 'Подождите окончания текущей загрузки.');
        return;
      }
      if (customTracks.length >= MAX_CUSTOM_SOUNDS) {
        pushToast(
          language === 'en'
            ? `You can upload up to ${MAX_CUSTOM_SOUNDS} sounds. Delete one to add another.`
            : `Можно загрузить не больше ${MAX_CUSTOM_SOUNDS} звуков. Удалите один, чтобы добавить новый.`
        );
        return;
      }
      if (!file.type.startsWith('audio/')) {
        pushToast(language === 'en' ? 'Please upload an audio file (mp3, wav, ogg).' : 'Загрузите аудио-файл (mp3, wav, ogg).');
        return;
      }

      setIsUploadingAmbient(true);
      try {
        const duration = await new Promise<number>((resolve, reject) => {
          const audio = document.createElement('audio');
          audio.preload = 'metadata';
          const objectUrl = URL.createObjectURL(file);
          audio.src = objectUrl;
          audio.onloadedmetadata = () => {
            URL.revokeObjectURL(objectUrl);
            resolve(audio.duration);
          };
          audio.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            reject(new Error('metadata-error'));
          };
        });

        if (!Number.isFinite(duration)) {
          pushToast(language === 'en' ? "Couldn't read the audio duration." : 'Не удалось определить длительность аудио.');
          return;
        }
        if (duration > MAX_CUSTOM_SOUND_DURATION_SECONDS) {
          pushToast(language === 'en' ? 'The sound must be under 5 minutes.' : 'Звук должен быть короче 5 минут.');
          return;
        }

        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = () => reject(reader.error ?? new Error('read-error'));
          reader.readAsDataURL(file);
        });

        if (customTracks.some((track) => track.url === dataUrl)) {
          pushToast(language === 'en' ? 'This exact sound is already in your list.' : 'Такой звук уже есть в вашем списке.');
          return;
        }

        const rawName = file.name?.replace(/\.[^/.]+$/, '') ?? (language === 'en' ? 'My sound' : 'Мой звук');
        const label = rawName.trim().length > 0 ? rawName.slice(0, 60) : language === 'en' ? 'My sound' : 'Мой звук';

        const newTrack: AmbientTrack = { id: `custom-${Date.now()}` as AmbientTrackId, label, description: language === 'en' ? 'Your uploaded sound' : 'Ваш загруженный звук', url: dataUrl, isCustom: true };

        setCustomTracks((prev) => [...prev, newTrack]);
        handleSettingsUpdate((prev) => ({ ...prev, ambientTrack: newTrack.id, ambientEnabled: true }));
        pushToast(language === 'en' ? 'Sound added.' : 'Звук добавлен.');
      } catch (error: unknown) {
        console.warn('Custom ambient upload failed', error);
        pushToast(language === 'en' ? "Couldn't process that file. Try another sound." : 'Не удалось обработать файл. Попробуйте другой звук.');
      } finally {
        setIsUploadingAmbient(false);
      }
    },
    [isUploadingAmbient, pushToast, language, customTracks, handleSettingsUpdate]
  );

  const handleCustomAmbientRemove = useCallback(
    (id: AmbientTrackId) => {
      setCustomTracks((prev) => prev.filter((track) => track.id !== id));
      setSettings((prev) => {
        if (prev.ambientTrack !== id) return prev;
        const fallback = AMBIENT_SOUNDS[0]?.id ?? DEFAULT_SETTINGS.ambientTrack;
        return { ...prev, ambientTrack: fallback };
      });
      pushToast(language === 'en' ? 'Sound removed.' : 'Звук удалён.');
    },
    [pushToast, language]
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    // Lock scroll on both html and body — the focus overlay is a fixed,
    // viewport-anchored portal, and a fixed element that overflows its own
    // box (e.g. content no longer fits once the browser is zoomed past 100%)
    // can otherwise still enlarge the page's scrollable area even with only
    // body's overflow hidden.
    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    if (focusModeOpen) {
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
    }
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
    };
  }, [focusModeOpen]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (activeTaskId) window.localStorage.setItem(STORAGE_KEYS.task, activeTaskId);
    else window.localStorage.removeItem(STORAGE_KEYS.task);
  }, [activeTaskId]);

  useEffect(() => {
    if (activeTaskId && !activeTask) setActiveTaskId(null);
  }, [activeTaskId, activeTask]);

  useEffect(() => {
    if (isRunning && sessionStartedAt === null) setSessionStartedAt(Date.now());
  }, [isRunning, sessionStartedAt]);

  const handleSelectTask = useCallback(
    (taskId: string) => {
      setActiveTaskId(taskId);
      setTaskDuration(null);
      if (sessionType === 'work' && !isRunning) setTimeLeft(durations.work * 60);
    },
    [sessionType, isRunning, durations]
  );

  const handleClearTask = useCallback(() => setActiveTaskId(null), []);

  const handleCreateTask = useCallback(async () => {
    try {
      const task = await addTask({ title: '' });
      if (task) trackMetrikaGoal('task_created');
      return task;
    } catch (error) {
      console.error('Error creating task:', error);
      return null;
    }
  }, [addTask]);

  const handleSubtaskCreated = useCallback(() => {
    trackMetrikaGoal('subtask_created');
  }, []);

  const handleUpdateTask = useCallback(
    async (task: Task) => {
      try {
        await updateTask(task);
      } catch (error) {
        console.error('Error updating task:', error);
      }
    },
    [updateTask]
  );

  const handleSetDuration = useCallback(
    (minutes: number) => {
      setTaskDuration(minutes);
      if (sessionType === 'work' && !isRunning) setTimeLeft(minutes * 60);
    },
    [sessionType, isRunning]
  );

  const handleTaskCompleteYes = useCallback(async () => {
    if (pendingSessionType && activeTaskId) {
      const currentTask = tasks.find((t) => t.id === activeTaskId);
      if (currentTask) {
        try {
          await updateTask({ ...currentTask, completed: true });
        } catch (error) {
          console.warn('Failed to mark task as completed:', error);
        }
      }
      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 5000);
    }
    setShowTaskCompleteDialog(false);
    if (pendingSessionType) {
      handleSessionComplete(pendingSessionType);
      setPendingSessionType(null);
    }
  }, [pendingSessionType, activeTaskId, tasks, updateTask, handleSessionComplete]);

  const handleTaskCompleteNo = useCallback(() => {
    setShowTaskCompleteDialog(false);
    if (pendingSessionType) {
      handleSessionComplete(pendingSessionType);
      setPendingSessionType(null);
    }
  }, [pendingSessionType, handleSessionComplete]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors duration-300 dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-slate-200 bg-white/90 px-3 py-2 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90 sm:px-4">
        <div className="flex items-center gap-2">
          <img src="/icon-192.png?v=2" alt="LifeKPI Помодоро" width="28" height="28" className="h-7 w-7" />
          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{language === 'en' ? 'LifeKPI Pomodoro' : 'LifeKPI Помодоро'}</span>
        </div>
        <div className="relative">
          <button
            type="button"
            onClick={() => setHeaderMenuOpen((v) => !v)}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-300 bg-slate-100 text-slate-600 shadow-sm transition-colors hover:bg-slate-200 hover:text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:hover:text-white"
            aria-haspopup="menu"
            aria-expanded={headerMenuOpen}
            aria-label={language === 'en' ? 'More options' : 'Ещё'}
          >
            <Menu className="h-4 w-4" />
          </button>
          {headerMenuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setHeaderMenuOpen(false)} />
              <div className="absolute right-0 top-full z-50 mt-2 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => {
                    toggleLanguage();
                    setHeaderMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Languages className="h-4 w-4 text-slate-400 dark:text-slate-500" />
                  {language === 'en' ? 'Switch language' : 'Сменить язык'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    toggleDarkMode();
                    setHeaderMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {isDark ? <Sun className="h-4 w-4 text-slate-400 dark:text-slate-500" /> : <Moon className="h-4 w-4 text-slate-400 dark:text-slate-500" />}
                  {isDark ? (language === 'en' ? 'Light mode' : 'Светлая тема') : language === 'en' ? 'Dark mode' : 'Тёмная тема'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHeaderMenuOpen(false);
                    setSettingsOpen(true);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Settings className="h-4 w-4 text-slate-400 dark:text-slate-500" />
                  {language === 'en' ? 'Settings' : 'Настройки'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHeaderMenuOpen(false);
                    setAboutOpen(true);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Info className="h-4 w-4 text-slate-400 dark:text-slate-500" />
                  {language === 'en' ? 'About the app' : 'О приложении'}
                </button>
              </div>
            </>
          )}
        </div>
      </header>

      <div className="text-[0.9rem] sm:text-[0.9rem] flex min-h-[calc(100vh-49px)] items-center justify-center">
        <div className="w-full max-w-5xl space-y-4 sm:space-y-6 relative px-2 sm:px-4 lg:px-6 py-6 sm:py-8 mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
            <div className="relative overflow-hidden bg-white dark:bg-gray-800 rounded-lg border-[0.5px] border-gray-200 dark:border-gray-700 p-3 sm:p-4 md:p-6">
              <div className="relative mb-4 flex items-center justify-between gap-2 sm:mb-6">
                <AmbientControl
                  open={ambientPanelOpen}
                  onOpenChange={setAmbientPanelOpen}
                  settings={settings}
                  onUpdateSettings={handleSettingsUpdate}
                  customTracks={customTracks}
                  onUploadCustom={handleCustomAmbientUpload}
                  onRemoveCustom={handleCustomAmbientRemove}
                  isUploading={isUploadingAmbient}
                  compactTrigger
                />
                <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400 sm:text-xs sm:tracking-[0.3em]">
                  {language === 'en' ? (sessionType === 'work' ? 'WORK' : sessionType === 'shortBreak' ? 'SHORT BREAK' : 'LONG BREAK') : SESSION_META[sessionType].label}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setAmbientPanelOpen(false);
                    openFocusMode();
                  }}
                  className="relative z-0 flex items-center gap-1.5 overflow-hidden rounded-lg bg-[#4169FF] px-2.5 py-1 text-white shadow-md transition-opacity hover:bg-blue-700 sm:px-3 sm:py-1.5"
                >
                  <div className="pointer-events-none absolute inset-0 z-0 rounded-lg bg-gradient-to-tr from-white/0 to-white opacity-30 mix-blend-hard-light" />
                  <div className="relative z-10 flex items-center gap-1.5">
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span className="text-xs font-medium">{language === 'en' ? 'Focus' : 'Фокус'}</span>
                  </div>
                </button>
              </div>
              <div className="flex flex-col items-center gap-3 sm:gap-4 md:gap-6 text-center">
                <TimerDisplay sessionType={sessionType} timeLeft={timeLeft} progress={progress} variant={isLargeTimer ? 'large' : 'normal'} language={language} showLabel={false} />
                <ControlBar isRunning={isRunning} onStartPause={handleStartPause} onReset={requestReset} onSkip={requestSkip} />
                <button
                  type="button"
                  onClick={() => {
                    setTutorialReturnsToAbout(false);
                    setTutorialOpen(true);
                  }}
                  className="text-[11px] font-medium text-slate-400 underline-offset-2 hover:text-[#4169FF] hover:underline"
                >
                  {language === 'en' ? 'How does this work?' : 'Как это работает?'}
                </button>
              </div>
            </div>

            <div className="relative min-w-0 overflow-hidden bg-white dark:bg-gray-800 rounded-lg border-[0.5px] border-gray-200 dark:border-gray-700 p-3 sm:p-4">
              <div className="flex items-center justify-center rounded-lg bg-gray-100 dark:bg-gray-700 p-0.5 sm:p-1 mb-3 sm:mb-4">
                <button
                  type="button"
                  onClick={() => setInfoTab('task')}
                  className={`flex-1 rounded-lg px-2 sm:px-3 md:px-4 py-1.5 sm:py-2 text-center text-xs sm:text-sm font-semibold transition-all ${
                    infoTab === 'task'
                      ? 'bg-white dark:bg-gray-900 text-[#4169FF] dark:text-[#7691ff] shadow-sm ring-1 ring-black/5 dark:ring-white/10'
                      : 'bg-transparent text-gray-500 dark:text-gray-400 font-medium hover:text-gray-700 dark:hover:text-gray-200'
                  }`}
                >
                  {language === 'en' ? 'Task' : 'Задача'}
                </button>
                <button
                  type="button"
                  onClick={() => setInfoTab('stats')}
                  className={`flex-1 rounded-lg px-2 sm:px-3 md:px-4 py-1.5 sm:py-2 text-center text-xs sm:text-sm font-semibold transition-all ${
                    infoTab === 'stats'
                      ? 'bg-white dark:bg-gray-900 text-[#4169FF] dark:text-[#7691ff] shadow-sm ring-1 ring-black/5 dark:ring-white/10'
                      : 'bg-transparent text-gray-500 dark:text-gray-400 font-medium hover:text-gray-700 dark:hover:text-gray-200'
                  }`}
                >
                  {language === 'en' ? 'Statistics' : 'Статистика'}
                </button>
              </div>

              <div className="flex w-full min-w-0 justify-center">
                {infoTab === 'task' ? (
                  <ActiveTaskSummary
                    task={activeTask}
                    hasTasks={pendingTasks.length > 0}
                    onClear={handleClearTask}
                    onOpenSelector={() => {}}
                    tasks={pendingTasks}
                    activeTaskId={activeTaskId}
                    onSelectTask={handleSelectTask}
                    onSetDuration={handleSetDuration}
                    currentDuration={taskDuration ?? durations.work}
                    isRunning={isRunning}
                    compact={true}
                    language={language}
                    onToggleComplete={toggleTaskCompletion}
                    onCreateTask={handleCreateTask}
                    onUpdateTask={handleUpdateTask}
                    onDeleteTask={removeTask}
                    onSubtaskCreated={handleSubtaskCreated}
                  />
                ) : (
                  <div className="w-full">
                    <StatsPanel
                      stats={stats}
                      language={language}
                      durations={durations}
                      liveSessionType={sessionType}
                      liveTimeLeft={timeLeft}
                      liveDurationSeconds={currentDurationSeconds}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          <FocusModeOverlay
            open={focusModeOpen}
            sessionType={sessionType}
            timeLeft={timeLeft}
            progress={progress}
            isRunning={isRunning}
            onStartPause={handleStartPause}
            onReset={requestReset}
            onSkip={requestSkip}
            onClose={() => setFocusModeOpen(false)}
            settings={settings}
            onUpdateSettings={handleSettingsUpdate}
            customTracks={customTracks}
            onUploadCustom={handleCustomAmbientUpload}
            onRemoveCustom={handleCustomAmbientRemove}
            isUploadingAmbient={isUploadingAmbient}
            taskOptions={pendingTasks}
            activeTask={activeTask}
            activeTaskId={activeTaskId}
            pomodorosToday={stats.pomodorosToday}
            onSelectTask={handleSelectTask}
            onClearTask={handleClearTask}
            onSetDuration={handleSetDuration}
            currentDuration={taskDuration ?? durations.work}
          />
        </div>

        <SettingsModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          durations={durations}
          onUpdateDurations={handleDurationChange}
          settings={settings}
          onUpdateSettings={handleSettingsUpdate}
        />

        <AboutModal
          open={aboutOpen}
          onClose={() => setAboutOpen(false)}
          onOpenTutorial={() => {
            setAboutOpen(false);
            setTutorialReturnsToAbout(true);
            setTutorialOpen(true);
          }}
          onOpenFeedback={() => {
            setAboutOpen(false);
            setFeedbackOpen(true);
          }}
          language={language}
        />

        <FeedbackModal open={feedbackOpen} onClose={() => setFeedbackOpen(false)} language={language} />

        <Toasts toasts={toasts} dismiss={dismissToast} />

        <AnimatePresence>
          {cookieConsent === 'pending' && (
            <CookieConsentBanner
              language={language}
              onAccept={() => setCookieConsent('accepted')}
            />
          )}
        </AnimatePresence>

        <PomodoroTutorial
          isOpen={tutorialOpen}
          onClose={() => {
            setTutorialOpen(false);
            if (tutorialReturnsToAbout) {
              setTutorialReturnsToAbout(false);
              setAboutOpen(true);
            }
          }}
        />

        <AnimatedModal isOpen={showTaskCompleteDialog} onClose={handleTaskCompleteNo} className="bg-white dark:bg-gray-800 rounded-2xl max-w-md w-full mx-4 p-6 sm:p-8 shadow-2xl" zIndex={1150}>
          <div className="text-center">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">{language === 'en' ? 'Was the task completed?' : 'Задача была выполнена?'}</h2>
            <p className="text-gray-600 dark:text-gray-300 mb-6">{language === 'en' ? 'Did you finish working on the task?' : 'Вы завершили работу над задачей?'}</p>
            <div className="flex gap-3 justify-center">
              <button type="button" onClick={handleTaskCompleteYes} className="px-6 py-2 bg-[#4169FF] text-white rounded-xl hover:bg-[#3257d6] transition-colors font-medium">
                {language === 'en' ? 'Yes' : 'Да'}
              </button>
              <button type="button" onClick={handleTaskCompleteNo} className="px-6 py-2 bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-white rounded-xl hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors font-medium">
                {language === 'en' ? 'No' : 'Нет'}
              </button>
            </div>
          </div>
        </AnimatedModal>

        <AnimatedModal isOpen={showResetConfirm} onClose={() => setShowResetConfirm(false)} className="bg-white dark:bg-gray-800 rounded-2xl max-w-md w-full mx-4 p-6 sm:p-8 shadow-2xl" zIndex={1150}>
          <div className="text-center">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">{language === 'en' ? 'Reset the timer?' : 'Сбросить таймер?'}</h2>
            <p className="text-gray-600 dark:text-gray-300 mb-6">
              {language === 'en' ? 'Progress in the current session will be lost.' : 'Прогресс текущей сессии будет потерян.'}
            </p>
            <div className="flex gap-3 justify-center">
              <button
                type="button"
                onClick={() => {
                  setShowResetConfirm(false);
                  handleReset();
                }}
                className="px-6 py-2 bg-red-500 text-white rounded-xl hover:bg-red-600 dark:hover:bg-red-700 transition-colors font-medium"
              >
                {language === 'en' ? 'Reset' : 'Сбросить'}
              </button>
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="px-6 py-2 bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-white rounded-xl hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors font-medium"
              >
                {language === 'en' ? 'Cancel' : 'Отмена'}
              </button>
            </div>
          </div>
        </AnimatedModal>

        <AnimatedModal isOpen={showSkipConfirm} onClose={() => setShowSkipConfirm(false)} className="bg-white dark:bg-gray-800 rounded-2xl max-w-md w-full mx-4 p-6 sm:p-8 shadow-2xl" zIndex={1150}>
          <div className="text-center">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">{language === 'en' ? 'Skip this session?' : 'Пропустить текущую сессию?'}</h2>
            <p className="text-gray-600 dark:text-gray-300 mb-6">
              {language === 'en' ? 'Progress in the current session will be lost.' : 'Прогресс текущей сессии будет потерян.'}
            </p>
            <div className="flex gap-3 justify-center">
              <button
                type="button"
                onClick={() => {
                  setShowSkipConfirm(false);
                  handleSkip();
                }}
                className="px-6 py-2 bg-[#4169FF] text-white rounded-xl hover:bg-[#3257d6] transition-colors font-medium"
              >
                {language === 'en' ? 'Skip' : 'Пропустить'}
              </button>
              <button
                type="button"
                onClick={() => setShowSkipConfirm(false)}
                className="px-6 py-2 bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-white rounded-xl hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors font-medium"
              >
                {language === 'en' ? 'Cancel' : 'Отмена'}
              </button>
            </div>
          </div>
        </AnimatedModal>

        {showConfetti && typeof window !== 'undefined' && <Confetti width={window.innerWidth} height={window.innerHeight} recycle={false} numberOfPieces={500} gravity={0.3} />}
      </div>
    </div>
  );
}
