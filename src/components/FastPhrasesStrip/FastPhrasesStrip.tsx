import { PilotImage } from '../PilotImage';
import type { PilotPicture } from '../../data/pilotPictures';
import { ShortcutRow } from '../ShortcutRow';
import { useFirstThenStore } from '../../store/firstThenStore';
import { useTranslation } from 'react-i18next';
import { displaySymbol } from '../../data/boardVocabulary';
import { useBoardStore } from '../../store/boardStore';
import { useSettingsStore } from '../../store/settingsStore';
import { speakMessage, setPartnerMessage } from '../../store/speechFeedbackStore';
import { useWordButton } from '../../hooks/useWordButton';

interface QuickFireButtonProps {
  id: string;
  language: string;
  emoji: string;
  pictureId?: string;
  pilot?: PilotPicture;
  imageUrl?: string;
  label: string;
  alternate: string;
  phrase: string;
  onActivate: () => void;
}

function QuickFireButton({ id, language, emoji, pictureId, pilot, imageUrl, label, alternate, phrase, onActivate }: QuickFireButtonProps) {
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
      <span className="quickfire-label" data-alternate={alternate}><span>{label}</span></span>
    </button>
  );
}

export function FastPhrasesStrip() {
  const { t, i18n } = useTranslation();
  const quickFireSymbols = useBoardStore((s) => s.quickFireSymbols);
  const addToken = useBoardStore((s) => s.addToken);
  const autoSpeak = useSettingsStore((s) => s.autoSpeak);
  const showFastPhrases = useSettingsStore((s) => s.showFastPhrases);

  if (!showFastPhrases || quickFireSymbols.length === 0) return null;

  return (
    <ShortcutRow className="quickfires-strip" label={t('speech.quick')}>
      {quickFireSymbols.map(original => {
        const s = displaySymbol(original, i18n.language);
        const alternate = displaySymbol(original, i18n.language.startsWith('es') ? 'en' : 'es').label;
        return s.hidden ? (
          <span key={s.id} className="quickfire-btn" aria-hidden="true" style={{ visibility: 'hidden' }}>
            <span className="quickfire-emoji">{s.emoji}</span><span className="quickfire-label" data-alternate={alternate}><span>{s.label}</span></span>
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
            alternate={alternate}
            phrase={s.phrase}
            onActivate={() => {
              if (!useFirstThenStore.getState().mode) addToken(s.emoji, s.phrase, s.language, s);
              else if (!autoSpeak) setPartnerMessage(s.phrase);
              if (autoSpeak) void speakMessage(s.phrase, s.audioBlob, s.audioMime, s.language);
            }}
          />
        );
      })}
    </ShortcutRow>
  );
}
