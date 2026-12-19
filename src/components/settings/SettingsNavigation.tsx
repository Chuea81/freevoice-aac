import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BoardIcon } from '../BoardIcon';

// Keep the same scrollable content and tab order at all sizes. The navigation
// only moves focus to a heading. It never changes the current board or URL.
const sections = [
  ['voice', 'speak'], ['yourCharacter', 'person'], ['boardEditing', 'edit'],
  ['behavior', 'chat'], ['display', 'display'], ['accessibility', 'access'],
  ['boardManagement', 'grid'], ['backup', 'backup'], ['language', 'globe'],
  ['pinLock', 'lock'], ['about', 'info'],
] as const;

function jump(id: string) {
  const heading = document.getElementById('section-' + id);
  heading?.focus({ preventScroll: true });
  heading?.closest('section')?.scrollIntoView({ block: 'start' });
}

export function SettingsJump() {
  const { t } = useTranslation();
  return (
    <select className="settings-jump" aria-label={t('settings.title')}
      value="" onChange={event => jump(event.target.value)}>
      <option value="" disabled>{t('settings.title')}</option>
      {sections.map(([key]) => <option key={key} value={key}>{t('settings.' + key)}</option>)}
    </select>
  );
}

export function SettingsRail() {
  const { t } = useTranslation();
  const [active, setActive] = useState('voice');

  useEffect(() => {
    const scroll = document.querySelector<HTMLElement>('.settings-scroll');
    if (!scroll) return;
    const headings = sections.map(([key]) => [key, document.getElementById('section-' + key)] as const);
    const update = () => {
      const top = scroll.getBoundingClientRect().top;
      const atEnd = scroll.scrollTop + scroll.clientHeight >= scroll.scrollHeight - 1;
      let current = 'voice';
      for (const [key, heading] of headings) {
        if (heading && heading.getBoundingClientRect().top <= top + 64) current = key;
      }
      // Multiple headings can share the final scroll position. Respect the
      // selected destination when the page has no further room to scroll.
      const destination = headings.find(([, heading]) => heading && heading === document.activeElement
        && heading.getBoundingClientRect().top >= top);
      setActive(atEnd ? destination?.[0] ?? 'about' : current);
    };
    update();
    scroll.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      scroll.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  return (
    <nav className="settings-rail" aria-label={t('settings.title')}>
      {sections.map(([key, icon]) => (
        <button type="button" key={key} aria-current={key === active ? 'location' : undefined}
          onClick={() => { setActive(key); jump(key); }}>
          <BoardIcon name={icon} />{t('settings.' + key)}
        </button>
      ))}
    </nav>
  );
}
