# Voice-Driven UI Prototyper

Describe an app screen out loud or in text and get a live, editable prototype. Click any element to change just that part.

Each screen is a validated JSON schema. The preview, product spec and React export all come from that schema, so they stay in step.

## Setup

Needs Node.js 22 or later.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open <http://localhost:3000>. Without credentials the app runs in sample mode.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` then `npm start` | Production build and server |
| `npm test` | Unit tests |
| `npm run typecheck` | Type check |

## Live generation

Live generation calls Claude from the server. Choose one way to authenticate:

- **On your own machine:** run `ant auth login`, then set `CLAUDE_USE_LOCAL_PROFILE=1` in `.env.local`. Get the CLI from the [quickstart](https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart). You can use an API key instead.
- **On Vercel:** add `ANTHROPIC_API_KEY` under Project Settings → Environment Variables, then redeploy. Create the key in the [Claude Console](https://platform.claude.com/keys/api-keys).

| Variable | Purpose |
| --- | --- |
| `ANTHROPIC_API_KEY` | Turns on live generation. Server only. |
| `CLAUDE_USE_LOCAL_PROFILE` | `1` uses your `ant auth login` sign-in. Local only; ignored on Vercel. |
| `CLAUDE_MODEL` | Optional. Defaults to `claude-opus-5-6`. |

A Claude.ai subscription is not an API key, and its login can't be used to serve this app. Max, Ultra and Team plans do include [monthly API credits](https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers) that can be claimed for a Console organization, whose keys then draw on them.

**Anyone who can open a live deployment can spend its credits.** The API routes reject cross-site browser requests and allow 20 requests per 10 minutes per IP address, but each server instance counts separately. Set a workspace spend limit in the Console, or turn on Vercel Deployment Protection.

## Sample mode

With no credentials, the header says **Sample mode** and no AI is used:

- Descriptions are matched by keyword to one of five built-in templates.
- Edits follow fixed rules: colours, corners, size, bold, alignment, full width, button style, text changes and removal.

If a live request fails, the app shows the error and offers a sample. It never swaps one in silently.

## Voice support

Voice input uses the browser's Web Speech API, which is available in Chrome, Edge and Safari. Elsewhere the app says so and typing still works. Hold the button to talk, or tap once to start and again to stop. You can edit the transcript before using it.

Audio upload isn't included, because it would need a separate transcription service.

## Privacy

- **Audio:** the app never receives, stores or uploads it. The browser does the recognition, and some browsers, including Chrome, may send audio to their own speech service.
- **Text:** in live mode, your description, or your edit and the current page schema, go to this app's server and on to the Claude API. In sample mode they go no further than this app's server. The app doesn't store or log them.
- **Saved work:** the schema, edit history (last 50 versions) and description stay in this browser's `localStorage`. **Clear all** removes them.
- **Generated content:** only allowlisted components and properties are rendered. Model output is never run as code, and the React export is only copied as text.

## Two-minute demo

1. Choose the bakery example and generate it.
2. Under **Design checks**, apply the suggested label for the search field.
3. Click an **Add to basket** button. Its ID and type appear on the left.
4. Say or type "make this button rounded and blue" and apply it. Then undo and redo.
5. Switch the preset to **Warm Editorial** and the preview to **Mobile**.
6. Choose **Try it** and press a button in the page.
7. Open **UI JSON** and **Product Spec**, then use **Copy React + Tailwind**.

## How it fits together

| File | Role |
| --- | --- |
| `lib/schema.ts` | Allowlist of components, properties and styles, with limits |
| `lib/wire.ts` | Flat format the model returns, and the tree rebuild |
| `lib/tree.ts` | Patches one element and re-validates the page |
| `lib/tokens.ts` | Presets, and colour resolution shared by preview, linter and export |
| `lib/lint.ts`, `lib/spec.ts`, `lib/jsx.ts` | Design checks, product spec, React export |
| `lib/claude.ts`, `app/api/*` | Server-side model calls |
| `components/*` | Workspace, preview and microphone |

The React export expects Tailwind CSS 3.4 or later.

## Deploying

Pushing to `main` updates production through the connected Vercel project. Pushing any other branch creates a preview.
