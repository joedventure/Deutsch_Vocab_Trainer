import {
  CheckCircle2,
  ChevronRight,
  RotateCcw,
  Star,
  Volume2,
  XCircle,
} from 'lucide-react';
import {useEffect, useMemo, useState} from 'react';
import {QuizType, VocabDeck, VocabWord} from '../types/vocab';
import {
  extractNounArticle,
  findTwinWords,
  getWordDisambiguationTag,
  isWordInRevisit,
  splitArticleWord,
} from '../utils/german';
import {GermanWordDisplay} from './GermanWordDisplay';

interface QuizViewProps {
  deck: VocabDeck;
  revisitKeys: Set<string>;
  onAddRevisitBatch: (words: VocabWord[]) => void;
  onSpeak: (text: string) => void;
}

interface QuizQuestion {
  word: VocabWord;
  type: QuizType;
  prompt: string;
  promptHint?: string;
  hasTwins: boolean;
  options: {id: string; label: string; isCorrect: boolean}[];
  correctLabel: string;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildQuestions(
  pool: VocabWord[],
  allDeckWords: VocabWord[],
  type: QuizType,
  limit: number
): QuizQuestion[] {
  const eligible =
    type === 'article' ? pool.filter((w) => extractNounArticle(w.word) !== null) : pool;
  const chosen = shuffle(eligible).slice(0, limit);

  const formatGermanOption = (item: VocabWord) => {
    const twins = findTwinWords(item, allDeckWords);
    if (twins.length > 0) {
      return `${item.word}（${getWordDisambiguationTag(item)}）`;
    }
    return item.word;
  };

  return chosen.map((target) => {
    const targetTwins = findTwinWords(target, allDeckWords);
    const hasTwins = targetTwins.length > 0;
    const hintParts = [target.variantLabel, target.stress].filter(Boolean);
    const promptHint =
      hasTwins && hintParts.length > 0
        ? hintParts.join(' · ')
        : hasTwins
          ? getWordDisambiguationTag(target)
          : target.stress || undefined;

    if (type === 'article') {
      const article = extractNounArticle(target.word)!;
      const {rest} = splitArticleWord(target.word);
      return {
        word: target,
        type,
        prompt: rest,
        promptHint: hasTwins ? target.variantLabel || undefined : undefined,
        hasTwins,
        correctLabel: article,
        options: ['der', 'die', 'das'].map((art) => ({
          id: art,
          label: art,
          isCorrect: art === article,
        })),
      };
    }

    const distractors = shuffle(
      pool.filter((w) => w.id !== target.id && w.meaning !== target.meaning)
    ).slice(0, 3);

    if (type === 'de_to_zh') {
      const opts = shuffle([target, ...distractors]).map((item) => ({
        id: item.id,
        label: item.meaning,
        isCorrect: item.id === target.id,
      }));
      return {
        word: target,
        type,
        prompt: target.word,
        promptHint,
        hasTwins,
        correctLabel: target.meaning,
        options: opts,
      };
    }

    const opts = shuffle([target, ...distractors]).map((item) => ({
      id: item.id,
      label: formatGermanOption(item),
      isCorrect: item.id === target.id,
    }));
    return {
      word: target,
      type,
      prompt: target.meaning,
      hasTwins,
      correctLabel: formatGermanOption(target),
      options: opts,
    };
  });
}

const QUIZ_TYPES: {id: QuizType; title: string; desc: string}[] = [
  {id: 'de_to_zh', title: '德文選中文', desc: '看德文並聽發音，選出正確中文解釋'},
  {id: 'zh_to_de', title: '中文選德文', desc: '反向回憶練習，選出正確德文單字'},
  {id: 'article', title: '冠詞特訓 der/die/das', desc: '專練名詞陰性、陽性、中性定冠詞'},
];

export function QuizView({deck, revisitKeys, onAddRevisitBatch, onSpeak}: QuizViewProps) {
  const [scope, setScope] = useState<'all' | 'revisit'>('all');
  const [quizType, setQuizType] = useState<QuizType>('de_to_zh');
  const [questionLimit, setQuestionLimit] = useState<number>(10);
  const [autoSpeak, setAutoSpeak] = useState(true);

  const [stage, setStage] = useState<'setup' | 'playing' | 'summary'>('setup');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [qIndex, setQIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [missedWords, setMissedWords] = useState<VocabWord[]>([]);
  const [correctCount, setCorrectCount] = useState(0);
  const [savedNotice, setSavedNotice] = useState(false);

  const revisitWords = useMemo(
    () => deck.words.filter((w) => isWordInRevisit(revisitKeys, w)),
    [deck.words, revisitKeys]
  );

  const activePool = scope === 'revisit' ? revisitWords : deck.words;
  const articleEligibleCount = useMemo(
    () => activePool.filter((w) => extractNounArticle(w.word) !== null).length,
    [activePool]
  );

  const maxAvailable = quizType === 'article' ? articleEligibleCount : activePool.length;
  const currentQuestion = questions[qIndex];

  // Reset quiz cleanly when switching decks
  useEffect(() => {
    setStage('setup');
    setQuestions([]);
    setSelectedOptionId(null);
  }, [deck.id]);

  // Auto-speak current German word on de_to_zh or article questions
  useEffect(() => {
    if (stage === 'playing' && autoSpeak && currentQuestion && currentQuestion.type !== 'zh_to_de') {
      const targetText =
        currentQuestion.type === 'article'
          ? splitArticleWord(currentQuestion.word.word).rest
          : currentQuestion.word.word;
      onSpeak(targetText);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, qIndex, currentQuestion?.word.id]);

  const startQuiz = (customPool?: VocabWord[]) => {
    const pool = customPool ?? activePool;
    const limit = customPool ? customPool.length : Math.min(questionLimit, pool.length);
    const built = buildQuestions(pool, deck.words, quizType, limit);
    if (built.length === 0) return;
    setQuestions(built);
    setQIndex(0);
    setSelectedOptionId(null);
    setMissedWords([]);
    setCorrectCount(0);
    setSavedNotice(false);
    setStage('playing');
  };

  const handleSelectOption = (optionId: string, isCorrect: boolean) => {
    if (selectedOptionId !== null || !currentQuestion) return;
    setSelectedOptionId(optionId);
    if (isCorrect) {
      setCorrectCount((c) => c + 1);
    } else {
      setMissedWords((prev) =>
        prev.some((w) => w.id === currentQuestion.word.id) ? prev : [...prev, currentQuestion.word]
      );
    }
    if (currentQuestion.type === 'zh_to_de' || currentQuestion.type === 'article') {
      onSpeak(currentQuestion.word.word);
    }
  };

  const handleNext = () => {
    if (qIndex + 1 >= questions.length) {
      setStage('summary');
    } else {
      setQIndex((i) => i + 1);
      setSelectedOptionId(null);
    }
  };

  if (stage === 'setup') {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8 dark:border-slate-800 dark:bg-[#131c2e]">
        <div className="space-y-6">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              互動測驗設定
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              目前字庫：{deck.name}（共 {deck.words.length} 字 · 加強複習 {revisitWords.length} 字）
            </p>
          </div>

          <div className="space-y-2.5">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              測驗範圍
            </label>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`rounded-xl border px-4 py-3 text-left transition-colors cursor-pointer ${
                  scope === 'all'
                    ? 'border-blue-600 bg-blue-50 text-blue-900 dark:border-sky-500 dark:bg-sky-500/15 dark:text-sky-100'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <div className="text-sm font-semibold">全部單字</div>
                <div className="text-xs opacity-75 tabular-nums">{deck.words.length} 字可出題</div>
              </button>
              <button
                type="button"
                onClick={() => setScope('revisit')}
                className={`rounded-xl border px-4 py-3 text-left transition-colors cursor-pointer ${
                  scope === 'revisit'
                    ? 'border-amber-500 bg-amber-50 text-amber-900 dark:border-amber-500 dark:bg-amber-500/15 dark:text-amber-100'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <div className="text-sm font-semibold">僅加強複習清單</div>
                <div className="text-xs opacity-75 tabular-nums">{revisitWords.length} 字待複習</div>
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              題型選擇
            </label>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {QUIZ_TYPES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setQuizType(t.id)}
                  className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                    quizType === t.id
                      ? 'border-blue-600 bg-blue-50 text-blue-900 dark:border-sky-500 dark:bg-sky-500/15 dark:text-sky-100'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="text-sm font-semibold">{t.title}</div>
                  <div className="mt-1 text-xs leading-relaxed opacity-75">{t.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">題數</span>
              {[5, 10, 999].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setQuestionLimit(num)}
                  className={`h-9 rounded-lg border px-3 text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                    questionLimit === num
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {num === 999 ? '全部' : `${num} 題`}
                </button>
              ))}
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={autoSpeak}
                onChange={(e) => setAutoSpeak(e.target.checked)}
                className="h-4 w-4 rounded accent-blue-700"
              />
              <span>自動朗讀德文</span>
            </label>
          </div>

          {maxAvailable === 0 ? (
            <p className="rounded-xl bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
              {quizType === 'article'
                ? '目前範圍內沒有包含 der / die / das 冠詞的名詞，請切換題型或加入名詞。'
                : '目前範圍內沒有單字可以出題，請切回「全部單字」或先新增單字。'}
            </p>
          ) : (
            activePool.length < 4 && quizType !== 'article' && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                提醒：目前範圍僅有 {activePool.length} 個單字，選擇題將自動調整為 {activePool.length} 個選項。
              </p>
            )
          )}

          <button
            type="button"
            disabled={maxAvailable === 0}
            onClick={() => startQuiz()}
            className="flex h-12 w-full items-center justify-center rounded-xl bg-blue-700 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-40 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400 cursor-pointer"
          >
            開始測驗（{Math.min(questionLimit, maxAvailable)} 題）
          </button>
        </div>
      </section>
    );
  }

  if (stage === 'summary') {
    const total = questions.length;
    const accuracy = total > 0 ? Math.round((correctCount / total) * 100) : 0;

    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8 dark:border-slate-800 dark:bg-[#131c2e]">
        <div className="text-center">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">測驗結果</div>
          <div className="mt-2 text-5xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-slate-50">
            {accuracy}%
          </div>
          <p className="mt-2 text-sm text-slate-600 tabular-nums dark:text-slate-300">
            答對 {correctCount} / {total} 題
            {missedWords.length > 0 ? ` · 答錯 ${missedWords.length} 題` : ' · 全部答對！'}
          </p>
        </div>

        {missedWords.length > 0 && (
          <div className="mt-7 space-y-3 border-t border-slate-200 pt-6 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                本次錯題（{missedWords.length}）
              </h3>
              <button
                type="button"
                onClick={() => {
                  onAddRevisitBatch(missedWords);
                  setSavedNotice(true);
                }}
                disabled={savedNotice}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-60 dark:border-amber-600/60 dark:bg-amber-500/15 dark:text-amber-300 cursor-pointer"
              >
                <Star className="h-3.5 w-3.5" fill={savedNotice ? 'currentColor' : 'none'} />
                <span>{savedNotice ? '已加入加強複習' : '全部加入加強複習'}</span>
              </button>
            </div>

            <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {missedWords.map((w) => (
                <li key={w.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      <GermanWordDisplay word={w.word} pos={w.pos} />
                      {w.variantLabel && (
                        <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                          {w.variantLabel}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{w.meaning}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSpeak(w.word)}
                    aria-label={`朗讀 ${w.word}`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-400 cursor-pointer"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-7 flex flex-wrap gap-3">
          {missedWords.length > 0 && (
            <button
              type="button"
              onClick={() => startQuiz(missedWords)}
              className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>只重測錯題</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setStage('setup')}
            className="flex h-11 flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            回到測驗設定
          </button>
        </div>
      </section>
    );
  }

  if (!currentQuestion) return null;

  const isAnswered = selectedOptionId !== null;
  const chosenOption = currentQuestion.options.find((o) => o.id === selectedOptionId);
  const progressPct = ((qIndex + 1) / questions.length) * 100;

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#131c2e]">
      <div className="h-1 w-full bg-slate-100 dark:bg-slate-800">
        <div
          className="h-full bg-blue-700 transition-transform duration-200 origin-left dark:bg-sky-400"
          style={{transform: `scaleX(${progressPct / 100})`}}
        />
      </div>

      <div className="p-5 sm:p-8">
        <div className="flex items-center justify-between gap-3 text-xs text-slate-500 tabular-nums dark:text-slate-400">
          <span>
            第 {qIndex + 1} / {questions.length} 題 · 目前答對 {correctCount}
          </span>
          <button
            type="button"
            onClick={() => setStage('setup')}
            className="font-medium text-slate-500 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
          >
            結束測驗
          </button>
        </div>

        <div className="py-8 text-center">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {currentQuestion.type === 'article'
              ? '請選出正確的定冠詞'
              : currentQuestion.type === 'de_to_zh'
                ? '請選出正確的中文解釋'
                : '請選出正確的德文單字'}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-slate-50">
              {currentQuestion.type === 'article'
                ? `___ ${currentQuestion.prompt}`
                : currentQuestion.prompt}
            </h2>
            {currentQuestion.type !== 'zh_to_de' && (
              <button
                type="button"
                onClick={() =>
                  onSpeak(
                    currentQuestion.type === 'article'
                      ? currentQuestion.prompt
                      : currentQuestion.word.word
                  )
                }
                aria-label="朗讀題目"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 dark:border-sky-700/60 dark:bg-sky-500/15 dark:text-sky-300 cursor-pointer"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            )}
          </div>
          {currentQuestion.promptHint && currentQuestion.type !== 'zh_to_de' && (
            <p className="mt-2 font-mono text-xs font-medium text-blue-700 dark:text-sky-400">
              {currentQuestion.promptHint}
            </p>
          )}
          {currentQuestion.type === 'article' && (
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
              {currentQuestion.word.meaning}
            </p>
          )}
        </div>

        <div
          className={`grid gap-3 ${
            currentQuestion.type === 'article' ? 'grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'
          }`}
        >
          {currentQuestion.options.map((opt) => {
            const isSelected = selectedOptionId === opt.id;
            let stateClass =
              'border-slate-200 bg-white text-slate-900 hover:border-blue-400 hover:bg-blue-50/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-sky-500 dark:hover:bg-sky-500/10';
            if (isAnswered) {
              if (opt.isCorrect) {
                stateClass =
                  'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-500/15 dark:text-emerald-200';
              } else if (isSelected && !opt.isCorrect) {
                stateClass =
                  'border-rose-500 bg-rose-50 text-rose-900 dark:border-rose-500 dark:bg-rose-500/15 dark:text-rose-200';
              } else {
                stateClass =
                  'border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-500';
              }
            }

            return (
              <button
                key={opt.id}
                type="button"
                disabled={isAnswered}
                onClick={() => handleSelectOption(opt.id, opt.isCorrect)}
                className={`flex min-h-[56px] items-center justify-center gap-2 rounded-xl border px-4 py-3 text-base font-semibold transition-colors cursor-pointer disabled:cursor-default ${stateClass}`}
              >
                <span>{opt.label}</span>
                {isAnswered && opt.isCorrect && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                {isAnswered && isSelected && !opt.isCorrect && <XCircle className="h-4 w-4 shrink-0" />}
              </button>
            );
          })}
        </div>

        {isAnswered && (
          <div className="mt-6 space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900/70">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold">
                {chosenOption?.isCorrect ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-emerald-800 dark:text-emerald-300">答對了！</span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                    <span className="text-rose-800 dark:text-rose-300">
                      正確答案：{currentQuestion.correctLabel}
                    </span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => onSpeak(currentQuestion.word.word)}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-400 cursor-pointer"
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>再聽一次</span>
              </button>
            </div>

            {currentQuestion.word.examples[0] && (
              <div className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                <div className="font-medium text-slate-800 dark:text-slate-100">
                  {currentQuestion.word.examples[0].de}
                </div>
                {currentQuestion.word.examples[0].zh && (
                  <div>{currentQuestion.word.examples[0].zh}</div>
                )}
              </div>
            )}

            {currentQuestion.hasTwins && (
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                提示：此字在字庫中另有同字異義／不同詞性詞條，可回單字卡或字表瀏覽對照。
              </p>
            )}

            <button
              type="button"
              onClick={handleNext}
              className="flex h-11 w-full items-center justify-center gap-1 rounded-xl bg-slate-900 text-sm font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400 cursor-pointer"
            >
              <span>{qIndex + 1 >= questions.length ? '查看測驗結果' : '下一題'}</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
