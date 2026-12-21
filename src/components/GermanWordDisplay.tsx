import {PartOfSpeech} from '../types/vocab';
import {getArticleTextClass, splitArticleWord} from '../utils/german';

interface GermanWordDisplayProps {
  word: string;
  pos?: PartOfSpeech;
  className?: string;
}

export function GermanWordDisplay({word, pos, className = ''}: GermanWordDisplayProps) {
  if (pos === 'noun' || /^(der|die|das)\s+/i.test(word.trim())) {
    const {article, rest} = splitArticleWord(word);
    if (article) {
      return (
        <span className={className}>
          <span className={`font-medium ${getArticleTextClass(article)}`}>{article}</span>{' '}
          <span>{rest}</span>
        </span>
      );
    }
  }
  return <span className={className}>{word}</span>;
}
