import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Shuffle,
  Star,
  Volume2,
} from 'lucide-react';
import {useCallback, useEffect, useMemo, useState} from 'react';
import {VocabDeck, VocabWord} from '../types/vocab';
import {
  findTwinWords,
  getPosLabel,
  getPosShortLabel,
  isWordInRevisit,
} from '../utils/german';
import {GermanWordDisplay} from './GermanWordDisplay';
import {GrammarTable} from './GrammarTable';

interface FlashcardViewProps {
  deck: VocabDeck;
  revisitKeys: Set<string>;
  onToggleRevisit: (word: VocabWord) => void;
  onSpeak: (text: string) => void;
  onStopSpeak: () => void;
  speakingText: string | null;
  onEditWord: (word: VocabWord) => void;
  onAddWord: () => void;
  isModalOpen: boolean;
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function FlashcardView({
  deck,
  revisitKeys,
  onToggleRevisit,
  onSpeak,
  onStopSpeak,
  speakingText,
  onEditWord,
  onAddWord,
  isModalOpen,
}: FlashcardViewProps) {
  const [filterMode, setFilterMode] = useState<'all' | 'revisit'>('all');
  const [hideAnswer, setHideAnswer] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [orderIds, setOrderIds] = useState<string[]>([]);

  const revisitCount = useMemo(
    () => deck.words.filter((w) => isWordInRevisit(revisitKeys, w)).length,
    [deck.words, revisitKeys]
  );

  // Rebuild card order when switching decks or changing filter mode
  useEffect(() => {
    const source =
      filterMode === 'revisit'
        ? deck.words.filter((w) => isWordInRevisit(revisitKeys, w))
        : deck.words;
    setOrderIds(source.map((w) => w.id));
    setCurrentIndex(0);
    setRevealed(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deck.id, filterMode]);

  const cardDeck = useMemo(() => {
    const map = new Map(deck.words.map((w) => [w.id, w]));
    const valid = orderIds.map((id) => map.get(id)).filter((w): w is VocabWord => !!w);
    if (filterMode === 'revisit') {
      const stillMarked = valid.filter((w) => isWordInRevisit(revisitKeys, w));
      if (stillMarked.length === 0 && deck.words.some((w) => isWordInRevisit(revisitKeys, w))) {
        return deck.words.filter((w) => isWordInRevisit(revisitKeys, w));
      }
      return valid;
    }
    const existing = new Set(valid.map((w) => w.id));
    const extras = deck.words.filter((w) => !existing.has(w.id));
    return [...valid, ...extras];
  }, [deck.words, orderIds, filterMode, revisitKeys]);

  const safeIndex = cardDeck.length > 0 ? Math.min(currentIndex, cardDeck.length - 1) : 0;
  const currentWord = cardDeck[safeIndex];
  const isRevisit = currentWord ? isWordInRevisit(revisitKeys, currentWord) : false;
  const twinWords = useMemo(
    () => (currentWord ? findTwinWords(currentWord, deck.words) : []),
    [currentWord, deck.words]
  );
  const showDetails = !hideAnswer || revealed;

  const jumpToWord = (targetId: string) => {
    onStopSpeak();
    setRevealed(false);
    const idxInCurrent = cardDeck.findIndex((w) => w.id === targetId);
    if (idxInCurrent >= 0) {
      setCurrentIndex(idxInCurrent);
      return;
    }
    // Target twin is filtered out (e.g. not starred in revisit mode) — switch to all words cleanly
    const fullOrder = deck.words.map((w) => w.id);
    const idxInAll = fullOrder.indexOf(targetId);
    if (idxInAll >= 0) {
      setFilterMode('all');
      setOrderIds(fullOrder);
      setCurrentIndex(idxInAll);
    }
  };

  const goNext = useCallback(() => {
    if (cardDeck.length === 0) return;
    onStopSpeak();
    setCurrentIndex((prev) => (prev + 1) % cardDeck.length);
    setRevealed(false);
  }, [cardDeck.length, onStopSpeak]);

  const goPrev = useCallback(() => {
    if (cardDeck.length === 0) return;
    onStopSpeak();
    setCurrentIndex((prev) => (prev - 1 + cardDeck.length) % cardDeck.length);
    setRevealed(false);
  }, [cardDeck.length, onStopSpeak]);

  const handleShuffle = () => {
    if (cardDeck.length === 0) return;
    onStopSpeak();
    const shuffled = shuffleArray(cardDeck);
    setOrderIds(shuffled.map((w) => w.id));
    setCurrentIndex(0);
    setRevealed(false);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isModalOpen) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key.toLowerCase() === 's' && currentWord) {
        e.preventDefault();
        onSpeak(currentWord.word);
      } else if (e.key.toLowerCase() === 'b' && currentWord) {
        e.preventDefault();
        onToggleRevisit(currentWord);
      } else if (e.key === ' ' && hideAnswer && currentWord) {
        e.preventDefault();
        setRevealed((r) => !r);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen, goNext, goPrev, currentWord, onSpeak, onToggleRevisit, hideAnswer]);

  const progressPercent = cardDeck.length > 0 ? ((safeIndex + 1) / cardDeck.length) * 100 : 0;

  return (
    <section className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors tabular-nums cursor-pointer ${
              filterMode === 'all'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-[#131c2e] dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            全部單字 ({deck.words.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('revisit')}
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors tabular-nums cursor-pointer ${
              filterMode === 'revisit'
                ? 'bg-white text-amber-800 shadow-xs dark:bg-[#131c2e] dark:text-amber-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Star className="h-3.5 w-3.5" fill={filterMode === 'revisit' ? 'currentColor' : 'none'} />
            <span>加強複習 ({revisitCount})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setHideAnswer((prev) => !prev);
              setRevealed(false);
            }}
            className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition-colors cursor-pointer ${
              hideAnswer
                ? 'border-blue-200 bg-blue-50 text-blue-800 dark:border-sky-700/60 dark:bg-sky-500/15 dark:text-sky-300'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#131c2e] dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {hideAnswer ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span>{hideAnswer ? '遮蔽練習中' : '遮蔽釋義'}</span>
          </button>

          <button
            type="button"
            onClick={handleShuffle}
            disabled={cardDeck.length < 2}
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-800 dark:bg-[#131c2e] dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Shuffle className="h-3.5 w-3.5" />
            <span>洗牌</span>
          </button>

          <button
            type="button"
            onClick={onAddWord}
            className="inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>新增單字</span>
          </button>
        </div>
      </div>

      {/* Main Flashcard */}
      {!currentWord ? (
        <div className="flex min-h-[340px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-[#131c2e]">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {filterMode === 'revisit' ? '目前沒有標記需加強複習的單字' : '這個字庫還沒有單字'}
          </h3>
          <p className="mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
            {filterMode === 'revisit'
              ? '練習時點擊「加入複習」或按鍵盤 B 鍵，就能將不熟的單字收進複習清單。'
              : '你可以手動新增單字，或使用「匯入 / AI 產表範本」一次匯入整份單字表。'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {filterMode === 'revisit' ? (
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className="h-10 rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400 cursor-pointer"
              >
                切回全部單字
              </button>
            ) : (
              <button
                type="button"
                onClick={onAddWord}
                className="h-10 rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400 cursor-pointer"
              >
                新增第一個單字
              </button>
            )}
          </div>
        </div>
      ) : (
        <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#131c2e]">
          {/* Subtle progress hairline */}
          <div className="h-1 w-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full bg-blue-700 transition-transform duration-200 ease-out origin-left dark:bg-sky-400"
              style={{transform: `scaleX(${progressPercent / 100})`}}
            />
          </div>

          <div className="p-5 sm:p-8">
            {/* Card meta row — unboxed quiet metadata */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {getPosLabel(currentWord.pos)}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {safeIndex + 1} / {cardDeck.length}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onEditWord(currentWord)}
                  aria-label="編輯此單字"
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">編輯</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleRevisit(currentWord)}
                  className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                    isRevisit
                      ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-600/60 dark:bg-amber-500/15 dark:text-amber-300'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <Star className="h-3.5 w-3.5" fill={isRevisit ? 'currentColor' : 'none'} />
                  <span>{isRevisit ? '已加入複習' : '加入複習'}</span>
                </button>
              </div>
            </div>

            {/* Word Head with flanking Prev / Next controls */}
            <div className="flex items-center justify-between gap-2 py-6 sm:gap-4 sm:py-9">
              <button
                type="button"
                onClick={goPrev}
                disabled={cardDeck.length < 2}
                aria-label="上一個"
                title="上一個 (快捷鍵 ←)"
                className="flex h-11 w-11 shrink-0 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800 disabled:opacity-35 sm:h-12 sm:w-auto sm:px-3.5 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-sky-500/60 dark:hover:bg-sky-500/10 dark:hover:text-sky-300 cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5 shrink-0" />
                <span className="hidden whitespace-nowrap sm:inline">上一個</span>
              </button>

              <div className="flex min-w-0 flex-1 flex-col items-center gap-2.5 text-center">
                <h1
                  className="break-words text-2xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl dark:text-slate-50"
                  style={{textWrap: 'balance'}}
                >
                  <GermanWordDisplay word={currentWord.word} pos={currentWord.pos} />
                </h1>
                {currentWord.pos === 'noun' && currentWord.declension?.nom_pl && showDetails && (
                  <p className="text-sm font-medium text-slate-600 sm:text-base dark:text-slate-300">
                    {currentWord.declension.nom_pl === '—'
                      ? '複數：無複數'
                      : `Pl. ${currentWord.declension.nom_pl}`}
                  </p>
                )}
                {(currentWord.variantLabel || currentWord.stress) && (
                  <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                    {currentWord.variantLabel && <span>{currentWord.variantLabel}</span>}
                    {currentWord.variantLabel && currentWord.stress && <span aria-hidden="true">·</span>}
                    {currentWord.stress && (
                      <span className="font-mono tracking-wide text-slate-700 dark:text-slate-300">
                        {currentWord.stress}
                      </span>
                    )}
                  </div>
                )}
                {currentWord.pos === 'noun' &&
                currentWord.declension?.nom_pl &&
                currentWord.declension.nom_pl !== '—' &&
                showDetails ? (
                  <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSpeak(currentWord.word)}
                      title="朗讀單數 (快捷鍵 S)"
                      className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors cursor-pointer ${
                        speakingText === currentWord.word.trim()
                          ? 'border-blue-600 bg-blue-700 text-white dark:border-sky-400 dark:bg-sky-500 dark:text-slate-950'
                          : 'border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100 dark:border-sky-700/60 dark:bg-sky-500/15 dark:text-sky-300 dark:hover:bg-sky-500/25'
                      }`}
                    >
                      <Volume2 className="h-4 w-4" />
                      <span>單數發音</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSpeak(currentWord.declension!.nom_pl)}
                      title="朗讀複數"
                      className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors cursor-pointer ${
                        speakingText === currentWord.declension.nom_pl.trim()
                          ? 'border-blue-600 bg-blue-700 text-white dark:border-sky-400 dark:bg-sky-500 dark:text-slate-950'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-sky-500/60 dark:hover:bg-sky-500/10 dark:hover:text-sky-300'
                      }`}
                    >
                      <Volume2 className="h-4 w-4" />
                      <span>複數發音</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSpeak(currentWord.word)}
                    title="朗讀單字 (快捷鍵 S)"
                    className={`mt-1 inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors cursor-pointer ${
                      speakingText === currentWord.word.trim()
                        ? 'border-blue-600 bg-blue-700 text-white dark:border-sky-400 dark:bg-sky-500 dark:text-slate-950'
                        : 'border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100 dark:border-sky-700/60 dark:bg-sky-500/15 dark:text-sky-300 dark:hover:bg-sky-500/25'
                    }`}
                  >
                    <Volume2 className="h-4 w-4" />
                    <span>發音</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={goNext}
                disabled={cardDeck.length < 2}
                aria-label="下一個"
                title="下一個 (快捷鍵 →)"
                className="flex h-11 w-11 shrink-0 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800 disabled:opacity-35 sm:h-12 sm:w-auto sm:px-3.5 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-sky-500/60 dark:hover:bg-sky-500/10 dark:hover:text-sky-300 cursor-pointer"
              >
                <span className="hidden whitespace-nowrap sm:inline">下一個</span>
                <ChevronRight className="h-5 w-5 shrink-0" />
              </button>
            </div>

            {/* Detail Section or Reveal Trigger */}
            <div className="border-t border-slate-200 pt-6 dark:border-slate-800">
              {!showDetails ? (
                <button
                  type="button"
                  onClick={() => setRevealed(true)}
                  className="flex min-h-[140px] w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-8 text-center transition-colors hover:border-blue-400 hover:bg-blue-50/40 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-sky-500/60 dark:hover:bg-sky-500/10 cursor-pointer"
                >
                  <Eye className="h-5 w-5 text-blue-700 dark:text-sky-400" />
                  <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    點擊顯示中文解釋、文法變化與例句
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    也可以按空白鍵快速揭曉
                  </span>
                </button>
              ) : (
                <div className="space-y-6">
                  <div>
                    <div className="text-2xl font-semibold text-blue-800 dark:text-sky-300">
                      {currentWord.meaning}
                    </div>
                    {currentWord.note && (
                      <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                        {currentWord.note}
                      </p>
                    )}
                  </div>

                  {twinWords.length > 0 && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-700/80 dark:bg-slate-900/60">
                      <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        <ArrowLeftRight className="h-3.5 w-3.5 text-blue-700 dark:text-sky-400" />
                        <span>此字另有 {twinWords.length} 筆同字異義／不同詞性詞條，點擊可對照：</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {twinWords.map((twin) => (
                          <button
                            key={twin.id}
                            type="button"
                            onClick={() => jumpToWord(twin.id)}
                            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-xs transition-colors hover:border-blue-400 hover:bg-blue-50/50 dark:border-slate-700 dark:bg-[#131c2e] dark:hover:border-sky-500 dark:hover:bg-sky-500/10 cursor-pointer"
                          >
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              <GermanWordDisplay word={twin.word} pos={twin.pos} />
                            </span>
                            <span className="text-slate-400" aria-hidden="true">·</span>
                            <span className="text-slate-600 dark:text-slate-300">
                              {twin.variantLabel || getPosShortLabel(twin.pos)}
                            </span>
                            {twin.stress && (
                              <>
                                <span className="text-slate-400" aria-hidden="true">·</span>
                                <span className="font-mono text-slate-500 dark:text-slate-400">
                                  {twin.stress}
                                </span>
                              </>
                            )}
                            <span className="text-slate-400" aria-hidden="true">→</span>
                            <span className="text-blue-700 dark:text-sky-400">{twin.meaning}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <GrammarTable word={currentWord} />

                  {currentWord.examples.length > 0 && (
                    <div className="rounded-xl bg-slate-50 p-4 sm:p-5 dark:bg-slate-900/65">
                      <h3 className="mb-3 text-xs font-semibold text-slate-500 dark:text-slate-400">
                        例句 Beispiele
                      </h3>
                      <div className="space-y-4">
                        {currentWord.examples.map((ex, i) => (
                          <div key={`${currentWord.id}-ex-${i}`} className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-[15px] font-medium leading-relaxed text-slate-900 dark:text-slate-100">
                                {ex.de}
                              </p>
                              {ex.zh && (
                                <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
                                  {ex.zh}
                                </p>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => onSpeak(ex.de)}
                              title="朗讀例句"
                              aria-label="朗讀例句"
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                                speakingText === ex.de.trim()
                                  ? 'border-blue-600 bg-blue-700 text-white dark:border-sky-400 dark:bg-sky-500 dark:text-slate-950'
                                  : 'border-slate-200 bg-white text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-400 dark:hover:bg-slate-700'
                              }`}
                            >
                              <Volume2 className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {hideAnswer && (
                    <button
                      type="button"
                      onClick={() => setRevealed(false)}
                      className="text-xs font-medium text-slate-500 underline underline-offset-4 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
                    >
                      重新遮蔽答案
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </article>
      )}

      {/* Subtle keyboard hint on desktop */}
      <p className="hidden text-center text-xs text-slate-500 md:block dark:text-slate-500">
        快捷鍵：← / → 切換單字 · S 朗讀發音 · B 加入或取消複習
        {hideAnswer ? ' · Space 顯示／遮蔽答案' : ''}
      </p>
    </section>
  );
}
