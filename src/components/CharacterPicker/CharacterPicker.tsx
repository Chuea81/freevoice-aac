import { useTranslation } from 'react-i18next';
import { useEffect, useRef, useState } from 'react';
import { useCharacterStore } from '../../store/characterStore';
import { Avatar } from '../Avatar/Avatar';

interface Props {
  onSaved?: () => void;
  showSkipOption?: boolean;
}

const groups = ['all', 'adults', 'boy', 'girl', 'neutral'] as const;
const tones = [
  ['all', 'linear-gradient(135deg,#FDDBB4,#8B4513)'],
  ['light', '#FDDBB4'],
  ['medium-light', '#E8A87C'],
  ['medium', '#C68642'],
  ['medium-dark', '#8D5524'],
  ['dark', '#4A2512'],
] as const;

export function CharacterPicker({ onSaved, showSkipOption }: Props) {
  const { t, i18n } = useTranslation();
  const { characters, selectedCharacterId, setSelectedCharacter, manifestLoaded } = useCharacterStore();
  const [failed, setFailed] = useState(false);
  const [tone, setTone] = useState<typeof tones[number][0]>('all');
  const [group, setGroup] = useState<typeof groups[number]>(() =>
    characters.some(c => c.id === selectedCharacterId && c.ageGroup === 'adult') ? 'adults' : 'all');
  const all = useRef<HTMLButtonElement>(null);
  const picker = useRef<HTMLDivElement>(null);
  const inline = Boolean(onSaved);
  useEffect(() => {
    if (!inline) return;
    const current = picker.current?.querySelector<HTMLButtonElement>('.character-filter[aria-pressed=true]');
    current?.focus({ preventScroll: true });
    picker.current?.scrollIntoView({ block: 'start' });
  }, [inline]);

  const onSelect = (id: string | null) => {
    const saved = setSelectedCharacter(id);
    setFailed(!saved);
    if (saved) onSaved?.();
  };

  const filtered = characters.filter(c => {
    if (tone !== 'all' && c.skinTone !== tone) return false;
    if (group === 'adults') return c.ageGroup === 'adult';
    return group === 'all' || c.gender === group;
  });
  const skip = showSkipOption && (
    <button type="button" className="character-skip" aria-pressed={!selectedCharacterId}
      onClick={() => onSelect(null)}>
      {!selectedCharacterId && <span aria-hidden="true">✓ </span>}
      {t('onboarding.skipCharacter')}
    </button>
  );

  return (
    <div className="character-picker" ref={picker}>
      <div role="group" aria-label={t('onboarding.show')}>
        <p>{t('onboarding.show')}</p>
        <div className="character-options">
          {groups.map(value => (
            <button type="button" key={value} ref={value === 'all' ? all : undefined}
              className="character-filter" aria-pressed={group === value}
              onClick={() => setGroup(value)}>
              {t(`onboarding.filters.${value}`)}
            </button>
          ))}
        </div>
      </div>

      <div role="group" aria-label={t('settings.skinTone')}>
        <p>{t('settings.skinTone')}</p>
        <div className="character-options">
          {tones.map(([value, color]) => (
            <button type="button" key={value} onClick={() => setTone(value)}
              title={t(`onboarding.filters.${value}`)} aria-label={t(`onboarding.filters.${value}`)}
              className="character-tone" aria-pressed={tone === value} style={{ background: color }}>
              {value === 'all' && <span aria-hidden="true">{t('onboarding.filters.all')}</span>}
            </button>
          ))}
        </div>
      </div>

      {/* Setup keeps navigation below its scrolling grid. On profile pages the list can be long. */}
      {inline && skip}
      <div className="character-grid" key={group + tone}>
        {filtered.length === 0 && (
          <div className="character-empty" role="status">
            {!manifestLoaded ? t('common.loading') : t('onboarding.noneFound')}
            {(group !== 'all' || tone !== 'all') && (
              <button type="button" className="character-filter" onClick={() => {
                setGroup('all');
                setTone('all');
                all.current?.focus();
              }}>{t('onboarding.resetFilters')}</button>
            )}
          </div>
        )}
        {filtered.map(char => {
          const selected = selectedCharacterId === char.id;
          const adult = char.ageGroup === 'adult';
          const description = adult ? t('onboarding.portraits.' + char.id, char.description)
            : i18n.resolvedLanguage === 'en' ? char.description : t('onboarding.filters.' + char.gender);
          return (
            <button type="button" key={char.id} data-character={char.id} className="character-choice"
              aria-label={char.name + ' · ' + description}
              aria-pressed={selected} onClick={() => onSelect(char.id)}>
              {selected && <b aria-hidden="true">✓</b>}
              <Avatar characterId={char.id} size={80} />
              <span>{char.name}</span>
              {adult && group !== 'adults' && <small>{t('onboarding.adultLabel')}</small>}
            </button>
          );
        })}
      </div>
      {failed && (
        <div role="alert" className="character-save-error" ref={node => node?.scrollIntoView({ block: 'nearest' })}>
          {t('onboarding.avatarSaveFailed')}
        </div>
      )}
      {!inline && skip}
    </div>
  );
}
