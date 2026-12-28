import type { speechTile } from '../data/boardSpeech';
import { useBoardStore } from './boardStore';
import { fillPair } from './firstThenSpeech';
import { useSettingsStore } from './settingsStore';
import { setPartnerMessage, speakMessage } from './speechFeedbackStore';

type Tile = ReturnType<typeof speechTile>;

// Confirmation, navigation and editing happen before this point. Keep speech
// synchronous with the gesture, including for recordings and iOS device voices.
export function activateTile(tile: Tile, pairImage?: string | null, closeSearch?: () => void) {
  const { autoSpeak } = useSettingsStore.getState();
  if (tile.standalone) {
    // A standalone message never fills a slot or touches a pending draft.
    closeSearch?.();
    if (!autoSpeak) setPartnerMessage(tile.phrase);
  } else if (fillPair({ ...tile, imageUrl: pairImage ?? tile.imageUrl })) {
    closeSearch?.();
    return;
  }
  if (autoSpeak) {
    void speakMessage(tile.phrase, tile.audioBlob, tile.audioMime, tile.language).then(outcome => {
      if (outcome === 'failed' && !tile.standalone) closeSearch?.();
    });
  }
  if (!tile.standalone) {
    useBoardStore.getState().addToken(tile.emoji, tile.word?.trim() || tile.label, tile.language, tile);
  }
}
