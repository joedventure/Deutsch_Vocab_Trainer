import {
  Copy,
  Download,
  FolderPlus,
  Pencil,
  RotateCcw,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {VocabDeck} from '../types/vocab';
import {isWordInRevisit} from '../utils/german';

interface DeckManagerViewProps {
  decks: VocabDeck[];
  activeDeckId: string;
  revisitKeys: Set<string>;
  onSelectAndStudy: (deckId: string) => void;
  onCreateDeck: (name: string, description: string, level: string) => void;
  onUpdateDeck: (deckId: string, name: string, description: string, level: string) => void;
  onDuplicateDeck: (deckId: string) => void;
  onDeleteDeck: (deckId: string) => void;
  onOpenImport: (initialTab?: 'import' | 'ai-prompt' | 'export') => void;
  onResetDefaults: () => void;
  onClearRevisit: () => void;
}

export function DeckManagerView({
  decks,
  activeDeckId,
  revisitKeys,
  onSelectAndStudy,
  onCreateDeck,
  onUpdateDeck,
  onDuplicateDeck,
  onDeleteDeck,
  onOpenImport,
  onResetDefaults,
  onClearRevisit,
}: DeckManagerViewProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingDeckId, setEditingDeckId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [level, setLevel] = useState('');
  const [error, setError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!formOpen) return;
    const timer = window.setTimeout(() => nameInputRef.current?.focus(), 40);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFormOpen(false);
        setEditingDeckId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [formOpen]);

  const openCreateForm = () => {
    setEditingDeckId(null);
    setName('');
    setDescription('');
    setLevel('');
    setError('');
    setFormOpen(true);
  };

  const openEditForm = (deck: VocabDeck) => {
    setEditingDeckId(deck.id);
    setName(deck.name);
    setDescription(deck.description);
    setLevel(deck.level ?? '');
    setError('');
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('請輸入字庫名稱');
      return;
    }
    if (editingDeckId) {
      onUpdateDeck(editingDeckId, trimmed, description.trim(), level.trim());
    } else {
      onCreateDeck(trimmed, description.trim(), level.trim());
    }
    setFormOpen(false);
    setEditingDeckId(null);
    setError('');
  };

  const totalWords = decks.reduce((sum, d) => sum + d.words.length, 0);

  return (
    <section className="space-y-6">
      {/* Header summary & primary actions */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">字庫管理</h2>
          <p className="mt-1 text-sm text-slate-500 tabular-nums dark:text-slate-400">
            共 {decks.length} 個字庫 · 合計 {totalWords} 個單字 · 資料儲存於裝置本地
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenImport('ai-prompt')}
            className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-[#131c2e] dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 text-blue-700 dark:text-sky-400" />
            <span>AI 產表範本</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenImport('import')}
            className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-[#131c2e] dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>匯入 JSON / CSV</span>
          </button>
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400 cursor-pointer"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            <span>建立新字庫</span>
          </button>
        </div>
      </div>

      {/* Create / Edit Deck Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => {
            setFormOpen(false);
            setEditingDeckId(null);
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="deck-form-title"
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-xl sm:rounded-2xl dark:border-slate-800 dark:bg-[#131c2e]"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div>
                <h3
                  id="deck-form-title"
                  className="text-base font-bold text-slate-900 dark:text-slate-100"
                >
                  {editingDeckId ? '編輯字庫資訊' : '建立新字庫'}
                </h3>
                {editingDeckId && (
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    修改名稱、難度標籤與說明（單字內容請點「開始學習」至字表編輯）
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  setEditingDeckId(null);
                }}
                aria-label="關閉"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 px-5 py-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    字庫名稱 *
                  </label>
                  <input
                    ref={nameInputRef}
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="例如：德國租屋與生活、餐廳點餐常用語"
                    className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-sky-500"
                  />
                  {error && <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{error}</p>}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    難度標籤（選填）
                  </label>
                  <input
                    type="text"
                    value={level}
                    onChange={(e) => setLevel(e.target.value)}
                    placeholder="例如：A1、旅遊入門"
                    className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-sky-500"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  說明（選填）
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="簡短記錄這份字庫的主題或來源"
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-sky-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5 pb-safe sm:pb-3.5 dark:border-slate-800 dark:bg-slate-900/70">
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  setEditingDeckId(null);
                }}
                className="h-10 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                className="h-10 rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400 cursor-pointer"
              >
                {editingDeckId ? '儲存變更' : '建立字庫'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Decks Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {decks.map((deck) => {
          const isActive = deck.id === activeDeckId;
          const revisitCount = deck.words.filter((w) => isWordInRevisit(revisitKeys, w)).length;

          return (
            <article
              key={deck.id}
              className={`flex flex-col justify-between rounded-2xl border bg-white p-5 transition-colors dark:bg-[#131c2e] ${
                isActive
                  ? 'border-blue-500 dark:border-sky-500'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
                      {deck.name}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      <span>{deck.words.length} 字</span>
                      {revisitCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-0.5 text-amber-700 dark:text-amber-400">
                            <Star className="h-3 w-3" fill="currentColor" />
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
                      {isActive && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-blue-700 dark:text-sky-400">
                            目前使用中
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {deck.description && (
                  <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {deck.description}
                  </p>
                )}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => onSelectAndStudy(deck.id)}
                  className="h-9 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400 cursor-pointer"
                >
                  開始學習
                </button>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditForm(deck)}
                    aria-label="編輯字庫"
                    title="編輯名稱與說明"
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicateDeck(deck.id)}
                    aria-label="複製字庫"
                    title="複製一份字庫"
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                  {decks.length > 1 &&
                    (confirmDeleteId === deck.id ? (
                      <div className="flex items-center gap-1 pl-1">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="h-8 rounded px-2 text-xs text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          取消
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteDeck(deck.id);
                            setConfirmDeleteId(null);
                          }}
                          className="h-8 rounded bg-rose-600 px-2.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                        >
                          刪除
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(deck.id)}
                        aria-label="刪除字庫"
                        title="刪除此字庫"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-700 dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    ))}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Backup & Maintenance Footer Panel */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#131c2e]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenImport('export')}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>匯出 / 備份字庫</span>
          </button>
          {revisitKeys.size > 0 && (
            <button
              type="button"
              onClick={onClearRevisit}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-amber-800 hover:bg-amber-50 dark:border-slate-700 dark:bg-slate-900 dark:text-amber-300 dark:hover:bg-amber-950/40 cursor-pointer"
            >
              <Star className="h-3.5 w-3.5" />
              <span>清除所有複習標記 ({revisitKeys.size})</span>
            </button>
          )}
        </div>

        {confirmReset ? (
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-600 dark:text-slate-300">確定重置為預設字庫？</span>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="h-8 rounded-lg px-2.5 text-xs text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => {
                onResetDefaults();
                setConfirmReset(false);
              }}
              className="h-8 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
            >
              確定重置
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>重置預設字庫</span>
          </button>
        )}
      </div>
    </section>
  );
}
