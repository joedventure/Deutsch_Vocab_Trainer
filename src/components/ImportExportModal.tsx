import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileUp,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';
import {VocabDeck, VocabWord} from '../types/vocab';
import {findTwinWords, getPosShortLabel, getWordEntryKey} from '../utils/german';
import {
  buildAIPrompt,
  createFullBackupJSON,
  deckToCSV,
  deckToJSON,
  getSampleCSV,
  parseImportPayload,
  triggerFileDownload,
} from '../utils/importExport';

export type ImportModalTab = 'import' | 'ai-prompt' | 'export';

interface ImportExportModalProps {
  open: boolean;
  initialTab: ImportModalTab;
  activeDeck: VocabDeck;
  allDecks: VocabDeck[];
  revisitKeys: Set<string>;
  onClose: () => void;
  onImportWords: (words: VocabWord[], target: 'merge' | 'new', newDeckName?: string) => void;
  onRestoreBackup: (decks: VocabDeck[], revisitKeys: string[]) => void;
  onNotify: (message: string) => void;
}

export function ImportExportModal({
  open,
  initialTab,
  activeDeck,
  allDecks,
  revisitKeys,
  onClose,
  onImportWords,
  onRestoreBackup,
  onNotify,
}: ImportExportModalProps) {
  const [tab, setTab] = useState<ImportModalTab>(initialTab);
  const [rawInput, setRawInput] = useState('');
  const [targetMode, setTargetMode] = useState<'merge' | 'new'>('merge');
  const [newDeckName, setNewDeckName] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // AI Prompt Copier State
  const [inputMode, setInputMode] = useState<'topic' | 'words'>('topic');
  const [topicOrList, setTopicOrList] = useState('');
  const [promptFormat, setPromptFormat] = useState<'json' | 'csv'>('json');
  const [wordCount, setWordCount] = useState(10);
  const [level, setLevel] = useState('A1–A2');
  const [includeGrammar, setIncludeGrammar] = useState(true);
  const [includeExamples, setIncludeExamples] = useState(true);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setCopiedPrompt(false);
      setCopiedJson(false);
    }
  }, [open, initialTab]);

  const parsed = useMemo(() => {
    if (!rawInput.trim()) return null;
    return parseImportPayload(rawInput);
  }, [rawInput]);

  const previewTwinInfo = useMemo(() => {
    if (!parsed || parsed.format === 'json_backup' || parsed.words.length === 0) {
      return {twinIndexes: new Set<number>(), twinCount: 0};
    }
    const twinIndexes = new Set<number>();
    parsed.words.forEach((w, idx) => {
      const inBatch = findTwinWords(w, parsed.words);
      const entryKey = getWordEntryKey(w);
      const inExisting =
        targetMode === 'merge'
          ? findTwinWords(w, activeDeck.words).filter((t) => getWordEntryKey(t) !== entryKey)
          : [];
      if (inBatch.length > 0 || inExisting.length > 0) {
        twinIndexes.add(idx);
      }
    });
    return {twinIndexes, twinCount: twinIndexes.size};
  }, [parsed, targetMode, activeDeck.words]);

  const generatedPrompt = useMemo(
    () =>
      buildAIPrompt({
        topicOrList,
        format: promptFormat,
        wordCount,
        level,
        includeGrammar,
        includeExamples,
        inputMode,
      }),
    [topicOrList, promptFormat, wordCount, level, includeGrammar, includeExamples, inputMode]
  );

  if (!open) return null;

  const handleFileRead = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawInput(reader.result);
        const baseName = file.name.replace(/\.(json|csv|txt)$/i, '').trim();
        if (baseName && !newDeckName) {
          setNewDeckName(baseName);
        }
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleConfirmImport = () => {
    if (!parsed || parsed.errors.length > 0) return;
    if (parsed.format === 'json_backup' && parsed.backupDecks) {
      onRestoreBackup(parsed.backupDecks, parsed.backupRevisitKeys ?? []);
      setRawInput('');
      setNewDeckName('');
      onClose();
      return;
    }
    if (parsed.words.length === 0) return;
    onImportWords(
      parsed.words,
      targetMode,
      targetMode === 'new' ? newDeckName.trim() || '匯入的新字庫' : undefined
    );
    setRawInput('');
    setNewDeckName('');
    onClose();
  };

  const copyText = async (text: string, which: 'prompt' | 'json') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    if (which === 'prompt') {
      setCopiedPrompt(true);
      onNotify('已複製 AI 提示詞，可貼到你常用的 AI 工具產生單字表');
      setTimeout(() => setCopiedPrompt(false), 2000);
    } else {
      setCopiedJson(true);
      onNotify('已複製目前字庫 JSON');
      setTimeout(() => setCopiedJson(false), 2000);
    }
  };

  const safeFileName = activeDeck.name.replace(/[\\/:*?"<>|]/g, '_');

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-xl sm:rounded-2xl dark:border-slate-800 dark:bg-[#131c2e]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            匯入、AI 產表範本與備份
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-200 px-5 dark:border-slate-800">
          {(
            [
              {id: 'import', label: '匯入單字'},
              {id: 'ai-prompt', label: 'AI 產生格式提示詞'},
              {id: 'export', label: '匯出備份'},
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`relative mr-6 whitespace-nowrap py-3 text-sm font-semibold transition-colors cursor-pointer ${
                tab === t.id
                  ? 'text-blue-700 dark:text-sky-400'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {t.label}
              {tab === t.id && (
                <span className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-700 dark:bg-sky-400" />
              )}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {tab === 'import' && (
            <div className="space-y-4">
              {/* Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) handleFileRead(file);
                }}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed p-4 transition-colors ${
                  dragOver
                    ? 'border-blue-500 bg-blue-50 dark:border-sky-400 dark:bg-sky-500/10'
                    : 'border-slate-300 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-900/50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <FileUp className="h-5 w-5 shrink-0 text-blue-700 dark:text-sky-400" />
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      上傳或拖曳 .json / .csv 檔案
                    </div>
                    <div>也可直接貼上 AI 產生的內容（會自動清除 Markdown 程式碼圍欄）</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,.csv,.txt"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFileRead(file);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => triggerFileDownload(getSampleCSV(), 'wortSchatz_sample.csv', 'text/csv;charset=utf-8')}
                    className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    下載 CSV 範本
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400 cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>選擇檔案</span>
                  </button>
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    貼上 JSON、CSV 或 AI 回覆內容
                  </label>
                  <button
                    type="button"
                    onClick={() => setTab('ai-prompt')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline dark:text-sky-400 cursor-pointer"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>不知道格式？複製 AI 提示詞</span>
                  </button>
                </div>
                <textarea
                  value={rawInput}
                  onChange={(e) => setRawInput(e.target.value)}
                  placeholder='[{"word": "der Tisch", "pos": "noun", "meaning": "桌子", "examples": [{"de": "...", "zh": "..."}]}]'
                  className="h-44 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-sky-500"
                />
              </div>

              {/* Parse Preview */}
              {parsed && (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-900/60">
                  {parsed.errors.length > 0 ? (
                    <div className="flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <div className="space-y-1">
                        {parsed.errors.map((err, i) => (
                          <div key={i}>{err}</div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                          {parsed.format === 'json_backup'
                            ? `識別為完整備份：共 ${parsed.backupDecks?.length ?? 0} 個字庫、${parsed.words.length} 個單字`
                            : `預覽成功（${parsed.format === 'csv' ? 'CSV' : 'JSON'}）：辨識到 ${parsed.words.length} 個有效單字`}
                        </span>
                      </div>

                      {parsed.warnings.length > 0 && (
                        <div className="text-xs text-amber-700 dark:text-amber-300">
                          {parsed.warnings.slice(0, 3).map((w, i) => (
                            <div key={i}>• {w}</div>
                          ))}
                          {parsed.warnings.length > 3 && (
                            <div>• 另有 {parsed.warnings.length - 3} 筆警告…</div>
                          )}
                        </div>
                      )}

                      {parsed.format !== 'json_backup' && (
                        <>
                          {previewTwinInfo.twinCount > 0 && (
                            <div className="text-xs text-blue-700 dark:text-sky-400">
                              偵測到 {previewTwinInfo.twinCount} 筆同字異義／多用法詞條，將保留為獨立條目並自動建立 Twin Link 關聯。
                            </div>
                          )}

                          <div className="max-h-40 overflow-y-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#131c2e]">
                            <table className="w-full text-left text-xs">
                              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {parsed.words.slice(0, 8).map((w, idx) => {
                                  const isTwin = previewTwinInfo.twinIndexes.has(idx);
                                  return (
                                    <tr key={`${w.word}-${idx}`}>
                                      <td className="px-3 py-2">
                                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                                          {w.word}
                                          {isTwin && (
                                            <span className="ml-1.5 font-medium text-[11px] text-blue-700 dark:text-sky-400">
                                              · 同字異義
                                            </span>
                                          )}
                                        </div>
                                        {(w.variantLabel || w.stress) && (
                                          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                            {[w.variantLabel, w.stress].filter(Boolean).join(' · ')}
                                          </div>
                                        )}
                                      </td>
                                      <td className="px-2 py-2 text-slate-500 dark:text-slate-400">
                                        {getPosShortLabel(w.pos)}
                                      </td>
                                      <td className="px-3 py-2 text-slate-700 dark:text-slate-300">
                                        {w.meaning}
                                      </td>
                                      <td className="px-3 py-2 text-right text-slate-400 tabular-nums">
                                        {w.examples.length} 例句
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                            {parsed.words.length > 8 && (
                              <div className="border-t border-slate-100 px-3 py-1.5 text-center text-[11px] text-slate-500 dark:border-slate-800">
                                還有 {parsed.words.length - 8} 個單字…
                              </div>
                            )}
                          </div>

                          <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-[#131c2e]">
                              <input
                                type="radio"
                                name="importTarget"
                                checked={targetMode === 'merge'}
                                onChange={() => setTargetMode('merge')}
                                className="accent-blue-700"
                              />
                              <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                                合併至「{activeDeck.name}」
                              </span>
                            </label>
                            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-[#131c2e]">
                              <input
                                type="radio"
                                name="importTarget"
                                checked={targetMode === 'new'}
                                onChange={() => setTargetMode('new')}
                                className="accent-blue-700"
                              />
                              <span className="font-medium text-slate-800 dark:text-slate-200">
                                建立為新字庫
                              </span>
                            </label>
                          </div>

                          {targetMode === 'new' && (
                            <input
                              type="text"
                              value={newDeckName}
                              onChange={(e) => setNewDeckName(e.target.value)}
                              placeholder="輸入新字庫名稱（預設：匯入的新字庫）"
                              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                            />
                          )}
                        </>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {tab === 'ai-prompt' && (
            <div className="space-y-4">
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                ① 填寫想學的主題或貼上單字清單 → ② 一鍵複製下方提示詞貼給任何 AI 工具（ChatGPT、Gemini、Claude）→ ③ 將 AI 產生的結果貼回「匯入單字」即可自動預覽匯入。完全不需 API 金鑰。
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-900">
                  <button
                    type="button"
                    onClick={() => setInputMode('topic')}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      inputMode === 'topic'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-[#131c2e] dark:text-slate-100'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    依主題請 AI 出字
                  </button>
                  <button
                    type="button"
                    onClick={() => setInputMode('words')}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      inputMode === 'words'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-[#131c2e] dark:text-slate-100'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    整理我貼上的單字
                  </button>
                </div>

                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-900">
                  <button
                    type="button"
                    onClick={() => setPromptFormat('json')}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      promptFormat === 'json'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-[#131c2e] dark:text-slate-100'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    JSON 格式（推薦）
                  </button>
                  <button
                    type="button"
                    onClick={() => setPromptFormat('csv')}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      promptFormat === 'csv'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-[#131c2e] dark:text-slate-100'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    CSV 格式
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {inputMode === 'topic' ? '主題' : '零散單字清單（一行一個或逗號分隔）'}
                  </label>
                  <textarea
                    value={topicOrList}
                    onChange={(e) => setTopicOrList(e.target.value)}
                    placeholder={
                      inputMode === 'topic'
                        ? '例如：德國餐廳點餐與結帳、機場與火車站、租屋簽約'
                        : '例如：\nder Mietvertrag\nbezahlen\npünktlich'
                    }
                    className="h-20 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>

                {inputMode === 'topic' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        單字數量
                      </label>
                      <select
                        value={wordCount}
                        onChange={(e) => setWordCount(Number(e.target.value))}
                        className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      >
                        <option value={5}>5 個</option>
                        <option value={10}>10 個</option>
                        <option value={15}>15 個</option>
                        <option value={20}>20 個</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        建議程度
                      </label>
                      <select
                        value={level}
                        onChange={(e) => setLevel(e.target.value)}
                        className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      >
                        <option value="A1 基礎入門">A1 基礎入門</option>
                        <option value="A1–A2">A1–A2</option>
                        <option value="B1 進階日常">B1 進階日常</option>
                        <option value="B2–C1 專業進階">B2–C1 專業進階</option>
                        <option value="不限程度、實用為主">不限程度、實用為主</option>
                      </select>
                    </div>
                  </>
                )}

                <div className="flex flex-wrap items-center gap-4 pt-2 sm:col-span-1">
                  <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={includeGrammar}
                      onChange={(e) => setIncludeGrammar(e.target.checked)}
                      className="h-4 w-4 accent-blue-700"
                    />
                    <span>附變格/變位</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={includeExamples}
                      onChange={(e) => setIncludeExamples(e.target.checked)}
                      className="h-4 w-4 accent-blue-700"
                    />
                    <span>附例句</span>
                  </label>
                </div>
              </div>

              <div className="relative">
                <pre className="max-h-56 overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100 dark:border-slate-700">
                  {generatedPrompt}
                </pre>
                <button
                  type="button"
                  onClick={() => copyText(generatedPrompt, 'prompt')}
                  className="absolute right-3 top-3 inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-semibold text-slate-900 shadow-sm hover:bg-slate-100 cursor-pointer"
                >
                  {copiedPrompt ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedPrompt ? '已複製' : '複製提示詞'}</span>
                </button>
              </div>
            </div>
          )}

          {tab === 'export' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-900/50">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  匯出目前字庫：{activeDeck.name}（{activeDeck.words.length} 字）
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  CSV 含 UTF-8 BOM，用 Excel 或 Google 試算表開啟繁體中文不會亂碼。
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      triggerFileDownload(
                        deckToJSON(activeDeck),
                        `${safeFileName}.json`,
                        'application/json;charset=utf-8'
                      );
                      onNotify(`已下載 ${activeDeck.name}.json`);
                    }}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-blue-700 px-4 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>下載 JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerFileDownload(
                        deckToCSV(activeDeck),
                        `${safeFileName}.csv`,
                        'text/csv;charset=utf-8'
                      );
                      onNotify(`已下載 ${activeDeck.name}.csv`);
                    }}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>下載 CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => copyText(deckToJSON(activeDeck), 'json')}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    {copiedJson ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedJson ? '已複製' : '複製 JSON'}</span>
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#131c2e]">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  完整備份所有字庫與複習標記
                </h3>
                <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  包含全部 {allDecks.length} 個字庫與 {revisitKeys.size} 筆加強複習紀錄，可隨時在另一台裝置的「匯入單字」還原。
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const stamp = new Date().toISOString().slice(0, 10);
                    triggerFileDownload(
                      createFullBackupJSON(allDecks, revisitKeys),
                      `wortSchatz_backup_${stamp}.json`,
                      'application/json;charset=utf-8'
                    );
                    onNotify('已下載完整備份檔');
                  }}
                  className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>下載完整備份 (.json)</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5 pb-safe sm:pb-3.5 dark:border-slate-800 dark:bg-slate-900/70">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
          >
            關閉
          </button>
          {tab === 'import' && (
            <button
              type="button"
              disabled={!parsed || parsed.errors.length > 0 || parsed.words.length === 0}
              onClick={handleConfirmImport}
              className="h-10 rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-40 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400 cursor-pointer"
            >
              {parsed?.format === 'json_backup' ? '還原完整備份' : '確認匯入'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
