import { useTranslation } from 'react-i18next';
import { useEffect, useRef, useState } from 'react';
import { useTTSStore, CHILD_VOICE_PRESETS, type KokoroVoice } from '../../store/ttsStore';
import { classifyWebSpeechVoices, primarySpeechLanguage } from '../../utils/voiceDetection';
import { useTTS, loadKokoro, chooseDeviceVoice } from '../../hooks/useTTS';
import { DeviceVoices } from './DeviceVoices';

type Preview = { deviceVoiceURI?: string; voice?: KokoroVoice; pitch?: number; rate?: number };

interface VoiceTile {
  id: KokoroVoice;
  label: string;
  description: string;
}

const AMERICAN_FEMALE: VoiceTile[] = [
  { id: 'af_heart',   label: 'Heart',   description: 'Warm · Recommended' },
  { id: 'af_bella',   label: 'Bella',   description: 'Bright · Premium' },
  { id: 'af_nicole',  label: 'Nicole',  description: 'Calm · ASMR-style' },
  { id: 'af_aoede',   label: 'Aoede',   description: 'Smooth' },
  { id: 'af_kore',    label: 'Kore',    description: 'Clear' },
  { id: 'af_sarah',   label: 'Sarah',   description: 'Natural' },
  { id: 'af_alloy',   label: 'Alloy',   description: 'Bright' },
  { id: 'af_nova',    label: 'Nova',    description: 'Energetic' },
  { id: 'af_sky',     label: 'Sky',     description: 'Soft, airy' },
  { id: 'af_jessica', label: 'Jessica', description: 'Light' },
  { id: 'af_river',   label: 'River',   description: 'Mellow' },
];

const AMERICAN_MALE: VoiceTile[] = [
  { id: 'am_michael', label: 'Michael', description: 'Deep' },
  { id: 'am_adam',    label: 'Adam',    description: 'Warm' },
  { id: 'am_fenrir',  label: 'Fenrir',  description: 'Strong' },
  { id: 'am_puck',    label: 'Puck',    description: 'Energetic' },
  { id: 'am_echo',    label: 'Echo',    description: 'Smooth' },
  { id: 'am_eric',    label: 'Eric',    description: 'Clear' },
  { id: 'am_liam',    label: 'Liam',    description: 'Friendly' },
  { id: 'am_onyx',    label: 'Onyx',    description: 'Resonant' },
];

const BRITISH_FEMALE: VoiceTile[] = [
  { id: 'bf_emma',     label: 'Emma',     description: 'Clear' },
  { id: 'bf_isabella', label: 'Isabella', description: 'Polished' },
  { id: 'bf_alice',    label: 'Alice',    description: 'Soft' },
  { id: 'bf_lily',     label: 'Lily',     description: 'Light' },
];

const BRITISH_MALE: VoiceTile[] = [
  { id: 'bm_george', label: 'George', description: 'Warm' },
  { id: 'bm_fable',  label: 'Fable',  description: 'Narrator' },
  { id: 'bm_daniel', label: 'Daniel', description: 'Friendly' },
  { id: 'bm_lewis',  label: 'Lewis',  description: 'Deep' },
];

function readDeviceVoices() {
  try { return Array.from(window.speechSynthesis?.getVoices() ?? []); }
  catch { return []; }
}

function useDeviceVoices() {
  const [voices, setVoices] = useState(readDeviceVoices);
  useEffect(() => {
    const synth = window.speechSynthesis;
    const refresh = () => setVoices(readDeviceVoices());
    synth?.addEventListener?.('voiceschanged', refresh);
    refresh();
    return () => synth?.removeEventListener?.('voiceschanged', refresh);
  }, []);
  return voices;
}

function MissingDeviceVoice({ voices, onChoose }: {
  voices: SpeechSynthesisVoice[];
  onChoose: (uri: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const language = primarySpeechLanguage(i18n.language);
  const saved = useTTSStore(s => s.webSpeechVoiceURI);
  const [choice, setChoice] = useState<string | null>(null);
  if (!saved || voices.some(v => v.voiceURI === saved)) return null;
  const replacements = classifyWebSpeechVoices(voices, language).map(row => row.voice);
  const none = ['en', 'es'].includes(language) ? 'voicePrompt.none' : 'voicePrompt.noMatch';
  const available = replacements.some(v => v.voiceURI === choice);
  return (
    <div className="voice-actions missing-voice">
      <span role="status">{t('voicePrompt.missing')}</span>
      {choice === null ? (
        <button onClick={() => setChoice('')}>{t('voicePrompt.choose')}</button>
      ) : (
        <>
          <select aria-label={t('voicePrompt.choose')} value={available ? choice : ''}
            onChange={event => setChoice(event.target.value)}>
            <option value="">{t(replacements.length ? 'voicePrompt.choose' : none)}</option>
            {replacements.map(voice =>
              <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} ({voice.lang})</option>
            )}
          </select>
          <button disabled={!available} onClick={() => onChoose(choice)}>{t('voicePrompt.apply')}</button>
          <button onClick={() => setChoice(null)}>{t('voicePrompt.cancel')}</button>
        </>
      )}
    </div>
  );
}

export function VoiceSelector() {
  const {
    kokoroStatus, kokoroVoice, setKokoroVoice,
    activeChildPreset, setChildPreset,
    activeTier, setActiveTier, kokoroDeclined, kokoroProgress, kokoroLoadingFromCache,
    speechRate, setSpeechRate,
    speechPitch, setSpeechPitch,
    speechVolume, setSpeechVolume,
  } = useTTSStore();

  const { speak, cancel, isSpeaking } = useTTS();

  const { t, i18n } = useTranslation();
  const voices = useDeviceVoices();
  const [sample, setSample] = useState<string | null>(null);
  const english = primarySpeechLanguage(i18n.language) === 'en';
  const available = globalThis.crossOriginIsolated && english;
  const modelSelected = available && activeTier === 'kokoro';
  const [failed, setFailed] = useState<Preview | null>(null);
  const failedModelPreview = available && kokoroStatus === 'error' && failed && (modelSelected || failed.voice);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const request = useRef(0);

  useEffect(() => () => {
    request.current++;
    clearTimeout(timer.current);
    cancel();
  }, [cancel, i18n.language]);

  function preview(options: Preview = {}, delay = 0) {
    const sequence = ++request.current;
    clearTimeout(timer.current);
    cancel();
    setFailed(null);
    setSample(options.deviceVoiceURI ?? null);
    const play = async () => {
      const result = await speak(t('previewPhrase'), { ...options, language: i18n.language });
      if (sequence === request.current && result === 'failed') setFailed(options);
    };
    if (delay) timer.current = setTimeout(play, delay);
    else void play();
  }

  function selectDeviceVoice(uri: string | null) {
    useTTSStore.getState().setWebSpeechVoiceURI(uri);
    preview(uri ? { deviceVoiceURI: uri } : {});
  }

  function selectModel() {
    setActiveTier('kokoro');
    preview();
  }

  function device(decline: boolean) {
    request.current++;
    clearTimeout(timer.current);
    setFailed(null);
    chooseDeviceVoice(decline);
  }

  const renderRegularSection = (title: string, voices: VoiceTile[]) => (
    <div className="voice-group">
      <h3 className="voice-group-title">{title}</h3>
      <div className="voice-grid">
        {voices.map((v) => {
          const active = modelSelected && !activeChildPreset && kokoroVoice === v.id;
          return (
            <div key={v.id} className={`voice-option${active ? ' active' : ''}`}>
              <button
                type="button"
                className="voice-option-body"
                onClick={() => { setKokoroVoice(v.id); selectModel(); }}
                aria-pressed={active}
                aria-label={`Select ${v.label} voice`}
              >
                <div className="voice-option-name">{v.label}</div>
                <div className="voice-option-desc">{v.description}</div>
              </button>
              <button
                type="button"
                className="voice-preview-btn"
                onClick={(e) => { e.stopPropagation(); preview({ voice: v.id }); }}
                aria-label={`Preview ${v.label} voice`}
                title={`Preview ${v.label}`}
              >
                ▶
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="voice-selector">

      <section className="settings-section">
        <h2 id="section-voice" tabIndex={-1} className="settings-section-title">{t('settings.voice')}</h2>
        <p className="voice-current">
          {modelSelected ? t('settings.aiVoices') + ' · ' + (CHILD_VOICE_PRESETS.find(p => p.id === activeChildPreset)?.label ??
            [...AMERICAN_FEMALE, ...AMERICAN_MALE, ...BRITISH_FEMALE, ...BRITISH_MALE].find(v => v.id === kokoroVoice)?.label ?? kokoroVoice)
            : t('voicePrompt.device')}
        </p>
        {!modelSelected && (
          <MissingDeviceVoice key={i18n.language} voices={voices} onChoose={selectDeviceVoice} />
        )}
        {([
          ['speed', speechRate, setSpeechRate, 0.5, 1.5],
          ['pitch', speechPitch, setSpeechPitch, 0.5, 2],
          ['volume', speechVolume, setSpeechVolume, 0, 1],
        ] as const).map(([key, value, setValue, min, max]) => {
          const display = key === 'volume' ? Math.round(value * 100) + '%' : value.toFixed(2) + (key === 'speed' ? '×' : '');
          const id = 'voice-' + key;
          return (
            <div className="voice-control" key={key}>
              <label htmlFor={id}>{t('settings.' + key)}</label>
              <output htmlFor={id}>{display}</output>
              <input type="range" id={id} min={min} max={max} step="0.05"
                value={value} aria-valuetext={display}
                onChange={e => { setValue(e.target.valueAsNumber); preview({}, 350); }} />
            </div>
          );
        })}
        <button className="voice-test-btn" onClick={() => isSpeaking ? cancel() : preview()}>
          {isSpeaking ? t('speech.stop') : t('settings.testVoice')}
        </button>
        {failed && !failedModelPreview && !failed.deviceVoiceURI && (
          <div className="voice-actions" role="alert">
            <span>{t('voicePrompt.previewFailed')}</span>
            <button onClick={() => preview(failed)}>{t('voicePrompt.retry')}</button>
          </div>
        )}
        {!modelSelected && (
          <DeviceVoices key={i18n.language} voices={voices} onChoose={selectDeviceVoice}
            onPreview={deviceVoiceURI => preview({ deviceVoiceURI })}
            failed={failed?.deviceVoiceURI} playing={isSpeaking ? sample : null} onStop={cancel} />
        )}
      </section>

      <section className="settings-section">
        <h2 className="settings-section-title">{t('settings.aiVoices')}</h2>
        <p className="voice-info">{t(available ? 'voicePrompt.subtitle' : 'voicePrompt.unavailable')}</p>
        {available && (
          <div className="voice-actions">
            <span role="status">
              {kokoroStatus === 'ready' && t('voicePrompt.ready')}
              {kokoroStatus === 'downloading' && (kokoroLoadingFromCache ? t('voicePrompt.loading') :
                t('voicePrompt.progress', { progress: kokoroProgress }))}
              {kokoroStatus === 'error' && t('voicePrompt.failed')}
            </span>
            {(kokoroStatus === 'idle' || kokoroStatus === 'error') && (
              <button onClick={() => failedModelPreview ? preview(failed) : loadKokoro(true)}>
                {t(kokoroStatus === 'error' ? 'voicePrompt.retry' : 'voicePrompt.download')}
              </button>
            )}
            {kokoroStatus === 'downloading' && <button onClick={() => device(true)}>{t('voicePrompt.cancel')}</button>}
            {!kokoroDeclined && kokoroStatus === 'idle' &&
              <button onClick={() => device(true)}>{t('voicePrompt.notNow')}</button>}
          </div>
        )}
        {modelSelected && kokoroStatus !== 'downloading' &&
          <div className="voice-actions"><button onClick={() => device(false)}>{t('voicePrompt.useDevice')}</button></div>}

        {available && kokoroStatus === 'ready' && (
          <>
            {/* Children's Voices — preset bundles (voice + pitch + rate) */}
            <div className="voice-group voice-group-children">
              <h3 className="voice-group-title">
                <span className="voice-group-emoji" aria-hidden="true">🧒</span>
                Children's Voices
                <span className="voice-group-hint">Pitch &amp; rate tuned for younger sound</span>
              </h3>
              <div className="voice-grid">
                {CHILD_VOICE_PRESETS.map((p) => {
                  const active = modelSelected && activeChildPreset === p.id;
                  return (
                    <div key={p.id} className={`voice-option voice-option-child${active ? ' active' : ''}`}>
                      <button
                        type="button"
                        className="voice-option-body"
                        onClick={() => { setChildPreset(p.id); selectModel(); }}
                        aria-pressed={active}
                        aria-label={`Select ${p.label}`}
                      >
                        <div className="voice-option-name">{p.label}</div>
                        <div className="voice-option-desc">{p.description}</div>
                      </button>
                      <button
                        type="button"
                        className="voice-preview-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          preview({ voice: p.voice, pitch: p.pitch, rate: p.rate });
                        }}
                        aria-label={`Preview ${p.label}`}
                        title={`Preview ${p.label}`}
                      >
                        ▶
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {renderRegularSection('American Female', AMERICAN_FEMALE)}
            {renderRegularSection('American Male', AMERICAN_MALE)}
            {renderRegularSection('British Female', BRITISH_FEMALE)}
            {renderRegularSection('British Male', BRITISH_MALE)}
          </>
        )}
      </section>
    </div>
  );
}
