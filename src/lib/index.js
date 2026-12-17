import './styles/assistant.css';

export {
  AssistantProvider,
  useAssistant,
  useAssistantAction,
  useAssistantState,
} from './react/AssistantContext.jsx';

export { AssistantWidget } from './react/AssistantWidget.jsx';
export { AssistantSettings } from './react/AssistantSettings.jsx';

export {
  DEFAULT_MODELS,
  DEFAULT_SETTINGS,
  clearProjectSettings,
  loadProjectSettings,
  normalizeSettings,
  saveProjectSettings,
  storageKeyFor,
} from './core/configStore.js';

export {
  captureDomSnapshot,
  clickDomElement,
  getBuiltinDeclarations,
  navigateDom,
  readDomContent,
  scrollDomPage,
  setDomInputValue,
} from './core/domBridge.js';

export {
  AssistantAIError,
  buildSystemPrompt,
  runAssistantTurn,
  runWebSearch,
  withModelFallback,
} from './core/geminiClient.js';

export {
  computeRms,
  createAutoVadEngine,
  downsampleFloat32,
  encodeWavBase64,
  inferSpeechLanguage,
  isSpeechRecognitionSupported,
  speakText,
  startWebSpeechOnce,
  stopSpeaking,
} from './voice/vadEngine.js';
