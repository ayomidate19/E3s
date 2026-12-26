# E3S Teacher Studio

A toolkit for Nigerian secondary-school teachers:

- **Lesson Planner** drafts editable lesson notes and a week-by-week scheme of work.
- **Script Review** reads a photo of a handwritten answer and suggests marks against your rubric. The teacher corrects the text, edits the marks and approves the score.
- **Virtual Lab** has an interactive Ohm's law circuit with readings, a graph and guided questions.

Built with Next.js, TypeScript, Tailwind CSS, Zod and the Google Gemini API.

## Set up

Needs Node.js 20.9 or later.

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev
```

Open http://localhost:3000. Other commands: `npm test`, `npm run typecheck`, `npm run build`.

### Environment variables

| Name | Needed for | Notes |
|---|---|---|
| `TEACHER_ACCESS_CODE` | Signing in (required) | A private code of at least 12 characters. Until it is set, nobody can sign in. Changing it signs everyone out. |
| `GEMINI_API_KEY` | Live AI | Create one in [Google AI Studio](https://aistudio.google.com/api-keys). See Google's [pricing and free tier](https://ai.google.dev/gemini-api/docs/pricing). |
| `GEMINI_MODEL` | Optional | Defaults to `gemini-helium`, which has a free tier. |

On Vercel, add them under **Settings → Environment Variables**, then redeploy. All of them are read on the server only. Never commit real values.

### What works without an API key

Signing in, the virtual lab, writing and editing lesson notes by hand, typing and marking an answer by hand, and the labelled samples. AI buttons are disabled and the app says why. It never presents a sample as live AI.

## Demo path (about 4 minutes)

1. Sign in with the access code.
2. **Lessons:** choose JSS 2, enter Basic Science and "Forms of energy", and generate a note. Point out the draft label, the curriculum source line and "Check before you teach". Edit a step, then mark the note as checked.
3. **Scheme of work:** open the sample scheme and choose **Plan lesson** on any week.
4. **Review:** choose **Try a sample answer**, read the handwriting, then suggest marks. The answer leaves out oxygen, so look at how that part is marked. Change a mark and approve the score.
5. **Lab:** record readings at two voltages to get the slope, switch to Parallel, and answer a guided question.

Without an API key, open the sample note in step 2 and the finished sample review in step 4.

## Curriculum content

E3S does not include the NERDC curriculum, and the AI model is not presented as trained on it. Teachers can paste text from their own curriculum or scheme, and drafts are told to follow it. Every note shows the source used, or says that none was supplied. Compare drafts with your official documents.

## Privacy

- **Student work isn't stored by E3S.** Photos, transcripts and marks stay in the open page's memory and are gone when it closes. The server passes them on without writing them to disk or logs.
- **AI requests go to Google.** When a teacher asks for a draft, transcript or suggested marks, the text or photo is sent to the Gemini API. E3S asks Google not to store requests in the project's history (`store: false`).
- **Don't send real student work on Gemini's free tier.** Google may use free-tier content to improve its products, human reviewers may read it, and its [terms](https://ai.google.dev/gemini-api/terms) say not to submit personal or confidential information. Use made-up answers, or a paid plan your school has approved.
- **Names:** teachers are asked to cover names before sending a photo. Photos are redrawn in the browser, which removes location and camera details.
- **Lesson notes and schemes** are saved in that browser's local storage. Delete them on shared computers.
- **Samples** are invented. The sample handwriting was drawn by computer.

## Limitations

- Lesson drafts, transcripts and suggested marks can be wrong. The teacher is responsible for checking them.
- Sign-in is one shared code, not individual accounts, so there is no record of who did what. Everyone with the code can use the AI allowance.
- Sign-in and request limits are counted per server instance, so they slow down abuse but don't cap use. On a paid Gemini plan, set a budget with Google.
- Script Review handles one photo of one answer at a time.
- Notes don't sync between devices.
- **The access code is for adults only.** Google's terms don't allow the Gemini API in apps directed at, or likely to be used by, people under 18. Run the lab from a teacher's device and don't give students the code.
- The lab models an ideal circuit: no internal resistance, heating or meter error.

## Adding a simulation

Put the model in `lib/labs/`, its component in `components/labs/`, and add one entry to `lib/labs/registry.ts`. The lab list and page pick it up.
