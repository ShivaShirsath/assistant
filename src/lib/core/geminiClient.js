import { GoogleGenAI } from '@google/genai';
import { DEFAULT_MODELS } from './configStore.js';

const MAX_TOOL_STEPS = 8;

export class AssistantAIError extends Error {
  constructor(message, { kind = 'failed', status = 500, tried = [] } = {}) {
    super(message);
    this.name = 'AssistantAIError';
    this.kind = kind; // setup | quota | busy | auth | failed
    this.status = status;
    this.tried = tried;
  }
}

function classifyError(err) {
  const msg = String(err?.message || err || '');
  const status = err?.status || err?.code || (/\b429\b/.test(msg) ? 429 : /\b(401|403)\b/.test(msg) ? 403 : /\b(500|503|504)\b/.test(msg) ? 503 : 500);
  if (/API key not valid|API_KEY_INVALID|permission denied|401|403/i.test(msg)) {
    return { kind: 'auth', status };
  }
  if (status === 429 || /quota|rate limit|resource_exhausted/i.test(msg)) {
    return { kind: 'quota', status: 429 };
  }
  if ([500, 503, 504].includes(status) || /overloaded|unavailable|timeout/i.test(msg)) {
    return { kind: 'busy', status };
  }
  return { kind: 'failed', status };
}

/**
 * Execute an operation across the configured model fallback chain.
 */
export async function withModelFallback({ models = DEFAULT_MODELS, onModel }, runForModel) {
  const list = (models && models.length ? models : DEFAULT_MODELS).filter(Boolean);
  const tried = [];
  let lastErr;

  for (const model of list) {
    onModel?.(model);
    try {
      const result = await runForModel(model);
      return { result, model, tried };
    } catch (err) {
      const { kind, status } = classifyError(err);
      tried.push({ model, kind, message: err?.message || String(err) });
      lastErr = new AssistantAIError(err?.message || String(err), { kind, status, tried });
      if (kind === 'auth') break;
    }
  }

  throw lastErr || new AssistantAIError('No Gemini models configured.', { kind: 'setup', tried });
}

/**
 * Run a grounded Google Search query via Gemini and return text + unique source citations.
 */
export async function runWebSearch({ apiKey, endpoint, models, query, signal }) {
  if (!query || !String(query).trim()) {
    return { answer: 'Empty search query.', citations: [] };
  }

  if (endpoint && !apiKey) {
    const res = await fetch(endpoint, {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'web_search', query }),
    });
    if (!res.ok) throw new AssistantAIError(`Proxy web_search failed: HTTP ${res.status}`, { status: res.status });
    return await res.json();
  }

  if (!apiKey) {
    throw new AssistantAIError('Gemini API key is missing. Add it in Project / Admin Settings.', { kind: 'setup', status: 401 });
  }

  const ai = new GoogleGenAI({ apiKey });
  const { result: response, model } = await withModelFallback({ models }, async (m) => {
    return await ai.models.generateContent({
      model: m,
      contents: [{ role: 'user', parts: [{ text: String(query) }] }],
      config: {
        systemInstruction:
          'You are a concise web research helper. Answer accurately using Google Search grounding with key facts and dates.',
        tools: [{ googleSearch: {} }],
      },
    });
  });

  const chunks = response?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const seen = new Set();
  const citations = [];
  for (const ch of chunks) {
    const url = ch?.web?.uri;
    if (!url || seen.has(url)) continue;
    seen.add(url);
    citations.push({ title: ch?.web?.title || url, url });
  }

  return {
    answer: response?.text || 'No grounded search answer returned.',
    citations,
    model,
  };
}

/**
 * Build the dynamic system instruction tailored to the host project and multilingual voice/text usage.
 */
export function buildSystemPrompt({
  projectName = 'React Application',
  projectDescription = '',
  customInstructions = '',
  preferredLanguage = 'auto',
  enableWebSearch = true,
  projectContext = {},
}) {
  const langLine =
    preferredLanguage && preferredLanguage !== 'auto'
      ? `Always reply in language "${preferredLanguage}" unless the user explicitly asks for another language.`
      : 'Detect the user’s language automatically (from their text or spoken audio in any language) and always reply in that same language.';

  const parts = [
    `You are an intelligent embedded AI controller inside the web application "${projectName}".`,
    projectDescription ? `Project description: ${projectDescription}` : '',
    `Capabilities:`,
    `- Understand both project-specific requests (UI navigation, clicking, filling forms, changing themes/settings, triggering registered app actions) and general/real-time questions.`,
    `- Call "get_project_snapshot" whenever you need to see what is currently on screen or verify what changed after an action.`,
    `- Use DOM tools ("click_element", "set_input_value", "scroll_page", "navigate_to", "read_page_content") and any project-registered custom action tools to perform actions directly in the app.`,
    enableWebSearch
      ? `- Use "web_search" when the user asks about live facts, documentation, external news, or anything outside the current app.`
      : '',
    `- Be action-oriented: execute the requested project actions rather than just explaining how the user could click them manually.`,
    `- Never invent actions or claim an action succeeded if a tool returned an error.`,
    `- ${langLine}`,
    `- Keep final responses clear, helpful, and concise.`,
    Object.keys(projectContext || {}).length
      ? `Current project state JSON:\n${JSON.stringify(projectContext, null, 2)}`
      : '',
    customInstructions ? `Project-specific instructions:\n${customInstructions}` : '',
  ];

  return parts.filter(Boolean).join('\n');
}

function buildConversationContents(history = [], userParts = []) {
  const contents = [];
  for (const msg of history) {
    if (!msg || !msg.text) continue;
    contents.push({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.text }],
    });
  }
  contents.push({ role: 'user', parts: userParts });
  return contents;
}

/**
 * Run a full multi-step Gemini turn (supports multimodal text/audio input, tool calling, and fallback).
 */
export async function runAssistantTurn({
  settings,
  projectMeta = {},
  projectContext = {},
  history = [],
  userParts,
  functionDeclarations = [],
  executeTool,
  signal,
  onStatus,
  onToolCall,
}) {
  const { apiKey, endpoint, models, enableWebSearch, preferredLanguage, customInstructions } = settings || {};

  if (endpoint && !apiKey) {
    onStatus?.('Contacting project AI endpoint...');
    const res = await fetch(endpoint, {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'turn',
        history,
        userParts,
        projectMeta,
        projectContext,
        functionDeclarations,
      }),
    });
    if (!res.ok) {
      throw new AssistantAIError(`AI endpoint error: HTTP ${res.status}`, { status: res.status });
    }
    return await res.json();
  }

  if (!apiKey) {
    throw new AssistantAIError(
      'Gemini API key is not configured for this project. Open Admin / Assistant Settings to add one.',
      { kind: 'setup', status: 401 },
    );
  }

  const ai = new GoogleGenAI({ apiKey });
  const systemInstruction = buildSystemPrompt({
    projectName: projectMeta.name,
    projectDescription: projectMeta.description,
    customInstructions,
    preferredLanguage,
    enableWebSearch,
    projectContext,
  });

  const contents = buildConversationContents(history, userParts);
  const toolRuns = [];
  const citations = [];
  const seenUrls = new Set();
  let lastModel = models?.[0] || DEFAULT_MODELS[0];

  for (let step = 0; step < MAX_TOOL_STEPS; step += 1) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');

    const { result: response, model } = await withModelFallback(
      {
        models,
        onModel: (m) => onStatus?.(step === 0 ? `Thinking (${m})...` : `Continuing (${m})...`),
      },
      async (m) => {
        return await ai.models.generateContent({
          model: m,
          contents,
          config: {
            systemInstruction,
            tools: functionDeclarations.length ? [{ functionDeclarations }] : undefined,
          },
        });
      },
    );

    lastModel = model;
    const calls = response?.functionCalls;

    if (!calls || calls.length === 0) {
      return {
        text: response?.text || 'Done.',
        model: lastModel,
        toolRuns,
        citations,
      };
    }

    const modelContent = response?.candidates?.[0]?.content;
    if (modelContent) {
      contents.push(modelContent);
    }

    const responseParts = [];
    for (const call of calls) {
      const name = call.name;
      const args = call.args || {};
      onStatus?.(`Running ${name}...`);
      onToolCall?.({ name, args, status: 'running' });

      let result;
      try {
        result = await executeTool(name, args);
        if (name === 'web_search' && Array.isArray(result?.citations)) {
          for (const c of result.citations) {
            if (c?.url && !seenUrls.has(c.url)) {
              seenUrls.add(c.url);
              citations.push(c);
            }
          }
        }
        toolRuns.push({ name, args, result, ok: !result?.error });
        onToolCall?.({ name, args, result, status: result?.error ? 'error' : 'done' });
      } catch (err) {
        result = { error: err?.message || String(err) };
        toolRuns.push({ name, args, result, ok: false });
        onToolCall?.({ name, args, result, status: 'error' });
      }

      responseParts.push({
        functionResponse: {
          name,
          id: call.id,
          response: typeof result === 'object' && result !== null ? result : { result },
        },
      });
    }

    contents.push({ role: 'user', parts: responseParts });
  }

  return {
    text: 'Completed the maximum number of tool steps for this request.',
    model: lastModel,
    toolRuns,
    citations,
  };
}
