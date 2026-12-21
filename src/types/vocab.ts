export type PartOfSpeech = 'noun' | 'verb' | 'adj' | 'other';

export interface NounDeclension {
  nom_sg: string;
  nom_pl: string;
  akk_sg: string;
  akk_pl: string;
  dat_sg: string;
  dat_pl: string;
  gen_sg: string;
  gen_pl: string;
}

export interface VerbConjugation {
  infinitiv: string;
  du_praesens: string;
  ich_praeteritum: string;
  partizip_ii: string;
  hilfsverb: string;
}

export interface ExampleSentence {
  de: string;
  zh: string;
}

export interface VocabWord {
  id: string;
  word: string;
  pos: PartOfSpeech;
  meaning: string;
  variantLabel?: string;
  stress?: string;
  groupKey?: string;
  note?: string;
  declension?: NounDeclension;
  conjugation?: VerbConjugation;
  examples: ExampleSentence[];
}

export interface VocabDeck {
  id: string;
  name: string;
  description: string;
  level?: string;
  createdAt: string;
  updatedAt: string;
  words: VocabWord[];
}

export interface AppBackupPayload {
  version: number;
  exportedAt: string;
  decks: VocabDeck[];
  revisitKeys: string[];
}

export type StudyTab = 'flashcards' | 'list' | 'quiz' | 'decks';

export type QuizType = 'de_to_zh' | 'zh_to_de' | 'article';

export type ThemeMode = 'light' | 'dark';

export type SpeechSpeed = 'normal' | 'slow';
