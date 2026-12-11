# VIDgen — AI Video Studio

A responsive React + Vite front-end for an AI video creation workspace.

## Features
- Text-to-video creative brief interface
- Image/video reference upload selection
- Duration, visual style and aspect-ratio controls
- Responsive studio dashboard and preview canvas
- Vercel-ready static build configuration

## Run locally
```bash
npm install
npm run dev
```

## Build
```bash
npm run build
```

## Deploy to Vercel
Import this GitHub repository into Vercel. Framework preset: Vite. Build command: `npm run build`. Output directory: `dist`.

## Video generation provider
The current application is a front-end foundation. The Generate button validates and prepares the creative brief; it does not yet render a video. To enable real generation, connect a server-side provider (for example, a video-generation API) through a Vercel Function. Keep provider API keys in Vercel Environment Variables and never expose them in browser code.
