import { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useBoardStore } from '../../store/boardStore';
import { useModalA11y } from '../../hooks/useModalA11y';
import type { BoardLink } from '../../utils/backup';

interface Props {
  link: BoardLink | 'invalid';
  onClose: () => void;
}

export function BoardLinkDialog({ link, onClose }: Props) {
  const { t } = useTranslation();
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const lock = useRef(false);
  const close = () => { if (!lock.current) onClose(); };
  const dialog = useModalA11y(true, close);
  const summary = link === 'invalid' ? null : link.summary;
  const importing = link !== 'invalid' && 'commit' in link;
  const nativeShare = typeof navigator.share === 'function';
  const title = t(link === 'invalid' ? 'boardLink.invalid' : importing ? 'boardLink.receive' : 'boardLink.send');

  useLayoutEffect(() => {
    if (result || failed) {
      const feedback = dialog.current?.querySelector<HTMLElement>('[data-feedback]');
      feedback?.focus({ preventScroll: true });
      if (result && dialog.current) dialog.current.scrollTop = 0;
      feedback?.scrollIntoView({ block: 'nearest' });
    }
  }, [dialog, result, failed]);

  async function confirm() {
    if (lock.current || link === 'invalid') return;
    lock.current = true;
    setBusy(true);
    setFailed(false);
    try {
      if ('commit' in link) {
        await link.commit();
        setResult(t('boardLink.added'));
        // An import never replaces the active board, sentence or typed draft.
        const board = useBoardStore.getState();
        if (board.currentBoardId === 'home') {
          try { await board.loadSymbols('home'); }
          catch { setResult(t('boardLink.refresh')); }
        }
      } else if (nativeShare) {
        await navigator.share({ title: link.summary.name, url: link.url });
        onClose();
      } else {
        await navigator.clipboard.writeText(link.url);
        setResult(t('boardLink.copied'));
      }
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) setFailed(true);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="modal-overlay">
      <div ref={dialog} className="replace-dialog board-link-dialog" role="dialog" aria-modal="true"
        aria-labelledby="board-link-title" aria-describedby="board-link-details" tabIndex={-1}>
        <h2 id="board-link-title" tabIndex={-1} data-modal-start>{title}</h2>
        <div id="board-link-details">
          {summary && <h3 dir="auto">{summary.name}</h3>}
          {link === 'invalid' ? <p role="alert">{t('boardLink.invalidHint')}</p>
            : result ? <p role="status" data-feedback tabIndex={-1}>{result}</p>
            : (
              <>
                <dl>
                  {(['tiles', 'words', 'pictures', 'recordings', 'hidden'] as const).map(key => (
                    <div key={key}><dt>{t(`boardLink.${key}`)}</dt><dd>{link.summary[key]}</dd></div>
                  ))}
                </dl>
                {link.summary.tiles > link.summary.words && <p>{t('boardLink.links')}</p>}
                <p>{t(importing ? 'boardLink.importHint' : 'boardLink.shareHint')}</p>
                {'warning' in link && link.warning && <p role="alert">{link.warning}</p>}
                {failed && <p role="alert" data-feedback tabIndex={-1}>{t(importing ? 'boardLink.importFailed' : 'boardLink.shareFailed')}</p>}
              </>
            )}
        </div>
        <div className="replace-buttons">
          <button className="settings-action-btn cancel" onClick={close} aria-disabled={busy}>
            {t(result || !summary ? 'boardLink.close' : 'boardLink.cancel')}
          </button>
          {summary && !result && (
            <button className="settings-action-btn" disabled={busy} onClick={confirm}>
              {t(importing ? 'boardLink.import' : nativeShare ? 'boardLink.share' : 'boardLink.copy')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
