import { draftPicture } from '../../data/pilotPictures';
import { BoardIcon } from '../BoardIcon';
import { PilotImage } from '../PilotImage';
import { pairMessage } from '../../store/firstThenSpeech';
import { useRef, useLayoutEffect, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSettingsStore } from '../../store/settingsStore';
import { useBoardStore } from '../../store/boardStore';
import { useDeviceOffer, usePlaybackFinish } from '../../hooks/useTTS';
import { selectedVoiceName, useTTSStore } from '../../store/ttsStore';
import { dismissSpeechFailure, speakMessage, useSpeechFeedback } from '../../store/speechFeedbackStore';
import { ShowMessageButton, SpeechFailureNotice } from './SpeechRecovery';
import { HIGHLIGHT_COLORS, useHighlightStore } from '../../store/highlightStore';
import { useFirstThenStore } from '../../store/firstThenStore';
import { useCharacterStore } from '../../store/characterStore';
import { useUserProfileStore } from '../../store/userProfileStore';
import { useTouchDelay } from '../../hooks/useTouchDelay';
import { FirstThenPanel } from '../FirstThenPanel/FirstThenPanel';
import { Avatar } from '../Avatar/Avatar';

interface Props {
  onOpenSettings?: () => void;
  onOpenSearch?: () => void;
  onOpenProfile?: () => void;
}

export function SpeechBar({ onOpenSettings, onOpenSearch, onOpenProfile }: Props) {
  const ocean = useSettingsStore(s => s.boardTheme === 'ocean');
  const healthPictures = useSettingsStore(s => s.healthPictures);
  const outputTokens = useBoardStore((s) => s.outputTokens);
  const removeLastToken = useBoardStore((s) => s.removeLastToken);
  const clearTokens = useBoardStore((s) => s.clearTokens);
  const commitDraft = useBoardStore(s => s.commitDraft);
  const highlightMode = useHighlightStore((s) => s.mode);
  const highlightSelectedColor = useHighlightStore((s) => s.selectedColor);
  const toggleHighlightMode = useHighlightStore((s) => s.toggleMode);
  const setHighlightColor = useHighlightStore((s) => s.setSelectedColor);
  const firstThenMode = useFirstThenStore((s) => s.mode);
  const firstSlot = useFirstThenStore((s) => s.firstSlot);
  const thenSlot = useFirstThenStore((s) => s.thenSlot);
  const selectedCharacterId = useCharacterStore((s) => s.selectedCharacterId);
  const selectedCharacter = useCharacterStore((s) =>
    s.characters.find((c) => c.id === s.selectedCharacterId) ?? null
  );
  const preferredName = useUserProfileStore((s) => s.profile.preferredName.trim());
  const toggleFirstThen = useFirstThenStore((s) => s.toggleMode);
  const clearFirstThenBoth = useFirstThenStore((s) => s.clearBoth);
  const clearFirstThenLast = useFirstThenStore((s) => s.clearLast);
  const { t, i18n } = useTranslation();
  const outputRef = useRef<HTMLDivElement>(null);
  const speakBtnRef = useRef<HTMLButtonElement>(null);
  const keyboardInput = useBoardStore(s => s.draft);
  const draftLanguage = useBoardStore(s => s.draftLanguage);
  const setKeyboardInput = useBoardStore(s => s.setDraft);
  const showKeyboard = useBoardStore(s => s.keyboardOpen);
  const setShowKeyboard = useBoardStore(s => s.setKeyboardOpen);
  const [overflow, setOverflow] = useState({ before: false, after: false });
  const usingDevice = useSpeechFeedback(s => s.usingDevice);
  const aiSelected = useTTSStore(s => s.activeTier === 'kokoro');
  const voiceName = useTTSStore(selectedVoiceName);
  const deviceOnly = useTTSStore(s => s.kokoroStatus === 'error') || i18n.language.split(/[-_]/)[0] !== 'en';
  const offerDevice = useDeviceOffer();
  const takeOffer = useCallback(() => {
    if (!offerDevice) return;
    speakBtnRef.current?.focus({ preventScroll: true });
    offerDevice();
  }, [offerDevice]);
  const offerProps = useTouchDelay(offerDevice && takeOffer, { bindToPress: true });
  const finishPlayback = usePlaybackFinish();
  const isSpeaking = !!finishPlayback;
  const statusRef = useRef<HTMLDivElement>(null);

  // A zoomed landscape board can scroll the start of the toolbar out of
  // view when Help gets keyboard focus. Reveal the reserved line and Stop
  // together at the start of playback, before a handoff can occur.
  useLayoutEffect(() => {
    const line = statusRef.current;
    if (!aiSelected || !isSpeaking || !line || !window.matchMedia('(max-height: 360px)').matches) return;
    if (line.getBoundingClientRect().top < 0) line.scrollIntoView({ block: 'start', behavior: 'instant' });
    speakBtnRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  }, [aiSelected, isSpeaking]);
  const inputRef = useRef<HTMLInputElement>(null);

  // Keep a sentence in the language in which it was composed after a UI switch.
  const pair = pairMessage(firstSlot, thenSlot);
  const messageLanguage = outputTokens[0]?.language ?? draftLanguage;
  const oneLanguage = outputTokens.every(token => token.language === messageLanguage) &&
    (!draftLanguage || draftLanguage === messageLanguage);
  const sentenceLanguage = firstThenMode ? pair.language : oneLanguage ? messageLanguage : i18n.language;
  const composition = firstThenMode
    ? pair.text
    : [...outputTokens.map((token) => token.text), keyboardInput.trim()].filter(Boolean).join(' ');

  useLayoutEffect(() => {
    const bar = outputRef.current;
    if (!bar) return;
    const input = inputRef.current;
    const measure = () => {
      const x = Math.abs(bar.scrollLeft);
      const offset = Math.abs(input?.scrollLeft ?? 0);
      const before = x > 1 || offset > 1;
      const after = x + bar.clientWidth < bar.scrollWidth - 1 ||
        !!(input && offset + input.clientWidth < input.scrollWidth - 1);
      setOverflow(old => old.before === before && old.after === after ? old : { before, after });
    };
    const follow = () => {
      const direction = getComputedStyle(bar).direction === 'rtl' ? -1 : 1;
      bar.scrollLeft = bar.scrollWidth * direction;
      if (input && document.activeElement !== input) input.scrollLeft = input.scrollWidth * direction;
      measure();
    };
    follow();
    const observer = new ResizeObserver(follow);
    observer.observe(bar);
    input?.addEventListener('scroll', measure);
    input?.addEventListener('blur', follow);
    bar.addEventListener('scroll', measure);
    return () => {
      observer.disconnect();
      input?.removeEventListener('scroll', measure);
      input?.removeEventListener('blur', follow);
      bar.removeEventListener('scroll', measure);
    };
  }, [outputTokens, showKeyboard, firstThenMode, keyboardInput]);

  const readDraft = useCallback(() => {
    if (!composition) return;
    // Bind a held tap to this playback. If it ends or changes under the
    // finger, useTouchDelay drops the stale press instead of replaying it.
    finishPlayback?.('cancelled');
    void speakMessage(composition, undefined, undefined, sentenceLanguage);
  }, [composition, finishPlayback, sentenceLanguage]);

  const speakAll = useCallback(() => {
    // Only the explicit Speak/Stop control doubles as Stop.
    if (finishPlayback) finishPlayback('cancelled');
    else readDraft();
  }, [finishPlayback, readDraft]);

  const handleBackspace = useCallback(() => {
    dismissSpeechFailure();
    if (firstThenMode) clearFirstThenLast();
    else removeLastToken();
  }, [removeLastToken, firstThenMode, clearFirstThenLast]);

  const handleKeyboardSubmit = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) commitDraft();
  };

  const handleClearAll = useCallback(() => {
    dismissSpeechFailure();
    if (firstThenMode) clearFirstThenBoth();
    else clearTokens();
  }, [clearTokens, firstThenMode, clearFirstThenBoth]);

  const handleToggleKeyboard = useCallback(() => {
    if (firstThenMode) toggleFirstThen();
    const open = firstThenMode || !showKeyboard;
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
    else commitDraft();
    setShowKeyboard(open);
  }, [firstThenMode, toggleFirstThen, showKeyboard, commitDraft, setShowKeyboard]);

  const speakProps = useTouchDelay(speakAll, { bindToPress: true });
  const keyboardProps = useTouchDelay(handleToggleKeyboard);
  const deleteProps = useTouchDelay(handleBackspace);
  const clearProps = useTouchDelay(handleClearAll);
  const highlightProps = useTouchDelay(toggleHighlightMode);
  const settingsProps = useTouchDelay(onOpenSettings);
  const canReadDraft = !!composition && !showKeyboard;
  const speechOutputProps = useTouchDelay(readDraft, { bindToPress: true });
  const searchProps = useTouchDelay(onOpenSearch);

  return (
    <div id="speech-bar" role="toolbar" aria-label={t('speech.bar')}>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true" lang={sentenceLanguage}>
        {firstThenMode ? composition : outputTokens.map(token => token.text).join(' ')}
      </div>
      <div className="speech-bar-row">
        {selectedCharacterId && (
          <button
            type="button"
            className="speech-bar-identity"
            onClick={onOpenProfile}
            aria-label={preferredName ? t('speech.profileName', { name: preferredName }) : t('speech.profile')}
            disabled={!onOpenProfile}
          >
            <span className="speech-bar-avatar" aria-hidden="true">
              <Avatar
                characterId={selectedCharacterId}
                size={40}
                aria-label={selectedCharacter?.name ?? 'Your avatar'}
              />
            </span>
            {preferredName && (
              <span className="speech-bar-name">{preferredName}</span>
            )}
          </button>
        )}
      <ShowMessageButton composition={composition} />
      <div className={`speech-output-wrap${firstThenMode ? ' firstthen-mode' : ''}`}>
        {firstThenMode && (
          <button
            type="button"
            className="firstthen-indicator"
            onClick={toggleFirstThen}
            aria-label={t('speech.exitFirst')}
          >
            <span className="firstthen-indicator-dot" aria-hidden="true"></span>
            <span className="firstthen-indicator-text">{t('settings.firstThenMode', 'First, Then Mode')}</span>
            <span className="firstthen-indicator-close" aria-hidden="true">✕</span>
          </button>
        )}
        {firstThenMode ? (
          <FirstThenPanel />
        ) : (
          <div className="sentence-viewport">
          {overflow.before && <span className="sentence-edge" aria-hidden="true">‹</span>}
          <div
            ref={outputRef}
            id="speech-output"
            {...speechOutputProps}
            role={canReadDraft ? 'button' : 'group'}
            tabIndex={canReadDraft ? 0 : undefined}
            aria-description={canReadDraft ? t('speech.read') : undefined}
            onKeyDown={event => {
              if (!canReadDraft || event.target !== event.currentTarget) return;
              if (event.key !== 'Enter' && event.key !== ' ') return;
              event.preventDefault();
              if (!event.repeat) readDraft();
            }}
            aria-label={composition ? t('speech.message', { text: composition }) : t('speech.empty')}
          >
            {outputTokens.length === 0 && !showKeyboard ? (
              <span className="speech-placeholder">
                {t('speech.placeholder')}
              </span>
            ) : (
              outputTokens.map((token, i) => {
                const image = token.imageUrl || (healthPictures && token.picture
                  ? `${import.meta.env.BASE_URL}symbols/health/${token.picture}.svg` : null);
                return (
                  <div key={i} className="speech-token" data-picture-id={token.pictureId} lang={token.language}>
                    <PilotImage picture={draftPicture(token)} pictureId={image ? undefined : token.pictureId} className="token-image">
                      {image ? <img className="token-image" src={image} alt="" /> :
                        <span className="token-emoji" aria-hidden="true">{token.emoji}</span>}
                    </PilotImage>
                    {token.text}
                  </div>
                );
              })
            )}
            {showKeyboard && (
              <input
                ref={inputRef}
                className="speech-keyboard-input"
                type="text"
                value={keyboardInput}
                onChange={(e) => { dismissSpeechFailure(); setKeyboardInput(e.target.value, i18n.language.split('-')[0]); }}
                onKeyDown={handleKeyboardSubmit}
                placeholder={t('speech.typePlaceholder', 'Type...')}
                aria-label={t('speech.typeWords')}
                onPointerDown={e => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
              />
            )}
          </div>
          {overflow.after && <span className="sentence-edge end" aria-hidden="true">›</span>}
          </div>
        )}
        {onOpenSearch && (
          <button
            className="search-trigger-btn"
            {...searchProps}
            aria-label={t('speech.search')}
          >
            {ocean ? <BoardIcon name="search" /> : '🔍'}
          </button>
        )}
      </div>
      </div>

      {aiSelected && (
        <div ref={statusRef} className="speech-voice-row">
          <button type="button" className="speech-device-now" {...offerProps}
            disabled={!offerDevice} style={{ visibility: offerDevice ? 'visible' : 'hidden' }}>
            <BoardIcon name="speak" />{t('voicePrompt.deviceNow')}
          </button>
          {!offerDevice && (
            <span className={usingDevice ? 'speech-device-status' : 'speech-voice-name'} aria-live="off">
              <BoardIcon name="speak" />
              {usingDevice ? t('voicePrompt.usingDevice') : deviceOnly ? t('voicePrompt.device') : voiceName}
            </span>
          )}
        </div>
      )}
      <div className="speech-bar-buttons">
        <button
          ref={speakBtnRef}
          className={`bar-btn${isSpeaking ? ' speaking' : ''}`}
          id="btn-speak"
          {...speakProps}
          aria-label={isSpeaking ? t('speech.stopSpeaking') : t('speech.read')}
        >
          {ocean ? <BoardIcon name={isSpeaking ? 'stop' : 'speak'} /> : <span className="btn-icon" aria-hidden="true">{isSpeaking ? '⏹️' : '🔊'}</span>}
          {isSpeaking ? t('speech.stop', 'STOP') : t('speech.speak')}
        </button>

        <button
          className={`bar-btn${showKeyboard && !firstThenMode ? ' keyboard-active' : ''}`}
          id="btn-keyboard"
          {...keyboardProps}
          aria-label={t(firstThenMode ? 'speech.exitAndType' : 'speech.type')}
        >
          {ocean ? <BoardIcon name="type" /> : <span className="btn-icon" aria-hidden="true">⌨️</span>}{t(firstThenMode ? 'speech.exitAndType' : 'speech.type')}
        </button>

        <button
          className="bar-btn"
          id="btn-delete"
          {...deleteProps}
          aria-label={t(firstThenMode ? 'speech.deleteSlot' : 'speech.deleteWord')}
        >
          {ocean ? <BoardIcon name="delete" /> : <span className="btn-icon" aria-hidden="true">⌫</span>}{t('speech.delete', 'Delete')}
        </button>

        <button
          className="bar-btn"
          id="btn-clear"
          {...clearProps}
          aria-label={t(firstThenMode ? 'speech.clearSlots' : 'speech.clearMessage')}
        >
          {ocean ? <BoardIcon name="clear" /> : <span className="btn-icon" aria-hidden="true">🧹</span>}{t('speech.clearAll', 'Clear')}
        </button>

        <div className="highlight-btn-wrap">
          <button
            className={`bar-btn${highlightMode ? ' highlight-active' : ''}`}
            id="btn-highlight"
            {...highlightProps}
            style={highlightMode ? { background: highlightSelectedColor } : undefined}
            aria-label={t(highlightMode ? 'speech.highlightOff' : 'speech.highlightOn')}
            aria-pressed={highlightMode}
            title="Highlight buttons with a color"
          >
            {ocean ? <BoardIcon name="highlight" /> : <span className="btn-icon" aria-hidden="true">🎨</span>}{t('speech.highlight', 'Highlight')}
          </button>
        </div>

        {onOpenSettings && (
          <button className="bar-btn" id="btn-settings" {...settingsProps} aria-label={t('settings.title')}>
            {ocean ? <BoardIcon name="settings" /> : <span className="btn-icon" aria-hidden="true">⚙️</span>}{t('settings.title', 'Settings')}
          </button>
        )}
      </div>
      {highlightMode && (
        <div
          className="highlight-palette-popover"
          role="toolbar"
          aria-label="Highlight color picker"
        >
          {HIGHLIGHT_COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              className={`palette-swatch${highlightSelectedColor === c.value ? ' selected' : ''}`}
              style={{ background: c.value }}
              onClick={() => setHighlightColor(c.value)}
              aria-label={`${c.name} highlight`}
              aria-pressed={highlightSelectedColor === c.value}
            />
          ))}
        </div>
      )}
      <SpeechFailureNotice focusSpeak={() => speakBtnRef.current?.focus()} />
    </div>
  );
}
