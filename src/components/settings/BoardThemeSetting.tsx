import { useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useSettingsStore } from '../../store/settingsStore';

export function BoardThemeSetting() {
  const { t } = useTranslation();
  const { boardTheme, themeSaving, themeError, setBoardTheme } = useSettingsStore();

  const warning = useRef<HTMLParagraphElement>(null);
  const choosing = useRef(false);

  useLayoutEffect(() => {
    if (themeSaving || !choosing.current) return;
    choosing.current = false;
    warning.current?.scrollIntoView({ block: 'nearest' });
  }, [themeSaving, themeError]);

  return (
    <section className="theme-setting" aria-labelledby="theme-title">
      <h3 id="theme-title">{t('boardTheme.title')}</h3>
      <p id="theme-hint">{t('boardTheme.hint')}</p>
      <div className="theme-options" role="group" aria-labelledby="theme-title" aria-describedby="theme-hint">
        {(['classic', 'ocean'] as const).map(theme => (
          <button key={theme} type="button" id={`theme-${theme}`} aria-pressed={boardTheme === theme}
            aria-disabled={themeSaving} onClick={() => {
              if (themeSaving) return;
              choosing.current = theme !== boardTheme;
              void setBoardTheme(theme);
            }}>
            <span className="theme-sample" aria-hidden="true">
              <span className="theme-toolbar"><i /><i /><i /><i /></span>
              <span className="theme-tiles"><i /><i /><i /><i /></span>
            </span>
            <span className="theme-name">
              {boardTheme === theme && <span aria-hidden="true">✓ </span>}
              {t(`boardTheme.${theme}`)}
            </span>
          </button>
        ))}
      </div>
      {themeError && <p ref={warning} role="alert">{t('boardTheme.error')}</p>}
    </section>
  );
}
