# Purrtect

Purrtect is a pixel cat that lives on your desktop and keeps an eye on your chats. If someone sends something sketchy, like asking for photos or pushing you to keep a secret, the cat reacts and walks over to that message so you know exactly what it's talking about. If someone says something kind, it dances.

There's also a little box under the cat where you can ask it questions if you want a second opinion on something.

It's a Windows app made with Electron and React, and it uses the Gemini API to read the chat.

## Setup

You'll need Windows, Node.js, and a free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey).

```bash
git clone <your-repo-url>
cd purrtect
npm install
```

Then make a file called `.env` in the project folder (right next to `package.json`) with this in it:

```dotenv
GEMINI_API_KEY="API KEY"
```

Swap in your real key, and don't commit this file. Then start the app:

```bash
npm run dev
```

If you skip the key, the app still runs, but the cat only gives canned answers.

## Using it

Purrtect never watches anything unless you say so. Open Discord and the cat will ask if it should keep an eye on the chat, so just click Yes. You can also triple-click the cat while any chat window is in front of you. A green dot shows up under the cat while it's watching, and triple-clicking again stops it.

When something stands out, the cat changes mood (angry, sad, displeased, surprised, or dancing for kind messages) and a speech bubble pops up. Click the bubble to get rid of it. If you switch to another window, watching pauses until you come back.

The box under the cat is for asking it things. Type `/me` and your name so it knows which messages are yours, or `/flags` to see the contacts it has flagged. You can drag the cat around, right-click it to quit, and press `Ctrl + Alt + Shift + R` if it ever gets stuck.

## Privacy

The cat only looks at the chat window it's watching. It crops a screenshot down to that window, sends it to Gemini, and never saves it. While it's watching, the cat hides itself from screen captures so it doesn't read its own speech bubble as a message. If you want to record a demo, set `HIDE_CAT_FROM_CAPTURE` to `false` in `screenshot.js`.

## Heads up

This only works on Windows for now, and it only detects Discord on its own (triple-clicking covers everything else). The AI gets things wrong sometimes, so the cat shouldn't replace talking to someone you trust.