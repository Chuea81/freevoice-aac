import { useState, useEffect, useLayoutEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Board } from './pages/Board';
import { ParentMode } from './pages/ParentMode';
import { Profile } from './pages/Profile';
import { useSettingsStore } from './store/settingsStore';
import { useUserProfileStore } from './store/userProfileStore';
import { useCharacterManifest } from './hooks/useCharacterManifest';
import { GreetingToast } from './components/GreetingToast/GreetingToast';
import { EditModeBanner } from './components/EditModeBanner/EditModeBanner';
import { RTL_LANGUAGES, CJK_LANGUAGES, type SupportedLanguage } from './i18n/index';

function App() {
  const [page, setPage] = useState<'board' | 'parent' | 'profile'>('board');
  const loadFromDb = useSettingsStore((s) => s.loadFromDb);
  const loadProfile = useUserProfileStore((s) => s.loadFromDb);
  const settingsLoaded = useSettingsStore(s => s.loaded);
  const boardTheme = useSettingsStore(s => s.boardTheme);
  const palette = useSettingsStore(s => s.palette);
  const cardStyle = useSettingsStore((s) => s.cardStyle);
  const { i18n } = useTranslation();

  useEffect(() => { loadFromDb(); }, [loadFromDb]);
  useEffect(() => { loadProfile(); }, [loadProfile]);
  useCharacterManifest();

  // Apply both presentation choices before the first board paint.
  useLayoutEffect(() => {
    const root = document.getElementById('root');
    if (!root || !settingsLoaded) return;
    root.className = cardStyle !== 'colors' ? `card-style-${cardStyle}` : '';
    root.toggleAttribute('data-ocean', boardTheme === 'ocean');
    if (palette === 'standard' || cardStyle === 'high-contrast') delete root.dataset.palette;
    else root.dataset.palette = palette;
  }, [settingsLoaded, boardTheme, cardStyle, palette]);

  // RTL + language direction
  useEffect(() => {
    const lang = i18n.language.split('-')[0] as SupportedLanguage;
    const isRTL = RTL_LANGUAGES.includes(lang);
    document.documentElement.dir = isRTL ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;

    // CJK font loading
    if (CJK_LANGUAGES.includes(lang)) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = lang === 'ja'
        ? 'https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;700;900&display=swap'
        : 'https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;700;900&display=swap';
      link.id = 'cjk-font';
      const existing = document.getElementById('cjk-font');
      if (existing) existing.remove();
      document.head.appendChild(link);
    }
  }, [i18n.language]);

  if (page === 'parent') {
    return <ParentMode onBack={() => setPage('board')} onOpenProfile={() => setPage('profile')} />;
  }
  if (page === 'profile') {
    return <Profile onBack={() => setPage('board')} />;
  }

  return (
    <>
      <Board
        onOpenParentMode={() => setPage('parent')}
        onOpenProfile={() => setPage('profile')}
      />
      {settingsLoaded && <GreetingToast />}
      {settingsLoaded && <EditModeBanner />}
    </>
  );
}

export default App;
