import { useState, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { defaultBoardTheme, useSettingsStore, type LabelPosition, type ColorScheme, type SkinTone } from '../store/settingsStore';
import { useParentStore } from '../store/parentStore';
import { useBoardStore } from '../store/boardStore';
import { useFirstThenStore } from '../store/firstThenStore';
import { useCharacterStore } from '../store/characterStore';
import { useEditModeStore } from '../store/editModeStore';
import { VoiceSelector } from '../components/VoiceSelector/VoiceSelector';
import { CharacterPicker } from '../components/CharacterPicker/CharacterPicker';
import { Avatar } from '../components/Avatar/Avatar';
import { CustomContentManager } from '../components/settings/CustomContentManager';
import { About } from './About';
import { db } from '../db';
import { SettingsJump, SettingsRail } from '../components/settings/SettingsNavigation';
import { BoardSpeechSetting, PaletteSetting } from '../components/settings/BoardOptions';
import { BoardThemeSetting } from '../components/settings/BoardThemeSetting';
import { PicturePackSetting } from '../components/settings/PicturePackSetting';
import { ReplaceProfile } from '../components/settings/ReplaceProfile';
import { BoardLinkDialog } from '../components/modals/BoardLinkDialog';
import { exportProfile, mergeImport, prepareBoardShare, type BoardLink } from '../utils/backup';
import { SUPPORTED_LANGUAGES, LANGUAGE_NAMES, LANGUAGE_FLAGS, SPRINT_2_LANGUAGES } from '../i18n/index';
import { TOUCH_DELAY_STEPS, formatTouchDelay } from '../hooks/useTouchDelay';

const SKIN_TONES: { value: SkinTone; label: string; swatch: string }[] = [
  { value: 'default', label: 'Default', swatch: '👋' },
  { value: 'light', label: 'Light', swatch: '👋🏻' },
  { value: 'medium-light', label: 'Med-Light', swatch: '👋🏼' },
  { value: 'medium', label: 'Medium', swatch: '👋🏽' },
  { value: 'medium-dark', label: 'Med-Dark', swatch: '👋🏾' },
  { value: 'dark', label: 'Dark', swatch: '👋🏿' },
];

export function Settings({ onBack, onOpenProfile }: { onBack: () => void; onOpenProfile: () => void }) {
  const { t, i18n } = useTranslation();
  const [showAbout, setShowAbout] = useState(false);
  const settings = useSettingsStore();
  const parentStore = useParentStore();
  const boardStore = useBoardStore();
  const firstThenMode = useFirstThenStore((s) => s.mode);
  const setFirstThenMode = useFirstThenStore((s) => s.setMode);
  const editModeActive = useEditModeStore((s) => s.active);
  const setEditModeActive = useEditModeStore((s) => s.setActive);
  const selectedCharacterId = useCharacterStore((s) => s.selectedCharacterId);
  const characters = useCharacterStore((s) => s.characters);
  const selectedCharacter = characters.find((c) => c.id === selectedCharacterId) ?? null;
  const avatarButton = useRef<HTMLButtonElement>(null);
  const [showCharacterPicker, setShowCharacterPicker] = useState(false);

  // PIN Lock toggle: OFF → ON opens the 'set' flow (create + confirm); ON →
  // OFF opens the 'remove' flow which requires the current PIN before
  // clearing. The toggle is only considered "ON" when a PIN has been saved
  // AND enabled, so the UI reflects the real gate state.
  const handleTogglePinLock = useCallback(() => {
    if (parentStore.pinEnabled) {
      parentStore.openPinModal('remove');
    } else {
      parentStore.openPinModal('set');
    }
  }, [parentStore]);

  // Pronunciation editor state
  const [pronWord, setPronWord] = useState('');
  const [pronPhonetic, setPronPhonetic] = useState('');

  // Create board state
  const [newBoardName, setNewBoardName] = useState('');
  const [newBoardEmoji, setNewBoardEmoji] = useState('📁');

  const handleExport = useCallback(async () => {
    try {
      await exportProfile();
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Could not export this profile.');
    }
  }, []);

  const handleImportMerge = useCallback(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const result = await mergeImport(file);
      if (result.success) {
        alert([`Merged ${result.count} symbols into your boards.`, result.warning].filter(Boolean).join('\n'));
        window.location.reload();
      } else {
        alert(result.error || 'Merge failed.');
      }
    };
    input.click();
  }, []);

  const [share, setShare] = useState<BoardLink | null>(null);
  const handleShareBoard = useCallback(async () => {
    try {
      const preview = await prepareBoardShare(boardStore.currentBoardId);
      if (preview) setShare(preview);
      else alert(t('boardLink.shareFailed'));
    } catch {
      alert(t('boardLink.shareFailed'));
    }
  }, [boardStore.currentBoardId, t]);

  const handleCreateBoard = useCallback(async () => {
    if (!newBoardName.trim()) return;
    try {
      await boardStore.createBoard(newBoardName.trim(), newBoardEmoji, null);
    } catch {
      alert('Could not create the board. Try again.');
      return;
    }
    setNewBoardName('');
    alert(`Board "${newBoardName.trim()}" created!`);
  }, [newBoardName, newBoardEmoji, boardStore]);

  const handleSortCurrentBoard = useCallback(async () => {
    try {
      await boardStore.sortBoardAlphabetically(boardStore.currentBoardId, i18n.language);
      alert(t('boardLink.sortSuccess'));
    } catch {
      alert(t('boardLink.sortFailed'));
    }
  }, [boardStore, i18n.language, t]);

  const handleAddPronunciation = useCallback(async () => {
    if (!pronWord.trim() || !pronPhonetic.trim()) return;
    await boardStore.setPronunciation(pronWord.trim(), pronPhonetic.trim());
    setPronWord('');
    setPronPhonetic('');
  }, [pronWord, pronPhonetic, boardStore]);

  // The actual destructive work. Only reached after authorization
  // (handleFactoryReset below): a parent PIN when one is set, or an explicit
  // double-confirm when no PIN exists.
  const doFactoryReset = useCallback(async () => {
    try {
      // Clear all databases
      await db.boards.clear();
      await db.symbols.clear();
      await db.settings.clear();
      await db.symbolCache.clear();

      // Reset all stores to defaults
      useSettingsStore.setState({
        boardSpeech: new Map(), palette: 'standard',
        gridColumns: 0,
        symbolSize: 'medium',
        cardStyle: 'colors',
        autoSpeak: true,
        labelPosition: 'below',
        colorScheme: 'default',
        skinTone: 'default',
        auditoryTouch: false,
        dwellTime: 0,
        touchDelay: 0,
        showFastPhrases: true,
        showCoreWords: true,
        fixedWords: false,
        healthPictures: false,
        boardTheme: defaultBoardTheme, showOceanNotice: false, themeSaving: false, themeError: false,
        pilotEnabled: false, pilotBusy: false, pilotError: false,
        onboardingDone: false,
        androidInstallDismissed: false,
      });

      // Delete AI voice model
      try {
        const cacheNames = await caches.keys();
        const tfCacheName = cacheNames.find(n => n.includes('transformers'));
        if (tfCacheName) {
          const cache = await caches.open(tfCacheName);
          const keys = await cache.keys();
          const kokoroKeys = keys.filter(req => req.url.includes('Kokoro'));
          for (const req of kokoroKeys) {
            await cache.delete(req);
          }
        }
      } catch {
        // Non-fatal if cache deletion fails
      }

      // Clear IndexedDB model cache
      try {
        const idbNames = await indexedDB.databases?.() || [];
        for (const idbDb of idbNames) {
          if (!idbDb.name) continue;
          const req = indexedDB.deleteDatabase(idbDb.name);
          await new Promise((resolve, reject) => {
            req.onsuccess = () => resolve(null);
            req.onerror = () => reject(req.error);
          });
        }
      } catch {
        // Non-fatal if IDB deletion fails
      }

      // Clear localStorage except language preference
      const savedLanguage = localStorage.getItem('fv_language');
      localStorage.clear();
      if (savedLanguage) {
        localStorage.setItem('fv_language', savedLanguage);
      }

      // Reload the app (default data will load from symbols.json)
      window.location.reload();
    } catch (err) {
      console.error('Factory reset error:', err);
      alert('An error occurred during factory reset. Please try again.');
    }
  }, []);

  // Authorize the reset before running it. With a parent PIN set, require the
  // PIN — this protects against a child wandering into Settings (which is open
  // by default) and wiping every board the family built. Without a PIN, fall
  // back to an explicit double-confirmation.
  const handleFactoryReset = useCallback(() => {
    if (parentStore.pinSet) {
      parentStore.requirePin(() => { void doFactoryReset(); });
      return;
    }
    if (!confirm('⚠️ Factory Reset will permanently delete ALL boards, symbols, settings, and the AI voice model.\n\nThis CANNOT be undone.\n\nTip: set a Parent PIN (below) to lock this. Continue?')) {
      return;
    }
    if (!confirm('Are you absolutely sure? This will delete everything.')) {
      return;
    }
    void doFactoryReset();
  }, [parentStore, doFactoryReset]);

  return (
    <div className="settings-page">
      <div className="settings-header">
        <button className="settings-back-btn" onClick={onBack}>{t('settings.back', '← Back')}</button>
        <h1 className="settings-title">{t('settings.title', 'Settings')}</h1>
        {settings.boardTheme === 'ocean' && <SettingsJump />}
        {parentStore.pinEnabled ? (
          <button className="settings-lock-btn" onClick={() => parentStore.lock()}>{t('settings.lock', '🔒 Lock')}</button>
        ) : (
          <div />
        )}
      </div>

      {settings.boardTheme === 'ocean' && <SettingsRail />}
      <div className="settings-scroll">

        {/* ── VOICE (3-tier system) ── */}
        <VoiceSelector />

        {/* ── YOUR CHARACTER ── */}
        <section className="settings-section">
          <h2 id="section-yourCharacter" tabIndex={-1} className="settings-section-title">{t('settings.yourCharacter', 'Your Character')}</h2>
          <button className="settings-action-btn profile-entry" onClick={onOpenProfile}>{t('profile.title')}</button>
          <div className="settings-avatar-display">
            {selectedCharacterId ? (
              <>
                <div className="settings-avatar-frame">
                  <Avatar
                    characterId={selectedCharacterId}
                    size={80}
                    aria-label={selectedCharacter?.name ?? t('profile.avatar')}
                  />
                </div>
                <div className="settings-avatar-name">{selectedCharacter?.name ?? t('profile.avatar')}</div>
              </>
            ) : (
              <p className="settings-hint" style={{ margin: 0 }}>{t('settings.noAvatar')}</p>
            )}
            <button
              type="button"
              className="settings-avatar-change-btn"
              ref={avatarButton}
              onClick={() => setShowCharacterPicker((v) => !v)}
              aria-expanded={showCharacterPicker}
            >
              {showCharacterPicker ? t('settings.done', 'Done') : t('settings.changeAvatar', 'Change Avatar')}
            </button>
          </div>
          {showCharacterPicker && (
            <div className="settings-avatar-picker">
              <CharacterPicker onSaved={() => { setShowCharacterPicker(false); avatarButton.current?.focus(); }} showSkipOption />
            </div>
          )}
          <button className="settings-action-btn" onClick={() => {
            settings.setOnboardingDone(false);
            onBack();
          }}>
            {t('onboarding.setup')}
          </button>
        </section>

        {/* ── BOARD EDITING — toggle Edit Mode for tap-to-edit ── */}
        <section className="settings-section">
          <h2 id="section-boardEditing" tabIndex={-1} className="settings-section-title">{t('settings.boardEditing', 'Board Editing')}</h2>
          <div className="settings-row">
            <label id="label-editMode" htmlFor="control-editMode">{t('settings.editMode', 'Edit Mode')}</label>
            <button id="control-editMode" aria-labelledby="label-editMode"
              className={`settings-toggle${editModeActive ? ' on' : ''}`}
              onClick={() => setEditModeActive(!editModeActive)}
              aria-pressed={editModeActive}
            >
              {editModeActive ? t('settings.on', 'ON') : t('settings.off2', 'OFF')}
            </button>
          </div>
          <p className="settings-hint">
            {t('settings.editModeHint', 'When on, tapping any button (built-in or custom) opens its edit form instead of speaking. A banner stays at the top with a Done Editing button. Long-press (2.5 seconds) any button to edit it without turning Edit Mode on.')}
          </p>
        </section>

        {/* ── MY CUSTOM CONTENT (Phase 3) ── */}
        <CustomContentManager />

        {/* ── AUTO-SPEAK ── */}
        <section className="settings-section">
          <h2 id="section-behavior" tabIndex={-1} className="settings-section-title">{t('settings.behavior', 'Behavior')}</h2>
          <div className="settings-row">
            <label id="label-autoSpeak" htmlFor="control-autoSpeak">{t('settings.autoSpeak', 'Auto-speak on tap')}</label>
            <button id="control-autoSpeak" aria-labelledby="label-autoSpeak" aria-pressed={settings.autoSpeak} className={`settings-toggle${settings.autoSpeak ? ' on' : ''}`} onClick={() => settings.setAutoSpeak(!settings.autoSpeak)}>
              {settings.autoSpeak ? t('settings.on', 'ON') : t('settings.off2', 'OFF')}
            </button>
          </div>
          <BoardSpeechSetting />
          <ConversationStart />
        </section>

        {/* ── COMMUNICATION MODE ── */}
        <section className="settings-section">
          <h2 className="settings-section-title">{t('settings.communicationMode', 'Communication Mode')}</h2>
          <div className="settings-row">
            <label id="label-firstThenMode" htmlFor="control-firstThenMode">{t('settings.firstThenMode', 'First, Then Mode')}</label>
            <button id="control-firstThenMode" aria-labelledby="label-firstThenMode"
              className={`settings-toggle${firstThenMode ? ' on' : ''}`}
              onClick={() => setFirstThenMode(!firstThenMode)}
              aria-pressed={firstThenMode}
            >
              {firstThenMode ? t('settings.on', 'ON') : t('settings.off2', 'OFF')}
            </button>
          </div>
          <p className="settings-hint">{t('settings.firstThenHint', 'Build sentences using a FIRST/THEN structure. A two-slot panel replaces the speech box and auto-speaks "First X, then Y".')}</p>
        </section>

        {/* ── PRONUNCIATION EXCEPTIONS ── */}
        <section className="settings-section">
          <h2 className="settings-section-title">{t('settings.pronunciation', 'Pronunciation')}</h2>
          <p className="settings-hint">{t('settings.pronHint', 'Override how specific words are spoken (e.g. names).')}</p>
          <div className="settings-row">
            <input className="settings-input-sm" type="text" aria-label={t('settings.wordPlaceholder', 'Word')} placeholder={t('settings.wordPlaceholder', 'Word')} value={pronWord} onChange={(e) => setPronWord(e.target.value)} />
            <input className="settings-input-sm" type="text" aria-label={t('settings.soundsLike', 'Sounds like...')} placeholder={t('settings.soundsLike', 'Sounds like...')} value={pronPhonetic} onChange={(e) => setPronPhonetic(e.target.value)} />
            <button className="settings-action-btn" onClick={handleAddPronunciation}>{t('settings.add', 'Add')}</button>
          </div>
          {boardStore.pronunciations.size > 0 && (
            <div className="settings-pron-list">
              {Array.from(boardStore.pronunciations).map(([word, phonetic]) => (
                <div key={word} className="settings-pron-item">
                  <span><strong>{word}</strong> → {phonetic}</span>
                  <button className="settings-pron-del" onClick={() => boardStore.deletePronunciation(word)}>✕</button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ── DISPLAY ── */}
        <section className="settings-section">
          <h2 id="section-display" tabIndex={-1} className="settings-section-title">{t('settings.display', 'Display')}</h2>
          <BoardThemeSetting />
          <PaletteSetting />
          <div className="settings-row">
            <label id="label-gridColumns">{t('settings.gridColumns', 'Grid Columns')}</label>
            <div className="settings-btn-group" role="group" aria-labelledby="label-gridColumns">
              {[0, 3, 4, 5, 6, 7, 8].map((n) => (
                <button key={n} aria-pressed={settings.gridColumns === n} className={`settings-btn-option${settings.gridColumns === n ? ' active' : ''}`} onClick={() => settings.setGridColumns(n)}>
                  {n === 0 ? t('settings.auto', 'Auto') : n}
                </button>
              ))}
            </div>
          </div>
          <div className="settings-row">
            <label id="label-symbolSize">{t('settings.symbolSize', 'Symbol Size')}</label>
            <div className="settings-btn-group" role="group" aria-labelledby="label-symbolSize">
              {(['small', 'medium', 'large'] as const).map((s) => (
                <button key={s} aria-pressed={settings.symbolSize === s} className={`settings-btn-option${settings.symbolSize === s ? ' active' : ''}`} onClick={() => settings.setSymbolSize(s)}>
                  {t(`settings.${s}`, s.charAt(0).toUpperCase() + s.slice(1))}
                </button>
              ))}
            </div>
          </div>
          <div className="settings-row">
            <label id="label-cardStyle">{t('settings.cardStyle', 'Card Style')}</label>
            <div className="settings-btn-group" role="group" aria-labelledby="label-cardStyle">
              {([{ value: 'colors', tkey: 'colors', label: 'Colors' }, { value: 'pastel', tkey: 'pastel', label: 'Pastel' }, { value: 'high-contrast', tkey: 'highContrast', label: 'High Contrast' }] as const).map((s) => (
                <button key={s.value} aria-pressed={settings.cardStyle === s.value} className={`settings-btn-option${settings.cardStyle === s.value ? ' active' : ''}`} onClick={() => settings.setCardStyle(s.value)}>
                  {t(`settings.${s.tkey}`, s.label)}
                </button>
              ))}
            </div>
          </div>
          <div className="settings-row">
            <label id="label-labelPosition">{t('settings.labelPosition', 'Label Position')}</label>
            <div className="settings-btn-group" role="group" aria-labelledby="label-labelPosition">
              {([{ value: 'below', label: 'Below' }, { value: 'above', label: 'Above' }, { value: 'hidden', label: 'Hidden' }] as const).map((s) => (
                <button key={s.value} aria-pressed={settings.labelPosition === (s.value as LabelPosition)} className={`settings-btn-option${settings.labelPosition === (s.value as LabelPosition) ? ' active' : ''}`} onClick={() => settings.setLabelPosition(s.value as LabelPosition)}>
                  {t(`settings.${s.value}`, s.label)}
                </button>
              ))}
            </div>
          </div>
          <div className="settings-row">
            <label id="label-colorScheme">{t('settings.colorScheme', 'Color Scheme')}</label>
            <div className="settings-btn-group" role="group" aria-labelledby="label-colorScheme">
              {([{ value: 'default', tkey: 'default', label: 'Default' }, { value: 'fitzgerald', tkey: 'fitzgeraldKey', label: 'Fitzgerald Key' }] as const).map((s) => (
                <button key={s.value} aria-pressed={settings.colorScheme === (s.value as ColorScheme)} className={`settings-btn-option${settings.colorScheme === (s.value as ColorScheme) ? ' active' : ''}`} onClick={() => settings.setColorScheme(s.value as ColorScheme)}>
                  {t(`settings.${s.tkey}`, s.label)}
                </button>
              ))}
            </div>
          </div>
          <div className="settings-row">
            <label id="label-skinTone">{t('settings.skinTone', 'Skin Tone')}</label>
            <div className="settings-btn-group" role="group" aria-labelledby="label-skinTone">
              {SKIN_TONES.map(tone => (
                <button key={tone.value}
                  aria-label={tone.value === 'default' ? t('settings.default') : t(`onboarding.filters.${tone.value}`, tone.label)}
                  aria-pressed={settings.skinTone === tone.value}
                  className={`settings-btn-option skin-tone-btn${settings.skinTone === tone.value ? ' active' : ''}`}
                  onClick={() => settings.setSkinTone(tone.value)}>
                  {tone.swatch}
                </button>
              ))}
            </div>
          </div>
          <div className="settings-row">
            <label id="label-showFastPhrases" htmlFor="control-showFastPhrases">{t('settings.showFastPhrases', 'Show Fast Phrases Strip')}</label>
            <button id="control-showFastPhrases" aria-labelledby="label-showFastPhrases" aria-pressed={settings.showFastPhrases} className={`settings-toggle${settings.showFastPhrases ? ' on' : ''}`} onClick={() => settings.setShowFastPhrases(!settings.showFastPhrases)}>
              {settings.showFastPhrases ? t('settings.on', 'ON') : t('settings.off2', 'OFF')}
            </button>
          </div>
          <PicturePackSetting />
          {([
            ['fixedWords', settings.fixedWords, settings.setFixedWords],
            ['predictions', settings.showCoreWords, settings.setShowCoreWords],
            ['healthPictures', settings.healthPictures, settings.setHealthPictures],
          ] as const).map(([key, enabled, toggle]) => (
            <div key={key}>
              <div className="settings-row">
                <label htmlFor={key}>{t(`settings.${key}`)}</label>
                <button id={key} type="button" role="switch" aria-checked={enabled}
                  aria-label={t(`settings.${key}`)} className={`settings-toggle${enabled ? ' on' : ''}`}
                  onClick={() => toggle(!enabled)}>
                  {enabled ? t('settings.on') : t('settings.off2')}
                </button>
              </div>
              {key === 'predictions' && <p className="settings-hint">{t('settings.fixedHint')}</p>}
              {key === 'healthPictures' && <p className="settings-hint">{t('settings.healthHint')}</p>}
            </div>
          ))}
        </section>

        {/* ── ACCESSIBILITY ── */}
        <section className="settings-section">
          <h2 id="section-accessibility" tabIndex={-1} className="settings-section-title">{t('settings.accessibility', 'Accessibility')}</h2>
          <div className="settings-row">
            <label id="label-auditoryTouch" htmlFor="control-auditoryTouch">{t('settings.auditoryTouch', 'Auditory Touch')}</label>
            <button id="control-auditoryTouch" aria-labelledby="label-auditoryTouch" aria-pressed={settings.auditoryTouch} className={`settings-toggle${settings.auditoryTouch ? ' on' : ''}`} onClick={() => settings.setAuditoryTouch(!settings.auditoryTouch)}>
              {settings.auditoryTouch ? t('settings.on', 'ON') : t('settings.off2', 'OFF')}
            </button>
          </div>
          <p className="settings-hint">{t('settings.auditoryTouchHint', 'First tap speaks the label. Second tap activates.')}</p>
          <div className="settings-row">
            <label id="label-dwellTime" htmlFor="control-dwellTime">{t('settings.dwellTime', 'Dwell Time')}: {settings.dwellTime === 0 ? t('settings.off', 'Off') : `${settings.dwellTime}ms`}</label>
            <input id="control-dwellTime" type="range" min="0" max="2000" step="100" value={settings.dwellTime} onChange={(e) => settings.setDwellTime(parseInt(e.target.value))} />
          </div>
          <p className="settings-hint">{t('settings.dwellHint', 'Hold to activate instead of tap. For users with motor tremors.')}</p>
          <div className="settings-row">
            <label id="label-touchDelay" htmlFor="control-touchDelay">{t('settings.touchDelay', 'Touch Delay')}: {formatTouchDelay(settings.touchDelay)}</label>
            <input id="control-touchDelay"
              type="range"
              min={TOUCH_DELAY_STEPS[0]}
              max={TOUCH_DELAY_STEPS[TOUCH_DELAY_STEPS.length - 1]}
              step={250}
              value={settings.touchDelay}
              onChange={(e) => settings.setTouchDelay(parseInt(e.target.value))}
              aria-label={t('settings.touchDelayDuration', 'Touch delay duration')}
            />
          </div>
          <p className="settings-hint">{t('settings.touchDelayHint', 'Press and hold every button for the selected duration before it activates. Helps slow down rapid tapping.')}</p>
        </section>

        {/* ── BOARD MANAGEMENT ── */}
        <section className="settings-section">
          <h2 id="section-boardManagement" tabIndex={-1} className="settings-section-title">{t('settings.boardManagement', 'Board Management')}</h2>
          <div className="settings-row">
            <label>{t('settings.sortCurrentBoard', 'Sort Current Board')}</label>
            <button className="settings-action-btn" onClick={handleSortCurrentBoard}>{t('settings.sortAZ', 'Sort A-Z')}</button>
          </div>
          <div className="settings-row">
            <label>{t('settings.createNewBoard', 'Create New Board')}</label>
          </div>
          <div className="settings-row">
            <input className="settings-input-sm" type="text" aria-label={t('settings.boardName', 'Board name')} placeholder={t('settings.boardName', 'Board name')} value={newBoardName} onChange={(e) => setNewBoardName(e.target.value)} />
            <input className="settings-input-sm" type="text" aria-label={t('settings.emoji', 'Emoji')} placeholder={t('settings.emoji', 'Emoji')} value={newBoardEmoji} onChange={(e) => setNewBoardEmoji(e.target.value)} maxLength={2} style={{ width: 50 }} />
            <button className="settings-action-btn" onClick={handleCreateBoard}>{t('settings.create', 'Create')}</button>
          </div>
        </section>

        {/* ── BACKUP & RESTORE ── */}
        <section className="settings-section">
          <h2 id="section-backup" tabIndex={-1} className="settings-section-title">{t('settings.backup', 'Backup & Restore')}</h2>
          <p className="settings-hint">{t('profile.privacy')}</p>
          <div className="settings-row">
            <label>{t('settings.exportAll', 'Export All Data')}</label>
            <button className="settings-action-btn" onClick={handleExport}>{t('settings.exportJSON', 'Export JSON')}</button>
          </div>
          <div className="settings-row replace-row">
            <label>{t('settings.importReplace', 'Import (Replace All)')}</label>
            <ReplaceProfile />
          </div>
          <div className="settings-row">
            <label>{t('settings.importMerge', 'Import (Merge)')}</label>
            <button className="settings-action-btn" onClick={handleImportMerge}>{t('settings.mergeJSON', 'Merge JSON')}</button>
          </div>
          <div className="settings-row">
            <label>{t('settings.shareCurrentBoard', 'Share Current Board')}</label>
            <button className="settings-action-btn" onClick={handleShareBoard}>{t('settings.shareLink', 'Share Link')}</button>
          </div>
          <div className="settings-row">
            <label>{t('settings.resetSymbolImages', 'Reset Symbol Images')}</label>
            <button className="settings-action-btn reset-images" onClick={async () => {
              if (!confirm(t('settings.resetImagesConfirm'))) return;
              try {
                await db.transaction('rw', db.symbolCache, db.symbols, async () => {
                  await db.symbolCache.clear();
                  await db.symbols.toCollection().modify(sym => {
                    if (sym.imageUrl && !sym.imageUrl.startsWith('data:') && !sym.imageUrl.startsWith('blob:')) {
                      sym.imageUrl = undefined;
                    }
                  });
                });
                window.location.reload();
              } catch {
                alert(t('settings.resetImagesError'));
              }
            }}>{t('settings.resetReload', 'Reset & Reload')}</button>
          </div>
        </section>

        {/* ── LANGUAGE ── */}
        <section className="settings-section">
          <h2 id="section-language" tabIndex={-1} className="settings-section-title">{t('settings.language')}</h2>
          <p className="settings-hint">{t('settings.pilot')}</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '8px' }}>
            {SUPPORTED_LANGUAGES.map(lang => (
              <button
                key={lang}
                lang={lang}
                aria-pressed={i18n.language.split('-')[0] === lang}
                onClick={() => { i18n.changeLanguage(lang); localStorage.setItem('fv_language', lang); }}
                className={`language-option voice-option${i18n.language.split('-')[0] === lang ? ' active' : ''}`}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 20 }}>{LANGUAGE_FLAGS[lang]}</span>
                  <span className="voice-option-name">{LANGUAGE_NAMES[lang]}</span>
                  {SPRINT_2_LANGUAGES.includes(lang) && (
                    <span style={{ fontSize: 10, fontWeight: 900, background: '#def1fa', color: '#13516d', padding: '2px 6px', borderRadius: 4, marginLeft: 'auto' }}>BETA</span>
                  )}
                </div>
              </button>
            ))}
          </div>
          <p style={{ marginTop: '16px', fontSize: '13px', color: 'var(--text-secondary)' }}>
            {t('settings.translateHelp', 'Want to help translate FreeVoice into your language?')}{' '}
            <a
              href="https://github.com/Chuea81/freevoice-aac/blob/main/TRANSLATING.md"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                color: 'var(--teal, #076456)',
                textDecoration: 'underline',
                fontWeight: 600,
              }}
            >
              {t('settings.translateGuide', 'See the translation guide on GitHub')}
            </a>
          </p>
        </section>

        {/* ── PIN LOCK ── */}
        <section className="settings-section">
          <h2 id="section-pinLock" tabIndex={-1} className="settings-section-title">{t('settings.pinLock', 'PIN Lock')}</h2>
          <div className="settings-row">
            <label id="label-requirePin" htmlFor="control-requirePin">{t('settings.requirePin', 'Require PIN to access Settings')}</label>
            <button id="control-requirePin" aria-labelledby="label-requirePin"
              className={`settings-toggle${parentStore.pinEnabled ? ' on' : ''}`}
              onClick={handleTogglePinLock}
              aria-pressed={parentStore.pinEnabled}
            >
              {parentStore.pinEnabled ? t('settings.on', 'ON') : t('settings.off2', 'OFF')}
            </button>
          </div>
          <p className="settings-hint">
            {t('settings.pinLockHint', 'When on, tapping the Settings button will ask for a 4-digit PIN. Leave off to keep Settings open for everyone.')}
          </p>
          {parentStore.pinEnabled && (
            <>
              <div className="settings-row">
                <label>{t('settings.changePin', 'Change PIN')}</label>
                <button className="settings-action-btn" onClick={() => parentStore.openPinModal('change')}>
                  {t('settings.changePin', 'Change PIN')}
                </button>
              </div>
              <div className="settings-row">
                <label>{t('settings.removePin', 'Remove PIN')}</label>
                <button className="settings-action-btn" onClick={() => parentStore.openPinModal('remove')}>
                  {t('settings.removePin', 'Remove PIN')}
                </button>
              </div>
              <p className="settings-hint">
                {t('settings.pinForgotHint', '⚠️ If you forget your PIN, you will need to clear the app data to reset it — there is no recovery.')}
              </p>
            </>
          )}
        </section>

        {/* ── SECURITY ── */}
        <section className="settings-section">
          <h2 className="settings-section-title">{t('settings.security')}</h2>
          <div className="settings-row">
            <label>{t('settings.factoryReset', 'Factory Reset')}</label>
            <button className="settings-action-btn reset-everything" style={{ background: '#b42336', color: 'white' }} onClick={handleFactoryReset}>
              {t('settings.resetEverything', '⚠️ Reset Everything')}
            </button>
          </div>
          <p className="settings-hint">{t('settings.factoryResetHint', 'Deletes all boards, symbols, settings, and AI voices. Keeps language preference. Cannot be undone.')}</p>
        </section>

        {/* ── ABOUT ── */}
        <section className="settings-section">
          <h2 id="section-about" tabIndex={-1} className="settings-section-title">{t('settings.about', 'About')}</h2>
          <p className="settings-about"><strong>FreeVoice AAC</strong> — {t('settings.aboutText', 'Free, open-source communication for every child.')}</p>
          <button className="settings-action-btn" onClick={() => setShowAbout(true)} style={{ marginTop: 8, marginBottom: 4 }}>
            {t('settings.readOurStory', '📖 Why FreeVoice Exists — Our Story')}
          </button>
          <p className="settings-about">{t('settings.aboutCredits', 'Shellcraft Labs LLC · MIT License · v{{version}}', { version: __APP_VERSION__ })}</p>
          <p className="settings-about" style={{ marginTop: 8 }}>{t('settings.aboutArasaac', 'Symbols: ARASAAC (CC BY-NC-SA 4.0) · Gobierno de Aragón')}</p>
        </section>

      </div>

      {share && <BoardLinkDialog link={share} onClose={() => setShare(null)} />}
      {showAbout && <About onClose={() => setShowAbout(false)} />}
    </div>
  );
}

function ConversationStart() {
  const { t } = useTranslation();
  const enabled = useSettingsStore(s => s.startConversation);
  const setStart = useSettingsStore(s => s.setStartConversation);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  return <>
    <div className="settings-row">
      <label htmlFor="start-conversation">{t('conversation.start')}</label>
      <button id="start-conversation" className={`settings-toggle${enabled ? ' on' : ''}`} disabled={busy}
        aria-pressed={enabled} onClick={async () => {
          setBusy(true);
          try { await setStart(!enabled); setFailed(false); }
          catch { setFailed(true); }
          finally { setBusy(false); }
        }}>{t(enabled ? 'settings.on' : 'settings.off2')}</button>
    </div>
    {failed && <p role="alert">{t('boardSpeech.error')}</p>}
  </>;
}
