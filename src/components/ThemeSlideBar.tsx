import {Moon, Sun} from 'lucide-react';
import {ThemeMode} from '../types/vocab';

interface ThemeSlideBarProps {
  theme: ThemeMode;
  onChange: (next: ThemeMode) => void;
}

export function ThemeSlideBar({theme, onChange}: ThemeSlideBarProps) {
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? '切換為淺色模式' : '切換為深色模式'}
      title={isDark ? '目前深色模式，點擊切換淺色' : '目前淺色模式，點擊切換深色'}
      onClick={() => onChange(isDark ? 'light' : 'dark')}
      className="relative inline-flex h-9 w-[72px] shrink-0 items-center rounded-full border border-slate-200 bg-slate-100 p-1 transition-colors duration-200 hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 focus-visible:ring-offset-[#f6f7f9] dark:border-slate-700 dark:bg-slate-800 dark:hover:border-slate-600 dark:focus-visible:ring-sky-400 dark:focus-visible:ring-offset-[#0b1120] cursor-pointer"
    >
      <span
        aria-hidden="true"
        className={`absolute left-1 top-1 h-7 w-7 rounded-full bg-white shadow-sm transition-transform duration-200 ease-out dark:bg-slate-950 ${
          isDark ? 'translate-x-[34px]' : 'translate-x-0'
        }`}
      />
      <span
        className={`relative z-10 flex h-7 w-7 items-center justify-center transition-colors duration-200 ${
          !isDark ? 'text-amber-600' : 'text-slate-500 dark:text-slate-500'
        }`}
      >
        <Sun className="h-3.5 w-3.5" strokeWidth={2.2} />
      </span>
      <span
        className={`relative z-10 ml-auto flex h-7 w-7 items-center justify-center transition-colors duration-200 ${
          isDark ? 'text-sky-400' : 'text-slate-400'
        }`}
      >
        <Moon className="h-3.5 w-3.5" strokeWidth={2.2} />
      </span>
    </button>
  );
}
