import { useState, useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { useParentStore, type PinMode } from '../../store/parentStore';
import { useModalA11y } from '../../hooks/useModalA11y';

// Step machine across modes:
//   unlock: [verify]                       (enter PIN, done)
//   set:    [enter, confirm]               (pick PIN, retype)
//   change: [verify, enter, confirm]       (old PIN, new PIN, retype)
//   remove: [verify]                       (old PIN, then clear)
type Step = 'verify' | 'enter' | 'confirm';

function initialStep(mode: PinMode): Step {
  if (mode === 'set') return 'enter';
  return 'verify';
}

export function PinModal() {
  const showPinModal = useParentStore((s) => s.showPinModal);
  const pinMode = useParentStore((s) => s.pinMode);

  // Mount a brand-new dialog for every opening and every mode. Its digits/step
  // state must never survive into the next session: the auto-advance effect
  // below acts on whatever 4 digits it holds, so a PIN left over from a
  // previous unlock would auto-verify when the dialog reopened in another mode
  // (e.g. unlock → Factory Reset) and run that action without asking.
  if (!showPinModal) return null;
  return <PinDialog key={pinMode} pinMode={pinMode} />;
}

function PinDialog({ pinMode }: { pinMode: PinMode }) {
  const closePinModal = useParentStore((s) => s.closePinModal);
  const setPin = useParentStore((s) => s.setPin);
  const verifyPin = useParentStore((s) => s.verifyPin);
  const clearPin = useParentStore((s) => s.clearPin);
  const runPendingAction = useParentStore((s) => s.runPendingAction);
  const { t } = useTranslation();

  // Fresh per session (see PinModal above), so these start clean every time.
  const [step, setStep] = useState<Step>(() => initialStep(pinMode));
  const [digits, setDigits] = useState('');
  const [savedNewPin, setSavedNewPin] = useState('');
  const [error, setError] = useState('');

  const handleDigit = useCallback((d: string) => {
    setError('');
    setDigits((prev) => (prev.length < 4 ? prev + d : prev));
  }, []);

  const handleBackspace = useCallback(() => {
    setError('');
    setDigits((prev) => prev.slice(0, -1));
  }, []);

  // Auto-advance when 4 digits are entered. Each step does its own work:
  //   verify → verifyPin → advance or error
  //   enter  → remember digits → advance to confirm
  //   confirm → compare against savedNewPin → setPin or error
  useEffect(() => {
    if (digits.length !== 4) return;

    if (step === 'verify') {
      verifyPin(digits).then((ok) => {
        if (!ok) {
          setError(t('pin.wrong', 'Wrong PIN'));
          setDigits('');
          return;
        }
        // unlock: verifyPin already closed the modal via isUnlocked.
        // remove: wipe PIN + disable lock.
        // change: advance to enter-new-PIN step.
        // confirm: authorize one queued sensitive action (e.g. Factory Reset).
        if (pinMode === 'remove') {
          clearPin();
        } else if (pinMode === 'change') {
          setDigits('');
          setStep('enter');
        } else if (pinMode === 'confirm') {
          runPendingAction();
        }
      });
      return;
    }

    if (step === 'enter') {
      setSavedNewPin(digits);
      setDigits('');
      setStep('confirm');
      return;
    }

    if (step === 'confirm') {
      if (digits !== savedNewPin) {
        setError(t('pin.mismatch', 'PINs do not match'));
        setDigits('');
        return;
      }
      setPin(savedNewPin);
    }
  }, [digits, step, pinMode, verifyPin, clearPin, setPin, runPendingAction, savedNewPin, t]);

  const dialogRef = useModalA11y(true, closePinModal);

  const { title, subtitle } = titles(t, pinMode, step);
  // Only show the "no recovery" warning on the first step of creating a new
  // PIN — that's where the user is actually making the commitment.
  const showForgotWarning = pinMode === 'set' && step === 'enter';

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) closePinModal(); }}>
      <div className="pin-modal" ref={dialogRef} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <h2 className="pin-title">{title}</h2>
        <p className="pin-subtitle">{subtitle}</p>

        {/* Dot indicators */}
        <div className="pin-dots">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className={`pin-dot${i < digits.length ? ' filled' : ''}`} />
          ))}
        </div>

        {error && <p className="pin-error">{error}</p>}

        {showForgotWarning && (
          <p className="pin-subtitle" style={{ marginTop: 8, fontSize: 12, color: '#b45309' }}>
            {t('pin.forgotWarning', '⚠️ If you forget your PIN, you will need to clear the app data to reset it.')}
          </p>
        )}

        {/* Numpad */}
        <div className="pin-keypad">
          {['1','2','3','4','5','6','7','8','9','','0','⌫'].map((key) => (
            <button
              key={key || 'empty'}
              className={`pin-key${key === '⌫' ? ' backspace' : ''}${key === '' ? ' empty' : ''}`}
              onClick={() => {
                if (key === '⌫') handleBackspace();
                else if (key) handleDigit(key);
              }}
              disabled={key === ''}
            >
              {key}
            </button>
          ))}
        </div>

        <button className="pin-cancel" onClick={closePinModal}>{t('pin.cancel', 'Cancel')}</button>
      </div>
    </div>
  );
}

function titles(t: TFunction, mode: PinMode, step: Step): { title: string; subtitle: string } {
  if (mode === 'unlock') return { title: t('pin.title', 'Enter PIN'), subtitle: t('pin.unlockSubtitle', 'Enter your 4-digit PIN') };
  if (mode === 'confirm') return { title: t('pin.confirmActionTitle', 'Parent PIN Required'), subtitle: t('pin.confirmActionSubtitle', 'Enter your PIN to confirm this action') };
  if (mode === 'remove') return { title: t('pin.removeTitle', 'Remove PIN Lock'), subtitle: t('pin.removeSubtitle', 'Enter your current PIN to disable the lock') };
  if (mode === 'set') {
    return step === 'enter'
      ? { title: t('pin.createTitle', 'Create a PIN'), subtitle: t('pin.createSubtitle', 'Choose a 4-digit PIN to lock Settings') }
      : { title: t('pin.confirmTitle', 'Confirm PIN'), subtitle: t('pin.confirmSubtitleNew', 'Enter the same PIN again') };
  }
  // change
  if (step === 'verify') return { title: t('pin.changeTitle', 'Change PIN'), subtitle: t('pin.changeVerifySubtitle', 'Enter your current PIN') };
  if (step === 'enter')  return { title: t('pin.newTitle', 'New PIN'), subtitle: t('pin.newSubtitle', 'Choose a new 4-digit PIN') };
  return { title: t('pin.confirmNewTitle', 'Confirm New PIN'), subtitle: t('pin.confirmNewSubtitle', 'Enter the new PIN again') };
}
