import { useTranslation } from 'react-i18next';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTTSStore, CHILD_VOICE_PRESETS, type KokoroVoice } from '../../store/ttsStore';
import { isAndroidApp } from '../../utils/androidSpeech';
import { BoardIcon } from '../BoardIcon';
import { AMERICAN_FEMALE, AMERICAN_MALE, BRITISH_FEMALE, BRITISH_MALE, type VoiceTile } from '../../utils/kokoroVoices';
import { savedDeviceVoice } from '../../utils/deviceVoiceChoices';
import { classifyWebSpeechVoices, primarySpeechLanguage } from '../../utils/voiceDetection';
import { useTTS, loadKokoro, canLoadKokoro, chooseDeviceVoice } from '../../hooks/useTTS';
import { DeviceVoices } from './DeviceVoices';

type Preview = { tile?: string; deviceVoiceURI?: string; voice?: KokoroVoice; pitch?: number; rate?: number };

function readDeviceVoices() {
  try { return Array.from(window.speechSynthesis?.getVoices() ?? []); }
  catch { return []; }
}

function useDeviceVoices() {
  const [voices, setVoices] = useState(readDeviceVoices);
  useEffect(() => { useTTSStore.getState().identifySavedVoice(voices); }, [voices]);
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
  const saved = useTTSStore(s => savedDeviceVoice(s.deviceChoices, language));
  const [choice, setChoice] = useState<string | null>(null);
  if (!saved || voices.some(v => v.voiceURI === saved && primarySpeechLanguage(v.lang) === language)) return null;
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
    activeTier, setActiveTier, fallbackReason, kokoroDeclined, kokoroProgress, kokoroLoadingFromCache,
    speechRate, setSpeechRate,
    speechPitch, setSpeechPitch,
    speechVolume, setSpeechVolume,
  } = useTTSStore();

  const { speak, cancel, isSpeaking } = useTTS();

  const { t, i18n } = useTranslation();
  const voices = useDeviceVoices();
  const [sample, setSample] = useState<string | null>(null);
  const english = primarySpeechLanguage(i18n.language) === 'en';
  const available = canLoadKokoro() && english;
  const selected = activeTier === 'kokoro';
  const modelSelected = selected && english;
  const [failed, setFailed] = useState<Preview | null>(null);
  const failedModelPreview = available && kokoroStatus === 'error' && failed && (modelSelected || failed.voice);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const request = useRef(0);
  const loadRetry = useRef<HTMLButtonElement>(null);
  const sampleError = useRef<HTMLDivElement>(null);
  const sampleControl = useRef<HTMLButtonElement>(null);
  const returnToSample = useRef(false);
  const revealSelection = useRef(false);

  // Collapse the device list and reveal the chosen row in one layout.
  // A deferred scroll can pull a newer sample or its Retry off screen.
  useLayoutEffect(() => {
    if (modelSelected && revealSelection.current) {
      revealSelection.current = false;
      sampleControl.current?.closest('.voice-option')?.scrollIntoView({ block: 'nearest' });
    }
  }, [modelSelected]);

  useLayoutEffect(() => {
    if (failedModelPreview) {
      loadRetry.current?.focus();
      loadRetry.current?.scrollIntoView({ block: 'nearest' });
    } else if (failed?.tile) {
      sampleError.current?.querySelector('button')?.focus();
      sampleError.current?.scrollIntoView({ block: 'nearest' });
    } else if (returnToSample.current && kokoroStatus === 'ready') {
      returnToSample.current = false;
      sampleControl.current?.focus();
      sampleControl.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [failed, failedModelPreview, kokoroStatus]);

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
    setSample(options.tile ?? options.deviceVoiceURI ?? null);
    const play = async () => {
      const result = await speak(t('previewPhrase'), { ...options, language: i18n.language });
      if (sequence === request.current && result === 'failed') setFailed(options);
    };
    if (delay) timer.current = setTimeout(play, delay);
    else void play();
  }

  function selectDeviceVoice(uri: string | null) {
    useTTSStore.getState().setWebSpeechVoiceURI(i18n.language, uri);
    preview(uri ? { deviceVoiceURI: uri } : {});
  }

  function selectModel(tile: string) {
    revealSelection.current = !modelSelected;
    setActiveTier('kokoro');
    preview({ tile });
  }

  function sampleButton(tile: string, label: string, options: Preview) {
    const playing = isSpeaking && sample === tile;
    const action = t(playing ? 'speech.stop' : 'voicePrompt.preview');
    return (
      <>
        <button type="button" className="voice-preview-btn" aria-label={action + ' ' + label}
          ref={sample === tile ? sampleControl : null}
          onClick={() => playing ? cancel() : preview({ ...options, tile })}>
          <BoardIcon name={playing ? 'stop' : 'speak'} />{action}
        </button>
        {failed?.tile === tile && (
          <div className="voice-actions voice-tile-error" role="alert" ref={sampleError}>
            <span>{t('voicePrompt.previewFailed')}</span>
            <button type="button" onClick={() => {
              returnToSample.current = true;
              preview(failed);
            }}>{t('voicePrompt.retry')}</button>
          </div>
        )}
      </>
    );
  }

  function device(decline: boolean) {
    request.current++;
    clearTimeout(timer.current);
    setFailed(null);
    returnToSample.current = false;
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
                onClick={() => { setKokoroVoice(v.id); selectModel(v.id); }}
                aria-pressed={active}
                aria-label={`Select ${v.label} voice`}
              >
                <div className="voice-option-name">{v.label}{active && ' ✓'}</div>
                <div className="voice-option-desc">{v.description}</div>
              </button>
              {sampleButton(v.id, v.label + ' voice', { voice: v.id })}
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
        {selected && fallbackReason && (
          <p className="voice-info">{t(fallbackReason === 'error' ? 'voicePrompt.fallbackError' : 'voicePrompt.fallbackDelay')}</p>
        )}
        {!modelSelected && (
          <MissingDeviceVoice key={'missing-' + i18n.language} voices={voices} onChoose={selectDeviceVoice} />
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
        {failed && !failed.tile && !failedModelPreview && !failed.deviceVoiceURI && (
          <div className="voice-actions" role="alert">
            <span>{t('voicePrompt.previewFailed')}</span>
            <button onClick={() => preview(failed)}>{t('voicePrompt.retry')}</button>
          </div>
        )}
        {!modelSelected && (
          <DeviceVoices key={'list-' + i18n.language} voices={voices} onChoose={selectDeviceVoice}
            onPreview={deviceVoiceURI => preview({ deviceVoiceURI })}
            failed={failed?.deviceVoiceURI} playing={isSpeaking ? sample : null} onStop={cancel} />
        )}
      </section>

      <section className="settings-section">
        <h2 className="settings-section-title">{t('settings.aiVoices')}</h2>
        {available ? (
          <>
            <p className="voice-info">{t('voicePrompt.subtitle')}</p>
            <p className="voice-info">{t('voicePrompt.downloadInfo')}</p>
          </>
        ) : !english && <p className="voice-info">{t('voicePrompt.unavailable')}</p>}
        {(available || (selected && fallbackReason === 'error')) && (
          <div className="voice-actions">
            <span role="status">
              {kokoroStatus === 'ready' && t('voicePrompt.ready')}
              {kokoroStatus === 'downloading' && (kokoroLoadingFromCache ? t('voicePrompt.loading') :
                t('voicePrompt.progress', { progress: kokoroProgress }))}
              {kokoroStatus === 'error' && t('voicePrompt.failed')}
            </span>
            {(kokoroStatus === 'idle' || kokoroStatus === 'error') && (
              <button ref={loadRetry} onClick={() => {
                if (selected && isAndroidApp() && kokoroStatus === 'error') {
                  setFailed(null);
                  loadKokoro();
                } else if (failedModelPreview) {
                  returnToSample.current = !!failed.tile;
                  loadKokoro(true);
                  preview(failed);
                } else loadKokoro(true);
              }}>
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
                        onClick={() => { setChildPreset(p.id); selectModel(p.id); }}
                        aria-pressed={active}
                        aria-label={`Select ${p.label}`}
                      >
                        <div className="voice-option-name">{p.label}{active && ' ✓'}</div>
                        <div className="voice-option-desc">{p.description}</div>
                      </button>
                      {sampleButton(p.id, p.label, { voice: p.voice, pitch: p.pitch, rate: p.rate })}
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
