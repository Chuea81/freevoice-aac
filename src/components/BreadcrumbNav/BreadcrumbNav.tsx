import { useTranslation } from 'react-i18next';
import { modeFor } from '../../data/boardSpeech';
import { BoardIcon } from '../BoardIcon';
import { useSettingsStore } from '../../store/settingsStore';
import { useBoardStore } from '../../store/boardStore';
import { boardLabel, displaySymbol } from '../../data/boardVocabulary';
import { db } from '../../db';
import { useEffect, useState } from 'react';
import { useTouchDelay } from '../../hooks/useTouchDelay';
import { changeSurface } from '../../store/conversation';

interface CrumbButtonProps {
  label: string;
  home?: boolean;
  active?: boolean;
  isCurrent?: boolean;
  onActivate: () => void;
}

function CrumbButton({ label, home, active, isCurrent, onActivate }: CrumbButtonProps) {
  const delayProps = useTouchDelay(onActivate);
  return (
    <button
      className={`crumb${active ? ' active' : ''}`}
      {...delayProps}
      aria-current={isCurrent ? 'page' : undefined}
    >
      {home && <BoardIcon name="home" />}
      {label}
    </button>
  );
}

export function BreadcrumbNav() {
  const { t, i18n } = useTranslation();
  const ocean = useSettingsStore(s => s.boardTheme === 'ocean');
  const boardId = useBoardStore(s => s.displayedBoardId ?? s.currentBoardId);
  const mode = useSettingsStore(s => modeFor(s.boardSpeech, boardId));
  const navStack = useBoardStore((s) => s.navStack);
  const activeTab = useBoardStore((s) => s.activeTab);
  const navigateToCrumb = useBoardStore((s) => s.navigateToCrumb);
  const [rootLabel, setRootLabel] = useState('Home');
  const openConversation = useTouchDelay(() => changeSurface(true));

  useEffect(() => {
    db.boards.get(activeTab).then((board) => {
      if (board) setRootLabel(board.name);
    });
  }, [activeTab]);

  return (
    <nav id="breadcrumb" className="scroll-none" aria-label={t('speech.crumbs')}>
      <CrumbButton
        label={boardLabel(activeTab, rootLabel, i18n.language)}
        home={ocean && activeTab === 'home' && navStack.length === 0}
        active={navStack.length === 0}
        isCurrent={navStack.length === 0}
        onActivate={() => navigateToCrumb(-1)}
      />

      {navStack.map((step, i) => (
        <span key={i} style={{ display: 'contents' }}>
          <span className="crumb-sep" aria-hidden="true">›</span>
          <CrumbButton
            label={displaySymbol(step.category, i18n.language).label}
            active={i === navStack.length - 1}
            isCurrent={i === navStack.length - 1}
            onActivate={() => navigateToCrumb(i)}
          />
        </span>
      ))}
      {mode !== 'original' && <span className="speech-mode-note">{t(`boardSpeech.${mode}`)}</span>}
      {!navStack.length && <button type="button" className="open-conversation" {...openConversation}>
        <BoardIcon name="chat" />{t('conversation.title')}
      </button>}
    </nav>
  );
}
