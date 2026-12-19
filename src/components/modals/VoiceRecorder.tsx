import { useEffect, useRef, useState, useCallback } from 'react';

export interface RecordedAudio {
  audioBlob: ArrayBuffer;
  audioMime: string;
}

interface Props {
  value: RecordedAudio | null;
  onVerified: (clip: RecordedAudio | null) => void;
  onChange: (next: RecordedAudio | null) => void;
}

const MAX_RECORD_MS = 10000;
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const ACCEPTED_AUDIO = 'audio/mpeg,audio/mp3,audio/wav,audio/wave,audio/x-wav,audio/mp4,audio/m4a,audio/x-m4a,audio/ogg,audio/webm,audio/*';

type Status = 'idle' | 'starting' | 'recording' | 'checking' | 'error';

export function VoiceRecorder({ value, onChange, onVerified }: Props) {
  const [status, setStatus] = useState<Status>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [duration, setDuration] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const errorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (errorMsg) errorRef.current?.scrollIntoView({ block: 'nearest' });
  }, [errorMsg]);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const generation = useRef(0);
  const stopRequested = useRef(false);
  const streamRef = useRef<MediaStream | null>(null);
  const stopTimerRef = useRef<number | null>(null);
  const tickTimerRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // MediaRecorder availability — Safari iOS got support around 14.5; older WebViews
  // and very old Android browsers may lack it. When unavailable we hide the
  // record button and only offer Upload, per spec.
  const recordSupported = typeof window !== 'undefined'
    && typeof MediaRecorder !== 'undefined'
    && !!navigator.mediaDevices
    && typeof navigator.mediaDevices.getUserMedia === 'function';

  const releaseMicrophone = useCallback(() => {
    if (stopTimerRef.current) window.clearTimeout(stopTimerRef.current);
    if (tickTimerRef.current) window.clearInterval(tickTimerRef.current);
    const recorder = recorderRef.current;
    recorderRef.current = null;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
  }, []);

  // Late permission prompts, reads and recorder events must not update another tile.
  useEffect(() => () => {
    generation.current++;
    releaseMicrophone();
    audioRef.current?.pause();
    onVerified(null);
  }, [onVerified, releaseMicrophone]);

  const fail = useCallback((message: string) => {
    generation.current++;
    releaseMicrophone();
    onVerified(null);
    setStatus('error');
    setErrorMsg(message);
  }, [onVerified, releaseMicrophone]);

  // Probe the actual bytes via the same browser decoder used for playback.
  // MediaRecorder WebM may have an infinite duration despite playable samples.
  useEffect(() => {
    onVerified(null);
    setDuration(null);
    setPreviewUrl(null);
    if (!value) return;
    setStatus('checking');
    const url = URL.createObjectURL(new Blob([value.audioBlob], { type: value.audioMime }));
    const probe = new Audio();
    const attempt = generation.current;
    const invalid = () => {
      if (attempt === generation.current) fail('This clip cannot be played. Record again or upload another file.');
    };
    const timer = window.setTimeout(invalid, 10000);
    probe.onerror = invalid;
    probe.oncanplay = () => {
      if (attempt !== generation.current) return;
      window.clearTimeout(timer);
      if (!(probe.duration > 0)) return invalid();
      if (Number.isFinite(probe.duration)) setDuration(probe.duration);
      setPreviewUrl(url);
      setStatus('idle');
      onVerified(value);
    };
    probe.preload = 'auto';
    probe.src = url;
    return () => {
      window.clearTimeout(timer);
      probe.onerror = probe.oncanplay = null;
      probe.removeAttribute('src');
      probe.load();
      URL.revokeObjectURL(url);
    };
  }, [value, fail, onVerified]);

  const beginAttempt = () => {
    audioRef.current?.pause();
    setIsPlaying(false);
    setErrorMsg(null);
    onVerified(null);
    return ++generation.current;
  };

  const readClip = async (blob: Blob, attempt: number) => {
    if (!blob.size) return fail('The recording was empty. Please try again.');
    if (blob.size > MAX_UPLOAD_BYTES) return fail('Audio is too large. Choose a clip under 2 MB.');
    setStatus('checking');
    try {
      const audioBlob = await blob.arrayBuffer();
      if (generation.current === attempt) onChange({ audioBlob, audioMime: blob.type });
    } catch {
      if (generation.current === attempt) fail('Could not read this recording.');
    }
  };

  const stopRecording = () => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === 'inactive') return;
    stopRequested.current = true;
    setStatus('checking');
    recorder.stop();
  };

  const startRecording = async () => {
    if (!recordSupported) return;
    const attempt = beginAttempt();
    setStatus('starting');
    stopRequested.current = false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (attempt !== generation.current) {
        stream.getTracks().forEach(t => t.stop());
        return;
      }
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      const chunks: Blob[] = [];
      const interrupted = () => {
        if (attempt === generation.current) fail('Recording was interrupted. Please try again.');
      };
      stream.getAudioTracks().forEach(track => track.addEventListener('ended', interrupted, { once: true }));
      recorder.onerror = interrupted;
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      recorder.onstop = () => {
        if (attempt !== generation.current) return;
        if (!stopRequested.current) return interrupted();
        releaseMicrophone();
        void readClip(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }), attempt);
      };
      recorder.start();
      setStatus('recording');
      const startTs = Date.now();
      setElapsedMs(0);
      tickTimerRef.current = window.setInterval(() => setElapsedMs(Date.now() - startTs), 100);
      stopTimerRef.current = window.setTimeout(stopRecording, MAX_RECORD_MS);
    } catch (err) {
      if (attempt !== generation.current) return;
      const denied = ['NotAllowedError', 'PermissionDeniedError', 'SecurityError'].includes((err as Error).name);
      fail(denied ? 'Allow microphone access in your browser settings or upload a clip.' : 'Could not start recording.');
    }
  };

  const handleUpload = (file?: File) => {
    if (!file) return;
    const attempt = beginAttempt();
    if (!file.type.startsWith('audio/')) return fail('Please choose an audio file.');
    void readClip(file, attempt);
  };

  const handlePlayToggle = () => {
    if (!previewUrl) return;
    if (isPlaying) {
      audioRef.current?.pause();
      setIsPlaying(false);
      return;
    }
    const attempt = generation.current;
    const audio = new Audio(previewUrl);
    audioRef.current = audio;
    audio.onended = () => setIsPlaying(false);
    setIsPlaying(true);
    audio.play().catch(() => {
      if (generation.current === attempt) fail('This clip could not play. Try recording again.');
    });
  };

  if (status === 'starting' || status === 'checking') {
    return <p role="status">{status === 'starting' ? 'Waiting for microphone…' : 'Checking recording…'}</p>;
  }

  // ── Recording in progress ──
  if (status === 'recording') {
    const seconds = (elapsedMs / 1000).toFixed(1);
    const pct = Math.min(100, (elapsedMs / MAX_RECORD_MS) * 100);
    return (
      <div className="voice-recorder">
        <div className="voice-rec-active">
          <div className="voice-rec-pulse" aria-hidden="true">
            <span className="voice-rec-dot" />
          </div>
          <button
            type="button"
            className="voice-rec-stop"
            onClick={stopRecording}
            aria-label="Stop recording"
          >
            <span className="voice-rec-stop-glyph" aria-hidden="true" />
            Stop
          </button>
          <div className="voice-rec-meter">
            <span className="voice-rec-time">{seconds}s / 10s</span>
            <div className="voice-rec-bar">
              <span style={{ width: `${pct}%` }} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Has a recording ──
  if (value && previewUrl && !errorMsg) {
    return (
      <div className="voice-recorder">
        <div className="voice-rec-saved">
          <button
            type="button"
            className={`voice-rec-action voice-rec-play${isPlaying ? ' active' : ''}`}
            onClick={handlePlayToggle}
            aria-label={isPlaying ? 'Pause preview' : 'Play preview'}
          >
            {isPlaying ? '⏸' : '▶'}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>
          {recordSupported && (
            <button
              type="button"
              className="voice-rec-action voice-rec-redo"
              onClick={startRecording}
              aria-label="Re-record"
            >
              🔄 <span>Re-record</span>
            </button>
          )}
          <button
            type="button"
            className="voice-rec-action voice-rec-delete"
            onClick={() => { beginAttempt(); onChange(null); }}
            aria-label="Delete recording"
          >
            🗑 <span>Delete</span>
          </button>
        </div>
        <p className="voice-rec-meta">
          {duration ? `Ready · ${duration.toFixed(1)} seconds` : 'Ready to save'}
        </p>
      </div>
    );
  }

  // ── Idle / no recording yet ──
  return (
    <div className="voice-recorder">
      <div className="voice-rec-actions">
        {recordSupported ? (
          <button
            type="button"
            className="voice-rec-record-btn"
            onClick={startRecording}
            aria-label="Start recording"
          >
            <span className="voice-rec-record-circle" aria-hidden="true">🎤</span>
            <span className="voice-rec-record-label">Record</span>
          </button>
        ) : null}
        <button
          type="button"
          className="voice-rec-upload-btn"
          onClick={() => fileInputRef.current?.click()}
          aria-label="Upload audio file"
        >
          📁 Upload Audio
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED_AUDIO}
          hidden
          onChange={(e) => { handleUpload(e.target.files?.[0]); e.target.value = ''; }}
        />
      </div>
      <p className="voice-rec-hint">
        {recordSupported
          ? 'Tap Record to capture up to 10 seconds, or upload an audio file (MP3/WAV/M4A/OGG/WEBM, max 2 MB).'
          : 'Recording isn\'t supported on this browser — upload an audio file instead (MP3/WAV/M4A/OGG/WEBM, max 2 MB).'}
      </p>
      {errorMsg && <p ref={errorRef} className="voice-rec-error" role="alert">{errorMsg}</p>}
      <p className="voice-rec-hint">To save, add a playable clip or choose Use TTS Voice.</p>
    </div>
  );
}
