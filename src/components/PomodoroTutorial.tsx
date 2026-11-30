import { ClipboardList, Coffee, Play } from 'lucide-react';
import { AnimatedModal } from './AnimatedModal';
import { useLanguage } from '../i18n';

type PomodoroTutorialProps = {
  isOpen: boolean;
  onClose: () => void;
};

const TaskSelectorMini = ({ taskLabel, taskExample }: { taskLabel: string; taskExample: string }) => (
  <div className="w-full rounded-lg border border-slate-200 bg-white p-2.5 shadow-sm dark:border-slate-700 dark:bg-slate-800/70">
    <div className="mb-2 flex items-center gap-1.5 border-b border-slate-200 pb-1.5 dark:border-slate-700">
      <ClipboardList className="h-3 w-3 text-slate-500 dark:text-slate-400" />
      <span className="text-[10px] font-medium text-slate-700 dark:text-slate-200">{taskLabel}</span>
    </div>
    <div className="relative flex w-full items-center gap-1.5 rounded-lg border border-[#4169FF] bg-[#4169FF]/10 px-2 py-1.5">
      <span className="flex-1 truncate text-[10px] font-medium text-[#4169FF]">{taskExample}</span>
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#4169FF]" />
    </div>
  </div>
);

const TimerMini = () => {
  const radius = 40;
  const strokeWidth = 3.5;
  const normalizedRadius = radius - strokeWidth / 2;
  const circumference = 2 * Math.PI * normalizedRadius;

  // Static illustration only — a fixed, non-round moment mid-session
  // (17:42 left out of 25:00), no ticking/animation.
  const timeLeft = '17:42';
  const progress = 29;

  const dashOffset = circumference * (1 - progress / 100);

  return (
    <div className="relative flex items-center justify-center">
      <div className="relative" style={{ width: '96px', height: '96px' }}>
        <svg width="96" height="96" className="rotate-[-90deg]" role="presentation">
          <circle stroke="#e2e8f0" fill="transparent" strokeWidth={strokeWidth} r={normalizedRadius} cx="48" cy="48" className="dark:stroke-slate-700" />
          <circle
            stroke="#4169FF"
            fill="transparent"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={dashOffset}
            r={normalizedRadius}
            cx="48"
            cy="48"
          />
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1">
          <div className="text-base font-bold leading-none text-slate-900 dark:text-slate-100">{timeLeft}</div>
          <Play className="h-3 w-3 text-[#4169FF]" fill="currentColor" />
        </div>
      </div>
    </div>
  );
};

const CycleMini = ({ shortLabel, longLabel, afterSessions }: { shortLabel: string; longLabel: string; afterSessions: string }) => (
  <div className="flex w-full flex-col items-center">
    <div className="flex items-center gap-1.5">
      <div className="flex w-[92px] flex-col items-center gap-1 rounded-lg border border-[#4169FF] bg-[#4169FF]/5 px-2 py-1.5 dark:bg-[#4169FF]/10">
        <div className="flex items-center gap-1">
          <Coffee className="h-3 w-3 shrink-0 text-[#4169FF]" />
          <span className="text-center text-[9px] font-medium leading-tight text-[#4169FF]">{shortLabel}</span>
        </div>
        <span className="text-xs font-bold text-amber-500">05:00</span>
      </div>

      <svg width="14" height="10" viewBox="0 0 14 10" fill="none" className="shrink-0 text-slate-400 dark:text-slate-500">
        <path d="M0 5H12M12 5L8 1M12 5L8 9" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>

      <div className="flex w-[92px] flex-col items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 dark:border-slate-700 dark:bg-slate-800/70">
        <span className="border-b border-slate-200 pb-0.5 text-center text-[8px] font-medium text-slate-400 dark:border-slate-700 dark:text-slate-500">{afterSessions}</span>
        <div className="flex items-center gap-1">
          <Coffee className="h-3 w-3 shrink-0 text-slate-500 dark:text-slate-400" />
          <span className="text-center text-[9px] font-medium leading-tight text-slate-700 dark:text-slate-200">{longLabel}</span>
        </div>
        <span className="text-xs font-bold text-amber-500">15:00</span>
      </div>
    </div>

    <svg width="210" height="26" viewBox="0 0 210 26" fill="none" className="mt-1 text-slate-400 dark:text-slate-500">
      <path d="M164 2V18H46V8" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M41 14L46 8L51 14" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </div>
);

export default function PomodoroTutorial({ isOpen, onClose }: PomodoroTutorialProps) {
  const { t } = useLanguage();

  const steps = [
    {
      number: 1,
      title: t('widgets.pomodoroTutorial.step1.title'),
      description: t('widgets.pomodoroTutorial.step1.description'),
      icon: <TaskSelectorMini taskLabel={t('widgets.pomodoroTutorial.step1.taskLabel')} taskExample={t('widgets.pomodoroTutorial.step1.taskExample')} />,
    },
    {
      number: 2,
      title: t('widgets.pomodoroTutorial.step2.title'),
      description: t('widgets.pomodoroTutorial.step2.description'),
      icon: <TimerMini />,
    },
    {
      number: 3,
      title: t('widgets.pomodoroTutorial.step3.title'),
      description: t('widgets.pomodoroTutorial.step3.description'),
      icon: (
        <CycleMini
          shortLabel={t('widgets.pomodoroTutorial.step3.shortBreakLabel')}
          longLabel={t('widgets.pomodoroTutorial.step3.longBreakLabel')}
          afterSessions={t('widgets.pomodoroTutorial.step3.afterSessions')}
        />
      ),
    },
  ];

  return (
    <AnimatedModal isOpen={isOpen} onClose={onClose} className="w-full max-w-4xl mx-4 rounded-2xl bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto dark:bg-slate-900 sm:p-8" zIndex={100}>
      <div className="mb-5">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white sm:text-xl">{t('widgets.pomodoroTutorial.title')}</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t('widgets.pomodoroTutorial.subtitle')}</p>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3 items-stretch">
        {steps.map((step) => (
          <div key={step.number} className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/40">
            <div className="mb-2 text-2xl font-bold text-red-500">{step.number}</div>
            <div className="mb-4 flex h-[130px] items-center justify-center">{step.icon}</div>
            <h3 className="mb-1.5 text-sm font-semibold text-slate-900 dark:text-white">{step.title}</h3>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">{step.description}</p>
          </div>
        ))}
      </div>

      <div className="mt-5 flex justify-end">
        <button
          onClick={onClose}
          className="relative inline-flex items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-lg font-semibold disabled:pointer-events-none bg-[#4169FF] text-white transition-opacity disabled:opacity-50 shadow-md min-h-8 p-2 text-xs leading-4 tracking-[0.00813rem] hover:bg-blue-700 h-8 px-[0.625rem]"
        >
          <div className="pointer-events-none absolute inset-0 z-0 rounded-lg bg-gradient-to-tr from-white/0 to-white opacity-30 mix-blend-hard-light"></div>
          <span className="relative z-10">{t('widgets.pomodoroTutorial.button')}</span>
        </button>
      </div>
    </AnimatedModal>
  );
}
