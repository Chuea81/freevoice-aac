import { useState, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useUserProfileStore, type CommunicationLevel } from '../store/userProfileStore';
import { useCharacterStore } from '../store/characterStore';
import { Avatar } from '../components/Avatar/Avatar';
import { BoardIcon } from '../components/BoardIcon';
import { useSettingsStore } from '../store/settingsStore';
import { CharacterPicker } from '../components/CharacterPicker/CharacterPicker';

const COUNTRIES = [
  'United States', 'Canada', 'United Kingdom', 'Australia', 'New Zealand',
  'Ireland', 'India', 'Other',
];

const COMMUNICATION_LEVELS: CommunicationLevel[] = ['beginner', 'intermediate', 'advanced'];

interface Props {
  onBack: () => void;
}

export function Profile({ onBack }: Props) {
  const ocean = useSettingsStore(s => s.boardTheme === 'ocean');
  const profile = useUserProfileStore((s) => s.profile);
  const updateField = useUserProfileStore((s) => s.updateField);
  const saveNow = useUserProfileStore((s) => s.saveNow);
  const status = useUserProfileStore(s => s.status);
  const loaded = useUserProfileStore(s => s.loaded);
  const { t } = useTranslation();
  const email = useRef<HTMLInputElement>(null);
  const error = status === 'invalid' || status === 'failed';

  const selectedCharacterId = useCharacterStore((s) => s.selectedCharacterId);

  const avatarButton = useRef<HTMLButtonElement>(null);
  const [showPicker, setShowPicker] = useState(false);
  const submit = async (close: boolean) => {
    if (await saveNow()) {
      if (close) onBack();
    } else if (useUserProfileStore.getState().status === 'invalid') {
      email.current?.focus();
    }
  };

  return (
    <div className="profile-page">
      <div className="profile-header">
        <button className="profile-back-btn" onClick={() => loaded ? void submit(true) : onBack()} aria-label={t('profile.close')}>{t('settings.back')}</button>
        <h1 className="profile-title">{t('profile.title')}</h1>
        <div className={`profile-saved-flash${status === 'saved' ? ' on' : ''}`} aria-live="polite">
          {status === 'saved' ? t('profile.saved') : ''}
        </div>
      </div>

      {error && (
        <div className="profile-error" role="alert">
          <span id="profile-save-error">{t('profile.' + status)}</span>
          <button type="button" onClick={onBack}>{t('profile.leave')}</button>
        </div>
      )}
      {!loaded ? (
        <div role="status">{status === 'unavailable' ? t('profile.unavailable') : t('common.loading')}</div>
      ) : (
        <div className="profile-scroll">
          <p className="profile-privacy-note">{ocean && <BoardIcon name="lock" />}{t('profile.privacy')}</p>

          {/* ── Avatar ── */}
          <section className="profile-section profile-avatar-section">
            <div className="profile-avatar-frame">
              {selectedCharacterId ? (
                <Avatar characterId={selectedCharacterId} size={120} aria-label={t('profile.avatar')} />
              ) : (
                <div className="profile-avatar-empty" aria-hidden="true">👋</div>
              )}
            </div>
            <button
              type="button"
              className="profile-avatar-change-btn"
              ref={avatarButton}
              onClick={() => setShowPicker((v) => !v)}
              aria-expanded={showPicker}
            >
              {showPicker ? t('settings.done') : t('settings.changeAvatar')}
            </button>
            {showPicker && (
              <div className="profile-avatar-picker">
                <CharacterPicker onSaved={() => { setShowPicker(false); avatarButton.current?.focus(); }} showSkipOption />
              </div>
            )}
          </section>

          {/* ── Identity ── */}
          <section className="profile-section">
            <h2 className="profile-section-title">{ocean && <BoardIcon name="person" />}{t('profile.identity')}</h2>
            <div className="profile-row-pair">
              <Field label={t('profile.first')}>
                <input
                  type="text"
                  value={profile.firstName}
                  onChange={(e) => updateField('firstName', e.target.value)}
                  autoComplete="given-name"
                />
              </Field>
              <Field label={t('profile.last')}>
                <input
                  type="text"
                  value={profile.lastName}
                  onChange={(e) => updateField('lastName', e.target.value)}
                  autoComplete="family-name"
                />
              </Field>
            </div>
            <Field label={t('profile.preferred')}>
              <input
                type="text"
                value={profile.preferredName}
                onChange={(e) => updateField('preferredName', e.target.value)}
                autoComplete="nickname"
                placeholder={t('profile.nickname')}
              />
            </Field>
            <Field label={t('profile.birth')}>
              <input
                type="date"
                value={profile.dateOfBirth}
                onChange={(e) => updateField('dateOfBirth', e.target.value)}
                max={new Date().toISOString().slice(0, 10)}
              />
            </Field>
          </section>

          {/* ── Location ── */}
          <section className="profile-section">
            <h2 className="profile-section-title">{ocean && <BoardIcon name="globe" />}{t('profile.location')}</h2>
            <Field label={t('profile.city')}>
              <input
                type="text"
                value={profile.city}
                onChange={(e) => updateField('city', e.target.value)}
                autoComplete="address-level2"
              />
            </Field>
            <div className="profile-row-pair">
              <Field label={t('profile.region')}>
                <input type="text" autoComplete="address-level1" value={profile.state}
                  onChange={e => updateField('state', e.target.value)} />
              </Field>
              <Field label={t('profile.country')}>
                <select
                  value={profile.country}
                  onChange={(e) => updateField('country', e.target.value)}
                >
                  {COUNTRIES.map((c) => (
                    <option key={c} value={c}>{t('profile.countries.' + c, c)}</option>
                  ))}
                </select>
              </Field>
            </div>
          </section>

          {/* ── About Me ── */}
          <section className="profile-section">
            <h2 className="profile-section-title">{ocean && <BoardIcon name="edit" />}{t('profile.about')}</h2>
            <Field label={t('profile.notes')} hint={t('profile.notesHint')}>
              <textarea
                rows={4}
                value={profile.aboutMe}
                onChange={(e) => updateField('aboutMe', e.target.value)}
                placeholder={t('profile.notesExample')}
              />
            </Field>
          </section>

          {/* ── Caregiver ── */}
          <section className="profile-section">
            <h2 className="profile-section-title">{ocean && <BoardIcon name="person" />}{t('profile.caregiver')}</h2>
            <Field label={t('profile.contactName')} hint={t('profile.contactHint')}>
              <input
                type="text"
                value={profile.caregiverName}
                onChange={(e) => updateField('caregiverName', e.target.value)}
              />
            </Field>
            <Field label={t('profile.contactEmail')}>
              <input
                ref={email}
                type="email"
                aria-invalid={status === 'invalid'}
                aria-describedby={status === 'invalid' ? 'profile-save-error' : undefined}
                value={profile.caregiverEmail}
                onChange={(e) => updateField('caregiverEmail', e.target.value)}
                autoComplete="email"
                placeholder="email@example.com"
              />
            </Field>
          </section>

          {/* ── Communication Level ── */}
          <section className="profile-section">
            <h2 className="profile-section-title">{ocean && <BoardIcon name="chat" />}{t('profile.level')}</h2>
            <div className="profile-comm-options" role="radiogroup" aria-label={t('profile.level')}>
              {COMMUNICATION_LEVELS.map((opt, index) => {
                const active = profile.communicationLevel === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    tabIndex={active || (!profile.communicationLevel && index === 0) ? 0 : -1}
                    onKeyDown={e => {
                      const delta = ['ArrowRight', 'ArrowDown'].includes(e.key) ? 1 :
                        ['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : 0;
                      if (!delta) return;
                      e.preventDefault();
                      const next = (index + delta + COMMUNICATION_LEVELS.length) % COMMUNICATION_LEVELS.length;
                      updateField('communicationLevel', COMMUNICATION_LEVELS[next]);
                      e.currentTarget.parentElement?.querySelectorAll('button')[next]?.focus();
                    }}
                    className={`profile-comm-option${active ? ' active' : ''}`}
                    onClick={() => updateField('communicationLevel', opt)}
                  >
                    <span className="profile-comm-label">{t('profile.' + opt)}</span>
                    <span className="profile-comm-hint">{t('profile.' + opt + 'Hint')}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* ── Save & privacy ── */}
          <section className="profile-section profile-actions">
            <button type="button" className="profile-save-btn" disabled={status === 'saving'} onClick={() => void submit(false)}>
              {t('profile.save')}
            </button>
          </section>
        </div>
      )}
    </div>
  );
}

interface FieldProps {
  label: string;
  hint?: string;
  children: React.ReactNode;
}

function Field({ label, hint, children }: FieldProps) {
  return (
    <label className="profile-field">
      <span className="profile-field-label">{label}</span>
      {children}
      {hint && <span className="profile-field-hint">{hint}</span>}
    </label>
  );
}
