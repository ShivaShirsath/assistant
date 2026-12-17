/**
 * Multilingual Auto-VAD (Voice Activity Detection) audio recognizer + WAV encoder + TTS.
 * Uses Web Audio API with a rolling pre-speech ring buffer so the start of speech is never clipped,
 * outputs universal 16kHz mono PCM WAV for Gemini native multilingual understanding.
 */

const TARGET_SAMPLE_RATE = 16000;
const PRE_ROLL_MS = 420;
const MAX_UTTERANCE_MS = 28000;

export function downsampleFloat32(buffer, inputRate, outputRate = TARGET_SAMPLE_RATE) {
  if (!buffer || buffer.length === 0) return new Float32Array(0);
  if (inputRate === outputRate) return buffer;
  const ratio = inputRate / outputRate;
  const outLength = Math.max(1, Math.round(buffer.length / ratio));
  const out = new Float32Array(outLength);
  for (let i = 0; i < outLength; i += 1) {
    const start = Math.floor(i * ratio);
    const end = Math.min(buffer.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j += 1) {
      sum += buffer[j];
      count += 1;
    }
    out[i] = count > 0 ? sum / count : buffer[Math.min(start, buffer.length - 1)];
  }
  return out;
}

export function encodeWavBase64(samples, sampleRate = TARGET_SAMPLE_RATE) {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function computeRms(samples) {
  if (!samples || samples.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i += 1) {
    sum += samples[i] * samples[i];
  }
  return Math.sqrt(sum / samples.length);
}

/**
 * Infer a BCP-47 speech tag for browser TTS from script characteristics when language is auto.
 */
export function inferSpeechLanguage(text, preferred = 'auto') {
  if (preferred && preferred !== 'auto') return preferred;
  const s = String(text || '');
  if (/[\u0900-\u097F]/.test(s)) return 'hi-IN';
  if (/[\u0980-\u09FF]/.test(s)) return 'bn-IN';
  if (/[\u0A80-\u0AFF]/.test(s)) return 'gu-IN';
  if (/[\u0B80-\u0BFF]/.test(s)) return 'ta-IN';
  if (/[\u0C00-\u0C7F]/.test(s)) return 'te-IN';
  if (/[\u3040-\u30FF]/.test(s)) return 'ja-JP';
  if (/[\uAC00-\uD7AF]/.test(s)) return 'ko-KR';
  if (/[\u4E00-\u9FFF]/.test(s)) return 'zh-CN';
  if (/[\u0600-\u06FF]/.test(s)) return 'ar-SA';
  if (/[\u0400-\u04FF]/.test(s)) return 'ru-RU';
  if (typeof navigator !== 'undefined' && navigator.language) return navigator.language;
  return 'en-US';
}

export function speakText(text, { lang = 'auto', rate = 1.02 } = {}) {
  if (typeof window === 'undefined' || !window.speechSynthesis || !text) return;
  try {
    window.speechSynthesis.cancel();
    const clean = String(text).replace(/[*_`#>\[\]()]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!clean) return;
    const utter = new SpeechSynthesisUtterance(clean.slice(0, 700));
    utter.lang = inferSpeechLanguage(clean, lang);
    utter.rate = rate;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore speechSynthesis errors in restricted browsers.
  }
}

export function stopSpeaking() {
  try {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Ignore.
  }
}

/**
 * Create a continuous Voice Activity Detector that automatically fires `onUtterance`
 * whenever the user speaks in any language.
 */
export function createAutoVadEngine({
  threshold = 0.025,
  silenceMs = 1100,
  minSpeechMs = 260,
  onLevel,
  onStateChange,
  onUtterance,
  onError,
} = {}) {
  let ctx = null;
  let stream = null;
  let source = null;
  let processor = null;
  let muteGain = null;

  let running = false;
  let paused = false;
  let speaking = false;
  let speechStartAt = 0;
  let lastVoiceAt = 0;
  let currentThreshold = threshold;
  let currentSilenceMs = silenceMs;
  let currentMinSpeechMs = minSpeechMs;

  let preRollChunks = [];
  let preRollSamples = 0;
  let utteranceChunks = [];
  let utteranceSamples = 0;

  const concatChunks = (chunks, total) => {
    const out = new Float32Array(total);
    let offset = 0;
    for (const c of chunks) {
      out.set(c, offset);
      offset += c.length;
    }
    return out;
  };

  const resetUtterance = () => {
    speaking = false;
    speechStartAt = 0;
    lastVoiceAt = 0;
    utteranceChunks = [];
    utteranceSamples = 0;
  };

  const finalizeUtterance = () => {
    if (!speaking) return;
    const durationMs = Date.now() - speechStartAt;
    const samples = concatChunks(utteranceChunks, utteranceSamples);
    const inputRate = ctx?.sampleRate || TARGET_SAMPLE_RATE;
    resetUtterance();
    onStateChange?.(paused ? 'paused' : 'listening');

    if (durationMs < currentMinSpeechMs || samples.length === 0) return;

    const downsampled = downsampleFloat32(samples, inputRate, TARGET_SAMPLE_RATE);
    const base64 = encodeWavBase64(downsampled, TARGET_SAMPLE_RATE);
    onUtterance?.({
      base64,
      mimeType: 'audio/wav',
      durationMs,
      sampleRate: TARGET_SAMPLE_RATE,
    });
  };

  const handleAudioFrame = (frame) => {
    if (!running || paused) return;
    const copy = new Float32Array(frame);
    const rms = computeRms(copy);
    onLevel?.(Math.min(1, rms * 8));

    const now = Date.now();
    const inputRate = ctx?.sampleRate || TARGET_SAMPLE_RATE;
    const maxPreRoll = Math.round((PRE_ROLL_MS / 1000) * inputRate);

    if (!speaking) {
      preRollChunks.push(copy);
      preRollSamples += copy.length;
      while (preRollSamples > maxPreRoll && preRollChunks.length > 1) {
        const dropped = preRollChunks.shift();
        preRollSamples -= dropped.length;
      }

      if (rms >= currentThreshold) {
        speaking = true;
        speechStartAt = now;
        lastVoiceAt = now;
        utteranceChunks = [...preRollChunks];
        utteranceSamples = preRollSamples;
        preRollChunks = [];
        preRollSamples = 0;
        onStateChange?.('speech');
      }
      return;
    }

    utteranceChunks.push(copy);
    utteranceSamples += copy.length;

    if (rms >= currentThreshold * 0.72) {
      lastVoiceAt = now;
    }

    const elapsed = now - speechStartAt;
    const silentFor = now - lastVoiceAt;
    if (silentFor >= currentSilenceMs || elapsed >= MAX_UTTERANCE_MS) {
      finalizeUtterance();
    }
  };

  async function start() {
    if (running) return;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      const err = new Error('Microphone API (getUserMedia) is unavailable in this browser/context.');
      onError?.(err);
      onStateChange?.('error');
      throw err;
    }

    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      ctx = new AudioCtx();
      if (ctx.state === 'suspended') await ctx.resume();

      source = ctx.createMediaStreamSource(stream);
      processor = ctx.createScriptProcessor(2048, 1, 1);
      muteGain = ctx.createGain();
      muteGain.gain.value = 0;

      processor.onaudioprocess = (ev) => {
        const ch = ev.inputBuffer.getChannelData(0);
        handleAudioFrame(ch);
      };

      source.connect(processor);
      processor.connect(muteGain);
      muteGain.connect(ctx.destination);

      running = true;
      paused = false;
      onStateChange?.('listening');
    } catch (err) {
      await stop();
      onError?.(err);
      onStateChange?.('error');
      throw err;
    }
  }

  async function stop() {
    running = false;
    paused = false;
    resetUtterance();
    preRollChunks = [];
    preRollSamples = 0;
    onLevel?.(0);

    try {
      processor?.disconnect();
      source?.disconnect();
      muteGain?.disconnect();
      stream?.getTracks().forEach((t) => t.stop());
      if (ctx && ctx.state !== 'closed') await ctx.close();
    } catch {
      // Ignore cleanup errors.
    }

    processor = null;
    source = null;
    muteGain = null;
    stream = null;
    ctx = null;
    onStateChange?.('idle');
  }

  return {
    start,
    stop,
    setPaused(next) {
      paused = Boolean(next);
      if (paused && speaking) resetUtterance();
      if (running) onStateChange?.(paused ? 'paused' : 'listening');
    },
    updateConfig(cfg = {}) {
      if (typeof cfg.threshold === 'number') currentThreshold = cfg.threshold;
      if (typeof cfg.silenceMs === 'number') currentSilenceMs = cfg.silenceMs;
      if (typeof cfg.minSpeechMs === 'number') currentMinSpeechMs = cfg.minSpeechMs;
    },
    isRunning: () => running,
  };
}

/**
 * Optional browser SpeechRecognition fallback for environments preferring native speech-to-text.
 */
export function isSpeechRecognitionSupported() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function startWebSpeechOnce({ lang = '', onResult, onError } = {}) {
  if (!isSpeechRecognitionSupported()) {
    onError?.(new Error('Web SpeechRecognition is not supported in this browser.'));
    return () => {};
  }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const rec = new SR();
  rec.continuous = false;
  rec.interimResults = false;
  if (lang && lang !== 'auto') rec.lang = lang;
  rec.onresult = (e) => {
    const text = e.results?.[0]?.[0]?.transcript || '';
    if (text.trim()) onResult?.(text.trim());
  };
  rec.onerror = (e) => onError?.(new Error(e.error || 'SpeechRecognition failed'));
  rec.start();
  return () => {
    try {
      rec.stop();
    } catch {
      // Ignore.
    }
  };
}
