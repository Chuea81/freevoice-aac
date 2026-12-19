import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useModalA11y } from '../../hooks/useModalA11y';
import { useParentStore } from '../../store/parentStore';
import { prepareReplacement } from '../../utils/backup';

type Replacement = Awaited<ReturnType<typeof prepareReplacement>>;

export function ReplaceProfile() {
  const { t } = useTranslation();
  const [file, setFile] = useState<File | null>(null);
  const source = useRef<HTMLInputElement>(null);
  return (
    <>
      <button className="settings-action-btn replace-action" onClick={() => source.current?.click()}>
        {t('replace.all')}
      </button>
      <input ref={source} type="file" hidden accept=".json,application/json" onChange={e => {
        setFile(e.target.files?.[0] ?? null);
        e.target.value = '';
      }} />
      {file && <SafetyCopy file={file} close={() => setFile(null)} />}
    </>
  );
}

function SafetyCopy({ file, close }: { file: File; close: () => void }) {
  const { t } = useTranslation();
  const [backup, setBackup] = useState<Replacement | null>(null);
  const [replace, setReplace] = useState<(() => Promise<void>) | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const verifyInput = useRef<HTMLInputElement>(null);
  const pinOpen = useParentStore(s => s.showPinModal);
  const requirePin = useParentStore(s => s.requirePin);
  const dialog = useModalA11y(!pinOpen, () => { if (!busy) close(); });

  useEffect(() => {
    const panel = dialog.current;
    if (!panel || busy || pinOpen) return;
    // A long file name or a previously scrolled step must never hide a new warning.
    panel.scrollTop = 0;
    const target = panel.querySelector<HTMLElement>(error ? '#replace-error' : '#replace-title');
    target?.focus({ preventScroll: true });
    if (error) target?.scrollIntoView({ block: 'nearest' });
  }, [busy, pinOpen, backup, replace, error, dialog]);

  async function download() {
    setBusy(true);
    setError('');
    try {
      const copy = await prepareReplacement(file);
      copy.download();
      setBackup(copy);
    } catch {
      setError(t('replace.prepareError'));
    } finally {
      setBusy(false);
    }
  }

  async function verify(copy: File) {
    if (!backup) return;
    setBusy(true);
    setError('');
    try {
      const commit = await backup.verify(copy);
      if (commit) setReplace(() => commit);
      else setError(t('replace.wrongFile'));
    } catch {
      setError(t('replace.wrongFile'));
    } finally {
      setBusy(false);
    }
  }

  function confirm() {
    if (!replace || busy) return;
    requirePin(async () => {
      setBusy(true);
      try {
        await replace();
        window.location.reload();
      } catch {
        setReplace(null);
        setBackup(null);
        setError(t('replace.writeError'));
        setBusy(false);
      }
    });
  }

  if (pinOpen) return null;
  return (
    <div className="modal-overlay">
      <div ref={dialog} className="replace-dialog safety-copy" role="dialog" aria-modal="true"
        aria-labelledby="replace-title" aria-describedby="replace-step" tabIndex={-1}>
        <div>
          <h2 id="replace-title" data-modal-start tabIndex={-1}>{t('replace.all')}</h2>
          <div aria-live="polite" aria-busy={busy} id="replace-step">
            {replace && backup?.pinNotice && <p id="replace-pin-warning">{t('replace.' + backup.pinNotice)}</p>}
            {replace && <p id="replace-message-warning">{t('replace.clearMessage')}</p>}
            <p>{t(replace ? 'replace.confirm' : backup ? 'replace.verifyHint' : 'replace.start')}</p>
            <strong>{backup && !replace ? backup.name : file.name}</strong>
            {backup?.warning && <p role="alert">{backup.warning}</p>}
          </div>
          {error && <p role="alert" tabIndex={-1} id="replace-error">{error}</p>}
        </div>
        <input ref={verifyInput} type="file" hidden accept=".json,application/json" onChange={e => {
          const copy = e.target.files?.[0];
          e.target.value = '';
          if (copy) void verify(copy);
        }} />
        <div className="replace-buttons">
          <button className="settings-action-btn cancel" onClick={close} disabled={busy}>{t('common.cancel')}</button>
          {replace ? (
            <button className="settings-action-btn replace-action" onClick={confirm} disabled={busy}
              aria-describedby={backup?.pinNotice ? 'replace-message-warning replace-pin-warning' : 'replace-message-warning'}>
              {t('replace.all')}
            </button>
          ) : (
            <>
              <button className="settings-action-btn" onClick={download} disabled={busy}>{t('replace.download')}</button>
              {backup && <button className="settings-action-btn" onClick={() => verifyInput.current?.click()} disabled={busy}>
                {t('replace.verify')}
              </button>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
