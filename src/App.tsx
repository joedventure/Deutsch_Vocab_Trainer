import {CheckCircle2} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {DeckManagerView} from './components/DeckManagerView';
import {DeckSidebar} from './components/DeckSidebar';
import {FlashcardView} from './components/FlashcardView';
import {Header} from './components/Header';
import {ImportExportModal, ImportModalTab} from './components/ImportExportModal';
import {OfflineIndicator} from './components/OfflineIndicator';
import {QuizView} from './components/QuizView';
import {WordEditorModal} from './components/WordEditorModal';
import {WordListView} from './components/WordListView';
import {createDefaultDecks} from './data/defaultDecks';
import {useSpeech} from './hooks/useSpeech';
import {SpeechSpeed, StudyTab, ThemeMode, VocabDeck, VocabWord} from './types/vocab';
import {generateId, getWordEntryKey, normalizeWordKey} from './utils/german';
import {
  loadAppData,
  loadInitialTheme,
  loadSpeechSpeed,
  saveActiveDeckId,
  saveDecks,
  saveRevisitKeys,
  saveSpeechSpeed,
  saveTheme,
} from './utils/storage';

export default function App() {
  const initialData = useMemo(() => loadAppData(), []);
  const [decks, setDecks] = useState<VocabDeck[]>(initialData.decks);
  const [activeDeckId, setActiveDeckId] = useState<string>(initialData.activeDeckId);
  const [revisitKeys, setRevisitKeys] = useState<Set<string>>(initialData.revisitKeys);
  const [activeTab, setActiveTab] = useState<StudyTab>('flashcards');
  const [theme, setTheme] = useState<ThemeMode>(() => loadInitialTheme());
  const [speechSpeed, setSpeechSpeed] = useState<SpeechSpeed>(() => loadSpeechSpeed());

  const [wordEditorOpen, setWordEditorOpen] = useState(false);
  const [editingWord, setEditingWord] = useState<VocabWord | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importModalTab, setImportModalTab] = useState<ImportModalTab>('import');

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const {speak, stop, speakingText} = useSpeech(speechSpeed);

  const activeDeck = useMemo(
    () => decks.find((d) => d.id === activeDeckId) ?? decks[0],
    [decks, activeDeckId]
  );

  // Persist changes to localStorage
  useEffect(() => {
    saveDecks(decks);
  }, [decks]);

  useEffect(() => {
    saveActiveDeckId(activeDeckId);
  }, [activeDeckId]);

  useEffect(() => {
    saveRevisitKeys(revisitKeys);
  }, [revisitKeys]);

  useEffect(() => {
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    saveSpeechSpeed(speechSpeed);
  }, [speechSpeed]);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const handleToggleRevisit = useCallback(
    (word: VocabWord) => {
      const entryKey = getWordEntryKey(word);
      const legacyKey = normalizeWordKey(word.word);
      setRevisitKeys((prev) => {
        const next = new Set(prev);
        const hasEntry = next.has(entryKey);
        const hasLegacy = next.has(legacyKey);
        if (hasEntry || hasLegacy) {
          next.delete(entryKey);
          if (hasLegacy) {
            next.delete(legacyKey);
            decks.forEach((d) => {
              d.words.forEach((other) => {
                if (other.id !== word.id && normalizeWordKey(other.word) === legacyKey) {
                  const otherKey = getWordEntryKey(other);
                  if (otherKey !== entryKey) next.add(otherKey);
                }
              });
            });
          }
        } else {
          next.add(entryKey);
        }
        return next;
      });
    },
    [decks]
  );

  const handleAddRevisitBatch = useCallback(
    (words: VocabWord[]) => {
      setRevisitKeys((prev) => {
        const next = new Set(prev);
        words.forEach((w) => next.add(getWordEntryKey(w)));
        return next;
      });
      notify(`已將 ${words.length} 個錯題加入加強複習清單`);
    },
    [notify]
  );

  const handleSaveWord = (saved: VocabWord) => {
    const now = new Date().toISOString();
    setDecks((prev) =>
      prev.map((deck) => {
        if (deck.id !== activeDeck.id) return deck;
        const exists = deck.words.some((w) => w.id === saved.id);
        const nextWords = exists
          ? deck.words.map((w) => (w.id === saved.id ? saved : w))
          : [...deck.words, saved];
        return {...deck, words: nextWords, updatedAt: now};
      })
    );
    notify(editingWord ? `已更新「${saved.word}」` : `已新增「${saved.word}」`);
  };

  const handleDeleteWord = (wordId: string) => {
    const now = new Date().toISOString();
    setDecks((prev) =>
      prev.map((deck) => {
        if (deck.id !== activeDeck.id) return deck;
        return {
          ...deck,
          words: deck.words.filter((w) => w.id !== wordId),
          updatedAt: now,
        };
      })
    );
    notify('已刪除單字');
  };

  const handleCreateDeck = (name: string, description: string, level: string) => {
    const now = new Date().toISOString();
    const newDeck: VocabDeck = {
      id: generateId('deck'),
      name,
      description,
      level: level || undefined,
      createdAt: now,
      updatedAt: now,
      words: [],
    };
    setDecks((prev) => [...prev, newDeck]);
    setActiveDeckId(newDeck.id);
    notify(`已建立字庫「${name}」`);
  };

  const handleUpdateDeck = (deckId: string, name: string, description: string, level: string) => {
    const now = new Date().toISOString();
    setDecks((prev) =>
      prev.map((d) =>
        d.id === deckId ? {...d, name, description, level: level || undefined, updatedAt: now} : d
      )
    );
    notify('已更新字庫資訊');
  };

  const handleDuplicateDeck = (deckId: string) => {
    const source = decks.find((d) => d.id === deckId);
    if (!source) return;
    const now = new Date().toISOString();
    const copy: VocabDeck = {
      ...source,
      id: generateId('deck'),
      name: `${source.name}（副本）`,
      createdAt: now,
      updatedAt: now,
      words: source.words.map((w) => ({
        ...w,
        id: generateId('word'),
        examples: w.examples.map((ex) => ({...ex})),
        declension: w.declension ? {...w.declension} : undefined,
        conjugation: w.conjugation ? {...w.conjugation} : undefined,
      })),
    };
    setDecks((prev) => [...prev, copy]);
    setActiveDeckId(copy.id);
    notify(`已複製字庫「${copy.name}」`);
  };

  const handleDeleteDeck = (deckId: string) => {
    if (decks.length <= 1) return;
    const remaining = decks.filter((d) => d.id !== deckId);
    setDecks(remaining);
    if (activeDeckId === deckId) {
      setActiveDeckId(remaining[0].id);
    }
    notify('已刪除字庫');
  };

  const handleImportWords = (
    words: VocabWord[],
    target: 'merge' | 'new',
    newDeckName?: string
  ) => {
    const now = new Date().toISOString();
    if (target === 'new') {
      const deck: VocabDeck = {
        id: generateId('deck'),
        name: newDeckName || '匯入的新字庫',
        description: `匯入於 ${new Date().toLocaleDateString('zh-TW')}，共 ${words.length} 字`,
        createdAt: now,
        updatedAt: now,
        words,
      };
      setDecks((prev) => [...prev, deck]);
      setActiveDeckId(deck.id);
      setActiveTab('flashcards');
      notify(`已建立「${deck.name}」並匯入 ${words.length} 個單字`);
      return;
    }

    setDecks((prev) =>
      prev.map((deck) => {
        if (deck.id !== activeDeck.id) return deck;
        const map = new Map(deck.words.map((w) => [getWordEntryKey(w), w]));
        words.forEach((w) => map.set(getWordEntryKey(w), w));
        return {...deck, words: Array.from(map.values()), updatedAt: now};
      })
    );
    notify(`已匯入並合併 ${words.length} 個單字至「${activeDeck.name}」`);
  };

  const handleRestoreBackup = (restoredDecks: VocabDeck[], restoredRevisit: string[]) => {
    setDecks(restoredDecks);
    setActiveDeckId(restoredDecks[0].id);
    setRevisitKeys(new Set(restoredRevisit));
    setActiveTab('decks');
    notify(`已還原 ${restoredDecks.length} 個字庫`);
  };

  const handleResetDefaults = () => {
    const defaults = createDefaultDecks();
    setDecks(defaults);
    setActiveDeckId(defaults[0].id);
    setRevisitKeys(new Set());
    notify('已重置為預設字庫');
  };

  const openImportModal = (tab: ImportModalTab = 'import') => {
    setImportModalTab(tab);
    setImportModalOpen(true);
  };

  const openAddWord = () => {
    setEditingWord(null);
    setWordEditorOpen(true);
  };

  const openEditWord = (word: VocabWord) => {
    setEditingWord(word);
    setWordEditorOpen(true);
  };

  const isModalOpen = wordEditorOpen || importModalOpen;

  return (
    <div className="min-h-screen bg-[#f6f7f9] text-slate-900 transition-colors duration-200 dark:bg-[#0b1120] dark:text-slate-100">
      <Header
        activeTab={activeTab}
        onTabChange={(tab) => {
          stop();
          setActiveTab(tab);
        }}
        theme={theme}
        onThemeChange={setTheme}
      />

      <main className="mx-auto max-w-6xl px-4 pb-24 pt-5 sm:px-6 sm:pt-7 md:pb-12">
        {activeTab === 'decks' ? (
          <DeckManagerView
            decks={decks}
            activeDeckId={activeDeck.id}
            revisitKeys={revisitKeys}
            onSelectAndStudy={(deckId) => {
              setActiveDeckId(deckId);
              setActiveTab('flashcards');
            }}
            onCreateDeck={handleCreateDeck}
            onUpdateDeck={handleUpdateDeck}
            onDuplicateDeck={handleDuplicateDeck}
            onDeleteDeck={handleDeleteDeck}
            onOpenImport={openImportModal}
            onResetDefaults={handleResetDefaults}
            onClearRevisit={() => {
              setRevisitKeys(new Set());
              notify('已清除所有加強複習標記');
            }}
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[264px_minmax(0,1fr)] lg:items-start">
            <DeckSidebar
              decks={decks}
              activeDeckId={activeDeck.id}
              revisitKeys={revisitKeys}
              onSelectDeck={(id) => {
                stop();
                setActiveDeckId(id);
              }}
              onOpenImport={() => openImportModal('import')}
              onOpenNewDeck={() => setActiveTab('decks')}
            />

            <div className="min-w-0">
              {activeTab === 'flashcards' && (
                <FlashcardView
                  deck={activeDeck}
                  revisitKeys={revisitKeys}
                  onToggleRevisit={handleToggleRevisit}
                  onSpeak={speak}
                  onStopSpeak={stop}
                  speakingText={speakingText}
                  speechSpeed={speechSpeed}
                  onToggleSpeed={() =>
                    setSpeechSpeed((s) => (s === 'normal' ? 'slow' : 'normal'))
                  }
                  onEditWord={openEditWord}
                  onAddWord={openAddWord}
                  isModalOpen={isModalOpen}
                />
              )}

              {activeTab === 'list' && (
                <WordListView
                  deck={activeDeck}
                  revisitKeys={revisitKeys}
                  onToggleRevisit={handleToggleRevisit}
                  onSpeak={speak}
                  speakingText={speakingText}
                  onEditWord={openEditWord}
                  onDeleteWord={handleDeleteWord}
                  onAddWord={openAddWord}
                />
              )}

              {activeTab === 'quiz' && (
                <QuizView
                  deck={activeDeck}
                  revisitKeys={revisitKeys}
                  onAddRevisitBatch={handleAddRevisitBatch}
                  onSpeak={speak}
                />
              )}
            </div>
          </div>
        )}
      </main>

      <WordEditorModal
        open={wordEditorOpen}
        editingWord={editingWord}
        deckName={activeDeck.name}
        deckWords={activeDeck.words}
        onClose={() => setWordEditorOpen(false)}
        onSave={handleSaveWord}
      />

      <ImportExportModal
        open={importModalOpen}
        initialTab={importModalTab}
        activeDeck={activeDeck}
        allDecks={decks}
        revisitKeys={revisitKeys}
        onClose={() => setImportModalOpen(false)}
        onImportWords={handleImportWords}
        onRestoreBackup={handleRestoreBackup}
        onNotify={notify}
      />

      <OfflineIndicator />

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 flex max-w-[90vw] -translate-x-1/2 items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg md:bottom-6 dark:border-slate-600 dark:bg-slate-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span className="truncate">{toast}</span>
        </div>
      )}
    </div>
  );
}
