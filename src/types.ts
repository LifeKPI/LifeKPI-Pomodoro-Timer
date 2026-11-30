export type SessionType = 'work' | 'shortBreak' | 'longBreak';

export const SESSION_META: Record<SessionType, { label: string; description: string }> = {
  work: { label: 'Работа', description: 'Глубокое сосредоточение' },
  shortBreak: { label: 'Короткий перерыв', description: 'Короткая пауза' },
  longBreak: { label: 'Длинный перерыв', description: 'Полноценный отдых' },
};

export type Durations = Record<SessionType, number>;

// A small, local, standalone task — not a full GTD/CRM task system.
// Only the fields the Pomodoro timer actually needs to link a session to
// "what you were working on".
export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
  order: number;
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  date?: string; // YYYY-MM-DD, optional "due date"
  priority?: 'high' | 'medium' | 'low';
  completed?: boolean;
  createdAt: string; // ISO
  updatedAt: string; // ISO
  pomodoroTimeSpent?: number; // minutes, accumulated by the timer
}

export type AmbientSoundId =
  | 'waves'
  | 'rain'
  | 'white-noise'
  | 'library'
  | 'forest-wind'
  | 'mountain-river'
  | 'evening-thunder'
  | 'coffeehouse'
  | 'train-ride'
  | 'pink-noise'
  | 'wind-chimes'
  | 'campfire'
  | 'waterfall'
  | 'underwater'
  | 'temple'
  | 'night-village'
  | 'jungle';

export type AmbientTrackId = AmbientSoundId | `custom-${string}`;

export interface AmbientTrack {
  id: AmbientTrackId;
  label: string;
  description: string;
  // For built-in tracks this is unused (audio is synthesized live).
  // For a track the user uploads themselves, this is a data: URL of
  // their own file, kept only in their own browser's localStorage.
  url: string;
  isCustom?: boolean;
}

// Built-in ambient sounds are real recordings taken from the open-source
// project Moodist — https://github.com/remvze/moodist (MIT-licensed code;
// audio tracks are themselves CC0 or Pixabay Content License, see
// public/sounds/SOURCE.md for the exact per-file mapping and license notes).
// The files live locally under public/sounds/<category>/<file> — nothing is
// fetched from GitHub at runtime.
export const AMBIENT_SOUNDS: AmbientTrack[] = [
  { id: 'waves', label: 'Шум волн', description: 'Плеск морских волн', url: '/sounds/nature/waves.mp3' },
  { id: 'rain', label: 'Дождь по окнам', description: 'Капли по стеклу', url: '/sounds/rain/rain-on-window.mp3' },
  { id: 'white-noise', label: 'Белый шум', description: 'Ровный шумовой фон', url: '/sounds/noise/white-noise.wav' },
  { id: 'library', label: 'Тихая библиотека', description: 'Шелест страниц', url: '/sounds/places/library.mp3' },
  { id: 'forest-wind', label: 'Лесной ветер', description: 'Шелест листвы', url: '/sounds/nature/wind-in-trees.mp3' },
  { id: 'mountain-river', label: 'Горная река', description: 'Журчание реки', url: '/sounds/nature/river.mp3' },
  { id: 'evening-thunder', label: 'Вечерняя гроза', description: 'Раскаты грома', url: '/sounds/rain/thunder.mp3' },
  { id: 'coffeehouse', label: 'Кофейня', description: 'Гул голосов в кафе', url: '/sounds/places/cafe.mp3' },
  { id: 'train-ride', label: 'Поезд в пути', description: 'Стук колёс поезда', url: '/sounds/transport/inside-a-train.mp3' },
  { id: 'pink-noise', label: 'Розовый шум', description: 'Мягкий шумовой фон', url: '/sounds/noise/pink-noise.wav' },
  { id: 'wind-chimes', label: 'Колокольчики ветра', description: 'Перезвон колокольчиков', url: '/sounds/things/wind-chimes.mp3' },
  { id: 'campfire', label: 'Ночной костёр', description: 'Треск костра', url: '/sounds/nature/campfire.mp3' },
  { id: 'waterfall', label: 'Горный водопад', description: 'Шум водопада', url: '/sounds/nature/waterfall.mp3' },
  { id: 'underwater', label: 'Подводный мир', description: 'Приглушённые волны', url: '/sounds/places/underwater.mp3' },
  { id: 'temple', label: 'Храмовое спокойствие', description: 'Тишина и эхо', url: '/sounds/places/temple.mp3' },
  { id: 'night-village', label: 'Деревня ночью', description: 'Стрёкот сверчков', url: '/sounds/places/night-village.mp3' },
  { id: 'jungle', label: 'Тропический лес', description: 'Звуки джунглей', url: '/sounds/nature/jungle.mp3' },
];

// English labels/descriptions for the built-in ambient sounds. AMBIENT_SOUNDS
// above only carries Russian copy (the app's original language), so this map
// is consulted whenever the UI is in English.
export const AMBIENT_SOUNDS_EN: Record<AmbientSoundId, { label: string; description: string }> = {
  waves: { label: 'Ocean waves', description: 'Waves lapping the shore' },
  rain: { label: 'Rain on the window', description: 'Raindrops on glass' },
  'white-noise': { label: 'White noise', description: 'Steady noise floor' },
  library: { label: 'Quiet library', description: 'Rustling pages' },
  'forest-wind': { label: 'Forest wind', description: 'Wind through the leaves' },
  'mountain-river': { label: 'Mountain river', description: 'Flowing river water' },
  'evening-thunder': { label: 'Evening thunder', description: 'Rolling thunder' },
  coffeehouse: { label: 'Coffeehouse', description: 'Chatter in a café' },
  'train-ride': { label: 'Train ride', description: 'Clacking train wheels' },
  'pink-noise': { label: 'Pink noise', description: 'Soft noise floor' },
  'wind-chimes': { label: 'Wind chimes', description: 'Chiming bells' },
  campfire: { label: 'Night campfire', description: 'Crackling fire' },
  waterfall: { label: 'Mountain waterfall', description: 'Roaring waterfall' },
  underwater: { label: 'Underwater', description: 'Muffled waves' },
  temple: { label: 'Temple calm', description: 'Silence and echo' },
  'night-village': { label: 'Village at night', description: 'Chirping crickets' },
  jungle: { label: 'Tropical jungle', description: 'Sounds of the jungle' },
};

// Returns a track's label/description in the requested language. Built-in
// tracks fall back to AMBIENT_SOUNDS_EN; a user's own uploaded (custom) track
// only ever has the name they gave it, so it's returned unchanged.
export function getLocalizedTrack(track: AmbientTrack, language: string): { label: string; description: string } {
  if (language === 'en' && !track.isCustom) {
    const translation = AMBIENT_SOUNDS_EN[track.id as AmbientSoundId];
    if (translation) return translation;
  }
  return { label: track.label, description: track.description };
}

export interface SettingsState {
  autoStartBreaks: boolean;
  autoStartWork: boolean;
  notifications: boolean;
  sound: 'bell' | 'chime' | 'digital' | 'mute';
  volume: number;
  ambientEnabled: boolean;
  ambientTrack: AmbientTrackId;
  ambientVolume: number;
}

export interface FocusHistoryEntry {
  id: string;
  type: SessionType;
  date: string; // YYYY-MM-DD
  startedAt: string; // ISO
  completedAt: string; // ISO
  durationSeconds: number; // planned session length
  actualDurationSeconds: number; // actual time worked
  taskId?: string | null;
  wasCompleted?: boolean;
}

export interface StatsState {
  pomodorosToday: number;
  totalFocusMinutes: number;
  totalSessions: number;
  currentStreak: number;
  bestStreak: number;
  lastActiveDate: string | null;
  sessionHistory: FocusHistoryEntry[];
  unfinishedSessions: number;
}

export const DEFAULT_DURATIONS: Durations = { work: 25, shortBreak: 5, longBreak: 15 };

export const DEFAULT_SETTINGS: SettingsState = {
  autoStartBreaks: true,
  autoStartWork: false,
  notifications: true,
  sound: 'bell',
  volume: 60,
  ambientEnabled: false,
  ambientTrack: 'waves',
  ambientVolume: 35,
};

export const DEFAULT_STATS: StatsState = {
  pomodorosToday: 0,
  totalFocusMinutes: 0,
  totalSessions: 0,
  currentStreak: 0,
  bestStreak: 0,
  lastActiveDate: null,
  sessionHistory: [],
  unfinishedSessions: 0,
};

export const SESSION_HISTORY_LIMIT = 500;
