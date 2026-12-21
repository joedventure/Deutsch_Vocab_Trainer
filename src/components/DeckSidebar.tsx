import {FolderPlus, Upload} from 'lucide-react';
import {VocabDeck} from '../types/vocab';
import {isWordInRevisit} from '../utils/german';

interface DeckSidebarProps {
  decks: VocabDeck[];
  activeDeckId: string;
  revisitKeys: Set<string>;
  onSelectDeck: (deckId: string) => void;
  onOpenImport: () => void;
  onOpenNewDeck: () => void;
}

export function DeckSidebar({
  decks,
  activeDeckId,
  revisitKeys,
  onSelectDeck,
  onOpenImport,
  onOpenNewDeck,
}: DeckSidebarProps) {
  return (
    <aside className="space-y-4">
      {/* Desktop rail */}
      <div className="hidden lg:block rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#131c2e]">
        <div className="flex items-center justify-between gap-2 pb-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">我的字庫</h2>
          <button
            type="button"
            onClick={onOpenNewDeck}
            className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-blue-700 transition-colors hover:bg-blue-50 dark:text-sky-400 dark:hover:bg-slate-800 cursor-pointer"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            <span>新增</span>
          </button>
        </div>

        <div className="space-y-1">
          {decks.map((deck) => {
            const isActive = deck.id === activeDeckId;
            const revisitCount = deck.words.filter((w) => isWordInRevisit(revisitKeys, w)).length;
            return (
              <button
                key={deck.id}
                type="button"
                onClick={() => onSelectDeck(deck.id)}
                className={`w-full rounded-xl px-3 py-2.5 text-left transition-colors duration-150 cursor-pointer ${
                  isActive
                    ? 'bg-blue-50 text-blue-900 dark:bg-sky-500/15 dark:text-sky-100'
                    : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/70'
                }`}
              >
                <div className="truncate text-sm font-semibold">{deck.name}</div>
                <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  <span>{deck.words.length} 字</span>
                  {revisitCount > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-700 dark:text-amber-400">
                        複習 {revisitCount}
                      </span>
                    </>
                  )}
                  {deck.level && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{deck.level}</span>
                    </>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-800">
          <button
            type="button"
            onClick={onOpenImport}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>匯入 / AI 產表範本</span>
          </button>
        </div>
      </div>

      {/* Tablet / Mobile compact deck selector */}
      <div className="flex items-center gap-2 lg:hidden">
        <div className="min-w-0 flex-1">
          <label htmlFor="mobile-deck-select" className="sr-only">
            選擇字庫
          </label>
          <select
            id="mobile-deck-select"
            value={activeDeckId}
            onChange={(e) => onSelectDeck(e.target.value)}
            className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-800 dark:bg-[#131c2e] dark:text-slate-100"
          >
            {decks.map((deck) => {
              const revisitCount = deck.words.filter((w) => isWordInRevisit(revisitKeys, w)).length;
              return (
                <option key={deck.id} value={deck.id}>
                  {deck.name}（{deck.words.length} 字
                  {revisitCount > 0 ? ` · 複習 ${revisitCount}` : ''}）
                </option>
              );
            })}
          </select>
        </div>
        <button
          type="button"
          onClick={onOpenImport}
          className="inline-flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#131c2e] dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
        >
          <Upload className="h-4 w-4" />
          <span>匯入</span>
        </button>
      </div>
    </aside>
  );
}
