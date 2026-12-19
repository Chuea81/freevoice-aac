import { useState, type ReactNode } from 'react';
import { localCatalogArt } from '../data/boardVocabulary';
import { pilotKeys, pilotUrl, type PilotPicture } from '../data/pilotPictures';
import { useSettingsStore } from '../store/settingsStore';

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
  const trial = active && picture && pilotKeys.includes(picture) ? pilotUrl(picture) : undefined;
  const src = trial && trial !== failed ? trial : localCatalogArt(pictureId);
  if (!src || src === failed) return children ?? null;
  return <img className={trial === src ? `pilot-image ${className}` : className}
    data-picture={trial === src ? picture : undefined}
    src={src} onError={() => setFailed(src)} alt="" draggable={false} />;
}
