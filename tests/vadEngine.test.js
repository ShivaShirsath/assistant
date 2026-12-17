import { describe, expect, it } from 'vitest';
import {
  computeRms,
  downsampleFloat32,
  encodeWavBase64,
  inferSpeechLanguage,
} from '../src/lib/voice/vadEngine.js';

describe('vadEngine utilities', () => {
  it('computes RMS energy and downsamples audio', () => {
    const signal = new Float32Array([0.5, -0.5, 0.5, -0.5]);
    expect(computeRms(signal)).toBeCloseTo(0.5, 5);
    expect(computeRms(new Float32Array(0))).toBe(0);

    const down = downsampleFloat32(new Float32Array(48000).fill(0.25), 48000, 16000);
    expect(down.length).toBe(16000);
    expect(down[0]).toBeCloseTo(0.25, 4);
  });

  it('encodes valid RIFF/WAVE base64 PCM audio', () => {
    const b64 = encodeWavBase64(new Float32Array([0, 0.5, -0.5, 0]), 16000);
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const header = String.fromCharCode(...bytes.slice(0, 4));
    const wave = String.fromCharCode(...bytes.slice(8, 12));
    expect(header).toBe('RIFF');
    expect(wave).toBe('WAVE');
    expect(bytes.length).toBe(44 + 4 * 2);
  });

  it('infers multilingual TTS language tags from script', () => {
    expect(inferSpeechLanguage('नमस्ते, कार्य जोड़ा गया है')).toBe('hi-IN');
    expect(inferSpeechLanguage('テーマを変更しました')).toBe('ja-JP');
    expect(inferSpeechLanguage('تم تنفيذ الطلب')).toBe('ar-SA');
    expect(inferSpeechLanguage('Task added', 'fr-FR')).toBe('fr-FR');
  });
});
