import { BoardIcon } from '../BoardIcon';
import { PilotImage } from '../PilotImage';
import { activateTile } from '../../store/activateTile';
import { useState, useCallback, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { clearWordPreview, useWordButton } from '../../hooks/useWordButton';
import { useModalA11y } from '../../hooks/useModalA11y';
import { useBoardStore } from '../../store/boardStore';
import { useSettingsStore } from '../../store/settingsStore';
import { speechTile } from '../../data/boardSpeech';
import { boardLabel } from '../../data/boardVocabulary';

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
  const navigateToBoard = useBoardStore((s) => s.navigateToBoard);
  const ocean = useSettingsStore(s => s.boardTheme === 'ocean');
  const modes = useSettingsStore(s => s.boardSpeech);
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
    const symbol = speechTile(original, i18n.language, modes, true);
    if (symbol.isCategory) {
      if (symbol.targetBoardId) navigateToBoard(symbol.targetBoardId, original);
      onClose();
    } else {
      activateTile(symbol, undefined, onClose);
    }
  }, [navigateToBoard, modes, onClose, i18n]);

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
            <SearchResult ocean={ocean} key={s.id} symbol={speechTile(s, i18n.language, modes, healthPictures)}
              board={boardLabel(s.boardId, boards.get(s.boardId) ?? '', i18n.language)} onActivate={() => handleTap(s)} />
          ))}
        </div>
      </div>
    </div>
  );
}

function SearchResult({ symbol: s, board, onActivate, ocean }: { ocean: boolean; symbol: ReturnType<typeof speechTile>; board: string; onActivate: () => void }) {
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
        {s.standalone ? <span>{t('boardSpeech.standalone')}</span> : s.phrase !== s.label && <span>{s.phrase}</span>}
      </div>
      <span className="search-result-board">{board}</span>
      {ocean && s.isCategory && <BoardIcon name="next" />}
    </button>
  );
}
