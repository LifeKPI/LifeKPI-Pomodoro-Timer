import { useCallback, useMemo } from 'react';
import { useLocalStorage } from './useLocalStorage';
import type { Task } from '../types';

function uid() {
  return `task-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

// Read the language pref directly (rather than through useLanguage/context)
// because this seed only matters at the very first mount, before any
// LanguageProvider render has happened yet.
function getInitialLanguage(): 'en' | 'ru' {
  try {
    return window.localStorage.getItem('pomodoro-language') === 'en' ? 'en' : 'ru';
  } catch {
    return 'ru';
  }
}

// A single demo task so a brand-new visitor sees what a task linked to the
// timer looks like, instead of an empty list. Only ever used as the
// useLocalStorage initial value — once the user has their own tasks (or has
// deleted this one), 'pomodoro:tasks' already exists in storage and this is
// never consulted again.
function createSeedTasks(): Task[] {
  const now = new Date().toISOString();
  const language = getInitialLanguage();
  return [
    {
      id: uid(),
      title: language === 'en' ? 'Get to know the timer' : 'Знакомство с таймером',
      completed: false,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

/**
 * A small, local, standalone task list — everything lives in this browser's
 * localStorage. This intentionally replaces the bigger app's full Todo/GTD
 * system (which is a separate product), keeping only what the Pomodoro
 * timer needs: something to link a focus session to.
 */
export function useTasks() {
  const seedTasks = useMemo(() => createSeedTasks(), []);
  const [tasks, setTasks] = useLocalStorage<Task[]>('pomodoro:tasks', seedTasks);

  const addTask = useCallback(
    async (partial: Partial<Task>): Promise<Task> => {
      const now = new Date().toISOString();
      const newTask: Task = {
        id: uid(),
        title: partial.title ?? '',
        description: partial.description,
        date: partial.date,
        priority: partial.priority,
        completed: false,
        createdAt: now,
        updatedAt: now,
      };
      setTasks((prev) => [...prev, newTask]);
      return newTask;
    },
    [setTasks]
  );

  const updateTask = useCallback(
    async (task: Task) => {
      setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...task, updatedAt: new Date().toISOString() } : t)));
    },
    [setTasks]
  );

  const toggleTaskCompletion = useCallback(
    (taskId: string) => {
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, completed: !t.completed, updatedAt: new Date().toISOString() } : t))
      );
    },
    [setTasks]
  );

  const removeTask = useCallback(
    (taskId: string) => {
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
    },
    [setTasks]
  );

  return { tasks, addTask, updateTask, toggleTaskCompletion, removeTask };
}
