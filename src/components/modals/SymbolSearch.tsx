import { BoardIcon } from '../BoardIcon';
import { PilotImage } from '../PilotImage';
import { fillPair } from '../../store/firstThenSpeech';
import { useState, useCallback, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { clearWordPreview, useWordButton } from '../../hooks/useWordButton';
import { useModalA11y } from '../../hooks/useModalA11y';
import { useBoardStore } from '../../store/boardStore';
import { useSettingsStore } from '../../store/settingsStore';
import { speakMessage } from '../../store/speechFeedbackStore';
import { boardLabel, displaySymbol } from '../../data/boardVocabulary';

interface Props {
  open: boolean;
  onClose: () => void;
}

export function SymbolSearch({ open, onClose }: Props) {
  const searchSymbols = useBoardStore((s) => s.searchSymbols);
  const searchResults = useBoardStore((s) => s.searchResults);
  const completedQuery = useBoardStore(s => s.searchQuery);
  const boards = useBoardStore(s => s.searchBoards);
  const clearSearch = useBoardStore((s) => s.clearSearch);
  const addToken = useBoardStore((s) => s.addToken);
  const navigateToBoard = useBoardStore((s) => s.navigateToBoard);
  const ocean = useSettingsStore(s => s.boardTheme === 'ocean');
  const autoSpeak = useSettingsStore((s) => s.autoSpeak);
  const { t, i18n } = useTranslation();
  const healthPictures = useSettingsStore(s => s.healthPictures);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      clearSearch();
      const focus = setTimeout(() => inputRef.current?.focus(), 100);
      return () => {
        clearTimeout(focus);
        if (debounceRef.current) clearTimeout(debounceRef.current);
        clearSearch();
      };
    }
  }, [open, clearSearch]);

  const handleInput = useCallback((value: string) => {
    clearWordPreview();
    setQuery(value);
    clearSearch();
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void searchSymbols(value, i18n.language);
    }, 200);
  }, [clearSearch, i18n, searchSymbols]);

  const handleTap = useCallback((original: typeof searchResults[number]) => {
    const symbol = displaySymbol(original, i18n.language, true);
    if (symbol.isCategory && symbol.targetBoardId) {
      navigateToBoard(symbol.targetBoardId, original);
      onClose();
    } else if (fillPair(symbol)) {
      onClose();
    } else {
      // Add the bare word to the sentence bar (grammatical composition) but speak
      // the full phrase for instant feedback — mirrors the board-grid behavior.
      addToken(symbol.emoji, symbol.word?.trim() || symbol.label, symbol.language, symbol);
      if (autoSpeak) {
        void speakMessage(symbol.phrase, symbol.audioBlob, symbol.audioMime, symbol.language).then((outcome) => {
          // The search dialog traps focus. Reveal the board's recovery actions.
          if (outcome === 'failed') onClose();
        });
      }
    }
  }, [addToken, navigateToBoard, autoSpeak, onClose, i18n]);

  const dialogRef = useModalA11y(open, onClose);

  if (!open) return null;

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="search-modal" ref={dialogRef} role="dialog" aria-modal="true" aria-label={t('speech.search')} tabIndex={-1}>
        <div className="search-header">
          {ocean && <BoardIcon name="search" />}
          <input
            ref={inputRef}
            className="search-input"
            type={ocean ? 'search' : 'text'}
            placeholder={t('search.placeholder', 'Search symbols...')}
            value={query}
            onChange={(e) => handleInput(e.target.value)}
            aria-label={t('speech.search')}
          />
          <button className="search-close" aria-label={t('speech.closeSearch')} onClick={onClose}>{ocean ? <BoardIcon name="close" /> : '✕'}</button>
        </div>
        <div className="search-results">
          {ocean && !query.trim() && <p className="search-guide">{t('search.hint')}</p>}
          {searchResults.length === 0 && query.trim() && completedQuery === query && (
            <p role="status" className="search-empty">{t('search.noResults', 'No symbols found for "{{query}}"', { query })}</p>
          )}
          {searchResults.map((s) => (
            <SearchResult ocean={ocean} key={s.id} symbol={displaySymbol(s, i18n.language, healthPictures)}
              board={boardLabel(s.boardId, boards.get(s.boardId) ?? '', i18n.language)} onActivate={() => handleTap(s)} />
          ))}
        </div>
      </div>
    </div>
  );
}

function SearchResult({ symbol: s, board, onActivate, ocean }: { ocean: boolean; symbol: ReturnType<typeof displaySymbol>; board: string; onActivate: () => void }) {
  const { t } = useTranslation();
  const { props, previewed } = useWordButton(s.isCategory ? null : 'search:' + s.id, s.label, s.language, onActivate);
  return (
    <button
      data-picture-id={s.pictureId}
      className={previewed ? 'search-result-item symbol-previewed' : 'search-result-item'}
      aria-label={(s.isCategory ? t('speech.category', { label: s.label }) : t('speech.say', { phrase: s.phrase })) + ' · ' + board}
      {...props}
    >
      {s.imageUrl || s.picture ? (
        <PilotImage picture={s.pilot} className="pilot-search">
          <img width="40" height="40" style={{ objectFit: 'contain' }}
            src={s.imageUrl || `${import.meta.env.BASE_URL}symbols/health/${s.picture}.svg`} alt="" />
        </PilotImage>
      ) : (
        <span className="search-result-emoji" data-original={s.emoji} aria-hidden="true">
          <PilotImage picture={s.pilot} pictureId={s.pictureId} className="pilot-search">{s.emoji}</PilotImage>
        </span>
      )}
      <div className="search-result-text">
        <strong>{s.label}</strong>
        <span>{s.phrase}</span>
      </div>
      <span className="search-result-board">{board}</span>
      {ocean && s.isCategory && <BoardIcon name="next" />}
    </button>
  );
}
