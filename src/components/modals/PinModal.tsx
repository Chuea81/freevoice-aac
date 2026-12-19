import { useState, useCallback, useLayoutEffect } from 'react';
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

// Mounted anew for each operation. No digits survive closing or changing modes.
export function PinModal({ pinMode }: { pinMode: PinMode }) {
  const unlock = useParentStore((s) => s.unlock);
  const closePinModal = useParentStore((s) => s.closePinModal);
  const setPin = useParentStore((s) => s.setPin);
  const verifyPin = useParentStore((s) => s.verifyPin);
  const clearPin = useParentStore((s) => s.clearPin);
  const runPendingAction = useParentStore((s) => s.runPendingAction);
  const { t } = useTranslation();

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

  useLayoutEffect(() => {
    if (digits.length !== 4) return;
    let current = true;
    const submit = async () => {
      if (step === 'verify') {
        const ok = await verifyPin(digits);
        if (!current) return;
        if (!ok) {
          setError(t('pin.wrong', 'Wrong PIN'));
          setDigits('');
        } else if (pinMode === 'change') {
          setDigits('');
          setStep('enter');
        } else if (pinMode === 'remove') {
          await clearPin();
        } else if (pinMode === 'confirm') {
          runPendingAction();
        } else if (pinMode === 'unlock') {
          unlock();
        }
      } else if (step === 'enter') {
        setSavedNewPin(digits);
        setDigits('');
        setStep('confirm');
      } else if (digits !== savedNewPin) {
        setError(t('pin.mismatch', 'PINs do not match'));
        setDigits('');
      } else {
        await setPin(savedNewPin);
      }
    };
    void submit().catch(() => {
      if (current) {
        setError(t('pin.failed', 'Could not complete the PIN check. Please try again.'));
        setDigits('');
      }
    });
    return () => { current = false; };
  }, [digits, step, pinMode, verifyPin, clearPin, setPin, unlock, runPendingAction, savedNewPin, t]);

  const dialogRef = useModalA11y(true, closePinModal);

  const { title, subtitle } = titles(t, pinMode, step);
  // Only show the "no recovery" warning on the first step of creating a new
  // PIN — that's where the user is actually making the commitment.
  const showForgotWarning = pinMode === 'set' && step === 'enter';

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) closePinModal(); }}>
      <div className="pin-modal" ref={dialogRef} role="dialog" aria-modal="true" aria-label={title} aria-describedby="pin-instruction" tabIndex={-1}
        onKeyDown={(event) => {
          if (event.ctrlKey || event.altKey || event.metaKey || event.nativeEvent.isComposing) return;
          if (event.key !== 'Backspace' && !/^[0-9]$/.test(event.key)) return;
          event.preventDefault();
          if (event.repeat || digits.length === 4) return;
          if (event.key === 'Backspace') handleBackspace();
          else handleDigit(event.key);
        }}
      >
        <div className="pin-instructions">
          <h2 className="pin-title">{title}</h2>
          <p className="pin-subtitle" id="pin-instruction">{subtitle}</p>

          {/* Dot indicators */}
          <div className="pin-dots" role="status">
            <span className="sr-only">{title} · {digits.length} / 4</span>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className={`pin-dot${i < digits.length ? ' filled' : ''}`} />
            ))}
          </div>

          {error && <p className="pin-error" role="alert">{error}</p>}

          {showForgotWarning && (
            <p className="pin-subtitle" style={{ marginTop: 8, fontSize: 12, color: 'var(--danger, #b45309)' }}>
              {t('pin.forgotWarning', '⚠️ If you forget your PIN, you will need to clear the app data to reset it.')}
            </p>
          )}

        </div>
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
              aria-label={key === '⌫' ? t('pin.backspace', 'Backspace') : undefined}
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
