import {
  ArrowLeftRight,
  ChevronDown,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {useMemo, useRef, useState} from 'react';
import {PartOfSpeech, VocabDeck, VocabWord} from '../types/vocab';
import {findTwinWords, getPosShortLabel, isWordInRevisit} from '../utils/german';
import {GermanWordDisplay} from './GermanWordDisplay';
import {GrammarTable} from './GrammarTable';

interface WordListViewProps {
  deck: VocabDeck;
  revisitKeys: Set<string>;
  onToggleRevisit: (word: VocabWord) => void;
  onSpeak: (text: string) => void;
  speakingText: string | null;
  onEditWord: (word: VocabWord) => void;
  onDeleteWord: (wordId: string) => void;
  onAddWord: () => void;
}

const POS_FILTERS: {id: 'all' | PartOfSpeech; label: string}[] = [
  {id: 'all', label: '全部'},
  {id: 'noun', label: '名詞'},
  {id: 'verb', label: '動詞'},
  {id: 'adj', label: '形容詞'},
  {id: 'other', label: '其他'},
];

export function WordListView({
  deck,
  revisitKeys,
  onToggleRevisit,
  onSpeak,
  speakingText,
  onEditWord,
  onDeleteWord,
  onAddWord,
}: WordListViewProps) {
  const [query, setQuery] = useState('');
  const [posFilter, setPosFilter] = useState<'all' | PartOfSpeech>('all');
  const [onlyRevisit, setOnlyRevisit] = useState(false);
  const [maskMeaning, setMaskMeaning] = useState(false);
  const [peekedIds, setPeekedIds] = useState<Set<string>>(new Set());
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const rowRefs = useRef<Map<string, HTMLLIElement>>(new Map());

  const filteredWords = useMemo(() => {
    const q = query.trim().toLowerCase();
    return deck.words.filter((w) => {
      if (posFilter !== 'all' && w.pos !== posFilter) return false;
      if (onlyRevisit && !isWordInRevisit(revisitKeys, w)) return false;
      if (!q) return true;
      return (
        w.word.toLowerCase().includes(q) ||
        w.meaning.toLowerCase().includes(q) ||
        (w.variantLabel?.toLowerCase().includes(q) ?? false) ||
        (w.stress?.toLowerCase().includes(q) ?? false) ||
        (w.note?.toLowerCase().includes(q) ?? false) ||
        w.examples.some(
          (ex) => ex.de.toLowerCase().includes(q) || ex.zh.toLowerCase().includes(q)
        )
      );
    });
  }, [deck.words, query, posFilter, onlyRevisit, revisitKeys]);

  const jumpToTwin = (twinId: string) => {
    // Ensure the target twin is visible even if filters currently hide it
    const isVisible = filteredWords.some((w) => w.id === twinId);
    if (!isVisible) {
      setQuery('');
      setPosFilter('all');
      setOnlyRevisit(false);
    }
    setExpandedId(twinId);
    setHighlightId(twinId);
    window.setTimeout(() => {
      rowRefs.current.get(twinId)?.scrollIntoView({behavior: 'smooth', block: 'center'});
    }, 60);
    window.setTimeout(() => {
      setHighlightId((prev) => (prev === twinId ? null : prev));
    }, 1800);
  };

  const togglePeek = (id: string) => {
    setPeekedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <section className="space-y-4">
      {/* Search & Controls */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#131c2e]">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜尋德文、中文解釋或例句…"
              className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="清除搜尋"
                className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setMaskMeaning((prev) => !prev);
              setPeekedIds(new Set());
            }}
            className={`inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors cursor-pointer ${
              maskMeaning
                ? 'border-blue-200 bg-blue-50 text-blue-800 dark:border-sky-700/60 dark:bg-sky-500/15 dark:text-sky-300'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {maskMeaning ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span>{maskMeaning ? '已遮蔽中文' : '遮蔽中文'}</span>
          </button>

          <button
            type="button"
            onClick={onAddWord}
            className="inline-flex h-10 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>新增單字</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {POS_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setPosFilter(f.id)}
                className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  posFilter === f.id
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                {f.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setOnlyRevisit((prev) => !prev)}
              className={`ml-1 inline-flex items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                onlyRevisit
                  ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-600/60 dark:bg-amber-500/15 dark:text-amber-300'
                  : 'border-transparent text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              <Star className="h-3.5 w-3.5" fill={onlyRevisit ? 'currentColor' : 'none'} />
              <span>加強複習</span>
            </button>
          </div>

          <span className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
            顯示 {filteredWords.length} / {deck.words.length} 字
          </span>
        </div>
      </div>

      {/* Scrollable Accordion Word List */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#131c2e]">
        {filteredWords.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              找不到符合條件的單字
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setPosFilter('all');
                setOnlyRevisit(false);
              }}
              className="mt-3 text-xs font-semibold text-blue-700 hover:underline dark:text-sky-400 cursor-pointer"
            >
              清除所有篩選條件
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredWords.map((word) => {
              const isExpanded = expandedId === word.id;
              const isRevisit = isWordInRevisit(revisitKeys, word);
              const isMeaningHidden = maskMeaning && !peekedIds.has(word.id);
              const twins = findTwinWords(word, deck.words);
              const isHighlighted = highlightId === word.id;

              return (
                <li
                  key={word.id}
                  ref={(el) => {
                    if (el) rowRefs.current.set(word.id, el);
                    else rowRefs.current.delete(word.id);
                  }}
                  className={`transition-colors duration-300 ${
                    isHighlighted ? 'bg-blue-50/70 dark:bg-sky-500/10' : ''
                  }`}
                >
                  <div className="flex min-h-[64px] items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-5">
                    <button
                      type="button"
                      onClick={() => onSpeak(word.word)}
                      aria-label={`朗讀 ${word.word}`}
                      title={`朗讀 ${word.word}`}
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                        speakingText === word.word.trim()
                          ? 'border-blue-600 bg-blue-700 text-white dark:border-sky-400 dark:bg-sky-500 dark:text-slate-950'
                          : 'border-slate-200 bg-slate-50 text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>

                    <div
                      onClick={() => setExpandedId(isExpanded ? null : word.id)}
                      className="flex min-w-0 flex-1 flex-col gap-0.5 text-left sm:flex-row sm:items-center sm:justify-between sm:gap-4 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-2 text-base font-semibold text-slate-900 dark:text-slate-100">
                          <GermanWordDisplay word={word.word} pos={word.pos} />
                          {word.variantLabel && (
                            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                              {word.variantLabel}
                            </span>
                          )}
                        </div>
                        {word.pos === 'noun' && word.declension?.nom_pl && (
                          <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                            {word.declension.nom_pl === '—' ? (
                              <span>複數：無複數</span>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSpeak(word.declension!.nom_pl);
                                }}
                                aria-label={`朗讀複數 ${word.declension.nom_pl}`}
                                title="點擊朗讀複數"
                                className={`inline-flex items-center gap-1 rounded px-1 -ml-1 py-0.5 transition-colors cursor-pointer ${
                                  speakingText === word.declension.nom_pl.trim()
                                    ? 'bg-blue-700 text-white dark:bg-sky-500 dark:text-slate-950'
                                    : 'text-slate-600 hover:bg-blue-50 hover:text-blue-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-sky-400'
                                }`}
                              >
                                <span>Pl. {word.declension.nom_pl}</span>
                                <Volume2 className="h-3.5 w-3.5 shrink-0" />
                              </button>
                            )}
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <span>{getPosShortLabel(word.pos)}</span>
                          {word.stress && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-[11px]">{word.stress}</span>
                            </>
                          )}
                          {twins.length > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-medium text-blue-700 dark:text-sky-400 tabular-nums">
                                同字異義 ({twins.length + 1})
                              </span>
                            </>
                          )}
                          {word.examples.length > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{word.examples.length} 句例句</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="min-w-0 sm:max-w-[45%] sm:text-right">
                        {isMeaningHidden ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              togglePeek(word.id);
                            }}
                            className="inline-block rounded bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 cursor-pointer"
                          >
                            點擊顯示解釋
                          </button>
                        ) : (
                          <span
                            onClick={(e) => {
                              if (maskMeaning) {
                                e.stopPropagation();
                                togglePeek(word.id);
                              }
                            }}
                            className="truncate text-sm font-medium text-slate-700 dark:text-slate-200"
                          >
                            {word.meaning}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onToggleRevisit(word)}
                        aria-label={isRevisit ? '取消加強複習' : '加入加強複習'}
                        className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                          isRevisit
                            ? 'text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-500/10'
                            : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200'
                        }`}
                      >
                        <Star className="h-4 w-4" fill={isRevisit ? 'currentColor' : 'none'} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : word.id)}
                        aria-label={isExpanded ? '收合詳情' : '展開詳情'}
                        className="flex h-10 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
                      >
                        <ChevronDown
                          className={`h-4 w-4 transition-transform duration-150 ${
                            isExpanded ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-4 sm:px-6 dark:border-slate-800/80 dark:bg-slate-900/50">
                      <div className="space-y-4">
                        {twins.length > 0 && (
                          <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-[#131c2e]">
                            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                              <ArrowLeftRight className="h-3.5 w-3.5 text-blue-700 dark:text-sky-400" />
                              <span>同字異義詞條（點擊展開對照詞性／變格／變位）</span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {twins.map((twin) => (
                                <button
                                  key={twin.id}
                                  type="button"
                                  onClick={() => jumpToTwin(twin.id)}
                                  className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs transition-colors hover:border-blue-400 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-sky-500 dark:hover:bg-sky-500/10 cursor-pointer"
                                >
                                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                                    <GermanWordDisplay word={twin.word} pos={twin.pos} />
                                  </span>
                                  <span className="text-slate-400" aria-hidden="true">·</span>
                                  <span className="text-slate-600 dark:text-slate-300">
                                    {twin.variantLabel || getPosShortLabel(twin.pos)}
                                  </span>
                                  <span className="text-slate-400" aria-hidden="true">→</span>
                                  <span className="text-blue-700 dark:text-sky-400">{twin.meaning}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {word.note && (
                          <p className="text-sm text-slate-600 dark:text-slate-300">{word.note}</p>
                        )}

                        <GrammarTable word={word} compact />

                        {word.examples.length > 0 && (
                          <div className="space-y-2.5">
                            <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                              例句 Beispiele
                            </h4>
                            {word.examples.map((ex, i) => (
                              <div key={`${word.id}-list-ex-${i}`} className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                                    {ex.de}
                                  </p>
                                  {ex.zh && (
                                    <p className="text-xs text-slate-600 dark:text-slate-400">
                                      {ex.zh}
                                    </p>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => onSpeak(ex.de)}
                                  aria-label="朗讀例句"
                                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-400 dark:hover:bg-slate-700 cursor-pointer"
                                >
                                  <Volume2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                          <button
                            type="button"
                            onClick={() => onEditWord(word)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>編輯</span>
                          </button>
                          {confirmDeleteId === word.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="h-8 rounded-lg px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer"
                              >
                                取消
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteWord(word.id);
                                  setConfirmDeleteId(null);
                                  setExpandedId(null);
                                }}
                                className="h-8 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                              >
                                確認刪除
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(word.id)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:border-slate-700 dark:bg-slate-800 dark:text-rose-400 dark:hover:bg-rose-950/40 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>刪除</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
