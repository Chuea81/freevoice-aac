import { useEffect, useLayoutEffect, useRef, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useBoardStore } from '../store/boardStore';
import { useSettingsStore } from '../store/settingsStore';
import { useTTS } from '../hooks/useTTS';
import { clearWordPreview } from '../hooks/useWordButton';
import { SpeechBar } from '../components/SpeechBar/SpeechBar';
import { BreadcrumbNav } from '../components/BreadcrumbNav/BreadcrumbNav';
import { SymbolGrid } from '../components/SymbolGrid/SymbolGrid';
import { TabBar } from '../components/TabBar/TabBar';
import { FastPhrasesStrip } from '../components/FastPhrasesStrip/FastPhrasesStrip';
import { CoreWordsBar } from '../components/CoreWordsBar/CoreWordsBar';
import { IosInstallPrompt } from '../components/modals/IosInstallPrompt';
import { AndroidInstallPrompt } from '../components/modals/AndroidInstallPrompt';
import { SymbolSearch } from '../components/modals/SymbolSearch';
import { OnboardingWizard } from '../components/modals/OnboardingWizard';
import { UpdatePrompt } from '../components/UpdatePrompt/UpdatePrompt';
import { useArasaac } from '../hooks/useArasaac';
import { BoardLinkDialog } from '../components/modals/BoardLinkDialog';
import { prepareBoardImport, type BoardLink } from '../utils/backup';
import { Conversation } from './Conversation';
import { useConversation, changeSurface } from '../store/conversation';

// Session only. The same scroll containers serve every board. The requested
// board changes before its rows arrive, so restore against the displayed rows.
const boardOffsets = new Map<string, number[]>();

function useBoardScroll(boardId: string | null) {
  useLayoutEffect(() => {
    if (!boardId) return;
    const containers = ['#root', '.board-content', '#grid-area']
      .map(selector => document.querySelector<HTMLElement>(selector)!);
    const saved = boardOffsets.get(boardId);
    containers.forEach((node, i) => { node.scrollTop = saved?.[i] ?? 0; });
    const remember = () => boardOffsets.set(boardId, containers.map(node => node.scrollTop));
    containers.forEach(node => node.addEventListener('scroll', remember));
    return () => containers.forEach(node => node.removeEventListener('scroll', remember));
  }, [boardId]);
}

interface Props {
  onOpenParentMode: () => void;
  onOpenProfile?: () => void;
}

function WaitingForSettings() {
  const { t } = useTranslation();
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setWaiting(true), 500);
    return () => window.clearTimeout(timer);
  }, []);
  return waiting ? <div className="settings-loading" role="status">{t('common.loading')}</div> : null;
}

export function Board({ onOpenParentMode, onOpenProfile }: Props) {
  const { t } = useTranslation();
  const seedDatabase = useBoardStore((s) => s.seedDatabase);
  const isSeeded = useBoardStore((s) => s.isSeeded);
  const currentBoardId = useBoardStore((s) => s.currentBoardId);
  const onboardingDone = useSettingsStore((s) => s.onboardingDone);
  const showOceanNotice = useSettingsStore(s => s.showOceanNotice);
  const dismissOceanNotice = useSettingsStore(s => s.dismissOceanNotice);
  const loaded = useSettingsStore((s) => s.loaded);
  const [searchOpen, setSearchOpen] = useState(false);
  const preferred = useSettingsStore(s => s.startConversation);
  const chosen = useConversation(s => s.open);
  const talking = chosen ?? preferred;
  // Apply the startup preference only once. A later visit to Settings or
  // an accepted service worker update must keep the surface in use.
  useLayoutEffect(() => {
    if (loaded && onboardingDone && chosen === undefined) useConversation.setState({ open: preferred });
  }, [loaded, onboardingDone, chosen, preferred]);

  const displayedBoardId = useBoardStore(s => s.displayedBoardId);
  useBoardScroll(loaded && isSeeded && onboardingDone && !talking ? displayedBoardId : null);

  // useTTS handles iOS unlock internally via useEffect
  useTTS();
  useArasaac();

  // A pending touch never follows a user across boards, dialogs or sessions.
  useEffect(() => {
    const otherContact = (event: PointerEvent) => {
      if (!(event.target instanceof Element && event.target.closest('.symbol-previewed'))) {
        clearWordPreview();
      }
    };
    window.addEventListener('pointerdown', otherContact, true);
    window.addEventListener('keydown', clearWordPreview, true);
    window.addEventListener('blur', clearWordPreview);
    return () => {
      window.removeEventListener('pointerdown', otherContact, true);
      window.removeEventListener('keydown', clearWordPreview, true);
      window.removeEventListener('blur', clearWordPreview);
      clearWordPreview();
    };
  }, [currentBoardId, searchOpen, talking]);

  // Triple-tap detection for Parent Mode access
  const tapCount = useRef(0);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleTripleTap = useCallback(() => {
    tapCount.current++;
    if (tapCount.current >= 3) {
      tapCount.current = 0;
      if (tapTimer.current) clearTimeout(tapTimer.current);
      onOpenParentMode();
      return;
    }
    if (tapTimer.current) clearTimeout(tapTimer.current);
    tapTimer.current = setTimeout(() => { tapCount.current = 0; }, 800);
  }, [onOpenParentMode]);

  useEffect(() => {
    seedDatabase();
  }, [seedDatabase]);

  const [incoming, setIncoming] = useState<BoardLink | 'invalid' | null>(null);
  useEffect(() => {
    if (!isSeeded || !loaded || !onboardingDone || incoming || searchOpen) return;
    const inspect = () => {
      const url = new URL(window.location.href);
      const fragment = new URLSearchParams(url.hash.slice(1));
      const encoded = fragment.get('board') ?? url.searchParams.get('board');
      if (encoded === null) return;
      changeSurface(false);
      // Consume on inspection so cancellation, bad links and reloads never
      // repeat an import. Preserve unrelated query and fragment parameters.
      url.searchParams.delete('board');
      if (fragment.has('board')) {
        fragment.delete('board');
        url.hash = fragment.toString();
      }
      window.history.replaceState(window.history.state, '', url);
      try { setIncoming(prepareBoardImport(encoded)); }
      catch { setIncoming('invalid'); }
    };
    inspect();
    window.addEventListener('hashchange', inspect);
    return () => window.removeEventListener('hashchange', inspect);
  }, [isSeeded, loaded, onboardingDone, incoming, searchOpen]);

  // Double-tap zoom prevention is handled by CSS touch-action: manipulation
  // (set globally in index.css). No JS preventDefault needed.

  // Seeding can run in parallel with the settings read. Wait to show
  // themed content until App can apply the saved appearance before paint.
  if (!loaded) return <WaitingForSettings />;
  if (!isSeeded) {
    return <div className="board-loading" role="status">{t('common.loading', 'Loading...')}</div>;
  }

  if (!onboardingDone) {
    return <OnboardingWizard />;
  }

  if (talking) return <Conversation onSettings={onOpenParentMode} />;

  return (
    <>
      <h1 className="sr-only">{t('app.title', 'FreeVoice AAC — communication board')}</h1>
      <SpeechBar onOpenSettings={onOpenParentMode} onOpenSearch={() => setSearchOpen(true)} onOpenProfile={onOpenProfile} />
      <div className="parent-tap-zone" onClick={handleTripleTap} aria-hidden="true" />
      <div className="board-content">
        {showOceanNotice && (
          <div className="ocean-notice">
            <p role="status" id="ocean-notice-text">{t('boardTheme.notice')}</p>
            <button type="button" aria-describedby="ocean-notice-text" onClick={dismissOceanNotice}>
              {t('boardTheme.dismiss')}
            </button>
          </div>
        )}
        <div className="board-shortcuts">
          <div className="board-notices">
            <UpdatePrompt />
            <IosInstallPrompt />
            <AndroidInstallPrompt />
          </div>
          <FastPhrasesStrip />
          <BreadcrumbNav />
        </div>
        <div className="word-strips"><CoreWordsBar /></div>
        <SymbolGrid />
      </div>
      <TabBar isParentMode={currentBoardId === 'custom'} />
      {incoming && <BoardLinkDialog link={incoming} onClose={() => setIncoming(null)} />}
      <SymbolSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
