# VIDgen — AI Video Studio

A responsive React + Vite AI video studio with Vercel serverless API routes.

## Features
- Text-to-video generation through Replicate's MiniMax Video-01 model
- Server-side API key handling (the token is never sent to the browser)
- Asynchronous generation status polling and in-studio video playback
- Prompt, duration, visual style and aspect-ratio controls
- Responsive studio dashboard

## Local development
```bash
npm install
npm run dev
```

The Vite development server serves the frontend only. To test the `/api` functions locally, use the Vercel CLI:
```bash
npx vercel dev
```

## Configure video generation
1. Create a Replicate account and generate an API token: https://replicate.com/account/api-tokens
2. In Vercel, open the **vidgen** project → **Settings** → **Environment Variables**.
3. Add `REPLICATE_API_TOKEN` with your token value. Select Production (and Preview if desired).
4. Save the variable and redeploy the latest deployment.

The application uses Replicate's official `minimax/video-01` model endpoint. Free trial runs are limited and are not guaranteed to remain free. After any trial allowance is exhausted, Replicate may require billing. Never put the token in frontend code, GitHub files, or a public issue.

## Provider architecture
The browser calls `/api/generate` and `/api/status`; provider credentials remain on the server. This boundary is intentional so another provider or a self-hosted model can be added later without exposing secrets or redesigning the UI.

## Deploy
Vercel is configured to build with `npm run build` and publish `dist`. The `api/` directory contains Vercel Node.js Functions.
