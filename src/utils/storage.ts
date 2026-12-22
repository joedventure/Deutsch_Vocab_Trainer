import {createDefaultDecks, createHomographsDeck} from '../data/defaultDecks';
import {ThemeMode, VocabDeck, VocabWord} from '../types/vocab';
import {generateId, getWordEntryKey, normalizeWordKey} from './german';

const DECKS_KEY = 'wortSchatz_decks_v1';
const ACTIVE_DECK_KEY = 'wortSchatz_active_deck_v1';
const REVISIT_KEY = 'wortSchatz_revisit_v1';
const THEME_KEY = 'wortSchatz_theme';
const SEEDED_HOMOGRAPHS_KEY = 'wortSchatz_seeded_homographs_v1';
const SEEDED_500_KEY = 'wortSchatz_seeded_500_v1';

// Legacy keys from the user's attached HTML template
const LEGACY_VOCAB_KEY = 'de_vocab_list_v2';
const LEGACY_HARD_KEY = 'de_hard_words_v2';

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage quota or private mode restrictions
  }
}

export interface LoadedAppData {
  decks: VocabDeck[];
  activeDeckId: string;
  revisitKeys: Set<string>;
}

function coerceLegacyWord(raw: unknown): VocabWord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const word = typeof obj.word === 'string' ? obj.word.trim() : '';
  const meaning = typeof obj.meaning === 'string' ? obj.meaning.trim() : '';
  if (!word || !meaning) return null;

  const rawPos = typeof obj.pos === 'string' ? obj.pos.toLowerCase() : 'other';
  const pos = rawPos === 'noun' || rawPos === 'verb' || rawPos === 'adj' ? rawPos : 'other';

  const examples = Array.isArray(obj.examples)
    ? obj.examples
        .filter((e): e is {de: string; zh?: string} => !!e && typeof e === 'object' && typeof (e as {de?: unknown}).de === 'string')
        .map((e) => ({de: e.de.trim(), zh: typeof e.zh === 'string' ? e.zh.trim() : ''}))
        .filter((e) => e.de.length > 0)
    : [];

  return {
    id: typeof obj.id === 'string' && obj.id ? obj.id : generateId('word'),
    word,
    pos,
    meaning,
    note: typeof obj.note === 'string' && obj.note.trim() ? obj.note.trim() : undefined,
    declension: obj.declension && typeof obj.declension === 'object' ? (obj.declension as VocabWord['declension']) : undefined,
    conjugation: obj.conjugation && typeof obj.conjugation === 'object' ? (obj.conjugation as VocabWord['conjugation']) : undefined,
    examples,
  };
}

export function loadAppData(): LoadedAppData {
  const savedDecksRaw = safeGet(DECKS_KEY);
  const savedActiveId = safeGet(ACTIVE_DECK_KEY);
  const savedRevisitRaw = safeGet(REVISIT_KEY);

  let decks: VocabDeck[] = [];
  if (savedDecksRaw) {
    try {
      const parsed = JSON.parse(savedDecksRaw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        decks = parsed.filter(
          (d): d is VocabDeck => !!d && typeof d === 'object' && typeof d.id === 'string' && typeof d.name === 'string' && Array.isArray(d.words)
        );
      }
    } catch {
      decks = [];
    }
  }

  let revisitKeys = new Set<string>();
  if (savedRevisitRaw) {
    try {
      const parsed = JSON.parse(savedRevisitRaw);
      if (Array.isArray(parsed)) {
        revisitKeys = new Set(parsed.filter((k): k is string => typeof k === 'string'));
      }
    } catch {
      revisitKeys = new Set();
    }
  }

  if (decks.length === 0) {
    decks = createDefaultDecks();

    // Automatically migrate any saved words from the original single-file HTML template
    const legacyVocabRaw = safeGet(LEGACY_VOCAB_KEY);
    if (legacyVocabRaw) {
      try {
        const parsed = JSON.parse(legacyVocabRaw);
        if (Array.isArray(parsed)) {
          const migrated = parsed.map(coerceLegacyWord).filter((w): w is VocabWord => w !== null);
          if (migrated.length > 0) {
            const now = new Date().toISOString();
            decks.unshift({
              id: 'deck-migrated-legacy',
              name: '原範本匯入字庫',
              description: '自動從先前的本地紀錄偵測並匯入。',
              createdAt: now,
              updatedAt: now,
              words: migrated,
            });
          }
        }
      } catch {
        // Ignore invalid legacy payload
      }
    }

    const legacyHardRaw = safeGet(LEGACY_HARD_KEY);
    if (legacyHardRaw) {
      try {
        const parsed = JSON.parse(legacyHardRaw);
        if (Array.isArray(parsed)) {
          parsed.forEach((item) => {
            if (typeof item === 'string' && item.trim()) {
              revisitKeys.add(normalizeWordKey(item));
            }
          });
        }
      } catch {
        // Ignore invalid legacy revisit set
      }
    }
    safeSet(SEEDED_HOMOGRAPHS_KEY, '1');
    safeSet(SEEDED_500_KEY, '1');
  } else {
    if (!safeGet(SEEDED_HOMOGRAPHS_KEY)) {
      const homographsDeck = createHomographsDeck();
      if (!decks.some((d) => d.id === homographsDeck.id)) {
        decks = [...decks, homographsDeck];
      }
      safeSet(SEEDED_HOMOGRAPHS_KEY, '1');
    }

    if (!safeGet(SEEDED_500_KEY)) {
      const defaultDecks = createDefaultDecks();
      const targetIds = new Set(['deck-default-core', 'deck-daily-essentials']);
      const now = new Date().toISOString();
      decks = decks.map((deck) => {
        if (!targetIds.has(deck.id)) return deck;
        const fresh = defaultDecks.find((d) => d.id === deck.id);
        if (!fresh) return deck;
        const existingKeys = new Set(deck.words.map((w) => getWordEntryKey(w)));
        const existingIds = new Set(deck.words.map((w) => w.id));
        const additions = fresh.words.filter(
          (w) => !existingKeys.has(getWordEntryKey(w)) && !existingIds.has(w.id)
        );
        if (additions.length === 0) return deck;
        return {
          ...deck,
          description: fresh.description,
          level: fresh.level,
          updatedAt: now,
          words: [...deck.words, ...additions],
        };
      });
      safeSet(SEEDED_500_KEY, '1');
    }
  }

  const activeDeckId =
    savedActiveId && decks.some((d) => d.id === savedActiveId) ? savedActiveId : decks[0].id;

  return {decks, activeDeckId, revisitKeys};
}

export function saveDecks(decks: VocabDeck[]): void {
  safeSet(DECKS_KEY, JSON.stringify(decks));
}

export function saveActiveDeckId(deckId: string): void {
  safeSet(ACTIVE_DECK_KEY, deckId);
}

export function saveRevisitKeys(keys: Set<string>): void {
  safeSet(REVISIT_KEY, JSON.stringify(Array.from(keys)));
}

export function loadInitialTheme(): ThemeMode {
  const saved = safeGet(THEME_KEY);
  if (saved === 'light' || saved === 'dark') return saved;
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export function saveTheme(theme: ThemeMode): void {
  safeSet(THEME_KEY, theme);
  document.documentElement.classList.toggle('dark', theme === 'dark');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', theme === 'dark' ? '#0b1120' : '#f6f7f9');
  }
}


