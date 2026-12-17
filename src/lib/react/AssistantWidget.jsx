import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Chip,
  Input,
  Surface,
} from '@shivashirsath/morphkit/react';
import { useAssistant } from './AssistantContext.jsx';
import { AssistantSettings } from './AssistantSettings.jsx';

const DEFAULT_SUGGESTIONS = [
  'What can I do on this page?',
  'Switch to dark Glass theme',
  'Search the web for latest Vite release',
];

function dotClass(vadState, busy) {
  if (busy) return 'mka-dot mka-dot--busy';
  if (vadState === 'speech') return 'mka-dot mka-dot--speech';
  if (vadState === 'listening') return 'mka-dot mka-dot--listening';
  if (vadState === 'error') return 'mka-dot mka-dot--error';
  return 'mka-dot';
}

function voiceLabel(vadState, busy) {
  if (busy) return 'Working…';
  if (vadState === 'speech') return 'Hearing speech…';
  if (vadState === 'listening') return 'Auto-listening (any language)';
  if (vadState === 'paused') return 'Mic paused';
  if (vadState === 'error') return 'Mic error';
  return 'Mic off';
}

/**
 * Floating Morphkit-styled AI Assistant panel & trigger button.
 * Inherits the active data-morph / data-mk-scheme from the host page unless overridden.
 */
export function AssistantWidget({
  title = 'AI Assistant',
  defaultOpen = false,
  suggestions = DEFAULT_SUGGESTIONS,
  morph,
  scheme,
}) {
  const {
    projectName,
    settings,
    messages,
    busy,
    statusText,
    vadState,
    audioLevel,
    voiceError,
    pendingConfirm,
    resolveConfirm,
    sendText,
    toggleAutoListen,
    triggerWebSpeechFallback,
    isSpeechRecognitionSupported,
    cancelTurn,
    clearHistory,
  } = useAssistant();

  const [open, setOpen] = useState(defaultOpen);
  const [tab, setTab] = useState('chat'); // chat | settings
  const [input, setInput] = useState('');
  const listRef = useRef(null);

  useEffect(() => {
    if (listRef.current && tab === 'chat') {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, open, tab, pendingConfirm]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setInput('');
    await sendText(text);
  };

  const scopeAttrs = {};
  if (morph) scopeAttrs['data-morph'] = morph;
  if (scheme) scopeAttrs['data-mk-scheme'] = scheme;

  const needsSetup = !settings.apiKey && !settings.endpoint;

  return (
    <div className="mka-root" data-assistant-ignore="true" {...scopeAttrs}>
      {open && (
        <Surface className="mka-panel" role="dialog" aria-label={title}>
          <div className="mka-header">
            <div className="mka-header__title">
              <span className={dotClass(vadState, busy)} aria-hidden="true" />
              <strong>{title}</strong>
              <Badge>{projectName}</Badge>
            </div>
            <div className="mka-header__actions">
              <Button
                sm
                primary={settings.autoListen}
                onClick={toggleAutoListen}
                title="Toggle automatic multilingual voice recognition"
              >
                {settings.autoListen ? 'Mic On' : 'Auto Mic'}
              </Button>
              <Button sm onClick={() => setTab((t) => (t === 'chat' ? 'settings' : 'chat'))}>
                {tab === 'chat' ? 'Settings' : 'Chat'}
              </Button>
              {tab === 'chat' && messages.length > 0 && (
                <Button sm onClick={clearHistory} title="Clear conversation">
                  Clear
                </Button>
              )}
              <Button sm onClick={() => setOpen(false)} aria-label="Minimize assistant">
                ✕
              </Button>
            </div>
          </div>

          <Card className="mka-status-bar">
            <span>{busy ? statusText : voiceLabel(vadState, busy)}</span>
            <div className="mka-meter" aria-hidden="true">
              <div
                className="mka-meter__fill"
                style={{ width: `${Math.round(audioLevel * 100)}%` }}
              />
            </div>
            {busy && (
              <Button sm onClick={cancelTurn}>
                Stop
              </Button>
            )}
          </Card>

          {voiceError && <Alert warn>{voiceError}</Alert>}

          {tab === 'settings' ? (
            <div className="mka-settings-scroll">
              <AssistantSettings compact title="Project Assistant Config" />
            </div>
          ) : (
            <>
              {needsSetup && (
                <Alert info>
                  Add a Gemini API key in{' '}
                  <button
                    type="button"
                    className="mk-link"
                    style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
                    onClick={() => setTab('settings')}
                  >
                    Settings
                  </button>{' '}
                  (or your Admin Panel) to enable AI control.
                </Alert>
              )}

              <div className="mka-messages" ref={listRef}>
                {messages.length === 0 && (
                  <Card className="mka-msg">
                    <div>
                      <strong>Ready to control {projectName}.</strong>
                      <p className="mk-muted" style={{ margin: '0.25rem 0 0.5rem' }}>
                        Speak in any language (enable Auto Mic) or type a request. I can inspect the
                        UI, run app actions, fill forms, change themes, and search the web.
                      </p>
                    </div>
                    <div className="mka-suggestions">
                      {suggestions.map((s) => (
                        <Button key={s} sm onClick={() => sendText(s)}>
                          {s}
                        </Button>
                      ))}
                    </div>
                  </Card>
                )}

                {messages.map((m) => (
                  <Card
                    key={m.id}
                    className={`mka-msg ${m.role === 'user' ? 'mka-msg--user' : 'mka-msg--assistant'}`}
                  >
                    <div className="mka-msg__meta">
                      <span>{m.role === 'user' ? 'You' : title}</span>
                      {m.model && <span>{m.model}</span>}
                    </div>
                    {m.isError ? <Alert danger>{m.text}</Alert> : <div>{m.text}</div>}

                    {Array.isArray(m.toolRuns) && m.toolRuns.length > 0 && (
                      <div className="mka-tools">
                        {m.toolRuns.map((tr, idx) => (
                          <Chip key={`${tr.name}-${idx}`}>
                            {tr.ok ? '✓' : '✕'} {tr.name}
                          </Chip>
                        ))}
                      </div>
                    )}

                    {Array.isArray(m.citations) && m.citations.length > 0 && (
                      <div className="mka-citations">
                        {m.citations.map((c) => (
                          <a
                            key={c.url}
                            href={c.url}
                            target="_blank"
                            rel="noreferrer"
                            className="mk-chip mk-link"
                          >
                            ↗ {c.title}
                          </a>
                        ))}
                      </div>
                    )}
                  </Card>
                ))}

                {pendingConfirm && (
                  <Alert warn>
                    <div>
                      <strong>Confirm action:</strong> <code>{pendingConfirm.toolName}</code>
                      <pre style={{ margin: '0.35rem 0', fontSize: '0.75rem', whiteSpace: 'pre-wrap' }}>
                        {JSON.stringify(pendingConfirm.args, null, 2)}
                      </pre>
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <Button sm primary onClick={() => resolveConfirm(true)}>
                          Allow
                        </Button>
                        <Button sm onClick={() => resolveConfirm(false)}>
                          Cancel
                        </Button>
                      </div>
                    </div>
                  </Alert>
                )}
              </div>

              <form onSubmit={handleSubmit} className="mka-composer">
                <Input
                  className="mka-composer__input"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask or command in any language…"
                  disabled={busy}
                />
                {isSpeechRecognitionSupported && !settings.autoListen && (
                  <Button
                    sm
                    onClick={triggerWebSpeechFallback}
                    disabled={busy}
                    title="Quick browser voice dictation"
                  >
                    🎙
                  </Button>
                )}
                <Button type="submit" primary disabled={busy || !input.trim()}>
                  Send
                </Button>
              </form>
            </>
          )}
        </Surface>
      )}

      <Button
        primary
        className="mka-trigger"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <span className={dotClass(vadState, busy)} aria-hidden="true" />
        <span>{open ? 'Hide Assistant' : title}</span>
        {settings.autoListen && <Badge>Auto Mic</Badge>}
      </Button>
    </div>
  );
}
