import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Type } from '@google/genai';
import {
  clearProjectSettings,
  loadProjectSettings,
  saveProjectSettings,
} from '../core/configStore.js';
import {
  captureDomSnapshot,
  clickDomElement,
  getBuiltinDeclarations,
  navigateDom,
  readDomContent,
  scrollDomPage,
  setDomInputValue,
} from '../core/domBridge.js';
import { runAssistantTurn, runWebSearch } from '../core/geminiClient.js';
import {
  createAutoVadEngine,
  isSpeechRecognitionSupported,
  speakText,
  startWebSpeechOnce,
  stopSpeaking,
} from '../voice/vadEngine.js';

const AssistantContext = createContext(null);

let msgSeq = 0;
const nextMsgId = () => `msg-${++msgSeq}-${Date.now()}`;

function buildToolDeclarations(actionsMap, enableWebSearch) {
  const builtin = getBuiltinDeclarations({ enableWebSearch });
  const custom = Array.from(actionsMap.values()).map((act) => ({
    name: act.name,
    description: act.description || `Project action: ${act.name}`,
    parameters: act.parameters || { type: Type.OBJECT, properties: {} },
  }));
  return [...builtin, ...custom];
}

/**
 * Provides Gemini AI, DOM + custom action control, per-project Admin Settings persistence,
 * and multilingual auto-VAD audio recognition to any React project.
 */
export function AssistantProvider({
  projectId = 'default',
  projectName = 'React App',
  projectDescription = '',
  apiKey = '',
  endpoint = '',
  models,
  enableWebSearch = true,
  defaultAutoListen = false,
  defaultAutoSpeak = false,
  customInstructions = '',
  storage,
  onSettingsChange,
  children,
}) {
  const defaults = useMemo(
    () => ({
      apiKey,
      endpoint,
      models,
      enableWebSearch,
      autoListen: defaultAutoListen,
      autoSpeak: defaultAutoSpeak,
      customInstructions,
    }),
    [apiKey, endpoint, models, enableWebSearch, defaultAutoListen, defaultAutoSpeak, customInstructions],
  );

  const [settings, setSettings] = useState(() => loadProjectSettings(projectId, defaults, storage));
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [statusText, setStatusText] = useState('Ready');
  const [vadState, setVadState] = useState('idle'); // idle | listening | speech | paused | error
  const [audioLevel, setAudioLevel] = useState(0);
  const [voiceError, setVoiceError] = useState('');
  const [pendingConfirm, setPendingConfirm] = useState(null);
  const [registeredActionNames, setRegisteredActionNames] = useState([]);

  const actionsRef = useRef(new Map());
  const stateSlicesRef = useRef(new Map());
  const settingsRef = useRef(settings);
  const messagesRef = useRef(messages);
  const busyRef = useRef(busy);
  const vadRef = useRef(null);
  const abortRef = useRef(null);
  const confirmResolverRef = useRef(null);

  settingsRef.current = settings;
  messagesRef.current = messages;
  busyRef.current = busy;

  // Reload project settings if projectId or defaults change.
  useEffect(() => {
    setSettings(loadProjectSettings(projectId, defaults, storage));
  }, [projectId, defaults, storage]);

  const updateSettings = useCallback(
    (patch) => {
      setSettings((prev) => {
        const nextObj = typeof patch === 'function' ? patch(prev) : { ...prev, ...patch };
        const saved = saveProjectSettings(projectId, nextObj, storage);
        onSettingsChange?.(saved);
        return saved;
      });
    },
    [projectId, storage, onSettingsChange],
  );

  const resetSettings = useCallback(() => {
    clearProjectSettings(projectId, storage);
    const fresh = loadProjectSettings(projectId, defaults, storage);
    setSettings(fresh);
    onSettingsChange?.(fresh);
    return fresh;
  }, [projectId, defaults, storage, onSettingsChange]);

  const registerAction = useCallback((actionDef) => {
    if (!actionDef?.name) return () => {};
    actionsRef.current.set(actionDef.name, actionDef);
    setRegisteredActionNames(Array.from(actionsRef.current.keys()));
    return () => {
      actionsRef.current.delete(actionDef.name);
      setRegisteredActionNames(Array.from(actionsRef.current.keys()));
    };
  }, []);

  const setProjectStateSlice = useCallback((key, value) => {
    if (value === undefined) {
      stateSlicesRef.current.delete(key);
    } else {
      stateSlicesRef.current.set(key, value);
    }
  }, []);

  const getProjectContext = useCallback(() => {
    const ctx = {};
    for (const [k, v] of stateSlicesRef.current.entries()) {
      ctx[k] = v;
    }
    return ctx;
  }, []);

  const askDestructiveConfirmation = useCallback((toolName, args) => {
    return new Promise((resolve) => {
      confirmResolverRef.current = resolve;
      setPendingConfirm({ toolName, args });
    });
  }, []);

  const resolveConfirm = useCallback((approved) => {
    setPendingConfirm(null);
    const resolver = confirmResolverRef.current;
    confirmResolverRef.current = null;
    resolver?.(Boolean(approved));
  }, []);

  const executeTool = useCallback(
    async (name, args) => {
      const cfg = settingsRef.current;

      if (name === 'get_project_snapshot') {
        return {
          ...captureDomSnapshot(),
          projectState: getProjectContext(),
          registeredActions: Array.from(actionsRef.current.keys()),
        };
      }
      if (name === 'click_element') return clickDomElement(args);
      if (name === 'set_input_value') return setDomInputValue(args);
      if (name === 'scroll_page') return scrollDomPage(args);
      if (name === 'navigate_to') return navigateDom(args);
      if (name === 'read_page_content') return readDomContent(args);

      if (name === 'web_search') {
        return await runWebSearch({
          apiKey: cfg.apiKey,
          endpoint: cfg.endpoint,
          models: cfg.models,
          query: args?.query,
          signal: abortRef.current?.signal,
        });
      }

      const custom = actionsRef.current.get(name);
      if (!custom) {
        return { error: `Unknown tool or project action "${name}".` };
      }

      if (custom.destructive && cfg.confirmDestructive) {
        const ok = await askDestructiveConfirmation(name, args);
        if (!ok) return { cancelled: true, message: 'User declined destructive action.' };
      }

      const out = await custom.handler(args || {});
      return out === undefined ? { ok: true } : out;
    },
    [askDestructiveConfirmation, getProjectContext],
  );

  const runTurn = useCallback(
    async ({ displayText, userParts, audioDurationMs }) => {
      if (busyRef.current) return null;

      const userMsg = {
        id: nextMsgId(),
        role: 'user',
        text: displayText,
        audioDurationMs: audioDurationMs || null,
        createdAt: Date.now(),
      };

      const prevHistory = messagesRef.current.slice(-12);
      setMessages((prev) => [...prev, userMsg]);
      setBusy(true);
      setStatusText('Thinking...');
      stopSpeaking();
      vadRef.current?.setPaused(true);

      const ctrl = new AbortController();
      abortRef.current = ctrl;

      try {
        const cfg = settingsRef.current;
        const declarations = buildToolDeclarations(actionsRef.current, cfg.enableWebSearch);
        const result = await runAssistantTurn({
          settings: cfg,
          projectMeta: { id: projectId, name: projectName, description: projectDescription },
          projectContext: getProjectContext(),
          history: prevHistory,
          userParts,
          functionDeclarations: declarations,
          executeTool,
          signal: ctrl.signal,
          onStatus: (s) => setStatusText(s),
        });

        const assistantMsg = {
          id: nextMsgId(),
          role: 'assistant',
          text: result.text,
          model: result.model,
          toolRuns: result.toolRuns || [],
          citations: result.citations || [],
          createdAt: Date.now(),
        };

        setMessages((prev) => [...prev, assistantMsg]);
        setStatusText('Ready');

        if (cfg.autoSpeak && result.text) {
          speakText(result.text, { lang: cfg.preferredLanguage });
        }
        return assistantMsg;
      } catch (err) {
        if (err?.name === 'AbortError') {
          setStatusText('Stopped');
          return null;
        }
        const errMsg = {
          id: nextMsgId(),
          role: 'assistant',
          text: err?.message || 'Assistant request failed.',
          isError: true,
          createdAt: Date.now(),
        };
        setMessages((prev) => [...prev, errMsg]);
        setStatusText('Error');
        return errMsg;
      } finally {
        abortRef.current = null;
        setBusy(false);
        vadRef.current?.setPaused(false);
      }
    },
    [executeTool, getProjectContext, projectDescription, projectId, projectName],
  );

  const sendText = useCallback(
    async (text) => {
      const trimmed = String(text || '').trim();
      if (!trimmed) return null;
      return runTurn({
        displayText: trimmed,
        userParts: [{ text: trimmed }],
      });
    },
    [runTurn],
  );

  const sendAudio = useCallback(
    async ({ base64, mimeType = 'audio/wav', durationMs }) => {
      if (!base64) return null;
      const secs = ((durationMs || 0) / 1000).toFixed(1);
      return runTurn({
        displayText: `Voice command (${secs}s)`,
        audioDurationMs: durationMs,
        userParts: [
          {
            inlineData: {
              data: base64,
              mimeType,
            },
          },
          {
            text: 'Understand this spoken user audio in whatever language was spoken, execute the appropriate project actions or web search if needed, and reply concisely in the same language.',
          },
        ],
      });
    },
    [runTurn],
  );

  const sendAudioRef = useRef(sendAudio);
  sendAudioRef.current = sendAudio;

  // Manage continuous Auto-VAD microphone lifecycle when autoListen setting changes.
  useEffect(() => {
    if (!settings.autoListen) {
      vadRef.current?.stop();
      vadRef.current = null;
      setVadState('idle');
      setAudioLevel(0);
      return undefined;
    }

    setVoiceError('');
    const engine = createAutoVadEngine({
      threshold: settings.vadThreshold,
      silenceMs: settings.vadSilenceMs,
      minSpeechMs: settings.vadMinSpeechMs,
      onLevel: (lvl) => setAudioLevel(lvl),
      onStateChange: (st) => setVadState(st),
      onUtterance: (utterance) => {
        if (!busyRef.current) {
          sendAudioRef.current?.(utterance);
        }
      },
      onError: (err) => {
        setVoiceError(err?.message || 'Microphone permission denied or unavailable.');
      },
    });
    vadRef.current = engine;

    engine.start().catch(() => {
      updateSettings({ autoListen: false });
    });

    return () => {
      engine.stop();
      if (vadRef.current === engine) vadRef.current = null;
    };
    // Only re-create microphone stream when autoListen toggles on/off.
    // Threshold/silence updates flow through updateConfig below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.autoListen]);

  useEffect(() => {
    vadRef.current?.updateConfig({
      threshold: settings.vadThreshold,
      silenceMs: settings.vadSilenceMs,
      minSpeechMs: settings.vadMinSpeechMs,
    });
  }, [settings.vadThreshold, settings.vadSilenceMs, settings.vadMinSpeechMs]);

  const toggleAutoListen = useCallback(() => {
    setVoiceError('');
    updateSettings((prev) => ({ autoListen: !prev.autoListen }));
  }, [updateSettings]);

  const triggerWebSpeechFallback = useCallback(() => {
    setVoiceError('');
    return startWebSpeechOnce({
      lang: settingsRef.current.preferredLanguage,
      onResult: (transcript) => sendText(transcript),
      onError: (err) => setVoiceError(err?.message || 'Speech recognition failed.'),
    });
  }, [sendText]);

  const cancelTurn = useCallback(() => {
    abortRef.current?.abort();
    stopSpeaking();
    resolveConfirm(false);
  }, [resolveConfirm]);

  const clearHistory = useCallback(() => {
    setMessages([]);
    setStatusText('Ready');
  }, []);

  const value = useMemo(
    () => ({
      projectId,
      projectName,
      projectDescription,
      settings,
      updateSettings,
      resetSettings,
      messages,
      busy,
      statusText,
      vadState,
      audioLevel,
      voiceError,
      pendingConfirm,
      resolveConfirm,
      sendText,
      sendAudio,
      toggleAutoListen,
      triggerWebSpeechFallback,
      isSpeechRecognitionSupported: isSpeechRecognitionSupported(),
      cancelTurn,
      clearHistory,
      registerAction,
      setProjectStateSlice,
      registeredActionNames,
    }),
    [
      projectId,
      projectName,
      projectDescription,
      settings,
      updateSettings,
      resetSettings,
      messages,
      busy,
      statusText,
      vadState,
      audioLevel,
      voiceError,
      pendingConfirm,
      resolveConfirm,
      sendText,
      sendAudio,
      toggleAutoListen,
      triggerWebSpeechFallback,
      cancelTurn,
      clearHistory,
      registerAction,
      setProjectStateSlice,
      registeredActionNames,
    ],
  );

  return <AssistantContext.Provider value={value}>{children}</AssistantContext.Provider>;
}

/**
 * Access assistant state, messaging, voice controls, and per-project settings.
 */
export function useAssistant() {
  const ctx = useContext(AssistantContext);
  if (!ctx) {
    throw new Error('useAssistant() must be used inside <AssistantProvider>.');
  }
  return ctx;
}

/**
 * Register a custom project action that Gemini can invoke directly.
 */
export function useAssistantAction(actionDef, deps = []) {
  const { registerAction } = useAssistant();
  const latestHandler = useRef(actionDef?.handler);
  latestHandler.current = actionDef?.handler;

  useEffect(() => {
    if (!actionDef?.name) return undefined;
    return registerAction({
      name: actionDef.name,
      description: actionDef.description,
      parameters: actionDef.parameters,
      destructive: Boolean(actionDef.destructive),
      handler: (args) => latestHandler.current?.(args),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [registerAction, actionDef?.name, actionDef?.description, actionDef?.destructive, ...deps]);
}

/**
 * Expose a live React state slice to the assistant's project context.
 */
export function useAssistantState(key, value) {
  const { setProjectStateSlice } = useAssistant();

  useEffect(() => {
    setProjectStateSlice(key, value);
    return () => setProjectStateSlice(key, undefined);
  }, [key, value, setProjectStateSlice]);
}
