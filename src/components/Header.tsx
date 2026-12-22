import {BookOpen, FolderKanban, GraduationCap, List} from 'lucide-react';
import {StudyTab, ThemeMode} from '../types/vocab';
import {PWAInstallButton} from './PWAInstallButton';
import {ThemeSlideBar} from './ThemeSlideBar';

interface HeaderProps {
  activeTab: StudyTab;
  onTabChange: (tab: StudyTab) => void;
  theme: ThemeMode;
  onThemeChange: (next: ThemeMode) => void;
}

const NAV_ITEMS: {id: StudyTab; label: string; icon: typeof BookOpen}[] = [
  {id: 'flashcards', label: '單字卡', icon: BookOpen},
  {id: 'list', label: '字表瀏覽', icon: List},
  {id: 'quiz', label: '測驗模式', icon: GraduationCap},
  {id: 'decks', label: '字庫管理', icon: FolderKanban},
];

export function Header({activeTab, onTabChange, theme, onThemeChange}: HeaderProps) {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md pt-safe px-safe dark:border-slate-800 dark:bg-[#0b1120]/90">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6 md:h-16 md:gap-8">
          <button
            type="button"
            onClick={() => onTabChange('flashcards')}
            className="shrink-0 whitespace-nowrap text-lg font-bold tracking-tight text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-slate-100 cursor-pointer"
          >
            WortSchatz
          </button>

          <nav className="hidden items-center gap-7 md:flex" aria-label="主導覽">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={`relative shrink-0 whitespace-nowrap py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer ${
                    isActive
                      ? 'text-blue-700 dark:text-sky-400'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-blue-700 dark:bg-sky-400" />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2.5">
            <PWAInstallButton />
            <ThemeSlideBar theme={theme} onChange={onThemeChange} />
          </div>
        </div>
      </header>

      <nav
        aria-label="行動導覽"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe px-safe md:hidden dark:border-slate-800 dark:bg-[#0b1120]/95"
      >
        <div className="grid h-16 grid-cols-4 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-1 transition-colors duration-150 cursor-pointer ${
                  isActive
                    ? 'text-blue-700 dark:text-sky-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.3 : 1.8} />
                <span className="whitespace-nowrap text-[11px] font-medium tracking-tight">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
