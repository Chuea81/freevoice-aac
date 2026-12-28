import { create } from 'zustand';
import { packVersion, verifyPilot } from '../data/pilotPictures';
import { readBoardSpeech, type BoardSpeech, type SpeechMode } from '../data/boardSpeech';
import { db } from '../db';

export type BoardTheme = 'classic' | 'ocean';
export const defaultBoardTheme: BoardTheme = 'ocean';
export type LabelPosition = 'below' | 'above' | 'hidden';
export type ColorScheme = 'default' | 'fitzgerald';
export type SkinTone = 'default' | 'light' | 'medium-light' | 'medium' | 'medium-dark' | 'dark';

export const palettes = ['standard', 'sage', 'slate', 'lilac'] as const;
export type Palette = typeof palettes[number];

interface SettingsState {
  startConversation: boolean;
  setStartConversation: (on: boolean) => Promise<void>;
  boardSpeech: BoardSpeech;
  palette: Palette;
  setSpeechMode: (boardId: string, mode?: SpeechMode) => Promise<void>;
  setPalette: (palette: Palette) => Promise<void>;
  gridColumns: number;
  symbolSize: 'small' | 'medium' | 'large';
  boardTheme: BoardTheme;
  showOceanNotice: boolean;
  dismissOceanNotice: () => Promise<void>;
  themeSaving: boolean;
  themeError: boolean;
  setBoardTheme: (theme: BoardTheme) => Promise<void>;
  cardStyle: 'colors' | 'pastel' | 'high-contrast';
  autoSpeak: boolean;
  loaded: boolean;
  // TDSnap features
  labelPosition: LabelPosition;
  colorScheme: ColorScheme;
  skinTone: SkinTone;
  auditoryTouch: boolean;
  dwellTime: number;
  showFastPhrases: boolean;
  // Legacy showCoreWords controls the existing prediction row.
  showCoreWords: boolean;
  fixedWords: boolean;
  healthPictures: boolean;
  pilotEnabled: boolean;
  pilotBusy: boolean;
  pilotError: boolean;
  setPilot: (enabled: boolean) => Promise<void>;
  onboardingDone: boolean;
  androidInstallDismissed: boolean;
  touchDelay: number;

  setGridColumns: (cols: number) => void;
  setSymbolSize: (size: 'small' | 'medium' | 'large') => void;
  setCardStyle: (style: 'colors' | 'pastel' | 'high-contrast') => void;
  setAutoSpeak: (on: boolean) => void;
  setLabelPosition: (pos: LabelPosition) => void;
  setColorScheme: (scheme: ColorScheme) => void;
  setSkinTone: (tone: SkinTone) => void;
  setAuditoryTouch: (on: boolean) => void;
  setDwellTime: (ms: number) => void;
  setShowFastPhrases: (on: boolean) => void;
  setShowCoreWords: (on: boolean) => void;
  setFixedWords: (on: boolean) => void;
  setHealthPictures: (on: boolean) => void;
  setOnboardingDone: (done: boolean) => void;
  setAndroidInstallDismissed: (dismissed: boolean) => void;
  setTouchDelay: (ms: number) => void;
  loadFromDb: () => Promise<void>;
}

async function persist(key: string, value: string) {
  await db.settings.put({ key, value });
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  startConversation: false,
  setStartConversation: async on => {
    await persist('startConversation', String(on));
    set({ startConversation: on });
  },
  boardSpeech: new Map(),
  palette: 'standard',
  setSpeechMode: async (boardId, mode) => {
    const next = new Map(get().boardSpeech);
    if (mode) next.set(boardId, mode);
    else next.delete(boardId);
    await persist('boardSpeech', JSON.stringify([...next]));
    set({ boardSpeech: next });
  },
  setPalette: async palette => {
    await persist('boardPalette', palette);
    set({ palette });
  },
  gridColumns: 0,
  symbolSize: 'medium',
  boardTheme: defaultBoardTheme,
  showOceanNotice: false,
  dismissOceanNotice: async () => {
    // Someone may close the app as soon as the notice disappears.
    try {
      await persist('oceanNoticeDismissed', 'true');
    } catch {
      // If storage is unavailable, keep the board clear for this session.
    }
    set({ showOceanNotice: false });
  },
  themeSaving: false,
  themeError: false,
  setBoardTheme: async theme => {
    if (get().themeSaving) return;
    if (theme === get().boardTheme && !get().showOceanNotice) {
      set({ themeError: false });
      return;
    }
    set({ themeSaving: true, themeError: false });
    try {
      await persist('boardTheme', theme);
      set({ boardTheme: theme, showOceanNotice: false });
    } catch {
      set({ themeError: true });
    } finally {
      set({ themeSaving: false });
    }
  },
  cardStyle: 'colors',
  autoSpeak: true,
  loaded: false,
  labelPosition: 'below',
  colorScheme: 'default',
  skinTone: 'default',
  auditoryTouch: false,
  dwellTime: 0,
  showFastPhrases: true,
  showCoreWords: true,
  fixedWords: false,
  healthPictures: false,
  pilotEnabled: false,
  pilotBusy: false,
  pilotError: false,
  setPilot: async enabled => {
    if (get().pilotBusy) return;
    set({ pilotBusy: true, pilotError: false });
    try {
      if (enabled) await verifyPilot();
      await persist('picturePack', enabled ? packVersion : 'original');
      set({ pilotEnabled: enabled });
    } catch {
      set({ pilotError: true });
    } finally {
      set({ pilotBusy: false });
    }
  },
  onboardingDone: false,
  androidInstallDismissed: false,
  touchDelay: 0,

  setGridColumns: (cols) => { set({ gridColumns: cols }); persist('gridColumns', String(cols)); },
  setSymbolSize: (size) => { set({ symbolSize: size }); persist('symbolSize', size); },
  setCardStyle: (style) => { set({ cardStyle: style }); persist('cardStyle', style); },
  setAutoSpeak: (on) => { set({ autoSpeak: on }); persist('autoSpeak', String(on)); },
  setLabelPosition: (pos) => { set({ labelPosition: pos }); persist('labelPosition', pos); },
  setColorScheme: (scheme) => { set({ colorScheme: scheme }); persist('colorScheme', scheme); },
  setSkinTone: (tone) => { set({ skinTone: tone }); persist('skinTone', tone); },
  setAuditoryTouch: (on) => { set({ auditoryTouch: on }); persist('auditoryTouch', String(on)); },
  setDwellTime: (ms) => { set({ dwellTime: ms }); persist('dwellTime', String(ms)); },
  setShowFastPhrases: (on) => { set({ showFastPhrases: on }); persist('showFastPhrases', String(on)); },
  setFixedWords: (on) => { set({ fixedWords: on }); persist('fixedWords', String(on)); },
  setHealthPictures: (on) => { set({ healthPictures: on }); persist('healthPictures', String(on)); },
  setShowCoreWords: (on) => { set({ showCoreWords: on }); persist('showCoreWords', String(on)); },
  setOnboardingDone: (done) => {
    set({ onboardingDone: done, showOceanNotice: false });
    // People starting on Ocean have no change to explain on their next visit.
    void db.settings.bulkPut([
      { key: 'onboardingDone', value: String(done) },
      { key: 'oceanNoticeDismissed', value: 'true' },
    ]).catch(() => {
      // Keep this session usable even if storage rejects setup. The next
      // launch reads the last successfully saved settings.
    });
  },
  setAndroidInstallDismissed: (dismissed) => { set({ androidInstallDismissed: dismissed }); persist('androidInstallDismissed', String(dismissed)); },
  setTouchDelay: (ms) => { set({ touchDelay: ms }); persist('touchDelay', String(ms)); },

  loadFromDb: async () => {
    const all = await db.settings.toArray();
    const map = new Map(all.map((s) => [s.key, s.value]));

    const requested = map.get('picturePack') === packVersion;
    set({
      pilotEnabled: false, pilotBusy: requested, pilotError: false,
      loaded: true,
      startConversation: map.get('startConversation') === 'true',
      boardSpeech: readBoardSpeech(map.get('boardSpeech')),
      palette: palettes.find(color => color === map.get('boardPalette')) ?? 'standard',
      showOceanNotice: map.get('onboardingDone') === 'true' && !map.has('boardTheme') &&
        map.get('oceanNoticeDismissed') !== 'true',
      boardTheme: map.get('boardTheme') === 'classic' ? 'classic' : defaultBoardTheme,
      ...(map.has('gridColumns') && { gridColumns: Number(map.get('gridColumns')) }),
      ...(map.has('symbolSize') && { symbolSize: map.get('symbolSize') as 'small' | 'medium' | 'large' }),
      ...(map.has('cardStyle') && { cardStyle: map.get('cardStyle') as 'colors' | 'pastel' | 'high-contrast' }),
      ...(map.has('autoSpeak') && { autoSpeak: map.get('autoSpeak') === 'true' }),
      ...(map.has('labelPosition') && { labelPosition: map.get('labelPosition') as LabelPosition }),
      ...(map.has('colorScheme') && { colorScheme: map.get('colorScheme') as ColorScheme }),
      ...(map.has('skinTone') && { skinTone: map.get('skinTone') as SkinTone }),
      ...(map.has('auditoryTouch') && { auditoryTouch: map.get('auditoryTouch') === 'true' }),
      ...(map.has('dwellTime') && { dwellTime: Number(map.get('dwellTime')) }),
      // Support both old key (showQuickFires) and new key (showFastPhrases) for migration
      ...(map.has('showFastPhrases') ? { showFastPhrases: map.get('showFastPhrases') === 'true' }
        : map.has('showQuickFires') ? { showFastPhrases: map.get('showQuickFires') === 'true' } : {}),
      fixedWords: map.get('fixedWords') === 'true',
      healthPictures: map.get('healthPictures') === 'true',
      ...(map.has('showCoreWords') && { showCoreWords: map.get('showCoreWords') === 'true' }),
      ...(map.has('onboardingDone') && { onboardingDone: map.get('onboardingDone') === 'true' }),
      ...(map.has('androidInstallDismissed') && { androidInstallDismissed: map.get('androidInstallDismissed') === 'true' }),
      ...(map.has('touchDelay') && { touchDelay: Number(map.get('touchDelay')) }),
    });
    // Keep the board available immediately, even if a file is missing.
    if (requested) {
      try {
        await verifyPilot();
        set({ pilotEnabled: true });
      } catch {
        set({ pilotError: true });
      } finally {
        set({ pilotBusy: false });
      }
    }
  },
}));
