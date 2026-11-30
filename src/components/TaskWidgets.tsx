import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarDays, CheckCircle2, ClipboardList, Search, X, Plus, Trash2, Timer, Pencil } from 'lucide-react';
import type { Task, Subtask } from '../types';
import { useLanguage } from '../i18n';

const formatTaskDateShort = (isoDate?: string, language: string = 'ru'): string | null => {
  if (!isoDate) return null;
  const date = new Date(`${isoDate}T00:00:00`);
  return new Intl.DateTimeFormat(language === 'en' ? 'en-US' : 'ru-RU', {
    day: 'numeric',
    month: 'long',
  }).format(date);
};

interface TaskSelectorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tasks: Task[];
  activeTask?: Task | null;
  activeTaskId: string | null;
  onSelectTask: (taskId: string) => void;
  onClearTask: () => void;
  placement?: 'right' | 'bottom';
  onSetDuration?: (minutes: number) => void;
  currentDuration?: number;
}

export function TaskSelector({
  open,
  onOpenChange,
  tasks,
  activeTask,
  activeTaskId,
  onSelectTask,
  onClearTask,
  placement = 'right',
  onSetDuration,
  currentDuration = 25,
}: TaskSelectorProps) {
  const { t, language } = useLanguage();
  const [search, setSearch] = useState('');
  const [durationTooltipOpen, setDurationTooltipOpen] = useState(false);

  useEffect(() => {
    if (!open) setSearch('');
  }, [open]);

  const filteredTasks = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    const ordered = tasks
      .filter((task) => !task.completed)
      .sort((a, b) => {
        const dateA = a.date ?? '';
        const dateB = b.date ?? '';
        if (dateA && !dateB) return -1;
        if (!dateA && dateB) return 1;
        if (dateA && dateB && dateA !== dateB) return dateA < dateB ? -1 : 1;
        return a.createdAt.localeCompare(b.createdAt);
      });

    if (!normalized) return ordered.slice(0, 30);

    return ordered
      .filter((task) => {
        const title = task.title.toLowerCase();
        const description = task.description?.toLowerCase() ?? '';
        return title.includes(normalized) || description.includes(normalized);
      })
      .slice(0, 30);
  }, [tasks, search]);

  const pendingTotal = useMemo(() => tasks.filter((task) => !task.completed).length, [tasks]);
  const todayStart = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return now.getTime();
  }, []);

  const buttonTitle = activeTask?.title ?? t('pomodoro.taskSelector.selectTask');
  const dueHint = activeTask?.date ? formatTaskDateShort(activeTask.date, language) : null;

  return (
    <div className="relative flex items-center gap-2">
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        className={`flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4169FF] ${
          open ? 'text-[#4169FF]' : 'text-slate-500 dark:text-slate-300'
        }`}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <ClipboardList className="h-4 w-4" />
        <span className="hidden sm:flex sm:flex-col sm:items-start">
          <span className="truncate max-w-[160px]">{buttonTitle}</span>
          {dueHint && (
            <span className="text-[11px] font-normal text-slate-400">
              {language === 'en' ? 'Due:' : 'Срок:'} {dueHint}
            </span>
          )}
        </span>
        <span className="sm:hidden">{language === 'en' ? 'Task' : 'Задача'}</span>
      </button>

      {activeTask && onSetDuration && (
        <div className="relative">
          <button
            type="button"
            onClick={() => setDurationTooltipOpen(!durationTooltipOpen)}
            className={`flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4169FF] ${
              durationTooltipOpen ? 'text-[#4169FF]' : 'text-slate-500 dark:text-slate-300'
            }`}
            aria-label={language === 'en' ? 'Select duration' : 'Выбрать длительность'}
            aria-expanded={durationTooltipOpen}
          >
            <Timer className="h-4 w-4" />
            <span className="hidden sm:inline">
              {currentDuration} {language === 'en' ? 'min' : 'мин'}
            </span>
          </button>

          <AnimatePresence>
            {durationTooltipOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setDurationTooltipOpen(false)} />
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: -8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -8 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 top-full mt-2 z-40 min-w-[180px] rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900"
                >
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                    {language === 'en' ? 'Session duration:' : 'Длительность сессии:'}
                  </p>
                  <div className="flex gap-2">
                    {[15, 25, 45].map((minutes) => (
                      <button
                        key={minutes}
                        type="button"
                        onClick={() => {
                          onSetDuration(minutes);
                          setDurationTooltipOpen(false);
                        }}
                        className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                          currentDuration === minutes
                            ? 'bg-[#4169FF] text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        {minutes} {language === 'en' ? 'min' : 'мин'}
                      </button>
                    ))}
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      )}

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="task-selector"
            initial={{ opacity: 0, ...(placement === 'right' ? { x: 12 } : {}) }}
            animate={{ opacity: 1, ...(placement === 'right' ? { x: 0 } : {}) }}
            exit={{ opacity: 0, ...(placement === 'right' ? { x: 12 } : {}) }}
            transition={{ duration: 0.2 }}
            className={`z-30 w-[calc(100vw-1rem)] max-w-[340px] rounded-xl border border-slate-200 bg-white p-2.5 min-[380px]:p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900 sm:w-auto sm:min-w-[320px] ${
              placement === 'right'
                ? 'absolute left-full top-1/2 ml-3 -translate-y-1/2'
                : 'fixed left-1/2 top-[3.75rem] mt-0 -translate-x-1/2 max-h-[calc(100vh-5rem)] overflow-y-auto sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-3 sm:max-h-none sm:translate-x-0'
            }`}
            role="dialog"
            aria-label={t('pomodoro.taskSelector.selectTaskLabel')}
          >
            <div className="mb-2 flex items-start justify-between">
              <div>
                <p className="text-[11px] min-[380px]:text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {t('pomodoro.taskSelector.title')}
                </p>
                <p className="text-[9px] min-[380px]:text-[10px] text-slate-400">{t('pomodoro.taskSelector.subtitle')}</p>
              </div>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="rounded-full border border-transparent p-1 text-slate-400 transition-colors hover:border-slate-200 hover:text-slate-600 dark:hover:border-slate-700 dark:hover:text-slate-200"
                aria-label={t('pomodoro.taskSelector.close')}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-300 min-[380px]:left-2.5 min-[380px]:h-3.5 min-[380px]:w-3.5" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t('pomodoro.taskSelector.searchPlaceholder')}
                className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-7 pr-2 text-[11px] min-[380px]:pl-8 min-[380px]:pr-2.5 min-[380px]:text-xs text-slate-700 transition-colors focus:border-[#4169FF] focus:outline-none focus:ring-2 focus:ring-[#4169FF]/30 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:focus:border-[#4169FF]"
              />
            </div>

            <div className="mt-3 min-[380px]:mt-4 max-h-64 min-[380px]:max-h-72 space-y-1.5 min-[380px]:space-y-2 overflow-y-auto pr-1 scrollbar-thin scrollbar-track-slate-100 scrollbar-thumb-slate-300 dark:scrollbar-track-slate-800 dark:scrollbar-thumb-slate-600">
              {filteredTasks.map((task) => {
                const isActive = task.id === activeTaskId;
                const dueLabel = task.date ? formatTaskDateShort(task.date, language) : null;
                const dueDate = task.date ? new Date(`${task.date}T00:00:00`) : null;
                const isOverdue = dueDate ? dueDate.getTime() < todayStart : false;
                const priorityLabel = task.priority
                  ? language === 'en'
                    ? { high: 'High', medium: 'Medium', low: 'Low' }[task.priority]
                    : { high: 'Высокий', medium: 'Средний', low: 'Низкий' }[task.priority]
                  : null;
                const priorityClass = task.priority
                  ? {
                      high: 'bg-rose-500/10 text-rose-500',
                      medium: 'bg-amber-500/10 text-amber-500',
                      low: 'bg-emerald-500/10 text-emerald-500',
                    }[task.priority]
                  : '';

                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => {
                      onSelectTask(task.id);
                      onOpenChange(false);
                    }}
                    className={`w-full rounded-lg border px-2 py-1.5 min-[380px]:px-2.5 text-left text-[11px] min-[380px]:text-xs transition-colors ${
                      isActive
                        ? 'border-[#4169FF] bg-[#4169FF]/10 text-[#4169FF]'
                        : 'border-slate-200 text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:text-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold leading-snug text-[11px] min-[380px]:text-xs">{task.title}</p>
                        {task.description && (
                          <p className="mt-0.5 text-[9px] min-[380px]:text-[10px] text-slate-400 line-clamp-2 dark:text-slate-500">
                            {task.description}
                          </p>
                        )}
                      </div>
                      {isActive ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#4169FF] flex-shrink-0" />
                      ) : (
                        <div className="h-3.5 w-3.5 rounded border-2 border-slate-300 flex-shrink-0" />
                      )}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] text-slate-400 dark:text-slate-500">
                      {dueLabel && (
                        <span className={`flex items-center gap-0.5 ${isOverdue ? 'text-rose-500' : ''}`}>
                          <CalendarDays className="h-2.5 w-2.5" /> {dueLabel}
                        </span>
                      )}
                      {priorityLabel && <span className={`rounded-lg px-1.5 py-0.5 ${priorityClass}`}>{priorityLabel}</span>}
                    </div>
                  </button>
                );
              })}

              {filteredTasks.length === 0 && (
                <div className="flex flex-col items-center gap-1.5 rounded-lg border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  <ClipboardList className="h-5 w-5 text-slate-300" />
                  {pendingTotal === 0 ? <p className="text-xs">{t('pomodoro.taskSelector.noActiveTasks')}</p> : <p className="text-xs">{t('pomodoro.taskSelector.noTasksFound')}</p>}
                </div>
              )}
            </div>

            <div className="mt-2.5 flex items-center justify-between text-[10px] text-slate-400">
              <span>
                {t('pomodoro.taskSelector.totalTasks')}: {pendingTotal}
              </span>
              <button
                type="button"
                onClick={() => {
                  onClearTask();
                  onOpenChange(false);
                }}
                className="font-semibold text-slate-500 transition-colors hover:text-[#4169FF] text-[10px]"
              >
                {t('pomodoro.taskSelector.unbindTask')}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

interface ActiveTaskSummaryProps {
  task: Task | null;
  hasTasks: boolean;
  onClear: () => void;
  onOpenSelector: () => void;
  compact?: boolean;
  ctaHref?: string;
  tasks?: Task[];
  activeTaskId?: string | null;
  onSelectTask?: (taskId: string) => void;
  onSetDuration?: (minutes: number) => void;
  currentDuration?: number;
  isRunning?: boolean;
  language?: string;
  onToggleComplete?: (taskId: string) => void;
  onCreateTask?: () => Promise<Task | null>;
  onUpdateTask?: (task: Task) => Promise<void>;
  onDeleteTask?: (taskId: string) => void;
  onSubtaskCreated?: (taskId: string) => void;
}

export function ActiveTaskSummary({
  task,
  hasTasks,
  onClear,
  onOpenSelector: _onOpenSelector,
  compact = false,
  tasks = [],
  activeTaskId,
  onSelectTask,
  onSetDuration,
  currentDuration = 25,
  isRunning = false,
  language = 'ru',
  onToggleComplete,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  onSubtaskCreated,
}: ActiveTaskSummaryProps) {
  const [showTaskList, setShowTaskList] = useState(false);
  const [search, setSearch] = useState('');
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [showUnbindConfirm, setShowUnbindConfirm] = useState(false);
  const [durationTooltipOpen, setDurationTooltipOpen] = useState(false);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editingTitle, setEditingTitle] = useState('');
  const titleInputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!showTaskList) setSearch('');
  }, [showTaskList]);

  const filteredTasks = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    const ordered = tasks
      .filter((task) => !task.completed)
      .sort((a, b) => {
        const dateA = a.date ?? '';
        const dateB = b.date ?? '';
        if (dateA && !dateB) return -1;
        if (!dateA && dateB) return 1;
        if (dateA && dateB && dateA !== dateB) return dateA < dateB ? -1 : 1;
        return a.createdAt.localeCompare(b.createdAt);
      });

    if (!normalized) return ordered.slice(0, 10);

    return ordered
      .filter((task) => {
        const title = task.title.toLowerCase();
        const description = task.description?.toLowerCase() ?? '';
        return title.includes(normalized) || description.includes(normalized);
      })
      .slice(0, 10);
  }, [tasks, search]);

  const handleSelectTask = (taskId: string) => {
    onSelectTask?.(taskId);
    setShowTaskList(false);
    setSearch('');
  };

  const handleDeleteTask = (taskId: string) => {
    onDeleteTask?.(taskId);
    if (taskId === activeTaskId) {
      onClear();
    }
  };

  const handleCreateTask = async () => {
    if (!onCreateTask) return;
    try {
      const newTask = await onCreateTask();
      if (newTask && onSelectTask) onSelectTask(newTask.id);
      setShowTaskList(false);
      setSearch('');
      setIsEditingTitle(true);
      setEditingTitle('');
    } catch (error) {
      console.error('Error creating task:', error);
    }
  };

  const handleTitleSave = async () => {
    if (!task || !onUpdateTask) return;
    const finalTitle = editingTitle.trim() || (language === 'en' ? 'Untitled' : 'Без названия');
    try {
      await onUpdateTask({ ...task, title: finalTitle, updatedAt: new Date().toISOString() });
      setIsEditingTitle(false);
    } catch (error) {
      console.error('Error updating task title:', error);
    }
  };

  const handleTitleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleTitleSave();
    } else if (e.key === 'Escape') {
      setIsEditingTitle(false);
      setEditingTitle(task?.title || '');
    }
  };

  useEffect(() => {
    if (task && (!task.title || task.title.trim() === '') && !isEditingTitle) {
      setIsEditingTitle(true);
      setEditingTitle('');
    }
  }, [task, isEditingTitle, editingTitle]);

  useLayoutEffect(() => {
    if (!isEditingTitle || !titleInputRef.current) return;

    const titleInput = titleInputRef.current;
    titleInput.focus();
    const cursorPosition = titleInput.value.length;
    titleInput.setSelectionRange(cursorPosition, cursorPosition);
  }, [isEditingTitle, task?.id]);

  const dueLabel = task?.date ? formatTaskDateShort(task.date, language) : null;
  const todayStart = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return now;
  }, []);
  const dueDate = task?.date ? new Date(`${task.date}T00:00:00`) : null;
  const isOverdue = dueDate ? dueDate < todayStart : false;
  const priorityLabel = task?.priority
    ? language === 'en'
      ? { high: 'High', medium: 'Medium', low: 'Low' }[task.priority]
      : { high: 'Высокий', medium: 'Средний', low: 'Низкий' }[task.priority]
    : null;
  const priorityClass = task?.priority
    ? { high: 'bg-rose-500/10 text-rose-500', medium: 'bg-amber-500/10 text-amber-500', low: 'bg-emerald-500/10 text-emerald-500' }[task.priority]
    : '';
  const marginClass = compact ? 'mt-3 sm:mt-4' : 'mt-4 sm:mt-6 md:mt-8';
  const summaryCardClass = 'w-full min-w-0 max-w-2xl rounded-xl border p-3 text-left shadow-sm transition-colors duration-300 sm:rounded-2xl sm:p-4 md:p-5';

  useEffect(() => {
    if (task?.id && typeof window !== 'undefined') {
      try {
        const stored = window.localStorage.getItem(`pomodoro-subtasks-${task.id}`);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) setSubtasks(parsed);
        }
      } catch (error) {
        console.warn('Failed to load subtasks', error);
      }
    } else if (!task) {
      setSubtasks([]);
    }
  }, [task?.id]);

  useEffect(() => {
    if (task?.id && typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(`pomodoro-subtasks-${task.id}`, JSON.stringify(subtasks));
      } catch (error) {
        console.warn('Failed to save subtasks', error);
      }
    }
  }, [subtasks, task?.id]);

  const addSubtask = () => {
    if (newSubtaskTitle.trim() && task?.id) {
      const newSubtask: Subtask = {
        id: `subtask-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        title: newSubtaskTitle.trim(),
        completed: false,
        order: subtasks.length,
      };
      setSubtasks([...subtasks, newSubtask]);
      setNewSubtaskTitle('');
      onSubtaskCreated?.(task.id);
    }
  };

  const toggleSubtask = (id: string) => {
    setSubtasks(subtasks.map((subtask) => (subtask.id === id ? { ...subtask, completed: !subtask.completed } : subtask)));
  };

  const removeSubtask = (id: string) => {
    setSubtasks(subtasks.filter((subtask) => subtask.id !== id));
  };

  if (!task) {
    const noTasksYet = !hasTasks || tasks.length === 0;

    return (
      <div className={`${marginClass} ${summaryCardClass} border-dashed border-slate-300 bg-white/70 dark:border-slate-700 dark:bg-slate-900`}>
        {!showTaskList ? (
          <div className="flex flex-col items-center gap-3 px-2 py-6 text-center sm:gap-4 sm:py-8">
            <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-slate-400 transition-colors sm:text-xs">
              {language === 'en' ? 'No task selected' : 'Задача не выбрана'}
            </p>
            <div className="space-y-1 sm:space-y-1.5">
              <h3 className="text-base font-bold text-slate-900 dark:text-white sm:text-lg md:text-xl">
                {noTasksYet
                  ? language === 'en'
                    ? 'Create your first task'
                    : 'Создайте первую задачу'
                  : language === 'en'
                    ? 'Link the timer to a task'
                    : 'Свяжите таймер с задачей'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
                {noTasksYet
                  ? language === 'en'
                    ? 'Then link it to the timer to track your work.'
                    : 'Затем свяжите её с таймером, чтобы отслеживать работу.'
                  : language === 'en'
                    ? "That way you'll see how much time you've spent working."
                    : 'Так вы увидите, сколько времени потрачено на работу'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (noTasksYet && onCreateTask) handleCreateTask();
                else setShowTaskList(true);
              }}
              className="relative z-0 mt-1 flex items-center gap-2 overflow-hidden rounded-lg bg-[#4169FF] px-4 py-2.5 text-xs font-semibold text-white shadow-md transition-opacity hover:bg-blue-700 sm:rounded-xl sm:px-5 sm:py-3 sm:text-sm"
            >
              <div className="pointer-events-none absolute inset-0 z-0 rounded-lg bg-gradient-to-tr from-white/0 to-white opacity-30 mix-blend-hard-light sm:rounded-xl" />
              <div className="relative z-10 flex items-center gap-2">
                {noTasksYet ? <Plus className="h-4 w-4 shrink-0" /> : <ClipboardList className="h-4 w-4 shrink-0" />}
                <span>{noTasksYet ? (language === 'en' ? 'Create task' : 'Создать задачу') : language === 'en' ? 'Select task' : 'Выбрать задачу'}</span>
              </div>
            </button>
          </div>
        ) : (
          <TaskListInline
            search={search}
            setSearch={setSearch}
            onClose={() => setShowTaskList(false)}
            filteredTasks={filteredTasks}
            activeTaskId={activeTaskId}
            onSelectTask={handleSelectTask}
            onCreateTask={onCreateTask ? handleCreateTask : undefined}
            onDeleteTask={onDeleteTask ? handleDeleteTask : undefined}
            language={language}
          />
        )}
      </div>
    );
  }

  return (
    <div className={`${marginClass} ${summaryCardClass} border-slate-200 bg-white/80 dark:border-slate-700 dark:bg-slate-900`}>
      {!showTaskList ? (
        <>
          <div className="flex min-w-0 w-full flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
            <div className="min-w-0 w-full flex-1 space-y-1.5 sm:w-auto sm:space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 transition-colors sm:text-xs sm:tracking-[0.15em]">
                {language === 'en' ? 'Currently in focus' : 'Сейчас в фокусе'}
              </p>
              <div className="flex min-w-0 items-start gap-2 sm:gap-3">
                {onToggleComplete && task.title && task.title.trim() !== '' && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleComplete(task.id);
                    }}
                    className="flex-shrink-0 rounded-md p-0.5 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 sm:rounded-lg"
                    aria-label={
                      task.completed
                        ? language === 'en'
                          ? 'Mark as incomplete'
                          : 'Отметить как невыполненную'
                        : language === 'en'
                          ? 'Mark as complete'
                          : 'Отметить как выполненную'
                    }
                  >
                    {task.completed ? (
                      <div className="flex h-4 w-4 shrink-0 items-center justify-center rounded border-2 border-emerald-500 bg-emerald-500 sm:h-5 sm:w-5">
                        <svg className="h-2.5 w-2.5 text-white sm:h-3 sm:w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      </div>
                    ) : (
                      <div className="h-4 w-4 shrink-0 rounded border-2 border-slate-400 sm:h-5 sm:w-5" />
                    )}
                  </button>
                )}
                {isEditingTitle || !task.title || task.title.trim() === '' ? (
                  <textarea
                    ref={titleInputRef}
                    value={editingTitle}
                    onChange={(e) => setEditingTitle(e.target.value)}
                    onBlur={handleTitleSave}
                    onKeyDown={handleTitleKeyDown}
                    placeholder={language === 'en' ? 'Enter task title...' : 'Введите название задачи...'}
                    rows={1}
                    className={`min-w-0 flex-1 resize-none overflow-hidden break-words rounded-md border border-slate-300 bg-white px-1.5 py-0.5 text-xs font-semibold text-slate-900 placeholder-slate-400 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#4169FF] dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 sm:rounded-lg sm:px-2 sm:py-1 sm:text-sm md:text-base ${compact ? 'md:text-sm' : ''}`}
                    style={{ minHeight: '26px', maxHeight: '120px', wordBreak: 'break-word', overflowWrap: 'anywhere' }}
                    onInput={(e) => {
                      const target = e.target as HTMLTextAreaElement;
                      target.style.height = 'auto';
                      target.style.height = `${Math.min(target.scrollHeight, 120)}px`;
                    }}
                    autoFocus
                  />
                ) : (
                  <h3
                    className={`min-w-0 flex-1 cursor-pointer break-words font-semibold text-slate-800 transition-colors hover:text-[#4169FF] dark:text-slate-100 ${compact ? 'text-sm sm:text-base' : 'text-sm sm:text-lg md:text-xl'} ${task.completed ? 'line-through opacity-60' : ''} line-clamp-3`}
                    onClick={() => {
                      setIsEditingTitle(true);
                      setEditingTitle(task.title);
                    }}
                    title={task.title}
                  >
                    {task.title}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsEditingTitle(true);
                        setEditingTitle(task.title);
                      }}
                      className="ml-1.5 inline-flex -translate-y-px rounded-md p-0.5 align-middle text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200 sm:rounded-lg"
                      aria-label={language === 'en' ? 'Edit task title' : 'Изменить название задачи'}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </h3>
                )}
              </div>
              {task.description && (
                <p className={`text-xs text-slate-500 dark:text-slate-400 sm:text-sm ${compact ? 'line-clamp-2' : 'line-clamp-3'}`}>{task.description}</p>
              )}
              <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400 sm:gap-3 sm:text-xs">
                {dueLabel && (
                  <span className={`inline-flex items-center gap-0.5 sm:gap-1 ${isOverdue ? 'text-rose-500' : ''}`}>
                    <CalendarDays className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                    {dueLabel}
                  </span>
                )}
                {priorityLabel && (
                  <span className={`inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[10px] font-semibold sm:gap-2 sm:rounded-xl sm:px-2.5 sm:text-xs ${priorityClass}`}>
                    {language === 'en' ? 'Priority' : 'Приоритет'}: {priorityLabel}
                  </span>
                )}
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-start gap-1.5 sm:items-end sm:gap-2">
              {onSetDuration && !isRunning && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDurationTooltipOpen(!durationTooltipOpen);
                    }}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4169FF] whitespace-nowrap sm:gap-1.5 sm:rounded-xl sm:px-3 sm:py-1.5 sm:text-xs ${
                      durationTooltipOpen ? 'border-[#4169FF] bg-[#4169FF] text-white' : 'border-slate-200 text-slate-600 hover:border-[#4169FF] hover:text-[#4169FF] dark:border-slate-700 dark:text-slate-300 dark:hover:border-slate-500'
                    }`}
                    aria-label={language === 'en' ? 'Select duration' : 'Выбрать длительность'}
                    aria-expanded={durationTooltipOpen}
                  >
                    <Timer className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                    <span>
                      {currentDuration} {language === 'en' ? 'min' : 'мин'}
                    </span>
                  </button>

                  <AnimatePresence>
                    {durationTooltipOpen && (
                      <>
                        <div className="fixed inset-0 z-30" onClick={() => setDurationTooltipOpen(false)} />
                        <motion.div
                          initial={{ opacity: 0, scale: 0.95, y: -8 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.95, y: -8 }}
                          transition={{ duration: 0.15 }}
                          className="absolute left-0 top-full z-40 mt-1.5 min-w-[160px] rounded-lg border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900 sm:left-auto sm:right-0 sm:mt-2 sm:min-w-[180px] sm:rounded-xl sm:p-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <p className="mb-1.5 text-[10px] text-slate-500 dark:text-slate-400 sm:mb-2 sm:text-xs">
                            {language === 'en' ? 'Session duration:' : 'Длительность сессии:'}
                          </p>
                          <div className="flex gap-1.5 sm:gap-2">
                            {[15, 25, 45].map((minutes) => (
                              <button
                                key={minutes}
                                type="button"
                                onClick={() => {
                                  onSetDuration(minutes);
                                  setDurationTooltipOpen(false);
                                }}
                                className={`flex-1 rounded-md px-2 py-1 text-[10px] font-medium transition-colors sm:rounded-lg sm:px-3 sm:py-1.5 sm:text-xs ${
                                  currentDuration === minutes ? 'bg-[#4169FF] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                                }`}
                              >
                                {minutes} {language === 'en' ? 'min' : 'мин'}
                              </button>
                            ))}
                          </div>
                        </motion.div>
                      </>
                    )}
                  </AnimatePresence>
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  if (subtasks.length > 0) {
                    setShowUnbindConfirm(true);
                  } else {
                    onClear();
                    setShowTaskList(true);
                  }
                }}
                className="text-[10px] font-semibold text-slate-400 transition-colors hover:text-rose-500 sm:text-[11px]"
              >
                {language === 'en' ? 'Unbind task' : 'Отвязать задачу'}
              </button>
            </div>
          </div>

          <div className="mt-3 min-w-0 border-t border-slate-200 pt-3 dark:border-slate-700 sm:mt-4 sm:pt-4">
            <div className="mb-2 flex items-center justify-between sm:mb-3">
              <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 sm:text-xs sm:tracking-[0.15em]">
                {language === 'en' ? 'Subtasks' : 'Подзадачи'}
              </span>
              {subtasks.length > 0 && (
                <span className="text-[10px] text-slate-500 dark:text-slate-400 sm:text-xs">
                  {subtasks.filter((s) => s.completed).length}/{subtasks.length}
                </span>
              )}
            </div>

            {subtasks.length > 0 && (
              <div className="mb-2 space-y-1.5 sm:mb-3 sm:space-y-2">
                {subtasks.map((subtask) => (
                  <div key={subtask.id} className="group flex min-w-0 items-center gap-1 sm:gap-2">
                    <button type="button" onClick={() => toggleSubtask(subtask.id)} className="shrink-0 rounded-md p-0.5 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 sm:rounded-lg">
                      {subtask.completed ? (
                        <div className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border-2 border-emerald-500 bg-emerald-500 sm:h-4 sm:w-4">
                          <svg className="h-2 w-2 text-white sm:h-2.5 sm:w-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        </div>
                      ) : (
                        <div className="h-3.5 w-3.5 shrink-0 rounded border-2 border-slate-400 sm:h-4 sm:w-4" />
                      )}
                    </button>
                    <span className={`min-w-0 flex-1 break-words text-[10px] leading-snug sm:text-xs sm:leading-normal md:text-sm ${subtask.completed ? 'text-slate-400 dark:text-slate-500 line-through' : 'text-slate-700 dark:text-slate-200'}`}>
                      {subtask.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeSubtask(subtask.id)}
                      className="shrink-0 rounded-md p-0.5 opacity-0 transition-colors hover:bg-slate-100 group-hover:opacity-100 dark:hover:bg-slate-800 sm:rounded-lg sm:p-1"
                      aria-label={language === 'en' ? 'Remove subtask' : 'Удалить подзадачу'}
                    >
                      <Trash2 className="h-3 w-3 text-slate-400 hover:text-rose-500 sm:h-3.5 sm:w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex min-w-0 w-full items-stretch gap-1 sm:gap-2">
              <input
                type="text"
                value={newSubtaskTitle}
                onChange={(e) => setNewSubtaskTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSubtask();
                  }
                }}
                placeholder={language === 'en' ? 'Add subtask...' : 'Добавить подзадачу...'}
                className="h-7 min-w-0 flex-1 rounded border border-slate-200 bg-white px-1.5 text-[10px] leading-tight text-slate-900 placeholder:text-[9px] placeholder:leading-tight placeholder:text-slate-400 focus:border-transparent focus:outline-none focus:ring-1 focus:ring-[#4169FF] sm:h-auto sm:rounded-md sm:px-2 sm:py-1 sm:text-xs sm:leading-normal sm:placeholder:text-xs sm:focus:ring-2 md:rounded-lg md:px-3 md:py-1.5 md:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={addSubtask}
                disabled={!newSubtaskTitle.trim()}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-transparent bg-[#4169FF] text-white transition-colors hover:bg-[#2c52ff] disabled:cursor-not-allowed disabled:opacity-50 sm:h-8 sm:w-8 sm:rounded-md md:h-9 md:w-9 md:rounded-lg"
                aria-label={language === 'en' ? 'Add subtask' : 'Добавить подзадачу'}
              >
                <Plus className="h-3 w-3 sm:h-3.5 sm:w-3.5 md:h-4 md:w-4" />
              </button>
            </div>
          </div>
        </>
      ) : (
        <TaskListInline
          search={search}
          setSearch={setSearch}
          onClose={() => setShowTaskList(false)}
          filteredTasks={filteredTasks}
          activeTaskId={activeTaskId}
          onSelectTask={handleSelectTask}
          onDeleteTask={onDeleteTask ? handleDeleteTask : undefined}
          language={language}
        />
      )}

      {showUnbindConfirm && (
        <>
          <div className="fixed inset-0 z-[9999] bg-black/70" onClick={() => setShowUnbindConfirm(false)} />
          <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-md">
              <div className="p-6">
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">{language === 'en' ? 'Unbind task?' : 'Отвязать задачу?'}</h2>
                <p className="text-gray-600 dark:text-gray-300 mb-4">
                  {language === 'en'
                    ? `This task has ${subtasks.length} ${subtasks.length === 1 ? 'subtask' : 'subtasks'}. Unbinding will lose them.`
                    : `У этой задачи есть ${subtasks.length} ${subtasks.length === 1 ? 'подзадача' : subtasks.length < 5 ? 'подзадачи' : 'подзадач'}. При отвязке они будут потеряны.`}
                </p>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">{language === 'en' ? 'Are you sure you want to continue?' : 'Вы уверены, что хотите продолжить?'}</p>
                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                  <button onClick={() => setShowUnbindConfirm(false)} className="px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
                    {language === 'en' ? 'Cancel' : 'Отмена'}
                  </button>
                  <button
                    onClick={() => {
                      onClear();
                      setShowUnbindConfirm(false);
                      setShowTaskList(true);
                    }}
                    className="px-4 py-2 rounded-lg bg-red-500 text-white hover:bg-red-600 dark:hover:bg-red-700 transition-colors"
                  >
                    {language === 'en' ? 'Unbind task' : 'Отвязать задачу'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function TaskListInline({
  search,
  setSearch,
  onClose,
  filteredTasks,
  activeTaskId,
  onSelectTask,
  onCreateTask,
  onDeleteTask,
  language,
}: {
  search: string;
  setSearch: (v: string) => void;
  onClose: () => void;
  filteredTasks: Task[];
  activeTaskId?: string | null;
  onSelectTask: (taskId: string) => void;
  onCreateTask?: () => void;
  onDeleteTask?: (taskId: string) => void;
  language: string;
}) {
  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800 sm:pb-3">
        <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200 sm:text-sm">{language === 'en' ? 'Select task' : 'Выберите задачу'}</h3>
        <button type="button" onClick={onClose} className="rounded-md p-0.5 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 sm:rounded-lg sm:p-1">
          <X className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400 sm:h-4 sm:w-4" />
        </button>
      </div>

      <div className="relative mt-3 sm:mt-4">
        <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 sm:left-3 sm:h-4 sm:w-4" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={language === 'en' ? 'Search tasks...' : 'Поиск задач...'}
          className="w-full rounded-md border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder-slate-400 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#4169FF] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 sm:rounded-lg sm:py-2 sm:pl-10 sm:pr-4 sm:text-sm"
        />
      </div>

      {onCreateTask && (
        <button
          type="button"
          onClick={onCreateTask}
          className="relative z-0 mt-3 flex w-full items-center gap-2 overflow-hidden rounded-md bg-[#4169FF] p-2.5 text-left shadow-md transition-opacity hover:bg-blue-700 sm:mt-4 sm:gap-2.5 sm:rounded-lg sm:p-3"
        >
          <div className="pointer-events-none absolute inset-0 z-0 rounded-md bg-gradient-to-tr from-white/0 to-white opacity-30 mix-blend-hard-light sm:rounded-lg" />
          <span className="relative z-10 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/20 sm:h-6 sm:w-6">
            <Plus className="h-3.5 w-3.5 shrink-0 text-white sm:h-4 sm:w-4" />
          </span>
          <span className="relative z-10 text-xs font-semibold text-white sm:text-sm">{language === 'en' ? 'Create task' : 'Создать задачу'}</span>
        </button>
      )}

      <div className="mt-3 min-h-0 sm:mt-4">
        {filteredTasks.length > 0 && (
          <p className="mb-1.5 px-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400 dark:text-slate-500 sm:mb-2 sm:text-[11px]">
            {language === 'en' ? 'Your tasks' : 'Ваши задачи'}
          </p>
        )}
        <div className="max-h-[min(40vh,14rem)] space-y-1.5 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-gray-100 dark:scrollbar-thumb-gray-600 dark:scrollbar-track-gray-800 sm:max-h-64 sm:space-y-2">
          {filteredTasks.length === 0 ? (
            <p className="py-4 text-center text-[10px] text-slate-500 dark:text-slate-400 sm:py-5 sm:text-xs">
              {search ? (language === 'en' ? 'No tasks found' : 'Задачи не найдены') : language === 'en' ? 'No available tasks' : 'Нет доступных задач'}
            </p>
          ) : (
            filteredTasks.map((t) => {
              const isSelected = activeTaskId === t.id;
              const dueDate = t.date ? formatTaskDateShort(t.date, language) : null;
              return (
                <div key={t.id} className="flex items-stretch gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSelectTask(t.id)}
                    className={`w-full min-w-0 flex-1 rounded-md border p-2.5 text-left transition-colors sm:rounded-lg sm:p-3 ${
                      isSelected ? 'border-[#4169FF] bg-blue-50 dark:bg-blue-900/20' : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-start gap-2 sm:gap-2.5">
                      {isSelected ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4169FF] sm:h-4 sm:w-4" /> : <div className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border-2 border-slate-400 sm:h-4 sm:w-4" />}
                      <div className="min-w-0 flex-1 space-y-0.5 sm:space-y-1">
                        <p className={`line-clamp-2 break-words text-xs font-medium sm:text-sm ${isSelected ? 'text-[#4169FF]' : 'text-slate-900 dark:text-slate-100'}`}>{t.title}</p>
                        {t.description && <p className="line-clamp-1 break-words text-[10px] text-slate-500 dark:text-slate-400 sm:text-xs">{t.description}</p>}
                        {dueDate && (
                          <p className="flex items-center gap-1 text-[10px] text-slate-400 dark:text-slate-500 sm:text-xs">
                            <CalendarDays className="h-2.5 w-2.5 shrink-0 sm:h-3 sm:w-3" />
                            {dueDate}
                          </p>
                        )}
                      </div>
                    </div>
                  </button>
                  {onDeleteTask && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteTask(t.id);
                      }}
                      aria-label={language === 'en' ? 'Delete task' : 'Удалить задачу'}
                      className="flex shrink-0 items-center justify-center rounded-md border border-slate-200 px-2 text-slate-500 transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-600 dark:border-slate-700 dark:text-slate-300 dark:hover:border-red-500/40 dark:hover:bg-red-500/10 dark:hover:text-red-300 sm:rounded-lg"
                    >
                      <Trash2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
