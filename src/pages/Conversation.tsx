import { useCallback, useEffect, useRef, useState } from 'react';
import { liveQuery } from 'dexie';
import { useTranslation } from 'react-i18next';
import { db } from '../db';
import { useWordButton } from '../hooks/useWordButton';
import { useTouchDelay } from '../hooks/useTouchDelay';
import { useDeviceOffer, usePlaybackFinish, playRecording, isSpeaking } from '../hooks/useTTS';
import { useSettingsStore } from '../store/settingsStore';
import { changeSurface, personalPhrases, savePhrase, useConversation, type Phrase } from '../store/conversation';
import { dismissSpeechFailure, setPartnerMessage, speakMessage, useSpeechFeedback } from '../store/speechFeedbackStore';
import { phrases, topics, type Topic } from '../data/conversation';
import { reactions, reactionClip, type Reaction } from '../utils/reactions';
import { ShowMessageButton, SpeechFailureNotice } from '../components/SpeechBar/SpeechRecovery';
import { UpdatePrompt } from '../components/UpdatePrompt/UpdatePrompt';
import { BoardIcon } from '../components/BoardIcon';
import { ConversationIcon as Icon, type Illustration } from '../components/ConversationIcon';
import { Action, Calls, ConversationDialog, Copy } from '../components/ConversationTools';

function SayPhrase({ phrase, icon }: { phrase: Phrase; icon: Illustration }) {
  const { text, key, language } = phrase;
  const { props, previewed } = useWordButton('conversation-' + key, text, language, () => {
    if (useSettingsStore.getState().autoSpeak) void speakMessage(text, undefined, undefined, language);
    else setPartnerMessage(text);
  });
  return <button type="button" lang={language} data-phrase={key} {...props}
    className={'say-phrase' + (previewed ? ' symbol-previewed' : '')}>
    <Icon name={icon} /><bdi>{text}</bdi>
  </button>;
}

function Reactions() {
  const { t } = useTranslation();
  const [playing, setPlaying] = useState<Reaction>();
  const [error, setError] = useState(false);
  const finish = usePlaybackFinish();
  async function play(name: Reaction) {
    // A sound is never allowed to displace a pending message or start later.
    if (isSpeaking()) return;
    setPlaying(name);
    setError(false);
    try {
      setError(await playRecording(reactionClip(name), 'audio/wav') === 'failed');
    } catch { setError(true); }
    finally { setPlaying(undefined); }
  }
  return <section aria-labelledby="reaction-heading" className="talk-reactions">
    <h2 id="reaction-heading">{t('conversation.sounds')}</h2>
    <div className="reaction-grid">
      {reactions.map(name => <Action key={name} style={'reaction ' + name + (playing === name ? ' playing' : '')}
        onPress={() => void play(name)} disabled={!!finish} keepFocus id={'reaction-' + name}>
        <Icon name={name} />{t('conversation.' + name)}
      </Action>)}
    </div>
    <span className="sr-only" role="status">{playing && t('conversation.playing', { sound: t('conversation.' + playing) })}</span>
    {error && <p role="alert">{t('conversation.soundError')}</p>}
  </section>;
}

type Panel = 'calls' | 'save' | Phrase;
export function Conversation({ onSettings }: { onSettings: () => void }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language.split('-')[0];
  const { text, language: draftLanguage } = useConversation();
  const message = text.trim();
  const [undo, setUndo] = useState<{ text: string; language: string }>();
  const [topic, setTopic] = useState<Topic>('everyday');
  const [panel, setPanel] = useState<Panel>();
  const [saved, setSaved] = useState<Phrase[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState('');
  const [above, setAbove] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const speakRef = useRef<HTMLButtonElement>(null);
  const auto = useSettingsStore(s => s.autoSpeak);
  const auditory = useSettingsStore(s => s.auditoryTouch);
  const hold = useSettingsStore(s => s.touchDelay);
  const finish = usePlaybackFinish();
  const offer = useDeviceOffer();
  const usingDevice = useSpeechFeedback(s => s.usingDevice);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setAbove(entry.intersectionRatio < 0.65),
      { threshold: [0, 0.65, 1] });
    if (speakRef.current) observer.observe(speakRef.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const sub = liveQuery(personalPhrases).subscribe({ next: setSaved, error: () => setLoadError(true) });
    if (window.matchMedia('(pointer:fine)').matches) input.current?.focus({ preventScroll: true });
    return () => sub.unsubscribe();
  }, []);
  const focusSpeak = () => speakRef.current?.focus();
  const read = useCallback(() => {
    if (finish) finish('cancelled');
    else if (message) void speakMessage(message, undefined, undefined, draftLanguage);
  }, [message, draftLanguage, finish]);
  const speakProps = useTouchDelay(read, { bindToPress: true, bypass: !!finish });
  const stopProps = useTouchDelay(finish && read, { bindToPress: true, bypass: true });
  const edit = (value: string, lang: string) => {
    dismissSpeechFailure();
    setNotice('');
    setUndo(undefined);
    useConversation.setState({ text: value, language: value.trim() ? lang || language : '' });
  };
  function clear() {
    if (undo) edit(undo.text, undo.language);
    else {
      edit('', '');
      setUndo({ text, language: draftLanguage });
    }
    input.current?.focus();
  }

  function close() {
    if (!busy) { setPanel(undefined); setError(false); }
  }
  async function confirm() {
    if (!panel || panel === 'calls' || busy) return;
    setBusy(true);
    setError(false);
    try {
      if (panel === 'save') {
        await savePhrase(message, draftLanguage);
        setNotice(t('conversation.viewSaved'));
      } else {
        await db.settings.delete(panel.key);
        setNotice('');
      }
      setTopic('saved');
      setPanel(undefined);
    } catch { setError(true); }
    finally { setBusy(false); }
  }
  const phraseLanguage = language === 'es' ? 'es' : 'en';
  return <main className="conversation">
    <div className="talk-wrap">
      <UpdatePrompt />
      <header className="talk-header">
        <h1><Icon name="mark" />{t('conversation.title')}</h1>
        <nav aria-label={t('conversation.title')}>
          <Action id="picture-board" onPress={() => changeSurface(false)}><BoardIcon name="grid" />{t('conversation.board')}</Action>
          <Action id="call-tools" onPress={() => setPanel('calls')}><Icon name="phone" />{t('conversation.calls')}</Action>
          <Action id="talk-settings" onPress={onSettings} label={t('conversation.settings')}><BoardIcon name="settings" /></Action>
        </nav>
      </header>
      <section className="talk-composer" aria-label={t('conversation.message')}>
        <div className="talk-writing">
          <textarea id="talk-message" dir="auto" ref={input} aria-label={t('conversation.message')}
            placeholder={t('conversation.hint')} value={text} autoComplete="off" rows={2}
            onChange={e => edit(e.target.value, draftLanguage)}
            onKeyDown={e => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
                e.preventDefault();
                if (!e.repeat) read();
              }
            }} />
          <div className="talk-tools">
            <Action onPress={() => setPanel('save')} disabled={!message} id="save-phrase">
              <Icon name="saved" />{t('conversation.save')}
            </Action>
            <Copy text={message} />
            <Action onPress={clear} disabled={!text && !undo} id="clear-talk">
              <BoardIcon name={undo ? 'delete' : 'clear'} />{t(undo ? 'conversation.undo' : 'conversation.clear')}
            </Action>
            <span className="talk-shortcut">{t('conversation.shortcut')}</span>
          </div>
        </div>
        <div className="talk-speech">
          <button ref={speakRef} className={'talk-speak' + (finish ? ' stopping' : '')}
            disabled={!finish && !message} id="talk-speak" type="button" aria-keyshortcuts="Control+Enter Meta+Enter" {...speakProps}>
            <BoardIcon name={finish ? 'stop' : 'speak'} />{t(finish ? 'conversation.stop' : 'conversation.speak')}
          </button>
          <ShowMessageButton composition={message} />
        </div>
        {offer && <Action style="talk-offer" onPress={offer}>{t('voicePrompt.deviceNow')}</Action>}
        {usingDevice && <span role="status">{t('voicePrompt.usingDevice')}</span>}
        <SpeechFailureNotice focusSpeak={focusSpeak} />
      </section>
      <div className="talk-choices">
        <section className="talk-phrases" aria-labelledby="phrases-heading">
          <div className="talk-phrase-head">
            <h2 id="phrases-heading">{t('conversation.phrases')}</h2>
            <TopicButton id="saved" current={topic} choose={() => { setNotice(''); setTopic('saved'); }} />
          </div>
          <div className="talk-topics" role="group" aria-labelledby="phrases-heading">
            {topics.filter(id => id !== 'saved').map(id => <TopicButton key={id} id={id} current={topic} choose={() => {
              setNotice(''); setTopic(id);
            }} />)}
          </div>
          <p className="talk-note">
            {hold > 0 && t('conversation.hold') + ' '}
            {t(auditory ? 'conversation.preview' : auto ? 'conversation.instant' : 'conversation.silent')}
            {language !== phraseLanguage && topic !== 'saved' && ' ' + t('conversation.fallback')}
          </p>
          <div className="phrase-grid">
            {topic === 'saved' ? <>
              {notice && <p role="status">{notice}</p>}
              {loadError ? <p role="alert">{t('conversation.loadError')}</p> :
                !saved.length && <p>{t('conversation.empty')}</p>}
              {saved.map(phrase => <div key={phrase.key} className="personal-phrase">
                <SayPhrase icon="saved" phrase={phrase} />
                <Action label={t('conversation.remove') + ' · ' + phrase.text} onPress={() => setPanel(phrase)}>
                  <BoardIcon name="clear" />
                </Action>
              </div>)}
            </> : phrases[topic].map(([icon, en, es], i) => <SayPhrase key={topic + i} icon={icon}
              phrase={{ key: topic + i, text: phraseLanguage === 'es' ? es : en, language: phraseLanguage }} />)}
          </div>
        </section>
        <Reactions />
      </div>
    </div>
    {above && finish && !panel && <div className="talk-floating">
      {offer && <Action onPress={offer}>{t('voicePrompt.deviceNow')}</Action>}
      <button type="button" {...stopProps}><BoardIcon name="stop" />{t('conversation.stop')}</button>
    </div>}
    {panel === 'calls' && <Calls message={message} close={close} />}
    {panel && panel !== 'calls' &&
      <ConversationDialog title={t(panel === 'save' ? 'conversation.save' : 'conversation.confirmRemove')} close={close}>
        <blockquote dir="auto">{panel === 'save' ? message : panel.text}</blockquote>
        {panel === 'save' && <p>{t('conversation.saveNotice')}</p>}
        {error && <p role="alert">{t('conversation.error')}</p>}
        <div className="talk-confirm">
          <Action disabled={busy} onPress={close}>{t('conversation.cancel')}</Action>
          <Action id="confirm-phrase" style="talk-confirm-action" disabled={busy} onPress={confirm}>
            {t(panel === 'save' ? 'conversation.save' : 'conversation.remove')}
          </Action>
        </div>
      </ConversationDialog>}
  </main>;
}

function TopicButton({ id, current, choose }: { id: Topic; current: Topic; choose: () => void }) {
  const { t } = useTranslation();
  const props = useTouchDelay(choose);
  return <button type="button" data-topic={id} aria-pressed={current === id} {...props}>
    {id === 'saved' && <Icon name="saved" />}{t('conversation.' + id)}
  </button>;
}
