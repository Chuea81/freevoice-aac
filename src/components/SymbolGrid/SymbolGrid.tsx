import { useCallback, useState, useMemo, useRef, useLayoutEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { rememberTileHeights, useBoardStore } from '../../store/boardStore';
import { displaySymbol } from '../../data/boardVocabulary';
import { speakMessage } from '../../store/speechFeedbackStore';
import { clearWordPreview, confirmWord, useWordPreview } from '../../hooks/useWordButton';
import { useSettingsStore } from '../../store/settingsStore';
import { useHighlightStore } from '../../store/highlightStore';
import { fillPair } from '../../store/firstThenSpeech';
import { useEditModeStore } from '../../store/editModeStore';
import { SymbolCard } from '../SymbolCard/SymbolCard';
import { CustomButtonModal } from '../modals/CustomButtonModal';
import { CustomBoardModal } from '../modals/CustomBoardModal';
import { SymbolContextMenu } from '../modals/SymbolContextMenu';
import { BoardPicker } from '../modals/BoardPicker';
import { ARASAAC_IDS } from '../../data/arasaacIds';
import { getArasaacImageUrl } from '../../services/arasaac';
import type { Symbol as DbSymbol } from '../../db';

function resolveSymbolImageUrl(symbol: DbSymbol): string | null {
  if (symbol.imageUrl) return symbol.imageUrl;
  const staticId = ARASAAC_IDS[symbol.label?.toUpperCase() || ''];
  // Match SymbolCard. Explicit emoji and bundled art override older remote IDs.
  if (staticId !== undefined) return staticId > 0 ? getArasaacImageUrl(staticId) : null;
  if (symbol.arasaacId && symbol.arasaacId > 0) return getArasaacImageUrl(symbol.arasaacId);
  return null;
}

// Reserve only explicit vacancies. Bound the number of placeholders from
// imported profiles so a bad position cannot allocate an unbounded grid.
function gridSlots(symbols: DbSymbol[]) {
  const slots: (DbSymbol | number)[] = [];
  let remaining = 4096;
  for (const symbol of symbols) {
    const gaps = symbol.emptyBefore?.slice(0, remaining) ?? [];
    slots.push(...gaps);
    remaining -= gaps.length;
    slots.push(symbol);
  }
  return slots;
}

interface Props {
  isParentMode?: boolean;
}

export function SymbolGrid({ isParentMode }: Props) {
  const symbols = useBoardStore((s) => s.symbols);
  const currentBoardId = useBoardStore((s) => s.currentBoardId);
  const navigateToBoard = useBoardStore((s) => s.navigateToBoard);
  const addToken = useBoardStore((s) => s.addToken);
  const deleteCustomSymbol = useBoardStore((s) => s.deleteCustomSymbol);
  const setSymbolHighlight = useBoardStore((s) => s.setSymbolHighlight);
  const moveSymbolToBoard = useBoardStore((s) => s.moveSymbolToBoard);
  const createBoard = useBoardStore((s) => s.createBoard);
  const autoSpeak = useSettingsStore((s) => s.autoSpeak);
  const gridColumns = useSettingsStore((s) => s.gridColumns);
  const symbolSize = useSettingsStore((s) => s.symbolSize);
  const highlightMode = useHighlightStore((s) => s.mode);
  const highlightColor = useHighlightStore((s) => s.selectedColor);
  const editMode = useEditModeStore((s) => s.active);
  const previewKey = useWordPreview(s => s.key);
  const { t, i18n } = useTranslation();
  const language = i18n.language;

  // A caregiver can move a word after navigating away to Settings. Remember the
  // rendered height, including wrapped labels, without storing a copy of the word.
  const grid = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const cells = grid.current?.querySelectorAll<HTMLElement>('[data-personal-word]');
    if (!cells?.length || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(entries => {
      rememberTileHeights(entries.map(entry => [
        (entry.target as HTMLElement).dataset.personalWord!, entry.contentRect.height,
      ]));
    });
    cells.forEach(cell => observer.observe(cell));
    return () => observer.disconnect();
  }, [symbols]);

  const [customButtonModalOpen, setCustomButtonModalOpen] = useState(false);
  const [customBoardModalOpen, setCustomBoardModalOpen] = useState(false);
  // Edit-mode entry point — set when user taps a button while Edit Mode is on
  // OR long-presses a button (2.5 s) OR right-clicks. Opens CustomButtonModal
  // with editTarget so both built-in and custom symbols share one form.
  const [customButtonEditTarget, setCustomButtonEditTarget] = useState<DbSymbol | null>(null);
  const [reorderMode, setReorderMode] = useState(false);
  const reorderSymbolsInBoard = useBoardStore((s) => s.reorderSymbolsInBoard);
  const reorderCustomBoardsOnHome = useBoardStore((s) => s.reorderCustomBoardsOnHome);
  const [contextSymbol, setContextSymbol] = useState<DbSymbol | null>(null);
  const [contextOpen, setContextOpen] = useState(false);
  const [addToBoardId, setAddToBoardId] = useState<string | null>(null);
  const [movePickerOpen, setMovePickerOpen] = useState(false);
  const [showCreateBoardModal, setShowCreateBoardModal] = useState(false);
  const [newBoardName, setNewBoardName] = useState('');
  const [newBoardEmoji, setNewBoardEmoji] = useState('📁');

  // Open the unified edit modal for any symbol — built-in or custom. Built-in
  // symbols route their save through the override layer in CustomButtonModal.
  const openButtonEditor = useCallback((symbol: DbSymbol) => {
    clearWordPreview();
    if (symbol.isCategory) return; // Category navigation tiles aren't editable here
    setCustomButtonEditTarget(symbol);
  }, []);

  const isCustomBoard = currentBoardId === 'custom';
  const isHomeBoard = currentBoardId === 'home';
  const allowEdit = isCustomBoard || isParentMode;

  const openContextMenu = useCallback((symbol: DbSymbol) => {
    clearWordPreview();
    setContextSymbol(symbol);
    setContextOpen(true);
  }, []);

  // List of custom-symbol ids on the current board, in display order. Built-in
  // symbols are excluded so reorder controls can only swap user items among
  // themselves (the spec keeps built-in positions fixed).
  const customSymbolIdsInOrder = useMemo(
    () => symbols.filter((s) => s.id.startsWith('user-')).map((s) => s.id),
    [symbols],
  );
  const hasCustomToReorder = customSymbolIdsInOrder.length >= 2;

  const moveCustomItem = useCallback(async (id: string, direction: -1 | 1) => {
    const idx = customSymbolIdsInOrder.indexOf(id);
    if (idx < 0) return;
    const target = idx + direction;
    if (target < 0 || target >= customSymbolIdsInOrder.length) return;
    const next = [...customSymbolIdsInOrder];
    [next[idx], next[target]] = [next[target], next[idx]];
    if (isHomeBoard) {
      await reorderCustomBoardsOnHome(next);
    } else {
      await reorderSymbolsInBoard(currentBoardId, next);
    }
  }, [customSymbolIdsInOrder, isHomeBoard, currentBoardId, reorderSymbolsInBoard, reorderCustomBoardsOnHome]);
  // The legacy + card (parent-mode UI, dashed border, "ADD SYMBOL" copy) still
  // gates by parent mode so the parent flow is untouched. The new always-on
  // user-facing "+ Add" tile shows on every regular board so caregivers and
  // end users can create custom buttons without entering parent mode.
  const showAddButton = isCustomBoard || isParentMode;
  const showQuickAddCard = !showAddButton;
  // Phase 2: "+ Create Board" tile only appears on the Home grid where all
  // category tiles live. Other boards keep the single Add Button card.
  const showCreateBoardCard = isHomeBoard && !isParentMode;

  const handleTap = useCallback(
    (original: DbSymbol, input: 'pointer' | 'click') => {
      // Keep both drawing keys in a draft so it follows later preference changes.
      const symbol = displaySymbol(original, language, true);
      if (symbol.isCategory || editMode || highlightMode) clearWordPreview();
      else if (!confirmWord(input, 'grid:' + symbol.id, symbol.label, symbol.language)) return;
      // Edit Mode wins before highlight, speech, and navigation. Tapping
      // any button (built-in or custom) opens its edit form. Categories
      // skip — they still navigate so users can enter sub-boards to edit.
      if (editMode && !symbol.isCategory) {
        openButtonEditor(original);
        return;
      }
      if (highlightMode) {
        const nextColor = symbol.highlightColor ? null : highlightColor;
        setSymbolHighlight(symbol.id, nextColor);
        return;
      }
      // First/Then mode — fill the active slot; navigation tiles still navigate
      if (!symbol.isCategory && fillPair({
        ...symbol,
        imageUrl: resolveSymbolImageUrl(original),
      })) return;
      if (symbol.isCategory && symbol.targetBoardId) {
        navigateToBoard(symbol.targetBoardId, original);
      } else {
        // Fire speech FIRST so it kicks off before any state updates trigger
        // re-renders. `speak` is async but its synchronous prelude (voice
        // lookup, utterance creation, synth.speak) runs immediately.
        // Custom user recording wins over TTS when present.
        if (autoSpeak) {
          void speakMessage(symbol.phrase, symbol.audioBlob, symbol.audioMime, symbol.language);
        }
        // A single tap SPEAKS the full phrase ("Drink water please") for instant,
        // natural feedback, but only the bare WORD goes into the sentence bar so
        // composed messages stay grammatical ("I want water", not "I want drink
        // water please"). `word` defaults to the label when not overridden.
        addToken(symbol.emoji, symbol.word?.trim() || symbol.label, symbol.language, symbol);
      }
    },
    [language, navigateToBoard, addToken, autoSpeak, highlightMode, highlightColor, setSymbolHighlight, editMode, openButtonEditor],
  );

  const handleEdit = useCallback(() => {
    setContextOpen(false);
    if (contextSymbol) openButtonEditor(contextSymbol);
  }, [contextSymbol, openButtonEditor]);

  const handleMove = useCallback(() => {
    setContextOpen(false);
    setMovePickerOpen(true);
  }, []);

  const handleMoveSelect = useCallback(async (targetBoardId: string) => {
    if (contextSymbol) {
      try {
        await moveSymbolToBoard(contextSymbol.id, targetBoardId);
      } catch {
        alert('Could not move this word. Try another board.');
        return;
      }
    }
    setMovePickerOpen(false);
    setContextSymbol(null);
  }, [contextSymbol, moveSymbolToBoard]);

  const handleAddInside = useCallback(() => {
    setContextOpen(false);
    if (contextSymbol?.isCategory && contextSymbol.targetBoardId) {
      setAddToBoardId(contextSymbol.targetBoardId);
      setCustomButtonModalOpen(true);
    }
  }, [contextSymbol]);

  const handleDelete = useCallback(async () => {
    if (contextSymbol && confirm(`Remove "${contextSymbol.label}"?`)) {
      await deleteCustomSymbol(contextSymbol.id);
    }
    setContextOpen(false);
    setContextSymbol(null);
  }, [contextSymbol, deleteCustomSymbol]);

  const handleCloseModal = useCallback(() => {
    setCustomButtonModalOpen(false);
    setCustomButtonEditTarget(null);
    setAddToBoardId(null);
  }, []);

  const handleCreateSubBoard = useCallback(async () => {
    const trimmedName = newBoardName.trim();
    if (!trimmedName) return;
    try {
      const newBoardId = await createBoard(trimmedName, newBoardEmoji, currentBoardId);
      setShowCreateBoardModal(false);
      setNewBoardName('');
      setNewBoardEmoji('📁');
      // Toast: "Board created ✓"
      console.log(`Board "${trimmedName}" created with ID: ${newBoardId}`);
    } catch (err) {
      console.error('Error creating board:', err);
      alert('Could not create the board. Try again.');
    }
  }, [newBoardName, newBoardEmoji, currentBoardId, createBoard]);

  if (symbols.length === 0 && !showAddButton && !showQuickAddCard) {
    return (
      <div id="grid-area" className="scroll-thin">
        <div className="empty-state">
          <div className="empty-state-icon">😕</div>
          <p>{t('empty.nothing', 'Nothing here yet!')}</p>
        </div>
      </div>
    );
  }

  const sizeClass = symbolSize !== 'medium' ? ` symbol-size-${symbolSize}` : '';

  return (
    <>
      <div id="grid-area" role="main" aria-label={t('speech.board')} className={`scroll-thin${sizeClass}${reorderMode ? ' reorder-mode' : ''}`}>
        <div id="symbol-grid" ref={grid} className={gridColumns > 0 ? `cols-${gridColumns}` : undefined}>
          {gridSlots(symbols).map((symbol, index) => {
            if (typeof symbol === 'number') {
              return <div key={'gap-' + index} className="grid-cell" aria-hidden="true" style={{ minHeight: Math.max(44, symbol) }} />;
            }
            const isCustom = symbol.id.startsWith('user-');
            const customIdx = isCustom ? customSymbolIdsInOrder.indexOf(symbol.id) : -1;
            const canMoveUp = reorderMode && isCustom && customIdx > 0;
            const canMoveDown = reorderMode && isCustom && customIdx >= 0 && customIdx < customSymbolIdsInOrder.length - 1;
            let onLongPress;
            if (!reorderMode) {
              if (symbol.isCategory || (allowEdit && isCustom && !editMode)) onLongPress = openContextMenu;
              else onLongPress = openButtonEditor;
            }
            return (
              <div
                key={symbol.id}
                data-personal-word={isCustom && !symbol.isCategory ? symbol.id : undefined}
                className={
                  'grid-cell'
                  + (reorderMode ? (isCustom ? ' reorder-target' : ' reorder-locked') : '')
                  + (editMode && !symbol.isCategory ? ' edit-target' : '')
                }
              >
                <SymbolCard
                  symbol={symbol}
                  onTap={reorderMode ? () => {} : handleTap}
                  previewed={previewKey === 'grid:' + symbol.id}
                  longPressMs={allowEdit ? 500 : 2500}
                  onLongPress={onLongPress}
                  onEdit={reorderMode ? undefined : symbol.isCategory ? openContextMenu : openButtonEditor}
                  isParentMode={isParentMode}
                  showEditOverlay={editMode && !symbol.isCategory}
                />
                {reorderMode && isCustom && (
                  <div className="reorder-controls" aria-label="Reorder controls">
                    <button
                      type="button"
                      className="reorder-arrow"
                      disabled={!canMoveUp}
                      aria-label="Move up"
                      onClick={(e) => { e.stopPropagation(); moveCustomItem(symbol.id, -1); }}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="reorder-arrow"
                      disabled={!canMoveDown}
                      aria-label="Move down"
                      onClick={(e) => { e.stopPropagation(); moveCustomItem(symbol.id, 1); }}
                    >
                      ↓
                    </button>
                  </div>
                )}
              </div>
            );
          })}

          {/* Add Symbol card — always visible in edit mode, styled in Parent Mode */}
          {showAddButton && (
            <button
              className={`symbol-card add-word-card${isParentMode ? ' parent-mode-add' : ''}`}
              onClick={() => {
                setAddToBoardId(currentBoardId);
                setCustomButtonModalOpen(true);
              }}
              style={isParentMode ? {
                borderStyle: 'dashed',
                borderColor: '#43A047',
                borderWidth: '2px',
              } : undefined}
            >
              <span className="symbol-emoji">➕</span>
              <span className="symbol-label">
                {isParentMode ? 'ADD SYMBOL' : 'Add Symbol'}
              </span>
            </button>
          )}

          {/* User-facing "+ Add" card — every regular board outside Parent Mode.
              Opens the dedicated CustomButtonModal with emoji search, image
              search, no-image mode, board placement, and live preview. */}
          {showQuickAddCard && (
            <button
              type="button"
              className="symbol-card add-button-card"
              onClick={() => setCustomButtonModalOpen(true)}
              aria-label="Add custom button"
            >
              <span className="add-button-card-plus" aria-hidden="true">+</span>
              <span className="symbol-label add-button-card-label">Add</span>
            </button>
          )}

          {/* "+ Create Board" tile — Home only. Opens CustomBoardModal which
              creates a new sub-board AND its category tile on Home in one
              transaction. */}
          {showCreateBoardCard && (
            <button
              type="button"
              className="symbol-card add-board-card"
              onClick={() => setCustomBoardModalOpen(true)}
              aria-label="Create new board"
            >
              <span className="add-button-card-plus" aria-hidden="true">+</span>
              <span className="symbol-label add-button-card-label">Create Board</span>
            </button>
          )}

          {/* New Board Inside card — Parent Mode only, after Add Symbol */}
          {isParentMode && showAddButton && (
            <button
              className="symbol-card add-word-card"
              onClick={() => setShowCreateBoardModal(true)}
              style={{
                borderStyle: 'dashed',
                borderColor: '#43A047',
                borderWidth: '2px',
              }}
            >
              <span className="symbol-emoji">📁</span>
              <span className="symbol-label">{t('boardModal.newBoardInside', 'NEW BOARD INSIDE')}</span>
            </button>
          )}

          {showAddButton && symbols.length === 0 && (
            <div className="empty-state" style={{ gridColumn: '1 / -1' }}>
              <p>{t('empty.addSymbols', 'Tap ➕ to add symbols to this board!')}</p>
            </div>
          )}

          {/* Phase 2 — friendly empty state on a freshly-created custom board */}
          {!showAddButton && showQuickAddCard && symbols.length === 0 && currentBoardId.startsWith('board-') && (
            <div className="empty-state" style={{ gridColumn: '1 / -1' }}>
              <div className="empty-state-icon">✨</div>
              <p>{t('empty.noButtons', 'No buttons yet! Tap + to add your first button.')}</p>
            </div>
          )}
        </div>
        {/* Reorder toolbar — only available when there is something to reorder
            and the grid is not in parent mode (which has its own tools). */}
        {!isParentMode && hasCustomToReorder && (
          <div className="reorder-toolbar">
            {reorderMode ? (
              <>
                <span className="reorder-toolbar-hint">
                  {isHomeBoard
                    ? 'Tap ↑ ↓ on a custom board tile to move it'
                    : 'Tap ↑ ↓ on a custom button to move it'}
                </span>
                <button
                  type="button"
                  className="reorder-toolbar-btn done"
                  onClick={() => setReorderMode(false)}
                >
                  Done
                </button>
              </>
            ) : (
              <button
                type="button"
                className="reorder-toolbar-btn"
                onClick={() => setReorderMode(true)}
                aria-label="Reorder custom items"
              >
                <span aria-hidden="true">⇅</span> Reorder
              </button>
            )}
          </div>
        )}
      </div>

      <CustomButtonModal
        open={customButtonModalOpen || customButtonEditTarget !== null}
        editTarget={customButtonEditTarget}
        defaultBoardId={addToBoardId ?? undefined}
        onClose={handleCloseModal}
      />

      <CustomBoardModal
        open={customBoardModalOpen}
        onClose={() => setCustomBoardModalOpen(false)}
      />

      <SymbolContextMenu
        open={contextOpen}
        label={contextSymbol?.label || ''}
        isCategory={contextSymbol?.isCategory}
        onEdit={handleEdit}
        onMove={handleMove}
        onAddInside={handleAddInside}
        onDelete={handleDelete}
        onClose={() => { setContextOpen(false); setContextSymbol(null); }}
      />

      <BoardPicker
        open={movePickerOpen}
        title={`Move "${contextSymbol?.label || ''}" to...`}
        currentBoardId={currentBoardId}
        onSelect={handleMoveSelect}
        onClose={() => { setMovePickerOpen(false); setContextSymbol(null); }}
      />

      {/* Create Sub-Board Modal */}
      {showCreateBoardModal && (
        <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowCreateBoardModal(false); }}>
          <div className="modal">
            <h2 className="modal-title">Create a board inside</h2>
            <p style={{ marginBottom: '16px', color: 'var(--text-secondary)', fontSize: '14px' }}>
              {symbols.length > 0 ? symbols[0].label : 'current board'}
            </p>

            <div className="modal-field">
              <label>Board name</label>
              <input
                type="text"
                placeholder="e.g. Breakfast"
                maxLength={30}
                value={newBoardName}
                onChange={(e) => setNewBoardName(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleCreateSubBoard(); }}
                autoFocus
              />
            </div>

            <div className="modal-field">
              <label>Emoji</label>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '100%',
                padding: '12px',
                borderRadius: '12px',
                border: '1px solid var(--border-raised)',
                fontSize: '32px',
                background: 'var(--bg-surface)',
              }}>
                <input
                  type="text"
                  value={newBoardEmoji}
                  onChange={(e) => setNewBoardEmoji(e.target.value.slice(0, 2))}
                  maxLength={2}
                  style={{
                    width: '60px',
                    border: 'none',
                    background: 'transparent',
                    textAlign: 'center',
                    fontSize: '24px',
                    fontFamily: 'system-ui',
                    outline: 'none',
                  }}
                />
              </div>
            </div>

            <div className="modal-actions">
              <button
                className="modal-btn cancel"
                onClick={() => setShowCreateBoardModal(false)}
              >
                Cancel
              </button>
              <button
                className="modal-btn primary"
                onClick={handleCreateSubBoard}
                disabled={!newBoardName.trim()}
              >
                Create Board
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
