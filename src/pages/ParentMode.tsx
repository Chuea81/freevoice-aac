import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParentStore } from '../store/parentStore';
import { Settings } from './Settings';
import { PinModal } from '../components/modals/PinModal';

interface Props {
  onBack: () => void;
  onOpenProfile: () => void;
}

export function ParentMode({ onBack, onOpenProfile }: Props) {
  const { t } = useTranslation();
  const [ready, setReady] = useState(false);
  const showPinModal = useParentStore(s => s.showPinModal);
  const pinMode = useParentStore(s => s.pinMode);
  const lock = useParentStore(s => s.lock);
  const isUnlocked = useParentStore((s) => s.isUnlocked);
  const pinSet = useParentStore((s) => s.pinSet);
  const pinEnabled = useParentStore((s) => s.pinEnabled);
  const checkPinSet = useParentStore((s) => s.checkPinSet);
  const openPinModal = useParentStore((s) => s.openPinModal);

  // Load PIN state from Dexie on mount so we know whether the lock is enabled
  // before we decide to render Settings or prompt for the PIN.
  useEffect(() => {
    let current = true;
    void checkPinSet().then(() => {
      if (current) setReady(true);
    }).catch(() => {
      // Never show Settings if the persisted lock cannot be checked.
      if (current) onBack();
    });
    return () => { current = false; };
  }, [checkPinSet, onBack]);

  const leave = () => {
    lock();
    onBack();
  };

  // Settings is open by default. Only prompt for a PIN when the user has
  // explicitly enabled the lock AND actually stored a PIN hash.
  useEffect(() => {
    if (ready && pinEnabled && pinSet && !isUnlocked) {
      openPinModal('unlock');
    }
  }, [ready, pinEnabled, pinSet, isUnlocked, openPinModal]);

  if (!ready) return (
    <div className="settings-header">
      <button className="settings-back-btn" onClick={leave}>{t('settings.back', '← Back')}</button>
      <span role="status">{t('common.loading', 'Loading...')}</span>
    </div>
  );
  const gated = pinEnabled && pinSet && !isUnlocked;

  return (
    <>
      {showPinModal && <PinModal key={pinMode} pinMode={pinMode} />}
      {!gated ? (
        <Settings onBack={leave} onOpenProfile={() => { lock(); onOpenProfile(); }} />
      ) : (
        <div className="settings-page">
          <div className="settings-header">
            <button className="settings-back-btn" onClick={leave}>{t('settings.back', '← Back')}</button>
            <h1 className="settings-title">{t('settings.title', 'Settings')}</h1>
            <div />
          </div>
          <div className="empty-state settings-locked">
            <div className="empty-state-icon" aria-hidden="true">🔒</div>
            <p>{t('parentMode.locked', 'Enter PIN to access settings')}</p>
            {!showPinModal && (
              <button type="button" autoFocus className="settings-action-btn" onClick={() => openPinModal('unlock')}>
                {t('pin.title')}
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
