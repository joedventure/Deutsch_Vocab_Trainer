import {VocabWord} from '../types/vocab';

export type NounTuple = [
  word: string,
  meaning: string,
  nomPl: string,
  genSg: string,
  exDe: string,
  exZh: string,
  options?: {
    akkSg?: string;
    datSg?: string;
    datPl?: string;
    note?: string;
    variantLabel?: string;
    groupKey?: string;
  },
];

export type VerbTuple = [
  word: string,
  meaning: string,
  duPraesens: string,
  ichPraeteritum: string,
  partizipII: string,
  hilfsverb: string,
  exDe: string,
  exZh: string,
  options?: {
    note?: string;
    variantLabel?: string;
    stress?: string;
    groupKey?: string;
  },
];

export type SimpleTuple = [
  word: string,
  pos: 'adj' | 'other',
  meaning: string,
  exDe: string,
  exZh: string,
  note?: string,
];

function slugifyId(prefix: string, word: string, extra?: string): string {
  const cleanWord = word
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  if (!extra) return `${prefix}-${cleanWord}`;
  const asciiExtra = extra
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  if (asciiExtra && /^[a-z0-9\s\-_./]+$/i.test(extra)) {
    return `${prefix}-${cleanWord}-${asciiExtra}`;
  }
  let hash = 0;
  for (let i = 0; i < extra.length; i++) {
    hash = (hash * 31 + extra.charCodeAt(i)) >>> 0;
  }
  return `${prefix}-${cleanWord}-${hash.toString(36)}`;
}

function defaultDatPl(nomPl: string): string {
  if (!nomPl || nomPl === '—') return '—';
  const body = nomPl.replace(/^die\s+/, '');
  if (body.endsWith('n') || body.endsWith('s') || body.endsWith('x') || body.endsWith('z')) {
    return `den ${body}`;
  }
  return `den ${body}n`;
}

export function buildNoun(prefix: string, t: NounTuple): VocabWord {
  const [word, meaning, nomPl, genSg, exDe, exZh, options] = t;
  const match = /^(der|die|das)\s+(.+)$/.exec(word);
  const article = match ? match[1] : '';
  const bare = match ? match[2] : word;

  const akkSg =
    options?.akkSg ??
    (article === 'der' ? `den ${bare}` : article === 'die' ? `die ${bare}` : article === 'das' ? `das ${bare}` : word);
  const datSg =
    options?.datSg ??
    (article === 'der' || article === 'das' ? `dem ${bare}` : article === 'die' ? `der ${bare}` : word);
  const genPl = !nomPl || nomPl === '—' ? '—' : nomPl.replace(/^die\s+/, 'der ');
  const akkPl = !nomPl || nomPl === '—' ? '—' : nomPl;
  const datPl = options?.datPl ?? defaultDatPl(nomPl);

  return {
    id: slugifyId(prefix, word, options?.variantLabel),
    word,
    pos: 'noun',
    meaning,
    variantLabel: options?.variantLabel,
    groupKey: options?.groupKey,
    note: options?.note,
    declension: {
      nom_sg: word,
      nom_pl: nomPl || '—',
      gen_sg: genSg,
      gen_pl: genPl,
      dat_sg: datSg,
      dat_pl: datPl,
      akk_sg: akkSg,
      akk_pl: akkPl,
    },
    examples: [{de: exDe, zh: exZh}],
  };
}

export function buildVerb(prefix: string, t: VerbTuple): VocabWord {
  const [word, meaning, duPraesens, ichPraeteritum, partizipII, hilfsverb, exDe, exZh, options] = t;
  return {
    id: slugifyId(prefix, word, options?.variantLabel),
    word,
    pos: 'verb',
    meaning,
    variantLabel: options?.variantLabel,
    stress: options?.stress,
    groupKey: options?.groupKey,
    note: options?.note,
    conjugation: {
      infinitiv: word,
      du_praesens: duPraesens,
      ich_praeteritum: ichPraeteritum,
      partizip_ii: partizipII,
      hilfsverb,
    },
    examples: [{de: exDe, zh: exZh}],
  };
}

export function buildSimple(prefix: string, t: SimpleTuple): VocabWord {
  const [word, pos, meaning, exDe, exZh, note] = t;
  return {
    id: slugifyId(prefix, word, pos),
    word,
    pos,
    meaning,
    note,
    examples: [{de: exDe, zh: exZh}],
  };
}
