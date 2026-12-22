import { useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { dismissSpeechFailure, retryFailedMessage, useSpeechFeedback, usePartnerMessage, setPartnerMessage } from '../../store/speechFeedbackStore';
import { useTouchDelay } from '../../hooks/useTouchDelay';
import { useModalA11y } from '../../hooks/useModalA11y';

export function ShowMessageButton({ composition }: { composition: string }) {
  const { t } = useTranslation();
  const failed = useSpeechFeedback((s) => s.failed);
  const request = usePartnerMessage();
  const shownText = request.text;
  const nativeModal = typeof HTMLDialogElement !== 'undefined' && typeof HTMLDialogElement.prototype.showModal === 'function';
  const dialog = useModalA11y<HTMLDialogElement>(shownText !== null && !nativeModal, () => setPartnerMessage(null));
  const message = failed?.text || composition;
  const show = useTouchDelay(() => setPartnerMessage(message));
  const close = useTouchDelay(() => {
    if (nativeModal) dialog.current?.close();
    setPartnerMessage(null);
  });

  useLayoutEffect(() => {
    const panel = dialog.current;
    if (shownText === null || !panel) return;
    if (nativeModal && !panel.open) panel.showModal();
    // The dialog stays mounted. Each reading starts at the beginning, including
    // after editing or re-opening the same long message.
    const text = panel.querySelector('#partner-message-text');
    if (text) text.scrollTop = 0;
  }, [request, shownText, nativeModal, dialog]);

  return (
    <>
      <button type="button" className="show-message-button" disabled={!message} {...show}>
        {t('speech.showMessage')}
      </button>
      <dialog ref={dialog} className="partner-message" aria-label={t('speech.messageDialog')} role="dialog"
        open={!nativeModal && shownText !== null ? true : undefined} aria-modal="true" tabIndex={-1}
        aria-describedby="partner-message-text" onClose={event => {
          // Native close events are queued. A subsequent shortcut may have
          // already reopened this dialog, even for the very same phrase.
          if (!event.currentTarget.open) setPartnerMessage(null);
        }}>
        <button type="button" className="partner-message-close" {...close}>{t('speech.closeMessage')}</button>
        <p id="partner-message-text" dir="auto">{shownText}</p>
      </dialog>
    </>
  );
}

export function SpeechFailureNotice({ focusSpeak }: { focusSpeak: () => void }) {
  const { t } = useTranslation();
  const { failed, retrying, usingDevice } = useSpeechFeedback();
  const retryButton = useRef<HTMLButtonElement>(null);
  // At high zoom the board scrolls above fixed tabs. Reveal the recovery
  // actions after any Search dialog has returned focus to its opener.
  useLayoutEffect(() => {
    if (!failed || retrying) return;
    const frame = requestAnimationFrame(() => {
      retryButton.current?.closest('.speech-failure')?.scrollIntoView({ block: 'nearest' });
    });
    return () => cancelAnimationFrame(frame);
  }, [failed, retrying]);

  const retry = useTouchDelay(async () => {
    const initiator = retryButton.current;
    const outcome = await retryFailedMessage();
    if (outcome === 'completed' &&
        (document.activeElement === initiator || document.activeElement === document.body)) focusSpeak();
  });
  const dismiss = useTouchDelay(() => {
    dismissSpeechFailure();
    focusSpeak();
  });

  if (!failed || (retrying && usingDevice)) return null;
  return (
    <div className="speech-failure">
      <p role="alert" aria-busy={retrying}>
        <strong>{t('speech.playbackFailed')}</strong>{' '}
        <bdi>{failed.text}</bdi>
      </p>
      <button ref={retryButton} type="button" aria-disabled={retrying} {...retry}>{t('speech.retryPlayback')}</button>
      <button type="button" aria-label={t('speech.dismissFailure')} {...dismiss}><span aria-hidden="true">×</span></button>
    </div>
  );
}
