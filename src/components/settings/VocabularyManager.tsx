import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Board, Symbol as DbSymbol } from '../../db';
import { boardLabel, displaySymbol } from '../../data/boardVocabulary';
import { useBoardStore } from '../../store/boardStore';
import { applyOverride } from '../../store/symbolOverridesStore';
import { BoardPicker } from '../modals/BoardPicker';
import { CustomButtonModal } from '../modals/CustomButtonModal';

interface Props {
  boards: Board[];
  symbols: DbSymbol[];
}

export function VocabularyManager({ boards, symbols }: Props) {
  const { i18n } = useTranslation();
  const [board, setBoard] = useState('home');
  const [move, setMove] = useState<DbSymbol | null>(null);
  const [addInside, setAddInside] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const restoreBoard = useBoardStore(s => s.restoreBoard);
  const toggleHidden = useBoardStore(s => s.toggleSymbolHidden);
  const moveWord = useBoardStore(s => s.moveSymbolToBoard);

  const names = new Map(boards.map(b => [b.id, boardLabel(b.id, b.name, i18n.language)]));
  const linked = new Set(symbols.filter(s => s.isCategory).map(s => s.targetBoardId));
  const unlinked = boards.filter(b => b.id.startsWith('board-') && !linked.has(b.id));
  const hidden = symbols.filter(s => s.hidden && !s.isCategory);
  const selected = board === 'hidden' || names.has(board) ? board : 'home';
  const rows = selected === 'hidden' ? hidden : symbols.filter(s => s.boardId === selected).sort((a, b) => a.order - b.order);

  async function change(action: () => Promise<void>, feedback: string) {
    setBusy(true);
    setMessage('');
    try {
      await action();
      setMessage(feedback);
    } catch {
      setMessage('Could not save this change. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="vocabulary-manager">
      {unlinked.length > 0 && (
        <>
          <h3>Boards without a link</h3>
          <p className="settings-hint">Add a link at the end of Home. The words and recordings stay on their board.</p>
          {unlinked.map(b => (
            <div key={b.id} className="vocab-row">
              <strong>{b.name}</strong>
              <button disabled={busy} aria-label={'Add to Home · ' + b.name}
                onClick={() => change(() => restoreBoard(b.id), b.name + ' added to Home.')}>Add to Home</button>
            </div>
          ))}
        </>
      )}
      <details>
        <summary>Manage words · {hidden.length} hidden</summary>
        <label htmlFor="vocab-board">Choose a board or see all hidden words</label>
        <select id="vocab-board" className="cbm-board-select" value={selected}
          onChange={e => { setBoard(e.target.value); setMessage(''); }}>
          <option value="hidden">Hidden words ({hidden.length})</option>
          {boards.map(b => <option key={b.id} value={b.id}>{names.get(b.id)}</option>)}
        </select>
        <div className="vocab-list scroll-thin">
          {rows.length === 0 && <p className="settings-hint">No words here.</p>}
          {rows.map(raw => {
            const word = displaySymbol(applyOverride(raw), i18n.language);
            const action = word.hidden ? 'Show' : 'Hide';
            const context = word.label + ' · ' + names.get(word.boardId);
            return (
              <div key={word.id} className="vocab-row">
                <strong>{word.label}{selected === 'hidden' && <small>{names.get(word.boardId)}</small>}</strong>
                {word.isCategory ? (
                  <button disabled={!word.targetBoardId} aria-label={'Add inside ' + word.label}
                    onClick={() => setAddInside(word.targetBoardId)}>Add inside</button>
                ) : (
                  <>
                    {word.id.startsWith('user-') && (
                      <button disabled={busy} aria-label={'Move ' + context} onClick={() => setMove(raw)}>Move</button>
                    )}
                    <button disabled={busy} aria-label={action + ' ' + context}
                      onClick={() => change(() => toggleHidden(word.id), word.label + (word.hidden ? ' shown.' : ' hidden.'))}>
                      {action}
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </details>
      <div role="status">{message}</div>
      <BoardPicker open={!!move} title={'Move “' + move?.label + '” to'} currentBoardId={move?.boardId ?? ''}
        onClose={() => setMove(null)} onSelect={target => {
          if (!move) return;
          setMove(null);
          void change(() => moveWord(move.id, target), move.label + ' moved to ' + names.get(target) + '.');
        }} />
      <CustomButtonModal open={!!addInside} defaultBoardId={addInside} onClose={() => setAddInside(undefined)} />
    </div>
  );
}
