import { describe, expect, it, vi } from 'vitest';

const generateContentMock = vi.fn();

vi.mock('@google/genai', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    GoogleGenAI: class MockGoogleGenAI {
      constructor() {
        this.models = { generateContent: generateContentMock };
      }
    },
  };
});

import {
  buildSystemPrompt,
  runAssistantTurn,
  withModelFallback,
} from '../src/lib/core/geminiClient.js';

describe('geminiClient', () => {
  it('builds multilingual project-aware system prompts', () => {
    const prompt = buildSystemPrompt({
      projectName: 'Storefront',
      projectDescription: 'E-commerce React app',
      enableWebSearch: true,
      projectContext: { cartCount: 2 },
    });
    expect(prompt).toContain('Storefront');
    expect(prompt).toContain('web_search');
    expect(prompt).toContain('"cartCount": 2');
  });

  it('falls back to the next model on transient 429/503 errors', async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error('429 quota exceeded'), { status: 429 }))
      .mockResolvedValueOnce('ok-reply');

    const out = await withModelFallback({ models: ['m1', 'm2'] }, fn);
    expect(out.result).toBe('ok-reply');
    expect(out.model).toBe('m2');
    expect(out.tried).toHaveLength(1);
  });

  it('executes multi-step function calls before returning the final response', async () => {
    generateContentMock.mockReset();
    generateContentMock
      .mockResolvedValueOnce({
        functionCalls: [{ id: 'c1', name: 'create_task', args: { title: 'Ship v1' } }],
        candidates: [
          {
            content: {
              role: 'model',
              parts: [{ functionCall: { name: 'create_task', args: { title: 'Ship v1' } } }],
            },
          },
        ],
      })
      .mockResolvedValueOnce({
        text: 'Created task "Ship v1".',
        functionCalls: undefined,
      });

    const executeTool = vi.fn().mockResolvedValue({ ok: true, id: 't-1' });
    const res = await runAssistantTurn({
      settings: { apiKey: 'test-key', models: ['gemini-3.5-flash-lite'] },
      projectMeta: { name: 'Demo' },
      userParts: [{ text: 'Add task Ship v1' }],
      functionDeclarations: [{ name: 'create_task' }],
      executeTool,
    });

    expect(executeTool).toHaveBeenCalledWith('create_task', { title: 'Ship v1' });
    expect(res.toolRuns).toHaveLength(1);
    expect(res.toolRuns[0].ok).toBe(true);
    expect(res.text).toBe('Created task "Ship v1".');
  });
});
