import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { resolveDeviceVoice } from '../../hooks/useTTS';
import { useTTSStore } from '../../store/ttsStore';
import { classifyWebSpeechVoices, primarySpeechLanguage } from '../../utils/voiceDetection';
import { BoardIcon } from '../BoardIcon';
import './DeviceVoices.css';

type Props = {
  voices: SpeechSynthesisVoice[];
  onChoose: (uri: string | null) => void;
  onPreview: (uri?: string) => void;
  playing: string | null;
  failed?: string;
  onStop: () => void;
};

function SampleError({ retry }: { retry: () => void }) {
  const { t } = useTranslation();
  const alert = useRef<HTMLDivElement>(null);
  useEffect(() => {
    alert.current?.scrollIntoView({ block: 'nearest' });
  }, []);
  return (
    <div className="voice-actions device-error" role="alert" ref={alert}>
      <span>{t('voicePrompt.previewFailed')}</span>
      <button type="button" onClick={() => {
        // Retry disappears on success. Keep keyboard focus beside the sample.
        alert.current?.parentElement?.querySelector<HTMLButtonElement>('.device-preview, .device-default')?.focus();
        retry();
      }}>{t('voicePrompt.retry')}</button>
    </div>
  );
}

export function DeviceVoices({ voices, onChoose, onPreview, playing, failed, onStop }: Props) {
  const { t, i18n } = useTranslation();
  const language = primarySpeechLanguage(i18n.language);
  const saved = useTTSStore(s => s.webSpeechVoiceURI);
  const automatic = useTTSStore(s => s.automaticVoiceURI);
  const [expanded, setExpanded] = useState(false);
  const rows = classifyWebSpeechVoices(voices, language);
  const active = resolveDeviceVoice(voices, saved ?? automatic, language);
  const selected = rows.some(row => row.voice.voiceURI === saved) ? saved : null;
  // A known choice in a different language leaves this language on Automatic.
  // A genuinely missing voice still has its own recovery prompt.
  const automaticHere = !saved || (!selected && voices.some(v => v.voiceURI === saved));
  const collapsed = rows.slice(0, 3);
  // Keep the active voice reachable on return, without moving the list
  // underneath someone while they compare samples.
  if (active && rows.length > 3 && !collapsed.some(row => row.voice === active)) {
    const current = rows.find(row => row.voice === active);
    if (current) collapsed[2] = current;
  }
  const visible = expanded ? rows : collapsed;

  return (
    <section className="device-voices" aria-labelledby="device-voices-title">
      <h3 id="device-voices-title">{t('settings.deviceVoices')}</h3>
      <p className="device-hint">{t('voicePrompt.browserHint')}</p>
      <button type="button" className="device-default" aria-pressed={automaticHere}
        onClick={() => automaticHere ? onPreview() : onChoose(null)}>
        <span className="device-mark" aria-hidden="true">{automaticHere && '✓'}</span>
        {t('voicePrompt.automatic')}
      </button>
      {rows.length > 3 && (
        <button type="button" className="device-more" aria-controls="device-list" aria-expanded={expanded}
          onClick={() => setExpanded(value => !value)}>
          {t(expanded ? 'voicePrompt.less' : 'voicePrompt.more')}{!expanded && ' (' + rows.length + ')'}
        </button>
      )}
      {failed && !visible.some(row => row.voice.voiceURI === failed) &&
        <SampleError retry={() => onPreview(failed)} />}
      {rows.length === 0 ? (
        <p role="status" className="device-empty">
          {t(voices.length ? 'voicePrompt.noMatch' : 'voicePrompt.empty')}
        </p>
      ) : (
        <ul className="device-list" id="device-list">
          {visible.map(({ voice, local }) => {
            const uri = voice.voiceURI;
            const inUse = active?.voiceURI === uri;
            const stop = playing === uri;
            const label = voice.name + ' (' + voice.lang + ')';
            const use = t('voicePrompt.apply');
            const preview = t(stop ? 'speech.stop' : 'voicePrompt.preview');
            const service = t(local ? 'voicePrompt.local' : 'voicePrompt.remote');
            return (
              <li key={uri} className="device-row" data-current={inUse || undefined}>
                <button type="button" className="device-choice" aria-pressed={selected === uri}
                  aria-label={use + ' · ' + label + ' · ' + service + (inUse ? ' · ' + t('voicePrompt.inUse') : '')}
                  onClick={() => onChoose(uri)}>
                  <span className="device-mark" aria-hidden="true">{selected === uri && '✓'}</span>
                  <span className="device-description">
                    <bdi>{voice.name}</bdi>
                    <span><bdi>{voice.lang}</bdi> · {service}</span>
                    {inUse && <strong>{t('voicePrompt.inUse')}</strong>}
                  </span>
                </button>
                <button type="button" className="device-preview" aria-label={preview + ' · ' + label}
                  onClick={() => stop ? onStop() : onPreview(uri)}>
                  <BoardIcon name={stop ? 'stop' : 'speak'} />{preview}
                </button>
                {failed === uri && <SampleError retry={() => onPreview(uri)} />}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
