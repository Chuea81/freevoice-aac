package app.freevoiceaac.twa;

import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;
import java.util.Set;

// Android WebView can lack window.speechSynthesis. Keep pending text only in
// the current call. All state transitions, including callbacks, run on main.
@CapacitorPlugin(name = "FreeVoiceSpeech")
public class FreeVoiceSpeech extends Plugin {
    private final Handler main = new Handler(Looper.getMainLooper());
    private TextToSpeech engine;
    private PluginCall current;
    private boolean ready;
    private int generation;

    @PluginMethod
    public void speak(PluginCall call) {
        main.post(() -> {
            String text = call.getString("text", "");
            if (text.trim().isEmpty() || text.length() > TextToSpeech.getMaxSpeechInputLength()
                    || call.getString("id") == null) {
                call.reject("Invalid utterance");
                return;
            }
            cancel();
            current = call;
            if (ready) {
                submit();
            } else if (engine == null) {
                int ticket = ++generation;
                try {
                    engine = new TextToSpeech(getContext().getApplicationContext(), status ->
                        main.post(() -> initialized(ticket, status)));
                } catch (RuntimeException error) {
                    release();
                }
            }
        });
    }

    private void initialized(int ticket, int status) {
        if (ticket != generation) return;
        if (status != TextToSpeech.SUCCESS) {
            release();
            return;
        }
        int result = engine.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) {}
            @Override public void onDone(String id) { finish(id, true); }
            @Override public void onError(String id) { finish(id, false); }
            @Override public void onStop(String id, boolean interrupted) { finish(id, false); }
        });
        if (result != TextToSpeech.SUCCESS) {
            release();
            return;
        }
        ready = true;
        if (current != null) submit();
    }

    private void submit() {
        try {
            Locale locale = Locale.forLanguageTag(current.getString("language", "en-US"));
            if (engine.setLanguage(locale) < 0) {
                cancel();
                return;
            }
            String uri = current.getString("voiceURI");
            if (uri != null) {
                Set<Voice> voices = engine.getVoices();
                if (voices != null) for (Voice voice : voices) {
                    if (uri.equals(voice.getName()) && locale.getLanguage().equals(voice.getLocale().getLanguage())) {
                        engine.setVoice(voice);
                        break;
                    }
                }
            }
            engine.setSpeechRate(current.getFloat("rate", 1f));
            engine.setPitch(current.getFloat("pitch", 1f));
            Bundle params = new Bundle();
            params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, current.getFloat("volume", 1f));
            if (engine.speak(current.getString("text"), TextToSpeech.QUEUE_FLUSH, params,
                    current.getString("id")) != TextToSpeech.SUCCESS) cancel();
        } catch (RuntimeException error) {
            release();
        }
    }

    private void finish(String id, boolean completed) {
        main.post(() -> {
            if (current == null || !id.equals(current.getString("id"))) return;
            PluginCall done = current;
            current = null;
            if (completed) done.resolve();
            else done.reject("Speech interrupted");
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        main.post(() -> {
            if (current != null && current.getString("id").equals(call.getString("id"))) {
                if (ready) cancel();
                else release();
            }
            call.resolve();
        });
    }

    private void cancel() {
        PluginCall previous = current;
        current = null;
        if (previous != null) {
            if (ready) {
                try { engine.stop(); } catch (RuntimeException ignored) {}
            }
            previous.reject("Speech stopped");
        }
    }

    private void release() {
        ++generation;
        cancel();
        ready = false;
        if (engine != null) {
            try { engine.shutdown(); } catch (RuntimeException ignored) {}
            engine = null;
        }
    }

    @Override protected void handleOnDestroy() {
        main.post(this::release);
    }
}
