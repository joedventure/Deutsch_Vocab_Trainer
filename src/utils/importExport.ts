import {
  AppBackupPayload,
  ExampleSentence,
  NounDeclension,
  PartOfSpeech,
  VerbConjugation,
  VocabDeck,
  VocabWord,
} from '../types/vocab';
import {generateId, normalizeWordKey} from './german';

export interface ParseResult {
  format: 'json_words' | 'json_backup' | 'csv' | 'unknown';
  words: VocabWord[];
  backupDecks?: VocabDeck[];
  backupRevisitKeys?: string[];
  errors: string[];
  warnings: string[];
}

export interface AIPromptOptions {
  topicOrList: string;
  format: 'json' | 'csv';
  wordCount: number;
  level: string;
  includeGrammar: boolean;
  includeExamples: boolean;
  inputMode: 'topic' | 'words';
}

/**
 * Removes common Markdown code fences and conversational filler from AI outputs.
 */
export function stripMarkdownFences(raw: string): string {
  const cleaned = raw.replace(/^\uFEFF/, '').trim();
  const fencedMatch = /```(?:json|csv|txt|text)?\s*([\s\S]*?)```/i.exec(cleaned);
  if (fencedMatch && fencedMatch[1].trim()) {
    return fencedMatch[1].trim();
  }
  return cleaned;
}

function normalizePos(value: unknown): PartOfSpeech {
  const str = String(value ?? '').trim().toLowerCase();
  if (str === 'noun' || str === 'nomen' || str === '名詞' || str === 'n') return 'noun';
  if (str === 'verb' || str === '動詞' || str === 'v') return 'verb';
  if (str === 'adj' || str === 'adjektiv' || str === 'adjective' || str === '形容詞' || str === 'a') return 'adj';
  return 'other';
}

function cleanDeclension(raw: unknown): NounDeclension | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const decl: NounDeclension = {
    nom_sg: String(obj.nom_sg ?? '').trim(),
    nom_pl: String(obj.nom_pl ?? '').trim(),
    akk_sg: String(obj.akk_sg ?? '').trim(),
    akk_pl: String(obj.akk_pl ?? '').trim(),
    dat_sg: String(obj.dat_sg ?? '').trim(),
    dat_pl: String(obj.dat_pl ?? '').trim(),
    gen_sg: String(obj.gen_sg ?? '').trim(),
    gen_pl: String(obj.gen_pl ?? '').trim(),
  };
  return Object.values(decl).some(Boolean) ? decl : undefined;
}

function cleanConjugation(raw: unknown): VerbConjugation | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const conj: VerbConjugation = {
    infinitiv: String(obj.infinitiv ?? '').trim(),
    du_praesens: String(obj.du_praesens ?? '').trim(),
    ich_praeteritum: String(obj.ich_praeteritum ?? '').trim(),
    partizip_ii: String(obj.partizip_ii ?? '').trim(),
    hilfsverb: String(obj.hilfsverb ?? '').trim(),
  };
  return Object.values(conj).some(Boolean) ? conj : undefined;
}

function cleanExamples(raw: unknown): ExampleSentence[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw
      .map((item) => {
        if (!item || typeof item !== 'object') return null;
        const obj = item as Record<string, unknown>;
        const de = String(obj.de ?? obj.sentence ?? '').trim();
        const zh = String(obj.zh ?? obj.translation ?? '').trim();
        return de ? {de, zh} : null;
      })
      .filter((x): x is ExampleSentence => x !== null);
  }
  return [];
}

function normalizeWordObject(raw: unknown, index: number, warnings: string[]): VocabWord | null {
  if (!raw || typeof raw !== 'object') {
    warnings.push(`第 ${index + 1} 筆資料格式不是物件，已略過。`);
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const word = String(obj.word ?? obj.de ?? '').trim();
  const meaning = String(obj.meaning ?? obj.zh ?? '').trim();
  if (!word || !meaning) {
    warnings.push(`第 ${index + 1} 筆缺少 word 或 meaning，已略過。`);
    return null;
  }

  const pos = normalizePos(obj.pos);
  const variantLabel = String(obj.variantLabel ?? obj.variant_label ?? obj.variant ?? '').trim() || undefined;
  const stress = String(obj.stress ?? obj.pronunciation ?? '').trim() || undefined;
  const groupKey = String(obj.groupKey ?? obj.group_key ?? '').trim() || undefined;
  const note = typeof obj.note === 'string' && obj.note.trim() ? obj.note.trim() : undefined;
  const declension = pos === 'noun' ? cleanDeclension(obj.declension) : undefined;
  const conjugation = pos === 'verb' ? cleanConjugation(obj.conjugation) : undefined;
  const examples = cleanExamples(obj.examples);

  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : generateId('word'),
    word,
    pos,
    meaning,
    variantLabel,
    stress,
    groupKey,
    note,
    declension,
    conjugation,
    examples,
  };
}

/**
 * RFC-4180 aware CSV parser handling quoted fields, escaped quotes, newlines inside quotes, and UTF-8 BOM.
 */
function parseCSVRows(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  const src = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    const next = src[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentCell.trim());
        currentCell = '';
      } else if (ch === '\n') {
        currentRow.push(currentCell.trim());
        if (currentRow.some((cell) => cell.length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentCell = '';
      } else {
        currentCell += ch;
      }
    }
  }

  currentRow.push(currentCell.trim());
  if (currentRow.some((cell) => cell.length > 0)) {
    rows.push(currentRow);
  }

  return rows;
}

function tryParseJSON(cleaned: string): ParseResult | null {
  let candidate = cleaned;
  if (!(candidate.startsWith('[') || candidate.startsWith('{'))) {
    // Check if there is an embedded JSON array or object after AI prose
    const firstBracket = candidate.indexOf('[');
    const lastBracket = candidate.lastIndexOf(']');
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      candidate = candidate.slice(firstBracket, lastBracket + 1);
    } else {
      const firstBrace = candidate.indexOf('{');
      const lastBrace = candidate.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace > firstBrace) {
        candidate = candidate.slice(firstBrace, lastBrace + 1);
      } else {
        return null;
      }
    }
  }

  try {
    const parsed = JSON.parse(candidate);
    const warnings: string[] = [];

    if (Array.isArray(parsed)) {
      const words = parsed
        .map((item, idx) => normalizeWordObject(item, idx, warnings))
        .filter((w): w is VocabWord => w !== null);
      if (words.length === 0) {
        return {
          format: 'json_words',
          words: [],
          errors: ['JSON 陣列中沒有包含有效 word 與 meaning 的單字。'],
          warnings,
        };
      }
      return {format: 'json_words', words, errors: [], warnings};
    }

    if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      // Full multi-deck backup payload
      if (Array.isArray(obj.decks)) {
        const now = new Date().toISOString();
        const backupDecks: VocabDeck[] = obj.decks
          .map((d, dIdx): VocabDeck | null => {
            if (!d || typeof d !== 'object') return null;
            const dObj = d as Record<string, unknown>;
            const name = String(dObj.name ?? `匯入字庫 ${dIdx + 1}`).trim();
            const rawWords = Array.isArray(dObj.words) ? dObj.words : [];
            const words = rawWords
              .map((item, idx) => normalizeWordObject(item, idx, warnings))
              .filter((w): w is VocabWord => w !== null);
            const deck: VocabDeck = {
              id: typeof dObj.id === 'string' && dObj.id ? dObj.id : generateId('deck'),
              name,
              description: typeof dObj.description === 'string' ? dObj.description : '',
              level: typeof dObj.level === 'string' ? dObj.level : undefined,
              createdAt: typeof dObj.createdAt === 'string' ? dObj.createdAt : now,
              updatedAt: typeof dObj.updatedAt === 'string' ? dObj.updatedAt : now,
              words,
            };
            return deck;
          })
          .filter((d): d is VocabDeck => d !== null && d.words.length > 0);

        const backupRevisitKeys = Array.isArray(obj.revisitKeys)
          ? obj.revisitKeys.filter((k): k is string => typeof k === 'string').map(normalizeWordKey)
          : [];

        if (backupDecks.length === 0) {
          return {
            format: 'json_backup',
            words: [],
            errors: ['備份檔案中沒有找到可用的字庫資料。'],
            warnings,
          };
        }

        const totalWords = backupDecks.flatMap((d) => d.words);
        return {
          format: 'json_backup',
          words: totalWords,
          backupDecks,
          backupRevisitKeys,
          errors: [],
          warnings,
        };
      }

      // Single deck object containing words array
      if (Array.isArray(obj.words)) {
        const words = obj.words
          .map((item, idx) => normalizeWordObject(item, idx, warnings))
          .filter((w): w is VocabWord => w !== null);
        return {
          format: 'json_words',
          words,
          errors: words.length === 0 ? ['找不到有效的單字資料。'] : [],
          warnings,
        };
      }
    }

    return {
      format: 'json_words',
      words: [],
      errors: ['JSON 格式需為單字陣列 [...] 或完整備份物件 { "decks": [...] }。'],
      warnings: [],
    };
  } catch (err) {
    // Only report JSON parse error if the input clearly tried to be JSON
    if (cleaned.startsWith('[') || cleaned.startsWith('{')) {
      return {
        format: 'json_words',
        words: [],
        errors: [`JSON 解析失敗：${err instanceof Error ? err.message : '格式錯誤'}`],
        warnings: [],
      };
    }
    return null;
  }
}

export function parseImportPayload(raw: string): ParseResult {
  const cleaned = stripMarkdownFences(raw);
  if (!cleaned) {
    return {format: 'unknown', words: [], errors: ['請先貼上內容或選擇 JSON／CSV 檔案。'], warnings: []};
  }

  const jsonAttempt = tryParseJSON(cleaned);
  if (jsonAttempt) return jsonAttempt;

  // Fallback to CSV parsing
  const rows = parseCSVRows(cleaned);
  if (rows.length < 2) {
    return {
      format: 'csv',
      words: [],
      errors: ['內容無法識別為有效 JSON 或含表頭的 CSV（至少需要 1 列標題＋1 列單字資料）。'],
      warnings: [],
    };
  }

  const headers = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'));
  const wordIdx = headers.findIndex((h) => h === 'word' || h === 'german' || h === '德文' || h === '單字');
  const meaningIdx = headers.findIndex((h) => h === 'meaning' || h === 'zh' || h === '中文' || h === '中文解釋' || h === '解釋');

  if (wordIdx === -1 || meaningIdx === -1) {
    return {
      format: 'csv',
      words: [],
      errors: ['CSV 表頭缺少必要欄位「word」與「meaning」（或「德文」、「中文解釋」）。'],
      warnings: [],
    };
  }

  const posIdx = headers.findIndex((h) => h === 'pos' || h === 'part_of_speech' || h === '詞性');
  const variantIdx = headers.findIndex((h) => h === 'variant_label' || h === 'variantlabel' || h === 'variant' || h === '用法' || h === '變體');
  const stressIdx = headers.findIndex((h) => h === 'stress' || h === '重音');
  const groupIdx = headers.findIndex((h) => h === 'group_key' || h === 'groupkey' || h === '關聯鍵');
  const noteIdx = headers.findIndex((h) => h === 'note' || h === 'notes' || h === '備註' || h === '筆記');
  const ex1DeIdx = headers.findIndex((h) => h === 'example_de' || h === 'example1_de' || h === 'ex_de' || h === '例句' || h === '例句德文');
  const ex1ZhIdx = headers.findIndex((h) => h === 'example_zh' || h === 'example1_zh' || h === 'ex_zh' || h === '例句中文' || h === '例句翻譯');
  const ex2DeIdx = headers.findIndex((h) => h === 'example2_de' || h === 'ex2_de');
  const ex2ZhIdx = headers.findIndex((h) => h === 'example2_zh' || h === 'ex2_zh');
  const declJsonIdx = headers.findIndex((h) => h === 'declension_json' || h === 'declension');
  const conjJsonIdx = headers.findIndex((h) => h === 'conjugation_json' || h === 'conjugation');
  const examplesJsonIdx = headers.findIndex((h) => h === 'examples_json' || h === 'examples');

  const getCol = (row: string[], key: string): string => {
    const idx = headers.indexOf(key);
    return idx >= 0 ? (row[idx] ?? '').trim() : '';
  };

  const words: VocabWord[] = [];
  const warnings: string[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const word = (row[wordIdx] ?? '').trim();
    const meaning = (row[meaningIdx] ?? '').trim();
    if (!word || !meaning) {
      warnings.push(`CSV 第 ${i + 1} 列缺少單字或中文解釋，已略過。`);
      continue;
    }

    const pos = normalizePos(posIdx >= 0 ? row[posIdx] : 'other');
    const variantLabel = variantIdx >= 0 && row[variantIdx] ? row[variantIdx].trim() : undefined;
    const stress = stressIdx >= 0 && row[stressIdx] ? row[stressIdx].trim() : undefined;
    const groupKey = groupIdx >= 0 && row[groupIdx] ? row[groupIdx].trim() : undefined;
    const note = noteIdx >= 0 && row[noteIdx] ? row[noteIdx].trim() : undefined;

    let declension: NounDeclension | undefined;
    let conjugation: VerbConjugation | undefined;
    let examples: ExampleSentence[] = [];

    if (pos === 'noun') {
      if (declJsonIdx >= 0 && row[declJsonIdx]) {
        try {
          declension = cleanDeclension(JSON.parse(row[declJsonIdx]));
        } catch {
          warnings.push(`CSV 第 ${i + 1} 列 declension_json 格式無效，已略過變格。`);
        }
      } else {
        declension = cleanDeclension({
          nom_sg: getCol(row, 'nom_sg'),
          nom_pl: getCol(row, 'nom_pl'),
          akk_sg: getCol(row, 'akk_sg'),
          akk_pl: getCol(row, 'akk_pl'),
          dat_sg: getCol(row, 'dat_sg'),
          dat_pl: getCol(row, 'dat_pl'),
          gen_sg: getCol(row, 'gen_sg'),
          gen_pl: getCol(row, 'gen_pl'),
        });
      }
    }

    if (pos === 'verb') {
      if (conjJsonIdx >= 0 && row[conjJsonIdx]) {
        try {
          conjugation = cleanConjugation(JSON.parse(row[conjJsonIdx]));
        } catch {
          warnings.push(`CSV 第 ${i + 1} 列 conjugation_json 格式無效，已略過變位。`);
        }
      } else {
        conjugation = cleanConjugation({
          infinitiv: getCol(row, 'infinitiv'),
          du_praesens: getCol(row, 'du_praesens'),
          ich_praeteritum: getCol(row, 'ich_praeteritum'),
          partizip_ii: getCol(row, 'partizip_ii'),
          hilfsverb: getCol(row, 'hilfsverb'),
        });
      }
    }

    if (examplesJsonIdx >= 0 && row[examplesJsonIdx]) {
      try {
        examples = cleanExamples(JSON.parse(row[examplesJsonIdx]));
      } catch {
        warnings.push(`CSV 第 ${i + 1} 列 examples_json 格式無效，已略過例句。`);
      }
    } else {
      if (ex1DeIdx >= 0 && row[ex1DeIdx]) {
        examples.push({de: row[ex1DeIdx].trim(), zh: ex1ZhIdx >= 0 ? (row[ex1ZhIdx] ?? '').trim() : ''});
      }
      if (ex2DeIdx >= 0 && row[ex2DeIdx]) {
        examples.push({de: row[ex2DeIdx].trim(), zh: ex2ZhIdx >= 0 ? (row[ex2ZhIdx] ?? '').trim() : ''});
      }
    }

    words.push({
      id: generateId('word'),
      word,
      pos,
      meaning,
      variantLabel,
      stress,
      groupKey,
      note,
      declension,
      conjugation,
      examples,
    });
  }

  return {
    format: 'csv',
    words,
    errors: words.length === 0 ? ['CSV 解析後沒有有效單字。'] : [],
    warnings,
  };
}

function csvEscape(value: string): string {
  const safe = value ?? '';
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function deckToJSON(deck: VocabDeck): string {
  const cleanWords = deck.words.map((w) => {
    const out: Record<string, unknown> = {
      word: w.word,
      pos: w.pos,
      meaning: w.meaning,
    };
    if (w.variantLabel) out.variantLabel = w.variantLabel;
    if (w.stress) out.stress = w.stress;
    if (w.groupKey) out.groupKey = w.groupKey;
    if (w.note) out.note = w.note;
    if (w.pos === 'noun' && w.declension) out.declension = w.declension;
    if (w.pos === 'verb' && w.conjugation) out.conjugation = w.conjugation;
    out.examples = w.examples;
    return out;
  });
  return JSON.stringify(cleanWords, null, 2);
}

export function createFullBackupJSON(decks: VocabDeck[], revisitKeys: Set<string>): string {
  const payload: AppBackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    decks,
    revisitKeys: Array.from(revisitKeys),
  };
  return JSON.stringify(payload, null, 2);
}

export function deckToCSV(deck: VocabDeck): string {
  const headers = [
    'word',
    'pos',
    'meaning',
    'variant_label',
    'stress',
    'group_key',
    'note',
    'example_de',
    'example_zh',
    'example2_de',
    'example2_zh',
    'nom_sg',
    'nom_pl',
    'gen_sg',
    'gen_pl',
    'dat_sg',
    'dat_pl',
    'akk_sg',
    'akk_pl',
    'infinitiv',
    'du_praesens',
    'ich_praeteritum',
    'partizip_ii',
    'hilfsverb',
  ];

  const lines = [headers.join(',')];
  deck.words.forEach((w) => {
    const row = [
      w.word,
      w.pos,
      w.meaning,
      w.variantLabel ?? '',
      w.stress ?? '',
      w.groupKey ?? '',
      w.note ?? '',
      w.examples[0]?.de ?? '',
      w.examples[0]?.zh ?? '',
      w.examples[1]?.de ?? '',
      w.examples[1]?.zh ?? '',
      w.declension?.nom_sg ?? '',
      w.declension?.nom_pl ?? '',
      w.declension?.gen_sg ?? '',
      w.declension?.gen_pl ?? '',
      w.declension?.dat_sg ?? '',
      w.declension?.dat_pl ?? '',
      w.declension?.akk_sg ?? '',
      w.declension?.akk_pl ?? '',
      w.conjugation?.infinitiv ?? '',
      w.conjugation?.du_praesens ?? '',
      w.conjugation?.ich_praeteritum ?? '',
      w.conjugation?.partizip_ii ?? '',
      w.conjugation?.hilfsverb ?? '',
    ].map(csvEscape);
    lines.push(row.join(','));
  });

  // Prepend UTF-8 BOM for proper Traditional Chinese rendering in Excel
  return `\uFEFF${lines.join('\r\n')}`;
}

export function getSampleCSV(): string {
  const lines = [
    'word,pos,meaning,variant_label,stress,group_key,note,example_de,example_zh,example2_de,example2_zh,nom_sg,nom_pl,gen_sg,gen_pl,dat_sg,dat_pl,akk_sg,akk_pl,infinitiv,du_praesens,ich_praeteritum,partizip_ii,hilfsverb',
    'der Apfel,noun,蘋果,,,,,Ich esse jeden Morgen einen Apfel.,我每天早上吃一顆蘋果。,,,der Apfel,die Äpfel,des Apfels,der Äpfel,dem Apfel,den Äpfeln,den Apfel,die Äpfel,,,,,',
    'umfahren,verb,撞倒,可分離,ÚM·fahren,umfahren,重音在前綴,Er hat ein Schild umgefahren.,他撞倒了一個標誌。,,,,,,,,,,,umfahren,du fährst um,ich fuhr um,umgefahren,haben',
    'umfahren,verb,繞過、繞行,不可分離,um·FÁHREN,umfahren,重音在字根,Wir umfahren den Stau.,我們繞開塞車。,,,,,,,,,,,umfahren,du umfährst,ich umfuhr,umfahren,haben',
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], {type: mimeType});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function buildAIPrompt(options: AIPromptOptions): string {
  const topic = options.topicOrList.trim() || '德國餐廳點餐與日常對話';
  const taskLine =
    options.inputMode === 'words'
      ? `請幫我將以下德文單字清單整理成符合格式的單字表：\n${topic}`
      : `請幫我針對主題「${topic}」挑選 ${options.wordCount} 個實用的德文單字（建議難度：${options.level}），整理成單字表。`;

  if (options.format === 'json') {
    const grammarRules = options.includeGrammar
      ? `- 若 pos 為 "noun"，必須包含完整 "declension" 物件（nom_sg, nom_pl, gen_sg, gen_pl, dat_sg, dat_pl, akk_sg, akk_pl），word 必須含定冠詞 der/die/das。
- 若 pos 為 "verb"，必須包含完整 "conjugation" 物件（infinitiv, du_praesens, ich_praeteritum, partizip_ii, hilfsverb）。`
      : `- word 若為名詞請附上定冠詞 der/die/das。可省略 declension 與 conjugation。`;

    const exampleRule = options.includeExamples
      ? `- 每個單字提供 2 句自然實用的 "examples" 陣列，每句包含 "de"（德文）與 "zh"（繁體中文翻譯）。`
      : `- "examples" 設為空陣列 [] 或提供 1 句簡短例句。`;

    return `你是專業的德語教學編輯。${taskLine}

請嚴格遵守以下 JSON 陣列格式，所有中文解釋請使用「繁體中文」，只輸出合法 JSON（不要加額外說明文字）：
${grammarRules}
${exampleRule}
- pos 僅限使用："noun"、"verb"、"adj"、"other"。
- 若遇到**同字異義、不同詞性、不同冠詞變格（如 der See / die See），或可分離／不可分離雙用法動詞（如 umfahren）**，請務必拆分成**多筆獨立物件**，並各自填入：
  - "variantLabel"：簡短區分標籤（例如 "可分離"、"不可分離"、"陽性 · 湖"、"陰性 · 海"）
  - "stress"：重音提示（例如 "ÚM·fahren"、"um·FÁHREN"，名詞可省略）
  - "groupKey"：相同的小寫詞幹鍵值（例如 "umfahren"、"see"），App 會自動建立 Twin Link 雙向連結。

範例結構：
[
  {
    "word": "der Bahnhof",
    "pos": "noun",
    "meaning": "火車站",
    "declension": {
      "nom_sg": "der Bahnhof",
      "nom_pl": "die Bahnhöfe",
      "gen_sg": "des Bahnhofes",
      "gen_pl": "der Bahnhöfe",
      "dat_sg": "dem Bahnhof",
      "dat_pl": "den Bahnhöfen",
      "akk_sg": "den Bahnhof",
      "akk_pl": "die Bahnhöfe"
    },
    "examples": [
      { "de": "Der Zug kommt pünktlich am Bahnhof an.", "zh": "火車準時抵達火車站。" },
      { "de": "Entschuldigung, wie komme ich zum Bahnhof?", "zh": "不好意思，請問去火車站怎麼走？" }
    ]
  },
  {
    "word": "umfahren",
    "pos": "verb",
    "meaning": "撞倒、開車撞翻",
    "variantLabel": "可分離",
    "stress": "ÚM·fahren",
    "groupKey": "umfahren",
    "conjugation": {
      "infinitiv": "umfahren",
      "du_praesens": "du fährst um",
      "ich_praeteritum": "ich fuhr um",
      "partizip_ii": "umgefahren",
      "hilfsverb": "haben"
    },
    "examples": [
      { "de": "Er hat leider ein Verkehrsschild umgefahren.", "zh": "他不幸撞倒了一個交通標誌。" }
    ]
  },
  {
    "word": "umfahren",
    "pos": "verb",
    "meaning": "繞過、繞行避開",
    "variantLabel": "不可分離",
    "stress": "um·FÁHREN",
    "groupKey": "umfahren",
    "conjugation": {
      "infinitiv": "umfahren",
      "du_praesens": "du umfährst",
      "ich_praeteritum": "ich umfuhr",
      "partizip_ii": "umfahren",
      "hilfsverb": "haben"
    },
    "examples": [
      { "de": "Wir umfahren den Stau auf der Autobahn.", "zh": "我們繞道避開高速公路上的塞車。" }
    ]
  }
]`;
  }

  // CSV format prompt
  const headers = options.includeGrammar
    ? 'word,pos,meaning,variant_label,stress,group_key,note,example_de,example_zh,example2_de,example2_zh,nom_sg,nom_pl,gen_sg,gen_pl,dat_sg,dat_pl,akk_sg,akk_pl,infinitiv,du_praesens,ich_praeteritum,partizip_ii,hilfsverb'
    : 'word,pos,meaning,variant_label,stress,group_key,note,example_de,example_zh,example2_de,example2_zh';

  return `你是專業的德語教學編輯。${taskLine}

請嚴格輸出「標準 CSV 格式」（使用英文逗號分隔；若欄位內容含逗號請用雙引號包住），所有中文解釋請使用「繁體中文」，不要加額外說明文字。

第一列必須使用以下完全相同的欄位名稱：
${headers}

規則：
- word：德文單字（名詞請含冠詞 der/die/das）
- pos：僅限 noun / verb / adj / other
- meaning：繁體中文解釋
- 若遇同字異義、不同冠詞變格（如 der See / die See）或可分離／不可分離動詞（如 umfahren），請拆分成多列，並各自填寫 variant_label（如 可分離 / 不可分離）、stress（如 ÚM·fahren / um·FÁHREN）與相同的 group_key（如 umfahren）
${options.includeExamples ? '- 提供 2 句自然實用的德文例句與繁體中文翻譯' : '- example 欄位可留空'}
${options.includeGrammar ? '- 名詞填入 nom_sg 到 akk_pl（動詞欄留空）；動詞填入 infinitiv 到 hilfsverb（名詞欄留空）' : ''}`;
}
