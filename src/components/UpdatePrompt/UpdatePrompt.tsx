import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isSpeaking, useSpeechActive } from '../../hooks/useTTS';
import { saveMessage } from '../../store/updateMessage';

let registration: Promise<ServiceWorkerRegistration> | undefined;

export function UpdatePrompt() {
  const { t } = useTranslation();
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [deferred, setDeferred] = useState(false);
  const [failed, setFailed] = useState(false);
  const [applying, setApplying] = useState(false);
  const accepting = useRef(false);
  const speaking = useSpeechActive();

  useEffect(() => {
    if (!import.meta.env.PROD || !navigator.serviceWorker) return;
    let mounted = true;
    const events = new AbortController();
    const options = { signal: events.signal };
    registration ??= navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js');
    registration.then(reg => {
      if (!mounted) return;
      function discover() {
        const pending = reg.waiting;
        if (pending && navigator.serviceWorker.controller) setWaiting(pending);
      }
      function watchInstall() {
        reg.installing?.addEventListener('statechange', discover, options);
        discover();
      }
      reg.addEventListener('updatefound', watchInstall, options);
      watchInstall();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && reg.waiting) {
          setDeferred(false);
          discover();
        }
      }, options);
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        // Another tab can accept an update. Never reload this one on its behalf.
        if (!accepting.current) {
          setWaiting(null);
          return;
        }
        accepting.current = false;
        setApplying(false);
        if (isSpeaking() || document.querySelector('[role="dialog"][aria-modal="true"]:not(dialog), dialog[open]') || !saveMessage()) {
          setFailed(true);
          return;
        }
        window.location.reload();
      }, options);
    }).catch(() => { registration = undefined; });
    return () => {
      mounted = false;
      events.abort();
    };
  }, []);

  function accept() {
    if (!waiting || isSpeaking() || accepting.current) return;
    setFailed(false);
    if (waiting.state === 'activated' || waiting.state === 'activating') {
      if (saveMessage()) window.location.reload();
      else setFailed(true);
      return;
    }
    accepting.current = true;
    setApplying(true);
    try {
      waiting.postMessage({ type: 'SKIP_WAITING' });
    } catch {
      accepting.current = false;
      setApplying(false);
      setFailed(true);
    }
  }

  if (!waiting || deferred) return <div className="sr-only" role="status" aria-live="polite" />;
  return (
    <div className="update-banner">
      <div role="status" aria-live="polite">
        <strong>{t('update.title')}</strong>
        {failed ? t('update.error') : speaking ? t('update.wait') : t('update.subtitle')}
      </div>
      <button disabled={applying || speaking} onClick={accept}>{t('update.button')}</button>
      <button onClick={() => {
        accepting.current = false;
        setDeferred(true);
      }}>{t('update.later')}</button>
    </div>
  );
}
