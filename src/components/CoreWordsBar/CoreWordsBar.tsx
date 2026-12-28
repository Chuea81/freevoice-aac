import { PilotImage } from '../PilotImage';
import { suggestionPicture, type PilotPicture } from '../../data/pilotPictures';
import { ShortcutRow } from '../ShortcutRow';
import { fillPair } from '../../store/firstThenSpeech';
import { useTranslation } from 'react-i18next';
import { speechTile } from '../../data/boardSpeech';
import { activateTile } from '../../store/activateTile';
import { spanishPredictions } from '../../data/spanishVocabulary';
import { useBoardStore } from '../../store/boardStore';
import { useSettingsStore } from '../../store/settingsStore';
import { speakMessage } from '../../store/speechFeedbackStore';
import { useWordButton } from '../../hooks/useWordButton';
import { getPredictions } from '../../data/wordPredictions';

// Map wordType to Fitzgerald Key CSS class
function getFitzClass(wordType?: string): string {
  switch (wordType) {
    case 'pronoun': return 'cw-pronoun';
    case 'verb':    return 'cw-verb';
    case 'descriptor': return 'cw-descriptor';
    case 'noun':    return 'cw-noun';
    case 'social':  return 'cw-social';
    default:        return '';
  }
}

// Lightweight Fitzgerald-Key classifier so predicted words keep the colored
// look of the original Core Words bar. Covers the prediction vocabulary; any
// unmatched word (mostly function words like "to"/"the") renders neutral.
const PRONOUNS = new Set(['i', 'you', 'he', 'she', 'we', 'they', 'it', 'me', 'them', 'us', 'my', 'mine', 'yours']);
const SOCIAL = new Set(['help', 'please', 'thank', 'hi', 'yes', 'no', 'sorry']);
const DESCRIPTORS = new Set(['happy', 'sad', 'hungry', 'tired', 'done', 'okay', 'good', 'bad', 'mad', 'scared', 'ready', 'sick', 'fun', 'here', 'there', 'little', 'lot']);
const VERBS = new Set(['want', 'need', 'like', 'go', 'have', 'can', 'am', 'is', 'are', 'was', 'will', 'must', 'should', 'do', 'does', 'did', 'feel', 'see', 'play', 'eat', 'drink', "let's", 'make', 'try', 'read', 'watch', 'be', 'love', 'stop', 'give', 'wait', 'come', 'get', 'said', 'wants', 'has', 'needs', 'likes', 'went', 'looks', 'feels', 'works', 'tastes', 'smells', "don't", "can't"]);
const NOUNS = new Set(['food', 'water', 'juice', 'milk', 'home', 'school', 'bed', 'bathroom', 'door', 'park', 'car', 'house', 'dog', 'cat', 'ball', 'book', 'toy', 'toys', 'mom', 'dad', 'friend', 'snack', 'break', 'hug', 'turn', 'time', 'tummy', 'head', 'lunch', 'dinner', 'breakfast', 'game', 'something']);

function classifyWord(word: string): string {
  const w = word.toLowerCase().trim();
  if (PRONOUNS.has(w)) return 'pronoun';
  if (SOCIAL.has(w)) return 'social';
  if (DESCRIPTORS.has(w)) return 'descriptor';
  if (VERBS.has(w)) return 'verb';
  if (NOUNS.has(w)) return 'noun';
  return '';
}

interface CoreWordButtonProps {
  word: string;
  choice: string;
  standalone?: boolean;
  language: string;
  emoji?: string;
  pictureId?: string;
  pilot?: PilotPicture;
  imageUrl?: string;
  wordType?: string;
  onActivate: () => void;
}

function CoreWordButton({ word, choice, standalone, language, emoji, imageUrl, pictureId, pilot, wordType, onActivate }: CoreWordButtonProps) {
  const { t } = useTranslation();
  const { props, previewed } = useWordButton(choice, word, language, onActivate);
  return (
    <button
      data-picture-id={pictureId}
      className={`coreword-btn ${getFitzClass(wordType)}${previewed ? ' symbol-previewed' : ''}`}
      {...props}
      aria-label={standalone ? t('speech.say', { phrase: word }) : t('speech.addWord', { word })}
    >
      <PilotImage picture={pilot}>
        {imageUrl ? <img className="core-photo" src={imageUrl} alt="" /> : emoji && <span aria-hidden="true">{emoji}</span>}
      </PilotImage>
      {word}
    </button>
  );
}

// Fixed slots use the released catalog keys, never the current array index.
const fixedIds = [36, 46, 64, 77, 75, 76, 47, 52, 53, 54, 55, 37];

export function CoreWordsBar() {
  const { t, i18n } = useTranslation();
  const words = useBoardStore(s => s.coreWordSymbols);
  const lastWord = useBoardStore(s => s.outputTokens.at(-1)?.text ?? null);
  const addToken = useBoardStore(s => s.addToken);
  const autoSpeak = useSettingsStore(s => s.autoSpeak);
  const modes = useSettingsStore(s => s.boardSpeech);
  const fixed = useSettingsStore(s => s.fixedWords);
  const predictions = useSettingsStore(s => s.showCoreWords);
  const spanish = i18n.language.split('-')[0] === 'es';
  const suggestions = spanish ? spanishPredictions(lastWord) : getPredictions(lastWord);

  return (
    <>
      {fixed && (
        <ShortcutRow className="corewords-bar fixed-words" label={t('settings.fixedWords')}>
          {fixedIds.map(id => {
            const original = words.find(s => (s.catalogId === undefined ? s.id : s.catalogId) === `default-${id}`);
            if (!original || original.hidden) return <span key={id} aria-hidden="true" />;
            const s = speechTile(original, i18n.language, modes);
            return (
              <CoreWordButton key={id} choice={'fixed:' + id} language={s.language} word={s.label} emoji={s.emoji} pictureId={s.pictureId} pilot={s.pilot} imageUrl={s.imageUrl} wordType={s.wordType}
                standalone={s.standalone} onActivate={() => activateTile({ ...s, emoji: '' })} />
            );
          })}
        </ShortcutRow>
      )}
      {predictions && (
        <ShortcutRow className="corewords-bar predictions" label={t('settings.predictions')}>
          {suggestions.map((word, i) => {
            const language = spanish ? 'es' : 'en';
            const pilot = suggestionPicture(word, spanish);
            return (
              <CoreWordButton key={`${word}-${i}`} choice={`prediction:${i}:${word}`} language={language}
                word={word} pilot={pilot} wordType={classifyWord(word)} onActivate={() => {
                  if (fillPair({ label: word, phrase: word, emoji: '', language, pilot })) return;
                  addToken('', word, language, { pilot });
                  if (autoSpeak) void speakMessage(word, undefined, undefined, language);
                }} />
            );
          })}
        </ShortcutRow>
      )}
    </>
  );
}
