# @shivashirsath/assistant

A drop-in React AI assistant plugin styled with [`@shivashirsath/morphkit`](https://github.com/ShivaShirsath/morphkit) and powered by Google Gemini.

- **Drop-in per-project setup**: Add `<AssistantProvider>` + `<AssistantWidget />` to any React app and configure the Gemini API key via props or the built-in `<AssistantSettings />` admin panel.
- **Full project control**: Automatically introspects live DOM controls (`click`, `setValue`, `scroll`, `navigate`, `read`) and integrates with custom React hooks (`useAssistantAction`, `useAssistantState`).
- **Auto multilingual audio recognition**: Continuous Voice Activity Detection (VAD) automatically captures speech in any language when the user starts talking and sends it directly to Gemini (with Web Speech API fallback and TTS reply).
- **Web search grounding**: Built-in `web_search` tool powered by Gemini Google Search grounding with source citations.
