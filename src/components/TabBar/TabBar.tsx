import { useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useBoardStore } from '../../store/boardStore';
import { useModalA11y } from '../../hooks/useModalA11y';
import { useTouchDelay } from '../../hooks/useTouchDelay';

interface TabButtonProps {
  label: string;
  emoji: string;
  active?: boolean;
  ariaSelected?: boolean;
  ariaLabel?: string;
  onActivate: () => void;
}

function TabButton({ label, emoji, active, ariaSelected, ariaLabel, onActivate }: TabButtonProps) {
  const delayProps = useTouchDelay(onActivate);
  return (
    <button
      role="tab"
      tabIndex={active || ariaLabel ? 0 : -1}
      aria-selected={ariaSelected}
      aria-label={ariaLabel}
      className={`tab-btn${active ? ' active' : ''}`}
      {...delayProps}
      style={{ minWidth: 48, flex: '1 0 auto' }}
    >
      <span className="tab-icon" aria-hidden="true">{emoji}</span>
      {label}
    </button>
  );
}

const TABS = [
  { id: 'home', label: 'HOME', emoji: '🏠' },
  { id: 'feelings', label: 'FEELINGS', emoji: '😊' },
  { id: 'food', label: 'FOOD', emoji: '🍎' },
  { id: 'activities', label: 'PLAY', emoji: '⚽' },
  { id: 'social', label: 'SOCIAL', emoji: '💬' },
  { id: 'body', label: 'BODY', emoji: '👋' },
  { id: 'school', label: 'SCHOOL', emoji: '🏫' },
  { id: 'places', label: 'PLACES', emoji: '📍' },
  { id: 'routines', label: 'ROUTINES', emoji: '📅' },
  { id: 'custom', label: 'MY WORDS', emoji: '⭐' },
];

interface Props {
  isParentMode?: boolean;
}

export function TabBar({ isParentMode }: Props) {
  const activeTab = useBoardStore((s) => s.activeTab);
  const setActiveTab = useBoardStore((s) => s.setActiveTab);
  const createBoard = useBoardStore((s) => s.createBoard);
  const { t } = useTranslation();

  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const dialog = useModalA11y(showCreateDialog, () => setShowCreateDialog(false));
  const [newBoardName, setNewBoardName] = useState('');
  const [newBoardEmoji, setNewBoardEmoji] = useState('🆕');

  const handleCreateTopLevelBoard = useCallback(async () => {
    const trimmedName = newBoardName.trim();
    if (!trimmedName) return;
    try {
      const newBoardId = await createBoard(trimmedName, newBoardEmoji, null);
      setShowCreateDialog(false);
      setNewBoardName('');
      setNewBoardEmoji('🆕');
      await setActiveTab('home');
      const link = useBoardStore.getState().symbols.find(s => s.targetBoardId === newBoardId);
      if (link) useBoardStore.getState().navigateToBoard(newBoardId, link);
    } catch (err) {
      console.error('Error creating board:', err);
      alert('Could not create the board. Try again.');
    }
  }, [newBoardName, newBoardEmoji, createBoard, setActiveTab]);

  return (
    <>
      <nav id="tab-bar" role="tablist" aria-label={t('speech.tabs')}
        style={{ overflowX: 'auto', scrollbarWidth: 'none' }}
        onKeyDown={event => {
          const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
          const index = tabs.indexOf(event.target as HTMLButtonElement);
          const direction = document.dir === 'rtl' ? -1 : 1;
          let next;
          if (event.key === 'Home') next = 0;
          else if (event.key === 'End') next = tabs.length - 1;
          else if (event.key === 'ArrowRight') next = index + direction;
          else if (event.key === 'ArrowLeft') next = index - direction;
          else return;
          event.preventDefault();
          tabs[(next + tabs.length) % tabs.length]?.focus();
        }}>
        {TABS.map((tab) => (
          <TabButton
            key={tab.id}
            label={t(`nav.${tab.id}`, tab.label)}
            emoji={tab.emoji}
            active={activeTab === tab.id}
            ariaSelected={activeTab === tab.id}
            onActivate={() => setActiveTab(tab.id)}
          />
        ))}

        {/* Create Board tab — Parent Mode only */}
        {isParentMode && (
          <TabButton
            label={t('boardModal.newBoard', 'New Board')}
            emoji="➕"
            ariaLabel="Create a new board"
            onActivate={() => setShowCreateDialog(true)}
          />
        )}
      </nav>

      {/* Create Top-Level Board Modal */}
      {showCreateDialog && (
        <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowCreateDialog(false); }}>
          <div className="modal" ref={dialog} role="dialog" aria-modal="true" aria-labelledby="new-board-title" tabIndex={-1}>
            <h2 id="new-board-title" className="modal-title">{t('boardModal.createTitle', 'Create a new board')}</h2>

            <div className="modal-field">
              <label htmlFor="new-board-name">{t('settings.boardName', 'Board name')}</label>
              <input id="new-board-name"
                type="text"
                placeholder={t('boardModal.namePlaceholder', 'e.g. Favorites')}
                maxLength={30}
                value={newBoardName}
                onChange={(e) => setNewBoardName(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleCreateTopLevelBoard(); }}
              />
            </div>

            <div className="modal-field">
              <label htmlFor="new-board-emoji">{t('settings.emoji', 'Emoji')}</label>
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
                  id="new-board-emoji"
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
                onClick={() => setShowCreateDialog(false)}
              >
                {t('common.cancel', 'Cancel')}
              </button>
              <button
                className="modal-btn primary"
                onClick={handleCreateTopLevelBoard}
                disabled={!newBoardName.trim()}
              >
                {t('boardModal.create', 'Create Board')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
