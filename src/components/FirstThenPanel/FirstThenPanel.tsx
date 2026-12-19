import { draftPicture } from '../../data/pilotPictures';
import { useSettingsStore } from '../../store/settingsStore';
import { PilotImage } from '../PilotImage';
import { useTranslation } from 'react-i18next';
import { useFirstThenStore, type FirstThenSlot, type FirstThenToken } from '../../store/firstThenStore';
import { useCharacterStore } from '../../store/characterStore';
import { useUserProfileStore } from '../../store/userProfileStore';
import { useTouchDelay } from '../../hooks/useTouchDelay';
import { Avatar } from '../Avatar/Avatar';

interface SlotProps {
  label: string;
  slot: FirstThenSlot;
  token: FirstThenToken | null;
  active: boolean;
  onActivate: () => void;
}

function Slot({ label, token, active, onActivate }: SlotProps) {
  const { t } = useTranslation();
  const delayProps = useTouchDelay(onActivate);
  const filled = token !== null;
  const healthPictures = useSettingsStore(s => s.healthPictures);
  const image = token?.imageUrl || (healthPictures && token?.picture
    ? `${import.meta.env.BASE_URL}symbols/health/${token.picture}.svg` : null);
  return (
    <button
      type="button"
      className={`ft-slot${active ? ' ft-slot-active' : ''}${filled ? ' ft-slot-filled' : ''}`}
      {...delayProps}
      aria-label={
        filled
          ? t('speech.filledSlot', { label, word: token.label })
          : t('speech.emptySlot', { label })
      }
    >
      <span className="ft-slot-caption">{label}</span>
      <div className="ft-slot-body" data-picture-id={token?.pictureId}>
        {filled ? (
          <PilotImage picture={draftPicture(token)} pictureId={image ? undefined : token.pictureId} className="ft-slot-image">
            {image ? (
              <img className="ft-slot-image" src={image} alt={token!.label}
                loading="lazy" decoding="async" />
            ) : (
              <span className="ft-slot-emoji" aria-hidden="true">{token!.emoji || '•'}</span>
            )}
          </PilotImage>
        ) : (
          <span className="ft-slot-placeholder">{t('speech.tap')}</span>
        )}
      </div>
      {filled && <span className="ft-slot-label">{token!.label}</span>}
    </button>
  );
}

export function FirstThenPanel() {
  const { t } = useTranslation();
  const firstSlot = useFirstThenStore((s) => s.firstSlot);
  const thenSlot = useFirstThenStore((s) => s.thenSlot);
  const activeSlot = useFirstThenStore((s) => s.activeSlot);
  const clearSlot = useFirstThenStore((s) => s.clearSlot);
  const setActiveSlot = useFirstThenStore((s) => s.setActiveSlot);
  const selectedCharacterId = useCharacterStore((s) => s.selectedCharacterId);
  const preferredName = useUserProfileStore((s) => s.profile.preferredName.trim());

  const prompt = preferredName
    ? activeSlot === 'then'
      ? t('speech.promptNext', { name: preferredName })
      : t('speech.promptFirst', { name: preferredName })
    : null;

  const onFirstTap = () => {
    if (firstSlot) clearSlot('first');
    else setActiveSlot('first');
  };
  const onThenTap = () => {
    if (thenSlot) clearSlot('then');
    else setActiveSlot('then');
  };

  return (
    <div className="first-then-wrap">
      {prompt && (
        <div className="ft-prompt" aria-hidden="true">{prompt}</div>
      )}
    <div
      className="first-then-panel"
      role="group"
      aria-label={prompt ?? t('speech.firstThen')}
    >
      <Slot
        label={t('speech.first')}
        slot="first"
        token={firstSlot}
        active={activeSlot === 'first'}
        onActivate={onFirstTap}
      />
      <div className="ft-connector" aria-hidden="true">
        {selectedCharacterId && (
          <div className="ft-connector-avatar">
            <Avatar characterId={selectedCharacterId} size={48} />
          </div>
        )}
        <span className="ft-connector-word">{t('speech.then')}</span>
        <span className="ft-connector-arrow">→</span>
      </div>
      <Slot
        label={t('speech.then')}
        slot="then"
        token={thenSlot}
        active={activeSlot === 'then'}
        onActivate={onThenTap}
      />
    </div>
    </div>
  );
}
