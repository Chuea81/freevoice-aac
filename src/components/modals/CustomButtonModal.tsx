import { useTranslation } from 'react-i18next';
import { useSettingsStore } from '../../store/settingsStore';
import { BoardIcon } from '../BoardIcon';
import { modeFor, speechTile } from '../../data/boardSpeech';
import { PilotImage } from '../PilotImage';
import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useModalA11y } from '../../hooks/useModalA11y';
import { useBoardStore } from '../../store/boardStore';
import { useSymbolOverridesStore } from '../../store/symbolOverridesStore';
import { type Board, type Symbol as DbSymbol } from '../../db';
import { ImageSourcePicker, type PickerSelection } from './ImageSourcePicker';
import { VoiceRecorder, type RecordedAudio } from './VoiceRecorder';

type VoiceOption = 'tts' | 'recording';

interface Props {
  open: boolean;
  onClose: () => void;
  // When provided, the modal switches to "edit" mode: prefills every field
  // from the symbol and routes Save through updateCustomButton instead of
  // addSymbolToBoard. The board placement dropdown is still shown so the
  // caregiver can move the button to a different board.
  editTarget?: DbSymbol | null;
  defaultBoardId?: string;
}

const DEFAULT_PICKER: PickerSelection = { mode: 'emoji', emoji: '⭐' };

// Pick the right initial picker tab when prefilling from an existing symbol.
// Symbols/web/upload all leave an `imageUrl` behind, so we can't tell the
// original source from the data alone — default to 'symbols' (which renders
// the picked tile correctly) and let the caregiver swap to a different
// source tab if they want.
function pickerSelectionFromSymbol(s: DbSymbol): PickerSelection {
  if (s.imageUrl) return { mode: 'symbols', emoji: s.emoji, imageUrl: s.imageUrl };
  if (s.emoji)    return { mode: 'emoji',   emoji: s.emoji };
  return { mode: 'none', emoji: '' };
}

export function CustomButtonModal({ open, ...props }: Props) {
  if (!open) return null;
  return <ButtonEditor key={props.editTarget?.id ?? 'create'} {...props} />;
}

// A new editing session starts with the real symbol. Renders for the same
// target (including a delayed board list) must not replace unsaved edits.
function ButtonEditor({ onClose, editTarget, defaultBoardId }: Omit<Props, 'open'>) {
  const { t, i18n } = useTranslation();
  const modes = useSettingsStore(s => s.boardSpeech);
  const ocean = useSettingsStore(s => s.boardTheme === 'ocean');
  const addSymbolToBoard = useBoardStore((s) => s.addSymbolToBoard);
  const updateCustomButton = useBoardStore((s) => s.updateCustomButton);
  const loadSymbols = useBoardStore((s) => s.loadSymbols);
  const getAllBoards = useBoardStore((s) => s.getAllBoards);
  const currentBoardId = useBoardStore((s) => s.currentBoardId);
  const setOverride = useSymbolOverridesStore((s) => s.setOverride);
  const deleteOverride = useSymbolOverridesStore((s) => s.deleteOverride);
  const isEditing = !!editTarget;
  // Built-in symbols are seeded with `default-` ids and edited via the
  // override layer, never in place. Custom symbols carry `user-` ids and
  // are edited directly in db.symbols.
  const isBuiltIn = !!editTarget && editTarget.id.startsWith('default-');

  const [name, setName] = useState(editTarget?.label ?? '');
  const [phrase, setPhrase] = useState(editTarget && editTarget.phrase !== editTarget.label ? editTarget.phrase : '');
  const [picker, setPicker] = useState<PickerSelection>(() =>
    editTarget ? pickerSelectionFromSymbol(editTarget) : DEFAULT_PICKER);
  const [voiceOption, setVoiceOption] = useState<VoiceOption>(editTarget?.audioBlob ? 'recording' : 'tts');
  const [audio, setAudio] = useState<RecordedAudio | null>(() => editTarget?.audioBlob
    ? { audioBlob: editTarget.audioBlob, audioMime: editTarget.audioMime || 'audio/webm' } : null);
  const [boards, setBoards] = useState<Board[]>([]);
  const [targetBoard, setTargetBoard] = useState(editTarget?.boardId || defaultBoardId || currentBoardId || 'home');
  const [saving, setSaving] = useState(false);
  const [verified, setVerified] = useState<RecordedAudio | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const errorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (saveFailed && !saving) {
      errorRef.current?.focus({ preventScroll: true });
      errorRef.current?.closest('.editor-footer')?.scrollIntoView({ block: 'nearest' });
    }
  }, [saveFailed, saving]);
  const pressStart = useRef<EventTarget | null>(null);
  const dialog = useModalA11y(true, () => { if (!saving) onClose(); });

  useEffect(() => {
    getAllBoards().then(setBoards);
  }, [getAllBoards]);

  const previewEmoji = picker.mode === 'emoji' ? picker.emoji : (picker.imageUrl ? (picker.emoji || '') : (picker.mode === 'symbols' ? picker.emoji : ''));
  const previewImageUrl = picker.imageUrl;
  const mode = modeFor(modes, targetBoard);
  // Only preview a pack picture if saving the current edit would retain it.
  const previewPicture = editTarget ? speechTile({
    ...editTarget, boardId: targetBoard, label: name.trim(), phrase: phrase.trim() || name.trim(),
    emoji: previewEmoji, imageUrl: previewImageUrl,
    audioBlob: voiceOption === 'recording' ? audio?.audioBlob : undefined,
  }, i18n.language, modes) : undefined;
  const wordOnly = mode === 'words' && voiceOption === 'tts';
  const short = name.trim() || t('buttonEditor.caption');
  const full = phrase.trim() || short;
  const previewLabel = previewPicture?.label || (mode === 'original' || wordOnly ? short : full);
  const previewSpeech = previewPicture?.phrase || (wordOnly ? short : full);

  // Filter system bar boards out of the placement dropdown — they don't render
  // a regular grid so an Add card can't surface there.
  const placementOptions = useMemo(() => {
    const skip = new Set(['quickfires', 'corewords', 'repairs']);
    const items = boards.filter((b) => !skip.has(b.id));
    const home = items.find((b) => b.id === 'home');
    const rest = items.filter((b) => b.id !== 'home');
    return home ? [home, ...rest] : items;
  }, [boards]);

  const canSave = name.trim().length > 0 && !saving &&
    (voiceOption === 'tts' || (audio !== null && verified === audio));

  const handleSave = useCallback(async () => {
    if (!canSave) return;
    setSaveFailed(false);
    setSaving(true);
    try {
      const trimmedName = name.trim();
      const finalEmoji = picker.mode === 'none' ? '' : picker.emoji;
      const finalImageUrl = picker.imageUrl;
      const finalPhrase = phrase.trim() || trimmedName;
      // Audio is only stored when the user explicitly chose "Use Custom
      // Recording" AND actually provided one. If they switched back to TTS,
      // pass undefined so any existing recording is cleared on update.
      const finalAudio = voiceOption === 'recording' ? audio : null;
      if (editTarget) {
        if (isBuiltIn) {
          // Built-in: write to the override layer instead of mutating the
          // seeded symbol. Setting fields to undefined here clears them on
          // the override row so the original seeded value shows through.
          await setOverride(editTarget.id, {
            emoji: finalEmoji,
            label: trimmedName,
            phrase: finalPhrase,
            imageUrl: finalImageUrl,
            audioBlob: finalAudio ? finalAudio.audioBlob : undefined,
            audioMime: finalAudio ? finalAudio.audioMime : undefined,
          });
          // Reload current board so the override is visible right away.
          await loadSymbols(currentBoardId);
        } else {
          await updateCustomButton(editTarget.id, {
            emoji: finalEmoji,
            label: trimmedName,
            phrase: finalPhrase,
            imageUrl: finalImageUrl,
            boardId: targetBoard,
            audioBlob: finalAudio ? finalAudio.audioBlob : undefined,
            audioMime: finalAudio ? finalAudio.audioMime : undefined,
          });
        }
      } else {
        await addSymbolToBoard(
          targetBoard,
          finalEmoji,
          trimmedName,
          finalPhrase,
          finalImageUrl,
          undefined,
          finalAudio ? finalAudio.audioBlob : undefined,
          finalAudio ? finalAudio.audioMime : undefined,
        );
      }
      onClose();
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  }, [canSave, name, phrase, picker, targetBoard, voiceOption, audio, addSymbolToBoard, updateCustomButton, isBuiltIn, setOverride, loadSymbols, currentBoardId, editTarget, onClose]);

  const handleResetToDefault = useCallback(async () => {
    if (!editTarget || !isBuiltIn) return;
    if (!confirm(t('buttonEditor.resetConfirm'))) return;
    setSaveFailed(false);
    setSaving(true);
    try {
      await deleteOverride(editTarget.id);
      await loadSymbols(currentBoardId);
      onClose();
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  }, [t, editTarget, isBuiltIn, deleteOverride, loadSymbols, currentBoardId, onClose]);

  const handleEnter = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSave();
  }, [handleSave]);

  return (
    <div className="modal-overlay"
      // A touch can synthesize mouse events over the newly mounted dialog.
      // Only pointer gestures begun here may move focus or activate its controls.
      onPointerDownCapture={e => { pressStart.current = e.button === 0 ? e.target : null; }}
      onPointerCancel={() => { pressStart.current = null; }}
      onMouseDownCapture={e => { if (!pressStart.current) e.preventDefault(); }}
      onClickCapture={e => {
        const start = pressStart.current;
        pressStart.current = null;
        if (e.detail > 0 && !start) {
          e.preventDefault();
          e.stopPropagation();
        } else if (!saving && start === e.currentTarget && e.target === e.currentTarget) {
          onClose();
        }
      }}>
      <div className="modal custom-button-modal" ref={dialog} role="dialog" aria-modal="true" aria-labelledby="cbm-title" tabIndex={-1}>
        <h2 className="modal-title" id="cbm-title">
          {ocean ? <BoardIcon name="edit" /> : isEditing ? '✏️ ' : '✨ '}
          {t(isBuiltIn ? 'buttonEditor.editDefault' : isEditing ? 'buttonEditor.edit' : 'buttonEditor.create')}
        </h2>

        {/* ── Live preview ── */}
        <div className="cbm-preview-row">
          <div className="cbm-preview-card" aria-hidden="true">
            <div className="cbm-preview-art" data-picture-id={previewPicture?.pictureId}>
              <PilotImage picture={previewPicture?.pilot} pictureId={previewPicture?.pictureId} className="cbm-preview-img">
                {previewImageUrl ? (
                  <img src={previewImageUrl} alt="" className="cbm-preview-img" />
                ) : previewEmoji ? (
                  <span className="cbm-preview-emoji">{previewEmoji}</span>
                ) : (
                  <span className="cbm-preview-text-only">Aa</span>
                )}
              </PilotImage>
            </div>
            <div className="cbm-preview-label">{previewLabel}</div>
            {!isBuiltIn && <span className="cbm-preview-badge">★</span>}
          </div>
          <div className="cbm-preview-hint">
            <strong>{t('buttonEditor.preview')}</strong>
            <div className="cbm-preview-speech">
              {ocean && <BoardIcon name={voiceOption === 'recording' ? 'mic' : 'speak'} />}
              <bdi>{voiceOption === 'recording' ? t('buttonEditor.clip') : previewSpeech}</bdi>
            </div>
          </div>
        </div>

        {/* ── Name & Phrase ── */}
        <div className="modal-field">
          <label htmlFor="cbm-name">{t('buttonEditor.name')}</label>
          <input
            id="cbm-name"
            type="text"
            placeholder={t(mode === 'original' || wordOnly ? 'buttonEditor.nameHint' : 'buttonEditor.caption')}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={handleEnter}
            maxLength={28}
          />
        </div>

        <div className="modal-field">
          <label htmlFor="cbm-phrase">{t('buttonEditor.phrase')}</label>
          <input
            id="cbm-phrase"
            type="text"
            placeholder={t(wordOnly ? 'boardSpeech.phrases' : 'buttonEditor.phraseHint')}
            value={phrase}
            onChange={(e) => setPhrase(e.target.value)}
            onKeyDown={handleEnter}
            maxLength={120}
          />
          <span className="cbm-field-hint">{t('buttonEditor.fallback')}</span>
        </div>

        {/* ── Voice option ── */}
        <div className="modal-field">
          <label>{t('buttonEditor.voice')}</label>
          <div className="cbm-voice-options" role="radiogroup" aria-label={t('buttonEditor.voice')}>
            <button
              type="button"
              role="radio"
              aria-checked={voiceOption === 'tts'}
              className={`cbm-voice-option${voiceOption === 'tts' ? ' active' : ''}`}
              onClick={() => setVoiceOption('tts')}
            >
              <span className="cbm-voice-option-icon" aria-hidden="true">{ocean ? <BoardIcon name="speak" /> : '🔊'}</span>
              <span>
                <strong>{t('buttonEditor.tts')}</strong>
                <small>{mode === 'words' ? t('speech.say', { phrase: short }) : t('buttonEditor.ttsHint')}</small>
              </span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={voiceOption === 'recording'}
              className={`cbm-voice-option${voiceOption === 'recording' ? ' active' : ''}`}
              onClick={() => setVoiceOption('recording')}
            >
              <span className="cbm-voice-option-icon" aria-hidden="true">{ocean ? <BoardIcon name="mic" /> : '🎤'}</span>
              <span>
                <strong>{t('buttonEditor.record')}</strong>
                <small>{t('buttonEditor.recordHint')}</small>
              </span>
            </button>
          </div>
          {voiceOption === 'recording' && (
            <VoiceRecorder value={audio} onChange={setAudio} onVerified={setVerified} />
          )}
        </div>

        {/* ── Image source picker (Emoji · Symbols · Web · Upload · None) ── */}
        <div className="modal-field">
          <label>{t('buttonEditor.image')}</label>
          <ImageSourcePicker value={picker} onChange={setPicker} defaultEmojiCategory="people" />
        </div>

        {/* ── Board placement (custom only — built-in symbols stay on their
              original board so the structural data stays consistent) ── */}
        {!isBuiltIn && (
          <div className="modal-field">
            <label htmlFor="cbm-board">{t('buttonEditor.place')}</label>
            <select
              id="cbm-board"
              value={targetBoard}
              onChange={(e) => setTargetBoard(e.target.value)}
              className="cbm-board-select"
            >
              {placementOptions.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.id === 'home' ? '🏠 ' + t('buttonEditor.home') : `${b.emoji} ${b.name}`}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* ── Reset to Default — built-in only ── */}
        {isBuiltIn && (
          <div className="cbm-reset-row">
            <button
              type="button"
              className="cbm-reset-btn"
              onClick={handleResetToDefault}
              disabled={saving}
            >
              ↺ {t('buttonEditor.reset')}
            </button>
            <span className="cbm-field-hint">{t('buttonEditor.resetHint')}</span>
          </div>
        )}

        {/* ── Actions ── */}
        <div className="editor-footer">
          {!saving && !canSave && <p role="status">{t(!name.trim() ? 'buttonEditor.needName' : 'buttonEditor.needClip')}</p>}
          {saveFailed && <p role="alert" ref={errorRef} tabIndex={-1}>{t('buttonEditor.saveFailed')}</p>}
          <div className="modal-actions">
            <button className="modal-btn cancel" onClick={onClose} disabled={saving}>{t('common.cancel')}</button>
            <button className="modal-btn primary" onClick={handleSave} disabled={!canSave}>
              {t(saving ? 'buttonEditor.saving' : isEditing ? 'buttonEditor.update' : 'buttonEditor.save')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
