import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSettingsStore } from '../../store/settingsStore';
import { pilotUrl } from '../../data/pilotPictures';

export function PicturePackSetting() {
  const { t } = useTranslation();
  const { pilotEnabled, pilotBusy, pilotError, setPilot } = useSettingsStore();
  const toggle = useRef<HTMLButtonElement>(null);
  const warning = useRef<HTMLDivElement>(null);
  const [requested, setRequested] = useState<boolean | null>(null);
  const change = (enable: boolean) => {
    setRequested(enable);
    toggle.current?.focus({ preventScroll: true });
    void setPilot(enable);
  };
  useEffect(() => {
    if (requested === null || pilotBusy || document.activeElement !== toggle.current) return;
    if (pilotError) warning.current?.scrollIntoView({ block: 'center' });
    else toggle.current?.scrollIntoView({ block: 'nearest' });
  }, [pilotBusy, pilotError, requested]);
  return (
    <section className="picture-trial" aria-labelledby="trial-label">
      <div className="settings-row">
        <label id="trial-label" htmlFor="picture-pack">{t('pack.title')}</label>
        <button type="button" role="switch" ref={toggle} id="picture-pack" aria-labelledby="trial-label"
          aria-checked={pilotEnabled} aria-describedby="trial-hint" aria-disabled={pilotBusy}
          className={`settings-toggle${pilotEnabled ? ' on' : ''}`}
          onClick={() => change(!pilotEnabled)}>
          {t(pilotEnabled ? 'settings.on' : 'settings.off2')}
        </button>
      </div>
      <div className="picture-examples" aria-hidden="true">
        {(['help', 'wait', 'feeling-cold', 'inhaler', 'oxygen'] as const).map(key =>
          <img key={key + String(pilotEnabled)} src={pilotUrl(key)} alt="" width="48" height="48"
            onError={event => { event.currentTarget.hidden = true; }} />)}
      </div>
      <p id="trial-hint">{t('pack.description')}</p>
      {pilotBusy && <p role="status">{t('pack.checking')}</p>}
      {pilotError && <div role="alert" ref={warning}>
        <p>{t('pack.failed')}</p>
        <div className="picture-actions">
          <button type="button" className="settings-action-btn"
            onClick={() => change(requested ?? !pilotEnabled)}>{t('voicePrompt.retry')}</button>
          {!pilotEnabled && requested !== false &&
            <button type="button" className="settings-action-btn" onClick={() => change(false)}>
              {t('pack.keep')}
            </button>}
        </div>
      </div>}
      <details>
        <summary>{t('pack.about')}</summary>
        <p>{t('pack.credit')}</p>
      </details>
    </section>
  );
}
