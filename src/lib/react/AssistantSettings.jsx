import { useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Chip,
  Details,
  Divider,
  Field,
  Heading,
  Input,
  Range,
  Select,
  Surface,
  Textarea,
  Toggle,
} from '@shivashirsath/morphkit/react';
import { DEFAULT_MODELS } from '../core/configStore.js';
import { captureDomSnapshot } from '../core/domBridge.js';
import { useAssistant } from './AssistantContext.jsx';

/**
 * Drop-in Morphkit Admin Panel component for configuring Gemini API keys,
 * models, voice VAD thresholds, and web search per project.
 */
export function AssistantSettings({ title = 'AI Assistant Project Settings', compact = false, className = '' }) {
  const {
    projectId,
    projectName,
    settings,
    updateSettings,
    resetSettings,
    registeredActionNames,
  } = useAssistant();

  const [apiKeyDraft, setApiKeyDraft] = useState(settings.apiKey);
  const [endpointDraft, setEndpointDraft] = useState(settings.endpoint);
  const [modelsDraft, setModelsDraft] = useState((settings.models || DEFAULT_MODELS).join(', '));
  const [instructionsDraft, setInstructionsDraft] = useState(settings.customInstructions || '');
  const [showKey, setShowKey] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [domCount, setDomCount] = useState(null);

  const handleSave = (e) => {
    e.preventDefault();
    updateSettings({
      apiKey: apiKeyDraft,
      endpoint: endpointDraft,
      models: modelsDraft,
      customInstructions: instructionsDraft,
    });
    setSavedNotice(`Saved settings for project "${projectId}".`);
    setTimeout(() => setSavedNotice(''), 3000);
  };

  const handleReset = () => {
    const fresh = resetSettings();
    setApiKeyDraft(fresh.apiKey);
    setEndpointDraft(fresh.endpoint);
    setModelsDraft((fresh.models || DEFAULT_MODELS).join(', '));
    setInstructionsDraft(fresh.customInstructions || '');
    setSavedNotice('Reset to project defaults.');
    setTimeout(() => setSavedNotice(''), 3000);
  };

  const inspectDomNow = () => {
    const snap = captureDomSnapshot();
    setDomCount(snap.controls?.length ?? 0);
  };

  return (
    <Surface className={`mka-settings-grid ${className}`.trim()}>
      <div className="mka-row">
        <div>
          <Heading as={compact ? 'h3' : 'h2'}>{title}</Heading>
          <p className="mk-muted" style={{ margin: '0.2rem 0 0' }}>
            Project ID: <code>{projectId}</code> ({projectName})
          </p>
        </div>
        <Badge>{settings.apiKey || settings.endpoint ? 'Configured' : 'Needs Key'}</Badge>
      </div>

      {savedNotice && <Alert success>{savedNotice}</Alert>}

      <form onSubmit={handleSave} className="mka-settings-grid">
        <Field
          label="Gemini API Key"
          hint="Stored locally per project (or leave empty if using a backend proxy endpoint below)."
        >
          <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
            <Input
              type={showKey ? 'text' : 'password'}
              value={apiKeyDraft}
              onChange={(e) => setApiKeyDraft(e.target.value)}
              placeholder="AIza..."
              autoComplete="off"
              style={{ flex: 1 }}
            />
            <Button sm onClick={() => setShowKey((s) => !s)}>
              {showKey ? 'Hide' : 'Show'}
            </Button>
          </div>
        </Field>

        <Field
          label="Optional Proxy Endpoint"
          hint="If set without a client API key, requests POST to this server route."
        >
          <Input
            type="text"
            value={endpointDraft}
            onChange={(e) => setEndpointDraft(e.target.value)}
            placeholder="/api/assistant"
          />
        </Field>

        <Field
          label="Gemini Model Fallback Chain"
          hint="Tried in order when a model is busy or rate-limited."
        >
          <Input
            type="text"
            code
            value={modelsDraft}
            onChange={(e) => setModelsDraft(e.target.value)}
            placeholder={DEFAULT_MODELS.join(', ')}
          />
        </Field>

        {!compact && (
          <Field
            label="Custom Project Instructions"
            hint="Extra domain guidance for how the assistant operates in this project."
          >
            <Textarea
              rows={3}
              value={instructionsDraft}
              onChange={(e) => setInstructionsDraft(e.target.value)}
              placeholder="e.g. Always confirm before deleting items. Prioritize Workspace actions."
            />
          </Field>
        )}

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <Button type="submit" primary>
            Save Project Settings
          </Button>
          <Button type="button" onClick={handleReset}>
            Reset Defaults
          </Button>
        </div>
      </form>

      <Divider />

      <Card className="mka-settings-grid">
        <div className="mka-row">
          <span>
            <strong>Auto Audio Recognizer (VAD)</strong>
            <br />
            <small className="mk-muted">Automatically captures speech in any language</small>
          </span>
          <Toggle
            checked={settings.autoListen}
            onChange={(e) => updateSettings({ autoListen: e.target.checked })}
            aria-label="Toggle Auto Audio Recognizer"
          />
        </div>

        <div className="mka-row">
          <span>
            <strong>Auto-Speak Replies (TTS)</strong>
            <br />
            <small className="mk-muted">Read replies aloud in detected language</small>
          </span>
          <Toggle
            checked={settings.autoSpeak}
            onChange={(e) => updateSettings({ autoSpeak: e.target.checked })}
            aria-label="Toggle Auto Speak Replies"
          />
        </div>

        <div className="mka-row">
          <span>
            <strong>Google Web Search Grounding</strong>
            <br />
            <small className="mk-muted">Allow live web search for external queries</small>
          </span>
          <Toggle
            checked={settings.enableWebSearch}
            onChange={(e) => updateSettings({ enableWebSearch: e.target.checked })}
            aria-label="Toggle Web Search"
          />
        </div>

        <div className="mka-row">
          <span>
            <strong>Confirm Destructive Actions</strong>
            <br />
            <small className="mk-muted">Prompt before running destructive project actions</small>
          </span>
          <Toggle
            checked={settings.confirmDestructive}
            onChange={(e) => updateSettings({ confirmDestructive: e.target.checked })}
            aria-label="Toggle Destructive Confirmation"
          />
        </div>

        <Field label={`Voice Sensitivity Threshold (${settings.vadThreshold.toFixed(3)})`}>
          <Range
            min={0.005}
            max={0.12}
            step={0.003}
            value={settings.vadThreshold}
            onChange={(e) => updateSettings({ vadThreshold: Number(e.target.value) })}
          />
        </Field>

        <Field label={`End-of-Speech Silence (${settings.vadSilenceMs} ms)`}>
          <Range
            min={500}
            max={2500}
            step={100}
            value={settings.vadSilenceMs}
            onChange={(e) => updateSettings({ vadSilenceMs: Number(e.target.value) })}
          />
        </Field>

        <Field label="Response Language">
          <Select
            value={settings.preferredLanguage}
            onChange={(e) => updateSettings({ preferredLanguage: e.target.value })}
          >
            <option value="auto">Auto (Match User Language)</option>
            <option value="en-US">English (en-US)</option>
            <option value="hi-IN">Hindi (hi-IN)</option>
            <option value="mr-IN">Marathi (mr-IN)</option>
            <option value="es-ES">Spanish (es-ES)</option>
            <option value="fr-FR">French (fr-FR)</option>
            <option value="de-DE">German (de-DE)</option>
            <option value="ja-JP">Japanese (ja-JP)</option>
            <option value="ar-SA">Arabic (ar-SA)</option>
          </Select>
        </Field>
      </Card>

      <Details summary="Project Diagnostics (Actions & Live DOM)">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.5rem' }}>
          <div>
            <small className="mk-muted">Registered custom actions ({registeredActionNames.length}):</small>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '0.3rem' }}>
              {registeredActionNames.length ? (
                registeredActionNames.map((name) => <Chip key={name}>{name}</Chip>)
              ) : (
                <small className="mk-muted">None registered (using automatic DOM control).</small>
              )}
            </div>
          </div>
          <div className="mka-row">
            <Button sm onClick={inspectDomNow}>
              Scan Live DOM Controls
            </Button>
            {domCount !== null && <Badge>{domCount} interactive controls detected</Badge>}
          </div>
        </div>
      </Details>
    </Surface>
  );
}
