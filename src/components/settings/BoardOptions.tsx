import { useEffect, useState } from 'react';
import { liveQuery } from 'dexie';
import { useTranslation } from 'react-i18next';
import { db, type Board } from '../../db';
import { modeFor, speechModes } from '../../data/boardSpeech';
import { boardLabel } from '../../data/boardVocabulary';
import { palettes, useSettingsStore } from '../../store/settingsStore';

function useSaveChoice() {
  const [status, setStatus] = useState<'busy' | 'failed' | 'idle'>('idle');
  async function save(write: () => Promise<void>) {
    if (status === 'busy') return;
    setStatus('busy');
    try {
      await write();
      setStatus('idle');
    } catch {
      setStatus('failed');
    }
  }
  return { save, busy: status === 'busy', failed: status === 'failed' };
}

export function BoardSpeechSetting() {
  const { t, i18n } = useTranslation();
  const autoSpeak = useSettingsStore(s => s.autoSpeak);
  const modes = useSettingsStore(s => s.boardSpeech);
  const setMode = useSettingsStore(s => s.setSpeechMode);
  const [boards, setBoards] = useState<Board[]>([]);
  const [selected, select] = useState('');
  const { save, busy, failed } = useSaveChoice();
  useEffect(() => {
    const query = liveQuery(() => db.boards.orderBy('order').toArray()).subscribe(setBoards);
    return () => query.unsubscribe();
  }, []);
  const target = boards.some(board => board.id === selected) ? selected : '';
  const inherited = modeFor(modes, '');
  const current = target ? modes.get(target) : inherited;
  const labels = boards.filter(board => board.id !== 'quickfires').map(board => ({
    ...board, name: boardLabel(board.id, board.name, i18n.language),
  })).sort((a, b) => a.name.localeCompare(b.name, i18n.language));

  return (
    <div className="board-options">
      <h3 id="speech-mode-title">{t('boardSpeech.title')}</h3>
      <label htmlFor="speech-board">{t('boardSpeech.scope')}</label>
      <select id="speech-board" value={target} disabled={busy} onChange={event => select(event.target.value)}>
        <option value="">{t('boardSpeech.default')}</option>
        {labels.map(board => (
          <option key={board.id} value={board.id}>{board.emoji} {board.name}
            {modes.has(board.id) ? ' · ' + t('boardSpeech.' + modes.get(board.id)) : ''}
          </option>
        ))}
      </select>
      <div className="speech-mode-options" role="group" aria-labelledby="speech-mode-title" aria-busy={busy}>
        {target && (
          <button type="button" aria-pressed={!current} aria-disabled={busy} className="mode-inherit"
            onClick={() => save(() => setMode(target))}>
            {t('boardSpeech.inherit', { mode: t('boardSpeech.' + inherited) })}
          </button>
        )}
        {speechModes.map(mode => (
          <button key={mode} type="button" data-mode={mode} aria-pressed={current === mode} aria-disabled={busy}
            onClick={() => save(() => setMode(target, mode))}>
            <strong>{t('boardSpeech.' + mode)}</strong>
            <span>{t('boardSpeech.' + mode + 'Hint')}</span>
          </button>
        ))}
      </div>
      {failed && <p role="alert">{t('boardSpeech.error')}</p>}
      <p>{t('boardSpeech.note')}</p>
      {!autoSpeak && <p>{t('boardSpeech.silent')}</p>}
    </div>
  );
}

export function PaletteSetting() {
  const { t } = useTranslation();
  const palette = useSettingsStore(s => s.palette);
  const setPalette = useSettingsStore(s => s.setPalette);
  const contrast = useSettingsStore(s => s.cardStyle === 'high-contrast');
  const { save, busy, failed } = useSaveChoice();
  return (
    <div className="board-options">
      <h3 id="palette-title">{t('palette.title')}</h3>
      <p id="palette-description">{t(contrast ? 'palette.contrast' : 'palette.hint')}</p>
      <div className="palette-options" role="group" aria-labelledby="palette-title" aria-describedby="palette-description" aria-busy={busy}>
        {palettes.map(value => (
          <button type="button" key={value} data-sample={value} aria-pressed={palette === value}
            aria-disabled={busy} onClick={() => save(() => setPalette(value))}>
            <span className="palette-sample" aria-hidden="true"><i /><i /><i /><i /></span>
            {t('palette.' + value)}
          </button>
        ))}
      </div>
      {failed && <p role="alert">{t('boardSpeech.error')}</p>}
    </div>
  );
}
