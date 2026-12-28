import { PilotImage } from '../PilotImage';
import type { PilotPicture } from '../../data/pilotPictures';
import { ShortcutRow } from '../ShortcutRow';
import { useTranslation } from 'react-i18next';
import { displaySymbol } from '../../data/boardVocabulary';
import { speechTile } from '../../data/boardSpeech';
import { useBoardStore } from '../../store/boardStore';
import { useSettingsStore } from '../../store/settingsStore';
import { activateTile } from '../../store/activateTile';
import { useWordButton } from '../../hooks/useWordButton';

interface QuickFireButtonProps {
  id: string;
  language: string;
  emoji: string;
  pictureId?: string;
  pilot?: PilotPicture;
  imageUrl?: string;
  label: string;
  short: string;
  alternate: string;
  phrase: string;
  onActivate: () => void;
}

function QuickFireButton({ id, language, emoji, pictureId, pilot, imageUrl, label, short, alternate, phrase, onActivate }: QuickFireButtonProps) {
  const { t } = useTranslation();
  const { props, previewed } = useWordButton('fast:' + id, label, language, onActivate);
  return (
    <button
      data-picture-id={pictureId}
      className={previewed ? 'quickfire-btn symbol-previewed' : 'quickfire-btn'}
      {...props}
      aria-label={t('speech.say', { phrase })}
    >
      <span className="quickfire-emoji" aria-hidden="true" data-original={emoji}>
        <PilotImage picture={pilot}>{imageUrl ? <img src={imageUrl} alt="" /> : emoji}</PilotImage>
      </span>
      <span className="quickfire-label" data-long={label.length > 21 || undefined} data-short={short} data-alternate={alternate}><span>{label}</span></span>
    </button>
  );
}

export function FastPhrasesStrip() {
  const { t, i18n } = useTranslation();
  const quickFireSymbols = useBoardStore((s) => s.quickFireSymbols);
  const modes = useSettingsStore(s => s.boardSpeech);
  const showFastPhrases = useSettingsStore((s) => s.showFastPhrases);

  if (!showFastPhrases || quickFireSymbols.length === 0) return null;

  return (
    <ShortcutRow className="quickfires-strip" label={t('speech.quick')}>
      {quickFireSymbols.map(original => {
        const s = speechTile(original, i18n.language, modes);
        const alternate = displaySymbol(original, 'es').label;
        return s.hidden ? (
          <span key={s.id} className="quickfire-btn" aria-hidden="true" style={{ visibility: 'hidden' }}>
            <span className="quickfire-emoji">{s.emoji}</span><span className="quickfire-label" data-short={original.label} data-alternate={alternate}><span>{s.label}</span></span>
          </span>
        ) : (
          <QuickFireButton
            key={s.id}
            id={s.id}
            language={s.language}
            emoji={s.emoji}
            pictureId={s.pictureId}
            pilot={s.pilot}
            imageUrl={s.imageUrl}
            label={s.label}
            short={original.label}
            alternate={alternate}
            phrase={s.phrase}
            onActivate={() => activateTile(s)}
          />
        );
      })}
    </ShortcutRow>
  );
}
