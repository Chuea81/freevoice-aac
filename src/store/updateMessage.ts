import { useBoardStore } from './boardStore';
import { useFirstThenStore } from './firstThenStore';
import { useConversation } from './conversation';

// A deliberate update crosses one reload in this tab. Ordinary composition,
// navigation, deferral and speech never write unfinished messages to storage.
const key = 'fv-pending-update-v1';

function snapshot() {
  const { outputTokens, draft, draftLanguage, keyboardOpen, currentBoardId, activeTab, navStack } = useBoardStore.getState();
  const { mode, firstSlot, thenSlot, activeSlot, lastFilled } = useFirstThenStore.getState();
  return {
    conversation: useConversation.getState(),
    time: Date.now(), outputTokens, draft, draftLanguage, keyboardOpen, currentBoardId, activeTab,
    navStack: navStack.map(({ boardId, category }) => ({
      boardId, category: { ...category, imageUrl: undefined, audioBlob: undefined },
    })),
    mode, firstSlot, thenSlot, activeSlot, lastFilled,
  };
}

export function saveMessage() {
  try {
    const message = JSON.stringify(snapshot());
    sessionStorage.setItem(key, message);
    return sessionStorage.getItem(key) === message;
  } catch {
    return false;
  }
}

export function restoreMessage() {
  try {
    const value = sessionStorage.getItem(key);
    if (!value) return;
    sessionStorage.removeItem(key);
    const data: ReturnType<typeof snapshot> = JSON.parse(value);
    if (!(Date.now() - data.time < 120000) || !Array.isArray(data.outputTokens) ||
        !Array.isArray(data.navStack) || typeof data.draft !== 'string') return;
    const { outputTokens, draft, draftLanguage, keyboardOpen, currentBoardId, activeTab, navStack,
      mode, firstSlot, thenSlot, activeSlot, lastFilled } = data;
    useBoardStore.setState({ outputTokens, draft, draftLanguage, keyboardOpen, currentBoardId, activeTab, navStack });
    useFirstThenStore.setState({ mode, firstSlot, thenSlot, activeSlot, lastFilled });
    const c = data.conversation;
    if (c && typeof c.text === 'string' && typeof c.language === 'string') {
      useConversation.setState({ text: c.text, language: c.language, open: c.open === true });
    }
  } catch { /* A blocked session store must not prevent the board from opening. */ }
}
