import {VocabWord} from '../types/vocab';

interface GrammarTableProps {
  word: VocabWord;
  compact?: boolean;
}

export function GrammarTable({word, compact = false}: GrammarTableProps) {
  const cellPad = compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-sm';

  if (word.pos === 'noun' && word.declension) {
    const d = word.declension;
    const rows = [
      {label: 'Nominativ 主格', sg: d.nom_sg, pl: d.nom_pl},
      {label: 'Genitiv 屬格', sg: d.gen_sg, pl: d.gen_pl},
      {label: 'Dativ 與格', sg: d.dat_sg, pl: d.dat_pl},
      {label: 'Akkusativ 受格', sg: d.akk_sg, pl: d.akk_pl},
    ];

    return (
      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
        <table className="w-full border-collapse text-left tabular-nums">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400">
              <th className={cellPad}>格 Kasus</th>
              <th className={cellPad}>單數 Singular</th>
              <th className={cellPad}>複數 Plural</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {rows.map((row) => (
              <tr key={row.label} className="bg-white dark:bg-transparent">
                <td className={`${cellPad} font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap`}>
                  {row.label}
                </td>
                <td className={`${cellPad} text-slate-900 dark:text-slate-100`}>{row.sg || '—'}</td>
                <td className={`${cellPad} text-slate-900 dark:text-slate-100`}>{row.pl || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (word.pos === 'verb' && word.conjugation) {
    const c = word.conjugation;
    const rows = [
      {label: '原型 Infinitiv', value: c.infinitiv},
      {label: '現在式 2. Sg. (du)', value: c.du_praesens},
      {label: '過去式 1. Sg. (ich)', value: c.ich_praeteritum},
      {label: '過去分詞 Partizip II', value: c.partizip_ii},
      {label: '助動詞 Hilfsverb', value: c.hilfsverb, emphasize: true},
    ];

    return (
      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
        <table className="w-full border-collapse text-left tabular-nums">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400">
              <th className={cellPad}>變化項目</th>
              <th className={cellPad}>形式</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {rows.map((row) => (
              <tr key={row.label} className="bg-white dark:bg-transparent">
                <td className={`${cellPad} font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap`}>
                  {row.label}
                </td>
                <td
                  className={`${cellPad} ${
                    row.emphasize
                      ? 'font-semibold text-blue-700 dark:text-sky-400'
                      : 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {row.value || '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return null;
}
