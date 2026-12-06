Written for: the developer, hackathon judges, and anyone asked to let Purrtect run on their computer.

# Purrtect Privacy Note

Purrtect is a desktop pet. Its optional Guardian mode can watch a chat window and suggest help when a conversation looks risky. This note says what the app does with information today, and what would change if a real AI provider were connected.

## Current state (mock AI only)

- **Nothing leaves the computer.** The AI layer is a mock (`src/main/ai.js`). It returns canned replies and makes no network calls.
- **Guardian mode is opt-in and starts in one of two ways only:**
  - the user **triple-clicks** the cat, which watches the window in front of it right away; or
  - **Discord** is in front and the user clicks **Yes** on the cat's question. **Not now** or no answer means no watching.
- **Nothing is captured outside guardian mode.** Screen capture starts only while watching and stops when watching stops or pauses.
- **A green dot is shown whenever the cat is watching.** Switching away from the watched app or tab hides the dot, any alert and the textbox while the app is paused.
- **Screenshots are not saved.** A window thumbnail is captured in memory, turned into base64 for the AI call, then dropped. Nothing is written to disk and nothing is logged.
- **No conversation transcripts are stored.**

## Known gaps (open)

- **Full-screen fallback (accepted).** If the watched app cannot be found, the capture uses the primary display (`src/main/screenshot.js`, `getSource`). The developer has accepted this. It only happens while guardian mode is on.
- **Consent is forgotten on restart.** The app asks again after it restarts.
- **Browser tabs are followed by name.** Triple-click in a browser follows that tab's leading name (for example `discord` from "Discord | #general"). Switching to another tab pauses watching. Another tab with the same name is treated as the same tab.

## Contact flags (local only)

When an alert is raised, Purrtect can remember a contact that looked risky so that a repeat can be escalated. The record is kept in `flags.json` in the app's user-data folder (Electron `app.getPath('userData')`).

- **Fields stored:** app name, contact key, risk level (`caution` or `danger`), a short reason label, a count, first-seen and last-seen times.
- **Not stored:** message text, screenshots, or transcripts.
- **Contact key:** currently the window title. Titles can contain real names, so the key is a rough stand-in until per-chat detection exists.
- **Expiry:** records are removed after 60 days without a new sighting.
- **Control:** while guardian mode is on, the user can open the panel by typing `/flags` in the textbox, then delete a single entry or mark the person "fine", which removes the entry.

## API keys

- The AI key is meant to live in a `.env` file, which is listed in `.gitignore`. The key is not used yet because no real provider is connected.
- The key must only be read in the main process. The renderer (the UI) must never receive it.

## What would change with a real AI provider

Before any real provider is connected, the developer must approve:

1. The provider.
2. The exact capture scope (which windows, and when).
3. The consent flow.

Once approved, this note will be updated to list what is sent (a single image per analysis, plus the short flag summary if one exists), where it is sent, and the provider's retention terms. Canadian privacy law (PIPEDA) has not been checked yet and should be before any data about minors is collected.
