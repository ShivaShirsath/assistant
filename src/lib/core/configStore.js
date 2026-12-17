export const DEFAULT_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-4-hydrogen',
  'gemini-2.5-flash',
];

export const DEFAULT_SETTINGS = {
  apiKey: '',
  endpoint: '',
  models: DEFAULT_MODELS,
  enableWebSearch: true,
  autoListen: false,
  autoSpeak: false,
  vadThreshold: 0.025,
  vadSilenceMs: 1100,
  vadMinSpeechMs: 260,
  preferredLanguage: 'auto',
  confirmDestructive: true,
  customInstructions: '',
};

const STORAGE_PREFIX = 'mk-assistant:v1:';

/**
 * Build a deterministic localStorage key scoped to a particular project.
 */
export function storageKeyFor(projectId = 'default') {
  const safe = String(projectId || 'default')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-');
  return `${STORAGE_PREFIX}${safe || 'default'}`;
}

/**
 * Normalize raw settings input, keeping valid types and sane bounds.
 */
export function normalizeSettings(raw = {}, fallback = DEFAULT_SETTINGS) {
  const modelsInput = Array.isArray(raw.models)
    ? raw.models
    : typeof raw.models === 'string'
      ? raw.models.split(',').map((m) => m.trim())
      : fallback.models;

  const models = modelsInput.map((m) => String(m).trim()).filter(Boolean);

  const num = (v, min, max, def) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return def;
    return Math.min(max, Math.max(min, n));
  };

  return {
    apiKey: typeof raw.apiKey === 'string' ? raw.apiKey.trim() : fallback.apiKey,
    endpoint: typeof raw.endpoint === 'string' ? raw.endpoint.trim() : fallback.endpoint,
    models: models.length ? models : [...DEFAULT_MODELS],
    enableWebSearch: typeof raw.enableWebSearch === 'boolean' ? raw.enableWebSearch : fallback.enableWebSearch,
    autoListen: typeof raw.autoListen === 'boolean' ? raw.autoListen : fallback.autoListen,
    autoSpeak: typeof raw.autoSpeak === 'boolean' ? raw.autoSpeak : fallback.autoSpeak,
    vadThreshold: num(raw.vadThreshold, 0.005, 0.2, fallback.vadThreshold),
    vadSilenceMs: num(raw.vadSilenceMs, 400, 4000, fallback.vadSilenceMs),
    vadMinSpeechMs: num(raw.vadMinSpeechMs, 100, 2000, fallback.vadMinSpeechMs),
    preferredLanguage:
      typeof raw.preferredLanguage === 'string' && raw.preferredLanguage.trim()
        ? raw.preferredLanguage.trim()
        : fallback.preferredLanguage,
    confirmDestructive:
      typeof raw.confirmDestructive === 'boolean' ? raw.confirmDestructive : fallback.confirmDestructive,
    customInstructions:
      typeof raw.customInstructions === 'string' ? raw.customInstructions : fallback.customInstructions,
  };
}

function getDefaultStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch {
    return null;
  }
  return null;
}

/**
 * Load per-project settings from storage (Admin Panel persistence).
 */
export function loadProjectSettings(projectId, defaults = {}, storage = getDefaultStorage()) {
  const base = normalizeSettings(defaults, DEFAULT_SETTINGS);
  if (!storage) return base;
  try {
    const raw = storage.getItem(storageKeyFor(projectId));
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    const merged = normalizeSettings(parsed, base);
    // Keep prop-supplied apiKey/endpoint as fallback if admin has not set one in storage.
    if (!merged.apiKey && base.apiKey) merged.apiKey = base.apiKey;
    if (!merged.endpoint && base.endpoint) merged.endpoint = base.endpoint;
    return merged;
  } catch {
    return base;
  }
}

/**
 * Persist per-project settings to storage.
 */
export function saveProjectSettings(projectId, settings, storage = getDefaultStorage()) {
  const normalized = normalizeSettings(settings, DEFAULT_SETTINGS);
  if (storage) {
    try {
      storage.setItem(storageKeyFor(projectId), JSON.stringify(normalized));
    } catch {
      // Ignore quota / privacy mode failures gracefully.
    }
  }
  return normalized;
}

/**
 * Remove stored overrides for a project so it falls back to defaults.
 */
export function clearProjectSettings(projectId, storage = getDefaultStorage()) {
  if (!storage) return;
  try {
    storage.removeItem(storageKeyFor(projectId));
  } catch {
    // Ignore storage errors.
  }
}
