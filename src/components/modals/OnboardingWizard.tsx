import { useState, useCallback, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useUserProfileStore } from '../../store/userProfileStore';
import { useSettingsStore } from '../../store/settingsStore';
import { useCharacterStore } from '../../store/characterStore';
import { CharacterPicker } from '../CharacterPicker/CharacterPicker';
import { changeSurface } from '../../store/conversation';
import { BoardIcon } from '../BoardIcon';

export function OnboardingWizard() {
  const { t } = useTranslation();
  const [step, setStep] = useState(-1);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus();
  }, [step]);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const alertRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (saveError) alertRef.current?.focus();
  }, [saveError]);
  const setOnboardingDone = useSettingsStore((s) => s.setOnboardingDone);
  const selectedCharacterId = useCharacterStore((s) => s.selectedCharacterId);
  const characters = useCharacterStore((s) => s.characters);

  const selectedChar = characters.find(c => c.id === selectedCharacterId);

  const handleFinish = useCallback(async () => {
    if (saving) return;
    if (name.trim()) {
      setSaving(true);
      setSaveError('');
      const profile = useUserProfileStore.getState();
      if (profile.loaded) profile.updateField('preferredName', name.trim());
      if (!profile.loaded || !await profile.saveNow()) {
        const { status } = useUserProfileStore.getState();
        setSaving(false);
        setSaveError(!profile.loaded ? 'unavailable' : status === 'invalid' ? 'invalid' : 'failed');
        return;
      }
    }
    setOnboardingDone(true);
  }, [name, saving, setOnboardingDone]);

  if (step === -1) {
    return (
      <main className="onboarding-overlay welcome">
        <div className="welcome-content">
          <svg className="welcome-mark" viewBox="0 0 184 118" fill="none" aria-hidden="true">
            <path d="M117 36h28a25 25 0 0 1 25 25v9a25 25 0 0 1-14 22l4 16-25-13h-18a25 25 0 0 1-25-25v-9a25 25 0 0 1 25-25Z" fill="#FFCE66" />
            <path d="M137 57v18m11-14v10m-22-8v6" stroke="#79450B" strokeWidth="6" strokeLinecap="round"/>
            <path d="M50 10h32a38 38 0 0 1 0 76H64L31 105l6-21A38 38 0 0 1 50 10Z" fill="#20774F"/>
            <g stroke="white" strokeLinecap="round" strokeWidth="7">
              <path d="M48 39v6m34-6v6m-29 13q12 14 24 0"/>
            </g>
            <path d="M132 19l6-10m5 19 11-5" stroke="#20774F" strokeWidth="5" strokeLinecap="round"/>
          </svg>
          <h1>FreeVoice</h1>
          <p>{t('onboarding.intro')}</p>
          <button type="button" className="welcome-start" onClick={() => { changeSurface(false); void handleFinish(); }}>
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M3 9h4l5-5v16l-5-5H3Z" fill="currentColor" strokeLinejoin="round"/>
              <path d="M16 8q4 4 0 8m3-11q7 7 0 14"/>
            </svg>
            {t('onboarding.startTalking')}
          </button>
          <button type="button" className="welcome-conversation" onClick={() => { changeSurface(true); void handleFinish(); }}>
            <BoardIcon name="type" />{t('conversation.welcome')}
          </button>
          <button type="button" className="welcome-setup" onClick={() => setStep(0)}>
            {t('onboarding.setup')}
          </button>
          <small>{t('onboarding.later')}</small>
        </div>
      </main>
    );
  }

  return (
    <div className={step === 1 ? "onboarding-overlay choose-character" : "onboarding-overlay"}>
      <div key={step} className="onboarding-card">
        {/* Step indicators */}
        <div className="onboarding-steps">
          {[0, 1, 2].map((i) => (
            <div key={i} className={`onboarding-dot${step === i ? ' active' : ''}${step > i ? ' done' : ''}`} />
          ))}
        </div>

        {/* Step 0: Name */}
        {step === 0 && (
          <>
            <h1 ref={title} tabIndex={-1} className="onboarding-title">{t('onboarding.setup')}</h1>
            <p className="onboarding-subtitle">{t('onboarding.optional')}</p>
            <div className="onboarding-field">
              <label htmlFor="onboarding-name">{t('onboarding.nameLabel', "What's your name?")}</label>
              <input
                id="onboarding-name"
                type="text"
                placeholder={t('onboarding.namePlaceholder', 'e.g. Alex')}
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={30}
              />
            </div>
            <div className="onboarding-nav">
              <button className="onboarding-back" onClick={() => { setName(''); setStep(-1); }}>{t('onboarding.back')}</button>
              <button className="onboarding-next" onClick={() => setStep(1)}>{t('onboarding.next')}</button>
            </div>
          </>
        )}

        {/* Step 1: Character picker (replaces skin tone) */}
        {step === 1 && (
          <>
            <h1 ref={title} tabIndex={-1} className="onboarding-title">
              {t('onboarding.chooseCharacter', 'Choose a character')}
            </h1>
            <p className="onboarding-subtitle">
              {t('onboarding.characterSubtitle')}
            </p>

            <CharacterPicker showSkipOption />

            <div className="onboarding-nav">
              <button className="onboarding-back" onClick={() => setStep(0)}>{t('onboarding.back', 'Back')}</button>
              <button className="onboarding-next" onClick={() => setStep(2)}>{t('onboarding.next', 'Next')}</button>
            </div>
          </>
        )}

        {/* Step 2: Tips */}
        {step === 2 && (
          <>
            <h1 ref={title} tabIndex={-1} className="onboarding-title">{t('onboarding.allSet', "You're all set!")}</h1>
            <p className="onboarding-subtitle">
              {t('onboarding.tips', 'Tap symbols to build sentences. Tap SPEAK to say them aloud.\n\nTriple-tap the top-right corner for parent settings.')}
            </p>
            <div className="onboarding-tips">
              <div className="onboarding-tip">{t('onboarding.tip1', '🔊 Tap any card to speak')}</div>
              <div className="onboarding-tip">{t('onboarding.tip2', '⭐ MY WORDS tab for custom phrases')}</div>
              <div className="onboarding-tip">{t('onboarding.tip3', '🔒 Triple-tap top-right for settings')}</div>
            </div>
            {saveError && (
              <div className="onboarding-save-error">
                <p role="alert" ref={alertRef} tabIndex={-1}>{t('profile.' + saveError)}</p>
                <button className="onboarding-back" onClick={() => setOnboardingDone(true)}>{t('profile.leave')}</button>
              </div>
            )}
            <div className="onboarding-nav">
              <button className="onboarding-back" disabled={saving} onClick={() => { setSaveError(''); setStep(1); }}>{t('onboarding.back', 'Back')}</button>
              <button className="onboarding-next done" disabled={saving} onClick={handleFinish}>
                {saving ? t('buttonEditor.saving') : saveError ? t('profile.save') : selectedChar ? t('onboarding.startWith', 'Start with {{name}}', { name: selectedChar.name }) : t('onboarding.startApp', 'Start FreeVoice')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
