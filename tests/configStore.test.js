import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MODELS,
  clearProjectSettings,
  loadProjectSettings,
  normalizeSettings,
  saveProjectSettings,
  storageKeyFor,
} from '../src/lib/core/configStore.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

describe('configStore', () => {
  it('isolates settings per projectId', () => {
    expect(storageKeyFor('Live Forma')).toBe('mk-assistant:v1:live-forma');
    expect(storageKeyFor('shop-app')).not.toBe(storageKeyFor('admin-app'));
  });

  it('persists and loads per-project API keys with prop fallback', () => {
    const storage = createMemoryStorage();
    saveProjectSettings('proj-a', { apiKey: 'AIza-proj-a', autoListen: true }, storage);
    saveProjectSettings('proj-b', { apiKey: '', enableWebSearch: false }, storage);

    const a = loadProjectSettings('proj-a', { apiKey: 'fallback-key' }, storage);
    const b = loadProjectSettings('proj-b', { apiKey: 'fallback-key' }, storage);

    expect(a.apiKey).toBe('AIza-proj-a');
    expect(a.autoListen).toBe(true);
    expect(b.apiKey).toBe('fallback-key');
    expect(b.enableWebSearch).toBe(false);

    clearProjectSettings('proj-a', storage);
    const cleared = loadProjectSettings('proj-a', { apiKey: 'fallback-key' }, storage);
    expect(cleared.apiKey).toBe('fallback-key');
    expect(cleared.autoListen).toBe(false);
  });

  it('normalizes model strings and clamps VAD numeric settings', () => {
    const s = normalizeSettings({
      models: 'gemini-3.5-flash, gemini-4-hydrogen',
      vadThreshold: 5,
      vadSilenceMs: 100,
    });
    expect(s.models).toEqual(['gemini-3.5-flash', 'gemini-4-hydrogen']);
    expect(s.vadThreshold).toBe(0.2);
    expect(s.vadSilenceMs).toBe(400);
    expect(normalizeSettings({ models: '' }).models).toEqual(DEFAULT_MODELS);
  });
});
