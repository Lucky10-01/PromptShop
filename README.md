# Prompt Workshop

An artistic prompt-engineering workspace that turns plain-language ideas into professional, model-tailored prompts. Paste your request, pick an AI assistant, and get a refined prompt designed for how that specific model thinks — with a living water surface, realistic ripples, and a mirror-flip reveal.

## Repository description

> An artistic prompt-engineering workspace that transforms plain ideas into model-tailored prompts for 8 AI assistants, featuring a 600x500 input embedded in the Chinese character 词, a live WebGL fluid water background, interactive ripples, a mirror-flip reveal, and local history.

## Features

- **Eight AI models, eight prompt styles** — DeepSeek, Qwen (通义千问), Doubao (豆包), Gemini, Claude Code, Grok, WorkBuddy, and ChatGPT. Each model gets its own structure and wording conventions (e.g. minimal zero-shot for DeepSeek, XML sections for Claude Code, ICIO framing for Qwen).
- **The 词 character as the interface** — the title reads 提示词 ("prompt"), with 提示 slightly smaller than 词. The input box is the 口 (mouth) radical inside 司, a real 600x500 text area embedded in the glyph.
- **Mirror-flip reveal** — on generation, the whole 词 character flips along its vertical center line while the 口 input stays put and its content remains upright and readable.
- **Colorful flowing water background** — a WebGL fluid simulation continuously injects and blends color, like ink drifting on water. A CSS flowing gradient acts as a fallback when WebGL is unavailable.
- **Realistic ripples** — clicking anywhere on the background produces a fluid disturbance plus layered DOM ripples with staggered rings and a highlight core.
- **Copy and history** — one-click copy of the generated prompt, and a local history strip showing the timestamp and model of every generation (stored in `localStorage`).
- **Editorial art direction** — serif Chinese typography, a vermilion seal-style logo, monospace micro-labels, hard-edged shadows, and a subtle film-grain texture — designed to feel crafted rather than template-generated.

## Tech stack

- React 18 + TypeScript
- Vite
- Tailwind CSS
- lucide-react (icons)
- [webgl-fluid](https://github.com/cloydlau/webgl-fluid) (ESM wrapper of PavelDoGreat/WebGL-Fluid-Simulation) for the living water background
- `@paper-design/shaders` (MeshGradient research reference)

## Getting started

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. To produce a static build:

```bash
npm run build
```

The output is in `dist/`, which can be served by any static host.

## Project structure

```
src/
  App.tsx              Main UI, interactions, animation and history
  App.css              Editorial styling and layout
  index.css            Global styles / font imports
  main.tsx             React entry point
  lib/promptEngine.ts  Model database and prompt generation rules
  components/
    LivingWater.tsx    Experimental GLSL water + refraction shader (research reference)
  webgl-fluid.d.ts     Type declaration for webgl-fluid
```

## How prompt generation works

`src/lib/promptEngine.ts` holds a rule database for the eight models. It detects the user's intent (code / writing / analysis / creative / general), then applies the selected model's preferred language, structure, and trigger phrases. Generation is fully local and deterministic — no API key or backend is required.

## License

MIT
