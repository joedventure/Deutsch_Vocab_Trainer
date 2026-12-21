import {Link2, Plus, Trash2, X} from 'lucide-react';
import {useEffect, useMemo, useState} from 'react';
import {
  ExampleSentence,
  NounDeclension,
  PartOfSpeech,
  VerbConjugation,
  VocabWord,
} from '../types/vocab';
import {findTwinWords, generateId, getPosShortLabel} from '../utils/german';

interface WordEditorModalProps {
  open: boolean;
  editingWord: VocabWord | null;
  deckName: string;
  deckWords?: VocabWord[];
  onClose: () => void;
  onSave: (word: VocabWord) => void;
}

const EMPTY_DECL: NounDeclension = {
  nom_sg: '',
  nom_pl: '',
  akk_sg: '',
  akk_pl: '',
  dat_sg: '',
  dat_pl: '',
  gen_sg: '',
  gen_pl: '',
};

const EMPTY_CONJ: VerbConjugation = {
  infinitiv: '',
  du_praesens: '',
  ich_praeteritum: '',
  partizip_ii: '',
  hilfsverb: '',
};

export function WordEditorModal({
  open,
  editingWord,
  deckName,
  deckWords = [],
  onClose,
  onSave,
}: WordEditorModalProps) {
  const [word, setWord] = useState('');
  const [pos, setPos] = useState<PartOfSpeech>('noun');
  const [meaning, setMeaning] = useState('');
  const [variantLabel, setVariantLabel] = useState('');
  const [stress, setStress] = useState('');
  const [groupKey, setGroupKey] = useState('');
  const [note, setNote] = useState('');
  const [decl, setDecl] = useState<NounDeclension>({...EMPTY_DECL});
  const [conj, setConj] = useState<VerbConjugation>({...EMPTY_CONJ});
  const [examples, setExamples] = useState<ExampleSentence[]>([{de: '', zh: ''}]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingWord) {
      setWord(editingWord.word);
      setPos(editingWord.pos);
      setMeaning(editingWord.meaning);
      setVariantLabel(editingWord.variantLabel ?? '');
      setStress(editingWord.stress ?? '');
      setGroupKey(editingWord.groupKey ?? '');
      setNote(editingWord.note ?? '');
      setDecl(editingWord.declension ? {...editingWord.declension} : {...EMPTY_DECL});
      setConj(editingWord.conjugation ? {...editingWord.conjugation} : {...EMPTY_CONJ});
      setExamples(
        editingWord.examples.length > 0
          ? editingWord.examples.map((ex) => ({...ex}))
          : [{de: '', zh: ''}]
      );
    } else {
      setWord('');
      setPos('noun');
      setMeaning('');
      setVariantLabel('');
      setStress('');
      setGroupKey('');
      setNote('');
      setDecl({...EMPTY_DECL});
      setConj({...EMPTY_CONJ});
      setExamples([{de: '', zh: ''}]);
    }
    setError('');
  }, [open, editingWord]);

  const detectedTwins = useMemo(() => {
    const trimmedWord = word.trim();
    if (!open || !trimmedWord || deckWords.length === 0) return [];
    const candidate: VocabWord = {
      id: editingWord?.id ?? '__editor_preview__',
      word: trimmedWord,
      pos,
      meaning: meaning.trim(),
      variantLabel: variantLabel.trim() || undefined,
      stress: stress.trim() || undefined,
      groupKey: groupKey.trim() || undefined,
      examples: [],
    };
    return findTwinWords(candidate, deckWords);
  }, [open, editingWord?.id, word, pos, meaning, variantLabel, stress, groupKey, deckWords]);

  if (!open) return null;

  const updateExample = (index: number, field: 'de' | 'zh', value: string) => {
    setExamples((prev) => prev.map((ex, i) => (i === index ? {...ex, [field]: value} : ex)));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedWord = word.trim();
    const trimmedMeaning = meaning.trim();
    if (!trimmedWord || !trimmedMeaning) {
      setError('「德文單字」與「中文解釋」為必填欄位。');
      return;
    }

    const cleanedExamples = examples
      .map((ex) => ({de: ex.de.trim(), zh: ex.zh.trim()}))
      .filter((ex) => ex.de.length > 0);

    const hasDecl = Object.values(decl).some((v) => v.trim().length > 0);
    const hasConj = Object.values(conj).some((v) => v.trim().length > 0);

    const payload: VocabWord = {
      id: editingWord?.id ?? generateId('word'),
      word: trimmedWord,
      pos,
      meaning: trimmedMeaning,
      variantLabel: variantLabel.trim() || undefined,
      stress: stress.trim() || undefined,
      groupKey: groupKey.trim() || undefined,
      note: note.trim() || undefined,
      declension: pos === 'noun' && hasDecl ? {...decl} : undefined,
      conjugation: pos === 'verb' && hasConj ? {...conj} : undefined,
      examples: cleanedExamples,
    };

    onSave(payload);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-xl sm:rounded-2xl dark:border-slate-800 dark:bg-[#131c2e]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {editingWord ? '編輯單字' : '新增單字'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">字庫：{deckName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
            {error && (
              <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800 dark:border-rose-700/60 dark:bg-rose-950/50 dark:text-rose-200">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  德文單字 *（名詞建議包含 der / die / das）
                </label>
                <input
                  type="text"
                  value={word}
                  onChange={(e) => {
                    setWord(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="例如：der Tisch 或 fahren"
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-sky-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  詞性
                </label>
                <select
                  value={pos}
                  onChange={(e) => setPos(e.target.value as PartOfSpeech)}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-sky-500"
                >
                  <option value="noun">名詞 (Nomen)</option>
                  <option value="verb">動詞 (Verb)</option>
                  <option value="adj">形容詞 (Adjektiv)</option>
                  <option value="other">其他 (Sonstiges)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                中文解釋 *
              </label>
              <input
                type="text"
                value={meaning}
                onChange={(e) => {
                  setMeaning(e.target.value);
                  if (error) setError('');
                }}
                placeholder="例如：桌子"
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-sky-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                補充筆記（選填）
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="例如：比較級、固定介系詞搭配、記憶口訣…"
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-sky-500"
              />
            </div>

            {/* Optional Twin Link / Variant Fields */}
            <div className="space-y-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  同字異義與重音標示（選填）
                </h3>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  相同拼法若留空關聯鍵，也會自動建立 Twin Link
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">
                    用法／變體標籤
                  </label>
                  <input
                    type="text"
                    value={variantLabel}
                    onChange={(e) => setVariantLabel(e.target.value)}
                    placeholder="可分離 / 不可分離 / 陽性 · 湖"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">
                    重音標示
                  </label>
                  <input
                    type="text"
                    value={stress}
                    onChange={(e) => setStress(e.target.value)}
                    placeholder="ÚM·fahren / um·FÁHREN"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">
                    手動關聯群組鍵
                  </label>
                  <input
                    type="text"
                    value={groupKey}
                    onChange={(e) => setGroupKey(e.target.value)}
                    placeholder="留空則自動依詞幹配對"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-sky-500"
                  />
                </div>
              </div>
              {detectedTwins.length > 0 && (
                <div className="flex items-start gap-2 pt-0.5 text-xs text-blue-700 dark:text-sky-400">
                  <Link2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    將與字庫中 {detectedTwins.length} 筆同字異義詞條自動建立 Twin Link：
                    {detectedTwins
                      .map(
                        (t) =>
                          `${t.word}（${t.variantLabel || getPosShortLabel(t.pos)} · ${t.meaning}）`
                      )
                      .join('、')}
                  </span>
                </div>
              )}
            </div>

            {/* Dynamic Noun Declension Form */}
            {pos === 'noun' && (
              <div className="space-y-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  名詞四格變化（選填）
                </h3>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  {(
                    [
                      ['nom_sg', 'Nominativ 單數'],
                      ['nom_pl', 'Nominativ 複數'],
                      ['gen_sg', 'Genitiv 單數'],
                      ['gen_pl', 'Genitiv 複數'],
                      ['dat_sg', 'Dativ 單數'],
                      ['dat_pl', 'Dativ 複數'],
                      ['akk_sg', 'Akkusativ 單數'],
                      ['akk_pl', 'Akkusativ 複數'],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key}>
                      <label className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">
                        {label}
                      </label>
                      <input
                        type="text"
                        value={decl[key]}
                        onChange={(e) => setDecl((prev) => ({...prev, [key]: e.target.value}))}
                        className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-sky-500"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Dynamic Verb Conjugation Form */}
            {pos === 'verb' && (
              <div className="space-y-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  動詞變化表（選填）
                </h3>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {(
                    [
                      ['infinitiv', '原型 Infinitiv'],
                      ['du_praesens', '現在式 2. Sg. (du)'],
                      ['ich_praeteritum', '過去式 1. Sg. (ich)'],
                      ['partizip_ii', '過去分詞 Partizip II'],
                      ['hilfsverb', '助動詞 Hilfsverb'],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key} className={key === 'hilfsverb' ? 'sm:col-span-2' : ''}>
                      <label className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">
                        {label}
                      </label>
                      <input
                        type="text"
                        value={conj[key]}
                        onChange={(e) => setConj((prev) => ({...prev, [key]: e.target.value}))}
                        placeholder={key === 'hilfsverb' ? 'haben / sein' : ''}
                        className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-sky-500"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Examples */}
            <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  例句 Beispiele
                </h3>
                <button
                  type="button"
                  onClick={() => setExamples((prev) => [...prev, {de: '', zh: ''}])}
                  className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 dark:text-sky-400 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>新增例句</span>
                </button>
              </div>

              {examples.map((ex, idx) => (
                <div
                  key={idx}
                  className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-900/50"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                      例句 {idx + 1}
                    </span>
                    {examples.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setExamples((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="移除此例句"
                        className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={ex.de}
                    onChange={(e) => updateExample(idx, 'de', e.target.value)}
                    placeholder="德文例句，例如：Das Buch liegt auf dem Tisch."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-sky-500"
                  />
                  <input
                    type="text"
                    value={ex.zh}
                    onChange={(e) => updateExample(idx, 'zh', e.target.value)}
                    placeholder="中文翻譯，例如：書放在桌子上。"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-sky-500"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5 pb-safe sm:pb-3.5 dark:border-slate-800 dark:bg-slate-900/70">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              className="h-10 rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400 cursor-pointer"
            >
              {editingWord ? '儲存變更' : '加入字庫'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
