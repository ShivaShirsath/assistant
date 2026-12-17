import { useMemo, useState } from 'react';
import { Type } from '@google/genai';
import {
  Alert,
  App as MorphApp,
  Badge,
  Button,
  Card,
  Checkbox,
  Chip,
  Divider,
  Field,
  Heading,
  Input,
  MorphPicker,
  MORPHS,
  Progress,
  Select,
  Surface,
  Tabs,
  Textarea,
  useMorph,
} from '@shivashirsath/morphkit/react';
import {
  AssistantProvider,
  AssistantSettings,
  AssistantWidget,
  useAssistant,
  useAssistantAction,
  useAssistantState,
} from '../lib/index.js';

const INITIAL_TASKS = [
  { id: 't1', title: 'Add Gemini API key in Admin Panel', priority: 'high', done: false },
  { id: 't2', title: 'Test Auto Mic in any spoken language', priority: 'medium', done: false },
  { id: 't3', title: 'Try switching Morphkit theme via voice or chat', priority: 'low', done: true },
];

const NAV_TABS = [
  ['workspace', 'Workspace'],
  ['themes', 'Theme Studio'],
  ['admin', 'Admin Panel'],
  ['integrate', 'Integration'],
];

function DemoWorkspace({ theme }) {
  const { settings } = useAssistant();
  const [activeTab, setActiveTab] = useState('workspace');
  const [tasks, setTasks] = useState(INITIAL_TASKS);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState('medium');

  const [formState, setFormState] = useState({
    customer: '',
    category: 'feature',
    notes: '',
  });
  const [formStatus, setFormStatus] = useState('');

  const completedCount = tasks.filter((t) => t.done).length;
  const completionPct = tasks.length ? Math.round((completedCount / tasks.length) * 100) : 0;

  // Expose live project state so Gemini always knows the active tab, theme, tasks, and form.
  useAssistantState('activeTab', activeTab);
  useAssistantState('theme', { morph: theme.morph, scheme: theme.scheme });
  useAssistantState('tasks', tasks);
  useAssistantState('availableMorphs', MORPHS.map((m) => m.id));
  useAssistantState('formState', formState);

  // Register custom project actions alongside automatic DOM control.
  useAssistantAction(
    {
      name: 'navigate_tab',
      description: 'Switch the main demo tab (workspace | themes | admin | integrate).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          tab: { type: Type.STRING, description: 'Tab id: workspace, themes, admin, or integrate' },
        },
        required: ['tab'],
      },
      handler: ({ tab }) => {
        if (!NAV_TABS.some(([id]) => id === tab)) {
          return { error: `Unknown tab "${tab}". Valid tabs: workspace, themes, admin, integrate.` };
        }
        setActiveTab(tab);
        return { ok: true, activeTab: tab };
      },
    },
    [],
  );

  useAssistantAction(
    {
      name: 'switch_morph_theme',
      description: 'Change the active Morphkit UI material style and/or color scheme (light | dark | auto).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          morph: { type: Type.STRING, description: 'Morph id (e.g. clay, 3d, glass, neu, metal, holo, paper, aurora).' },
          scheme: { type: Type.STRING, description: 'Color scheme: light, dark, or auto.' },
        },
      },
      handler: ({ morph, scheme }) => {
        const patch = {};
        if (morph) {
          const exists = MORPHS.some((m) => m.id === morph);
          if (!exists) return { error: `Unknown morph "${morph}".` };
          patch.morph = morph;
        }
        if (scheme) patch.scheme = scheme;
        theme.set(patch);
        return { ok: true, applied: patch };
      },
    },
    [theme],
  );

  useAssistantAction(
    {
      name: 'create_task',
      description: 'Add a new task to the project task board.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: 'Task title.' },
          priority: { type: Type.STRING, description: 'low | medium | high' },
        },
        required: ['title'],
      },
      handler: ({ title, priority = 'medium' }) => {
        const clean = String(title || '').trim();
        if (!clean) return { error: 'Task title cannot be empty.' };
        const created = {
          id: `t-${Date.now()}`,
          title: clean,
          priority: ['low', 'medium', 'high'].includes(priority) ? priority : 'medium',
          done: false,
        };
        setTasks((prev) => [created, ...prev]);
        return { ok: true, task: created };
      },
    },
    [],
  );

  useAssistantAction(
    {
      name: 'toggle_task',
      description: 'Mark a task completed or incomplete by id or matching title.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING, description: 'Task id.' },
          title: { type: Type.STRING, description: 'Task title substring.' },
          done: { type: Type.BOOLEAN, description: 'Optional explicit done state.' },
        },
      },
      handler: ({ id, title, done }) => {
        let matched = null;
        setTasks((prev) =>
          prev.map((t) => {
            const hit = (id && t.id === id) || (title && t.title.toLowerCase().includes(String(title).toLowerCase()));
            if (!hit || matched) return t;
            matched = { ...t, done: typeof done === 'boolean' ? done : !t.done };
            return matched;
          }),
        );
        return matched ? { ok: true, task: matched } : { error: 'Task not found.' };
      },
    },
    [],
  );

  useAssistantAction(
    {
      name: 'delete_task',
      description: 'Delete a task from the task board by id or matching title.',
      destructive: true,
      parameters: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING, description: 'Task id.' },
          title: { type: Type.STRING, description: 'Task title substring.' },
        },
      },
      handler: ({ id, title }) => {
        let removed = null;
        setTasks((prev) =>
          prev.filter((t) => {
            const hit = (id && t.id === id) || (title && t.title.toLowerCase().includes(String(title).toLowerCase()));
            if (hit && !removed) {
              removed = t;
              return false;
            }
            return true;
          }),
        );
        return removed ? { ok: true, deleted: removed } : { error: 'Task not found.' };
      },
    },
    [],
  );

  const handleAddTask = (e) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    setTasks((prev) => [
      { id: `t-${Date.now()}`, title: newTaskTitle.trim(), priority: newTaskPriority, done: false },
      ...prev,
    ]);
    setNewTaskTitle('');
  };

  const handleOrderSubmit = (e) => {
    e.preventDefault();
    setFormStatus(`Submitted request for "${formState.customer || 'Anonymous'}" (${formState.category}).`);
  };

  const snippet = useMemo(
    () => `import '@shivashirsath/morphkit/css';
import '@shivashirsath/assistant/css';
import {
  AssistantProvider,
  AssistantWidget,
  AssistantSettings,
  useAssistantAction,
} from '@shivashirsath/assistant';

export function App() {
  return (
    <AssistantProvider
      projectId="my-react-app"
      projectName="My React App"
      apiKey={import.meta.env.VITE_GEMINI_API_KEY}
    >
      <YourProjectRoutes />
      {/* Drop <AssistantSettings /> inside your Admin Panel */}
      <AssistantWidget />
    </AssistantProvider>
  );
}`,
    [],
  );

  return (
    <MorphApp className="demo-shell" {...theme.attrs}>
      <div className="demo-container">
        <Surface className="demo-topbar">
          <div className="demo-brand">
            <Heading as="h1" style={{ margin: 0, fontSize: '1.35rem' }}>
              Morphkit Assistant Studio
            </Heading>
            <Badge>{theme.info?.name || theme.morph}</Badge>
            <Chip>{settings.apiKey || settings.endpoint ? 'AI Ready' : 'API Key Needed'}</Chip>
          </div>
          <Tabs label="Navigation" value={activeTab} onChange={setActiveTab} options={NAV_TABS} />
        </Surface>

        {activeTab === 'workspace' && (
          <>
            <div className="demo-stats">
              <Card className="demo-stat-card">
                <small className="mk-muted">Tasks Completed</small>
                <span className="demo-stat-value">
                  {completedCount} / {tasks.length}
                </span>
                <Progress max={100} value={completionPct} />
              </Card>
              <Card className="demo-stat-card">
                <small className="mk-muted">Active Morph</small>
                <span className="demo-stat-value">{theme.info?.name || theme.morph}</span>
                <small className="mk-muted">Scheme: {theme.scheme}</small>
              </Card>
              <Card className="demo-stat-card">
                <small className="mk-muted">Auto Audio VAD</small>
                <span className="demo-stat-value">{settings.autoListen ? 'Active' : 'Standby'}</span>
                <small className="mk-muted">Lang: {settings.preferredLanguage}</small>
              </Card>
            </div>

            <div className="demo-grid">
              <Surface style={{ padding: '1.1rem' }}>
                <Heading as="h2">Project Tasks</Heading>
                <form onSubmit={handleAddTask} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.65rem' }}>
                  <Input
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    placeholder="New task title…"
                    aria-label="New task title"
                    style={{ flex: 1, minWidth: '160px' }}
                  />
                  <Select
                    value={newTaskPriority}
                    onChange={(e) => setNewTaskPriority(e.target.value)}
                    aria-label="Task priority"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </Select>
                  <Button type="submit" primary>
                    Add Task
                  </Button>
                </form>

                <div className="demo-task-list">
                  {tasks.map((t) => (
                    <Card
                      key={t.id}
                      className={`demo-task-item ${t.done ? 'demo-task-item--done' : ''}`}
                    >
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', cursor: 'pointer' }}>
                        <Checkbox
                          checked={t.done}
                          onChange={() =>
                            setTasks((prev) =>
                              prev.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)),
                            )
                          }
                        />
                        <span>{t.title}</span>
                      </label>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <Badge>{t.priority}</Badge>
                        <Button
                          sm
                          onClick={() => setTasks((prev) => prev.filter((x) => x.id !== t.id))}
                          aria-label={`Remove ${t.title}`}
                        >
                          Remove
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              </Surface>

              <Surface style={{ padding: '1.1rem' }}>
                <Heading as="h2">Request Form (DOM-Controlled)</Heading>
                <p className="mk-muted" style={{ marginTop: '0.25rem' }}>
                  No custom hooks registered here — the assistant fills and submits this via automatic DOM control.
                </p>
                {formStatus && <Alert success>{formStatus}</Alert>}
                <form onSubmit={handleOrderSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.65rem' }}>
                  <Field label="Customer Name">
                    <Input
                      value={formState.customer}
                      onChange={(e) => setFormState((s) => ({ ...s, customer: e.target.value }))}
                      placeholder="e.g. Aarav"
                    />
                  </Field>
                  <Field label="Category">
                    <Select
                      value={formState.category}
                      onChange={(e) => setFormState((s) => ({ ...s, category: e.target.value }))}
                    >
                      <option value="feature">Feature Request</option>
                      <option value="bug">Bug Report</option>
                      <option value="billing">Billing & Plan</option>
                    </Select>
                  </Field>
                  <Field label="Notes">
                    <Textarea
                      rows={3}
                      value={formState.notes}
                      onChange={(e) => setFormState((s) => ({ ...s, notes: e.target.value }))}
                      placeholder="Describe the request…"
                    />
                  </Field>
                  <Button type="submit" primary>
                    Submit Request
                  </Button>
                </form>
              </Surface>
            </div>
          </>
        )}

        {activeTab === 'themes' && (
          <Surface style={{ padding: '1.2rem' }}>
            <Heading as="h2">Morphkit Material & Scheme Studio</Heading>
            <p className="mk-muted">
              Both the app and the floating AI Assistant share the active Morphkit material style.
            </p>
            <Divider />
            <MorphPicker value={theme} onChange={theme.set} />
          </Surface>
        )}

        {activeTab === 'admin' && (
          <AssistantSettings title="Admin Panel — Assistant Configuration" />
        )}

        {activeTab === 'integrate' && (
          <Surface style={{ padding: '1.2rem' }}>
            <Heading as="h2">Add Assistant to Any React Project</Heading>
            <p className="mk-muted">
              Install <code>@shivashirsath/assistant</code>, wrap your app in{' '}
              <code>&lt;AssistantProvider&gt;</code>, and add your Gemini API key via props or{' '}
              <code>&lt;AssistantSettings /&gt;</code> in your Admin Panel.
            </p>
            <pre className="mk-code" style={{ padding: '1rem', overflowX: 'auto' }}>
              <code>{snippet}</code>
            </pre>
          </Surface>
        )}
      </div>

      <AssistantWidget
        defaultOpen
        suggestions={[
          'Add a high priority task to deploy on Vercel',
          'Switch to dark Glass theme',
          'Fill the request form for Priya as a Bug Report and submit',
          'Search the web for latest Gemini API features',
        ]}
      />
    </MorphApp>
  );
}

export default function App() {
  const theme = useMorph({ initial: { morph: 'clay', scheme: 'light' } });
  const envApiKey = import.meta.env.VITE_GEMINI_API_KEY || '';

  return (
    <AssistantProvider
      projectId="assistant-studio-demo"
      projectName="Morphkit Assistant Studio"
      projectDescription="Interactive React playground showcasing full DOM control, custom project actions, Morphkit themes, Admin Panel settings, multilingual VAD voice recognition, and Gemini web search."
      apiKey={envApiKey}
    >
      <DemoWorkspace theme={theme} />
    </AssistantProvider>
  );
}
