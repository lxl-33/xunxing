let sequence = 0;
export function tourVoice(button, zh) {
    const bridge = window.FieldSky;
    const native = typeof bridge?.speakTour === 'function' && typeof bridge.stopTourVoice === 'function' ? bridge : null;
    const synth = !native && typeof SpeechSynthesisUtterance !== 'undefined' ? window.speechSynthesis : null;
    let voice;
    let text = '', active = 0;
    function sync() {
        button.title = active ? (zh ? '停止朗读' : 'Stop reading') : (zh ? '朗读本站讲解' : 'Read this stop aloud');
        button.setAttribute('aria-label', button.title);
        button.setAttribute('aria-pressed', String(!!active));
    }
    function finish(id, ok) {
        if (id !== active)
            return;
        active = 0;
        sync();
        if (!ok)
            button.hidden = true;
    }
    function stop() {
        if (!active)
            return;
        finish(active, true);
        if (native)
            native.stopTourVoice();
        else
            synth?.cancel();
    }
    sync();
    if (native) {
        window.addEventListener('tourVoiceEnd', event => {
            const { id, ok } = event.detail;
            finish(id, ok);
        });
    }
    else if (synth) {
        const refresh = () => {
            const lang = zh ? /^(zh|cmn)(-|_|$)/i : /^en(-|_|$)/i;
            const voices = synth.getVoices().filter(v => v.localService && lang.test(v.lang));
            voice = voices.find(v => v.lang.toLowerCase() === (zh ? 'zh-cn' : 'en-us')) ?? voices[0];
            button.hidden = !voice;
        };
        synth.addEventListener('voiceschanged', refresh);
        refresh();
    }
    else
        button.hidden = true;
    button.onclick = () => {
        if (active)
            return stop();
        if (!text || document.hidden)
            return;
        const id = active = ++sequence;
        sync();
        try {
            if (native)
                native.speakTour(id, text, zh);
            else if (synth && voice) {
                const utterance = new SpeechSynthesisUtterance(text);
                utterance.lang = voice.lang;
                utterance.voice = voice;
                utterance.onend = () => finish(id, true);
                utterance.onerror = e => finish(id, e.error === 'interrupted' || e.error === 'canceled');
                synth.speak(utterance);
            }
            else
                finish(id, false);
        }
        catch {
            finish(id, false);
        }
    };
    document.addEventListener('visibilitychange', () => { if (document.hidden)
        stop(); });
    window.addEventListener('pagehide', stop);
    return { set(value) { stop(); text = value; }, stop };
}
