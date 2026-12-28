import { BoardIcon } from '../BoardIcon';
import { PilotImage } from '../PilotImage';
import { useCallback, useState, useRef, useEffect, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { displaySymbol } from '../../data/boardVocabulary';
import { speechTile } from '../../data/boardSpeech';
import { isWithinPress, preventActivationRepeat } from '../../hooks/useTouchDelay';
import { useSettingsStore } from '../../store/settingsStore';
import { useSymbolOverridesStore } from '../../store/symbolOverridesStore';
import { getArasaacImageUrl, resolveArasaacUrl } from '../../services/arasaac';
import { ARASAAC_IDS } from '../../data/arasaacIds';
import { useCharacterImage } from '../../hooks/useCharacterImage';
import type { SymbolCategory } from '../../types/character';
import type { Symbol as DbSymbol } from '../../db';

// Fitzgerald Key color mapping
const FITZGERALD_COLORS: Record<string, string> = {
  verb: '#86EFAC',
  noun: '#FDBA74',
  pronoun: '#FCD34D',
  descriptor: '#93C5FD',
  social: '#A5B4FC',
  preposition: '#CE93D8',
};

// Deterministic card accent color
const CARD_COLORS = [
  '#43A047', '#66BB6A', '#81C784', '#2196F3', '#80CBC4',
  '#F48FB1', '#A5D6A7', '#AED581', '#90CAF9', '#FF8A65',
] as const;

function getCardColor(id: string): string {
  const hash = id.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  return CARD_COLORS[hash % CARD_COLORS.length];
}

/** Map boardId to character system SymbolCategory */
function boardToCategory(): SymbolCategory | null {
  // Feelings now uses native emoji to match the rest of the app's emoji style
  // instead of per-character emotion sprites.
  return null;
}

interface Props {
  symbol: DbSymbol;
  onTap: (symbol: DbSymbol, input: 'pointer' | 'click') => void;
  onLongPress?: (symbol: DbSymbol) => void;
  longPressMs: number;
  onEdit?: (symbol: DbSymbol) => void;
  previewed: boolean;
  isParentMode?: boolean;
  // When Edit Mode is active, every editable button shows a pencil overlay.
  showEditOverlay?: boolean;
}

export function SymbolCard({
  symbol, onTap, onLongPress, longPressMs, onEdit, previewed, isParentMode, showEditOverlay,
}: Props) {
  const { t, i18n } = useTranslation();
  const ocean = useSettingsStore(s => s.boardTheme === 'ocean');
  const healthPictures = useSettingsStore(s => s.healthPictures);
  const modes = useSettingsStore(s => s.boardSpeech);
  const display = speechTile(symbol, i18n.language, modes, healthPictures);
  const [imgFailed, setImgFailed] = useState(false);
  const [imageUrl, setResolvedUrl] = useState<string | null>(null);
  const dwellTime = useSettingsStore((s) => s.dwellTime);
  const touchDelay = useSettingsStore((s) => s.touchDelay);
  const labelPosition = useSettingsStore((s) => s.labelPosition);
  const colorScheme = useSettingsStore((s) => s.colorScheme);
  // Track whether this built-in symbol has been customized via the override
  // layer so we can render the small pencil badge.
  const hasOverride = useSymbolOverridesStore((s) =>
    symbol.id.startsWith('default-') && s.overrides.has(symbol.id),
  );

  const holdMs = touchDelay || dwellTime;
  const press = useRef<{
    id: number;
    x: number;
    y: number;
    button: HTMLButtonElement;
    timer?: ReturnType<typeof setTimeout>;
  } | null>(null);
  const cancelPress = useCallback(function cancelActivePress() {
    const active = press.current;
    if (!active) return;
    clearTimeout(active.timer);
    active.button.classList.remove('touch-holding', 'long-pressing');
    press.current = null;
    window.removeEventListener('blur', cancelActivePress);
  }, []);

  useEffect(() => cancelPress, [cancelPress, symbol.id, holdMs]);

  // Check for custom character image (emotions only for now)
  const category = boardToCategory();
  const characterImageUrl = useCharacterImage(symbol.label, category || 'emotions');
  const hasCharacterImage = category !== null && !!characterImageUrl;
  const bundledOnly = ARASAAC_IDS[symbol.label?.toUpperCase() || ''] === -1 && !symbol.imageUrl && !hasCharacterImage;
  const isCustomSymbol = bundledOnly || !!symbol.imageUrl;
  const resolvedUrl = bundledOnly ? display.catalogArt : imageUrl;

  // Resolve image URL at render time.
  // Priority: symbol.imageUrl > character image > user photo > ARASAAC static ID > custom CUSTOM_SYMBOL_IMAGES > Dexie > cache > emoji
  useEffect(() => {
    setImgFailed(false);

    // 0. Symbol imageUrl from symbols.json (generated custom images or direct assignment)
    if (symbol.imageUrl) {
      // Cache-bust custom images in dev so re-processed PNGs show immediately
      const bust = import.meta.env.DEV && symbol.imageUrl.includes('/custom/') ? `?v=${Date.now()}` : '';
      setResolvedUrl(symbol.imageUrl + bust);
      return;
    }

    // 1. Custom character image
    if (hasCharacterImage && characterImageUrl) {
      setResolvedUrl(characterImageUrl);
      return;
    }

    const upperLabel = symbol.label?.toUpperCase() || '';
    const staticId = ARASAAC_IDS[upperLabel];

    // 2. Static lookup says "force emoji" (ID=0) — skip all ARASAAC
    if (staticId === 0) {
      setResolvedUrl(null);
      return;
    }

    // 3. The exact catalog match above owns bundled art. A deliberate
    // emoji or text-only edit must not fall through to a remote lookup.
    if (staticId === -1) {
      setResolvedUrl(null);
      return;
    }

    // 4. Static ARASAAC ID
    if (staticId && staticId > 0) {
      setResolvedUrl(getArasaacImageUrl(staticId));
      return;
    }

    // 5. Dexie arasaacId
    if (symbol.arasaacId) {
      setResolvedUrl(getArasaacImageUrl(symbol.arasaacId));
      return;
    }

    // 6. symbolCache async lookup
    if (!symbol.isCategory) {
      let cancelled = false;
      resolveArasaacUrl(symbol).then((url) => {
        if (!cancelled) setResolvedUrl(url);
      });
      return () => { cancelled = true; };
    }

    setResolvedUrl(null);
  }, [display.catalogArt, symbol.id, symbol.arasaacId, symbol.imageUrl, symbol.isCategory, symbol.label, hasCharacterImage, characterImageUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  const hasImage = !!resolvedUrl && !imgFailed;

  const accentColor = colorScheme === 'fitzgerald' && symbol.wordType && FITZGERALD_COLORS[symbol.wordType]
    ? FITZGERALD_COLORS[symbol.wordType]
    : getCardColor(symbol.id);

  function handlePointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    if (!e.isPrimary || e.button !== 0) return;
    cancelPress();
    const button = e.currentTarget;
    press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, button };
    window.addEventListener('blur', cancelPress);

    // A physical hold has one meaning per gesture. A configured access delay
    // takes priority over the editing shortcut, including on personal boards.
    if (holdMs > 0) {
      if (touchDelay) {
        button.classList.add('touch-holding');
        button.style.setProperty('--touch-delay-ms', `${holdMs}ms`);
      }
      press.current.timer = setTimeout(() => {
        cancelPress();
        if (touchDelay) {
          button.classList.add('touch-complete-flash');
          setTimeout(() => button.classList.remove('touch-complete-flash'), 280);
          try { navigator.vibrate?.(30); } catch { /* Haptics are optional. */ }
        }
        if (showEditOverlay) button.focus({ preventScroll: true });
        onTap(symbol, 'pointer');
      }, holdMs);
      return;
    }

    const rect = button.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const ripple = document.createElement('span');
    ripple.className = 'ripple-effect';
    ripple.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - rect.left - size / 2}px;top:${e.clientY - rect.top - size / 2}px`;
    button.appendChild(ripple);
    setTimeout(() => ripple.remove(), 500);

    if (onLongPress) {
      button.classList.add('long-pressing');
      press.current.timer = setTimeout(() => {
        cancelPress();
        button.focus({ preventScroll: true });
        onLongPress(symbol);
      }, longPressMs);
    }
  }

  function checkPointerPosition(e: React.PointerEvent<HTMLButtonElement>) {
    const active = press.current;
    if (active?.id === e.pointerId && !isWithinPress(e, active)) cancelPress();
  }

  function handlePointerUp(e: React.PointerEvent<HTMLButtonElement>) {
    checkPointerPosition(e);
    if (press.current?.id !== e.pointerId) return;
    cancelPress();
    if (holdMs > 0 || e.button !== 0) return;
    if (showEditOverlay) e.currentTarget.focus({ preventScroll: true });
    else if (!symbol.isCategory) {
      const button = e.currentTarget;
      button.classList.add('speaking');
      setTimeout(() => button.classList.remove('speaking'), 300);
    }
    onTap(symbol, 'pointer');
  }

  function handlePointerCancel(e: React.PointerEvent<HTMLButtonElement>) {
    if (press.current?.id === e.pointerId) cancelPress();
  }

  function handleContextMenu(e: React.MouseEvent<HTMLButtonElement>) {
    if (!onEdit && !onLongPress) return;
    e.preventDefault();
    // Browsers may send contextmenu during a touch hold. Only the configured
    // timer may interpret that hold; a mouse or keyboard menu request edits.
    if ('pointerType' in e.nativeEvent && e.nativeEvent.pointerType === 'touch') return;
    if (press.current && e.button !== 2) return;
    cancelPress();
    e.currentTarget.focus({ preventScroll: true });
    onEdit?.(symbol);
  }

  // Measure the other captions in the same grid cell, including phrases.
  // Changing language or speech mode cannot move the following row.
  const spanish = displaySymbol(symbol, 'es');
  const captions = new Set([symbol.label, spanish.label, symbol.phrase, spanish.phrase]);
  if (symbol.word) captions.add(symbol.word);
  if (spanish.word) captions.add(spanish.word);
  captions.delete(display.label);
  const reserve = Array.from(captions, text => (
    <i key={text} aria-hidden="true" className="caption-measure" data-fit={text}
      data-single={!/\s/.test(text) || undefined} />
  ));
  const longCaption = Math.max(display.label.length, ...Array.from(captions, text => text.length)) > 13;
  // In a very narrow column, balance a long single word across its
  // lines. Phrases should still wrap at spaces before breaking a word.
  const balance = {
    'data-single': !/\s/.test(display.label) || undefined,
  };
  const labelEl = labelPosition !== 'hidden' && (
    <span className="symbol-label" {...balance}
      data-caption={ocean ? display.label : undefined}
      data-long={ocean && longCaption ? true : undefined}>
      {reserve}
      <span>{display.label}</span>
    </span>
  );

  if (symbol.hidden && !isParentMode) {
    // A hidden word still determines its row height, but has no hit target.
    return (
      <div className="symbol-card" aria-hidden="true" style={{ visibility: 'hidden' }}>
        {symbol.id.startsWith('user-') && <span className="symbol-card-custom-badge" />}
        {hasOverride && <span className="symbol-card-edit-badge" />}
        <span className={display.picture ? 'health-picture' : hasImage ? 'symbol-image-container' : 'symbol-emoji'}>&nbsp;</span>
        {labelPosition !== 'hidden' && (
          <span className="symbol-label" {...balance} data-hidden-label={display.label}>{reserve}</span>
        )}
      </div>
    );
  }

  const cardStyle: CSSProperties = {
    '--card-color': accentColor,
    ...(symbol.highlightColor ? { '--highlight-color': symbol.highlightColor } : {}),
  } as CSSProperties;

  return (
    <button
      data-picture-id={display.pictureId}
      className={`symbol-card${symbol.hidden ? ' symbol-hidden' : ''}${previewed ? ' symbol-previewed' : ''}${symbol.highlightColor ? ' symbol-highlighted' : ''}`}
      style={cardStyle}
      type="button"
      onKeyDown={preventActivationRepeat}
      onClick={(e) => {
        // Native buttons emit a zero-detail click for keyboard, switch and
        // screen-reader activation. Physical taps are handled on release.
        if (e.detail === 0) onTap(symbol, 'click');
      }}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerMove={checkPointerPosition}
      onPointerLeave={handlePointerCancel}
      onPointerCancel={handlePointerCancel}
      onLostPointerCapture={handlePointerCancel}
      onContextMenu={handleContextMenu}
      onDragStart={(e) => e.preventDefault()}
      aria-label={symbol.isCategory ? t('speech.category', { label: display.label }) : t('speech.say', { phrase: display.phrase })}
    >
      {symbol.isCategory && (
        <span className="symbol-card-nav-indicator" aria-hidden="true">{ocean ? <BoardIcon name="next" /> : '▶'}</span>
      )}

      {symbol.id.startsWith('user-') && (
        <span className="symbol-card-custom-badge" aria-label="Custom button" title="Custom button">★</span>
      )}

      {symbol.audioBlob && (
        <span className="symbol-card-audio-badge" aria-label="Custom recording" title="Plays a recorded voice clip">🎤</span>
      )}

      {hasOverride && (
        <span className="symbol-card-edit-badge" aria-label="Edited built-in" title="Edited built-in button">✏️</span>
      )}

      {showEditOverlay && (
        <span className="symbol-card-edit-overlay" aria-hidden="true">
          <span className="symbol-card-edit-overlay-icon">✏️</span>
        </span>
      )}

      {labelPosition === 'above' && labelEl}

      {/* The grid handles its own bundled images, including the emoji fallback on error. */}
      <PilotImage picture={display.pilot}
        pictureId={hasImage || display.picture || display.catalogArt ? undefined : display.pictureId}
        className={display.picture || hasImage ? 'pilot-grid window-size' : 'pilot-grid symbol-emoji'}>
        {display.picture ? (
          <img className="health-picture" src={`${import.meta.env.BASE_URL}symbols/health/${display.picture}.svg`} alt="" />
        ) : hasImage && isCustomSymbol ? (
          /* Custom symbol images — render like emoji, same sizing and spacing */
          <img
            className="symbol-emoji symbol-custom-emoji"
            src={resolvedUrl!}
            alt={display.label}
            loading="lazy"
            decoding="async"
            onError={() => setImgFailed(true)}
          />
        ) : hasImage && hasCharacterImage ? (
          /* Character sprite images — constrained with clip-path */
          <img
            className="symbol-character-img"
            src={resolvedUrl!}
            alt={display.label}
            loading="lazy"
            decoding="async"
            onError={() => setImgFailed(true)}
          />
        ) : hasImage ? (
          /* ARASAAC images — white symbol-window container */
          <div className="symbol-image-container">
            <img
              src={resolvedUrl!}
              alt={display.label}
              loading="lazy"
              decoding="async"
              onError={() => setImgFailed(true)}
            />
          </div>
        ) : (
          <span className="symbol-emoji" aria-hidden="true">{symbol.emoji}</span>
        )}
      </PilotImage>

      {labelPosition !== 'above' && labelEl}
    </button>
  );
}
