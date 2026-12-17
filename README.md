# @shivashirsath/assistant

A drop-in React AI assistant plugin styled with [`@shivashirsath/morphkit`](https://github.com/ShivaShirsath/morphkit) and powered by Google Gemini.

## Features

- **Per-project plug-and-play setup**: Wrap any React project in `<AssistantProvider>` and provide a Gemini API key via props, `.env`, or the drop-in `<AssistantSettings />` Admin Panel component (saved per `projectId`).
- **Full project control (Hybrid Engine)**:
  - **Automatic DOM control**: Inspects live headings, alerts, links, buttons, inputs, selects, checkboxes, and routes (`get_project_snapshot`, `click_element`, `set_input_value`, `scroll_page`, `navigate_to`, `read_page_content`) using React-safe native value setters.
  - **Custom React action & state hooks**: Bind domain-specific actions and live state with `useAssistantAction` and `useAssistantState` (including optional confirmation prompts for `destructive` actions).
- **Auto multilingual audio recognition (VAD)**:
  - Continuous Web Audio Voice Activity Detection (with pre-speech ring buffer so first syllables are never clipped) automatically captures speech the moment the user starts talking in **any language** and sends universal 16 kHz mono WAV audio directly to Gemini.
  - Includes browser `SpeechRecognition` fallback and automatic multilingual text-to-speech (`speechSynthesis`).
- **Live web search grounding**: Built-in `web_search` tool backed by Gemini Google Search grounding with clickable source citations.
- **Morphkit native UI**: Adapts automatically to all 20 Morphkit material styles in light and dark modes.

## Installation

```bash
pnpm add github:ShivaShirsath/assistant github:ShivaShirsath/morphkit
```

Or if `@shivashirsath/morphkit` is already installed in your project:

```bash
pnpm add github:ShivaShirsath/assistant
# or with npm 12+:
npm install --allow-git=all github:ShivaShirsath/assistant
```

Or clone and run the interactive playground locally:

```bash
pnpm install
pnpm dev
```

## Quick Start

```jsx
import '@shivashirsath/morphkit/css';
import '@shivashirsath/assistant/css';
import { App as MorphApp, useMorph } from '@shivashirsath/morphkit/react';
import {
  AssistantProvider,
  AssistantSettings,
  AssistantWidget,
  useAssistantAction,
  useAssistantState,
} from '@shivashirsath/assistant';

export function App() {
  const theme = useMorph({ initial: { morph: 'clay', scheme: 'light' } });

  return (
    <AssistantProvider
      projectId="my-project"
      projectName="My Project"
      apiKey={import.meta.env.VITE_GEMINI_API_KEY}
    >
      <MorphApp {...theme.attrs}>
        {/* Your app pages */}
        {/* Optional: embed <AssistantSettings /> inside your project's Admin Panel */}
        <AssistantWidget />
      </MorphApp>
    </AssistantProvider>
  );
}
```

## Admin Panel Integration

Drop `<AssistantSettings />` into any project's Admin Panel so project admins can configure:

- Gemini API key (persisted per `projectId` in `localStorage`, or optional proxy `endpoint`)
- Gemini model fallback chain (default: `gemini-3.5-flash-lite, gemini-3.5-flash, gemini-4-hydrogen, gemini-2.5-flash`)
- Auto Audio Recognizer (VAD) toggle, sensitivity threshold, and silence timeout
- Auto-Speak replies (TTS) & preferred language (`auto` by default)
- Google Web Search grounding toggle
- Destructive action confirmation toggle & custom project instructions

## Scripts

```bash
pnpm dev        # Start Morphkit Studio Demo
pnpm test       # Run Vitest unit test suite
pnpm build      # Build demo (dist-demo/) and library bundle (dist/)
pnpm build:lib  # Build ESM library bundle (dist/assistant.js + dist/assistant.css)
```
