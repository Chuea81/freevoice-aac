import { useState, type ReactNode } from 'react';
import { localCatalogArt } from '../data/boardVocabulary';
import { pilotKeys, pilotUrl, type PilotPicture } from '../data/pilotPictures';
import { useSettingsStore } from '../store/settingsStore';

// Some emoji fonts draw Square as a diamond, Rectangle as a square and
// Pink as a heart. Use the verified catalog identity on every surface.
const geometry = new Map([
  ['default-1004', <circle cx="24" cy="24" r="21" fill="#ff86ba" stroke="#d44382" strokeWidth="2" />],
  ['default-1009', <rect x="4" y="4" width="40" height="40" rx="2" fill="#5198ea" stroke="#2469b6" strokeWidth="2" />],
  ['default-1012', <rect x="2" y="12" width="44" height="24" rx="2" fill="#996451" stroke="#633c30" strokeWidth="2" />],
]);

// Keep the fallback specific to each surface (emoji, familiar Health image,
// or plain text). A saved message can outlive the installed artwork version.
export function PilotImage({ picture, pictureId, className = '', children }: {
  picture?: PilotPicture;
  pictureId?: string;
  className?: string;
  children?: ReactNode;
}) {
  const active = useSettingsStore(s => s.pilotEnabled);
  const [failed, setFailed] = useState<string>();
  const shape = pictureId && geometry.get(pictureId);
  if (shape) return <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">{shape}</svg>;
  const trial = active && picture && pilotKeys.includes(picture) ? pilotUrl(picture) : undefined;
  const src = trial && trial !== failed ? trial : localCatalogArt(pictureId);
  if (!src || src === failed) return children ?? null;
  return <img className={trial === src ? `pilot-image ${className}` : className}
    data-picture={trial === src ? picture : undefined}
    src={src} onError={() => setFailed(src)} alt="" draggable={false} />;
}
