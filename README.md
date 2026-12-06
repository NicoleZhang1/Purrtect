Written for: developers and judges opening the project for the first time.

# Purrtect

Purrtect is a Windows desktop pet: a small transparent, always-on-top pixel-art cat built with Electron, React and Vite.

It has two modes:

- **Pet mode:** the cat idles, plays animations, and wanders around the desktop.
- **Guardian mode (opt-in):** while you are in a chat app, the cat can notice risky messages and suggest calm next steps, such as not replying and telling a trusted adult.

Current status: the AI is a **mock** that returns canned replies. No real AI provider is connected yet, and nothing leaves your computer. See [docs/PRIVACY.md](docs/PRIVACY.md).

## Setup

Requires Node.js and npm, on Windows.

```bash
npm install
npm run dev
```

Optional `.env` file in the project root (git-ignored):

```
MAIN_VITE_AI_MODE=mock
```

Use only the mock mode for now. Real provider keys must never be placed in renderer code.

## Using it

- **Start Guardian mode:** triple-click the cat. It watches the window (or browser tab) that was in front before the click. Or open Discord: the cat asks in a bubble, and clicking **Yes** starts watching.
- **Stop Guardian mode:** triple-click the cat again.
- **Ask the cat:** while Guardian mode is on, type in the textbox under the cat and press Enter (Shift+Enter for a new line). The textbox is hidden when Guardian mode is off.
- **See remembered contacts:** while Guardian mode is on, type `/flags` in the textbox. You can delete an entry or mark a contact as fine.
- **Quit:** right-click the cat and choose **Quit Purrtect**.
- **Restart the cat:** press **Ctrl+Alt+Shift+R** if it glitches or gets lost. It rebuilds the window and plays the startup intro again.
- **Dev test:** in `npm run dev`, Ctrl+Alt+T shows a fake warning.

## Build

```bash
npm run build:win     # Windows installer
npm run build:unpack  # unpacked build for quick checks
```

## Project docs

- [docs/PRIVACY.md](docs/PRIVACY.md): what data is handled, what is stored, and what is still open
- [docs/TEST_CHECKLIST.md](docs/TEST_CHECKLIST.md): manual test steps by milestone
- [docs/PROGRESS.md](docs/PROGRESS.md): milestone log
- [docs/DECISIONS.md](docs/DECISIONS.md) and [docs/STATUS.md](docs/STATUS.md): decisions and status snapshots
