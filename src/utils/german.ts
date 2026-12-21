import {PartOfSpeech, VocabWord} from '../types/vocab';

export type NounArticle = 'der' | 'die' | 'das';

export function extractNounArticle(word: string): NounArticle | null {
  const trimmed = word.trim();
  const match = /^(der|die|das)\s+/i.exec(trimmed);
  if (!match) return null;
  return match[1].toLowerCase() as NounArticle;
}

export function splitArticleWord(word: string): {article: string | null; rest: string} {
  const trimmed = word.trim();
  const match = /^(der|die|das)(\s+)(.+)$/i.exec(trimmed);
  if (!match) return {article: null, rest: trimmed};
  return {article: match[1], rest: match[3]};
}

export function getArticleTextClass(article: string | null): string {
  if (!article) return '';
  switch (article.toLowerCase()) {
    case 'der':
      return 'text-blue-700 dark:text-sky-400';
    case 'die':
      return 'text-rose-700 dark:text-rose-400';
    case 'das':
      return 'text-emerald-700 dark:text-emerald-400';
    default:
      return '';
  }
}

export function getPosLabel(pos: PartOfSpeech): string {
  switch (pos) {
    case 'noun':
      return '名詞 · Nomen';
    case 'verb':
      return '動詞 · Verb';
    case 'adj':
      return '形容詞 · Adjektiv';
    default:
      return '其他 · Sonstiges';
  }
}

export function getPosShortLabel(pos: PartOfSpeech): string {
  switch (pos) {
    case 'noun':
      return '名詞';
    case 'verb':
      return '動詞';
    case 'adj':
      return '形容詞';
    default:
      return '其他';
  }
}

export function normalizeWordKey(word: string): string {
  return word.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Unique identity key for deduplication and independent revisit tracking
 * so separable/inseparable pairs like umfahren do not overwrite or collide.
 */
export function getWordEntryKey(word: Pick<VocabWord, 'word' | 'pos' | 'variantLabel'>): string {
  const w = normalizeWordKey(word.word);
  const p = word.pos;
  const v = normalizeWordKey(word.variantLabel ?? '');
  return `${w}::${p}::${v}`;
}

export function isWordInRevisit(
  revisitKeys: Set<string>,
  word: Pick<VocabWord, 'word' | 'pos' | 'variantLabel'>
): boolean {
  if (revisitKeys.has(getWordEntryKey(word))) return true;
  // Backward compatibility with legacy bare-word keys
  return revisitKeys.has(normalizeWordKey(word.word));
}

export function getTwinStem(word: string): string {
  return normalizeWordKey(splitArticleWord(word).rest);
}

export function findTwinWords(target: VocabWord, deckWords: VocabWord[]): VocabWord[] {
  const targetStem = getTwinStem(target.word);
  const targetGroup = target.groupKey ? normalizeWordKey(target.groupKey) : '';

  return deckWords.filter((candidate) => {
    if (candidate.id === target.id) return false;
    const candidateGroup = candidate.groupKey ? normalizeWordKey(candidate.groupKey) : '';
    if (targetGroup && candidateGroup && targetGroup === candidateGroup) return true;
    const candidateStem = getTwinStem(candidate.word);
    return targetStem.length > 0 && targetStem === candidateStem;
  });
}

export function getWordDisambiguationTag(word: VocabWord): string {
  if (word.variantLabel && word.variantLabel.trim()) return word.variantLabel.trim();
  if (word.stress && word.stress.trim()) return word.stress.trim();
  return getPosShortLabel(word.pos);
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
