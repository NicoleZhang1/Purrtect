Written for: the developer testing by hand on Windows.

# Purrtect Test Checklist

Run `npm run dev` first. Quit the app by right-clicking the cat and choosing **Quit Purrtect**.

Quick test tip: in dev mode, **Ctrl+Alt+T** fakes a warning bubble, so the alert and alt-tab behaviour can be tested without Discord. It only does anything while Guardian mode is on.

## Build and lint (run before each commit)

- [ ] `npm run lint` shows 0 errors
- [ ] `npm run build` completes
- [ ] `npm install` then `npm run dev` runs with no console errors

## M0-M1: Pet shell

- [ ] Pixelify Sans font loads (no CSP error in the console)
- [ ] Cat renders and can be dragged
- [ ] Intro plays: throw, bounces, squeaks
- [ ] Box1 then Box2 then Pet mode, and neither box plays again
- [ ] All 12 moods render without stretching or flashing
- [ ] Idle rotates to random activities and back to idle
- [ ] Sleepy then Sleep sequence plays correctly
- [ ] Wandering happens every 30-50 s, only at an animation switch, and never during sleepy, sleep, or the boxes
- [ ] Triple-click on the cat toggles Guardian mode
- [ ] No global hotkeys conflict with VS Code or browser shortcuts (only Ctrl+Alt+T exists, dev only)
- [ ] Once the cat leaves the box, its bubble says one line on how to start: triple-click, or open Discord. It fades after about 12 s.
- [ ] Right-click on the cat opens a menu with **Quit Purrtect**, and it closes the app
- [ ] With Guardian mode off, no textbox is shown and no screen capture runs (check the Task Manager or the console for no capture logs)

## M2: AI textbox (mock)

- [ ] Typing a question and pressing Enter sends it; Shift+Enter adds a new line
- [ ] A reply appears in the speech bubble and clears after about 8 s
- [ ] Empty input gets the "you didn't say anything" reply
- [ ] Text over 500 characters gets the "make it shorter" reply
- [ ] The API key is not in the renderer: search the built renderer output for the key text and expect no match

## M3: Chat analysis (mock)

- [ ] Guardian: a Discord window in front, then Yes, starts watching and shows the green dot
- [ ] Changing the screen and leaving it still produces one mock analysis, not many
- [ ] An unchanged screen causes no new analysis
- [ ] Mock results cycle through none, caution, and danger
- [ ] Caution shows a surprised mood; danger shows an angry mood, with a calm suggestion
- [ ] No screenshot files appear anywhere on disk after a session

## Guardian mode behaviour

- [ ] Discord in front after startup: the cat asks in a bubble with Yes and Not now (only Discord triggers this; a browser chat tab does not)
- [ ] Yes shows a green dot under the cat; the cat stays in place and does not sleep
- [ ] Triple-click with another app in front (not Discord) starts watching that app right away, with no question
- [ ] Triple-click in a browser on a Discord tab watches only that tab: switching to another tab hides the dot and pauses; returning restores it
- [ ] Switching channels inside Discord (the tab title changes) does NOT pause watching
- [ ] Triple-click on a browser tab with no readable title shows "I can't tell which tab that is" and does not start
- [ ] The textbox is shown only while watching. Switching to another tab hides it (and any open `/flags` panel), and switching back to the watched tab shows it again. Triple-clicking to stop also hides it.
- [ ] Alt-tabbing away hides the dot and the alert bubble
- [ ] Returning to Discord restores the dot and the last alert
- [ ] Clicking an alert bubble dismisses it
- [ ] The bubble is centred over the head, and the window grows only upward

## M4: Contact flags

- [ ] Typing `/flags` in the textbox opens the "What I remember" panel (it does not call the AI)
- [ ] The panel opens and closes
- [ ] After a caution or danger alert, the entry appears in the panel
- [ ] Repeat alert on the same title: the mock escalates caution to danger
- [ ] Delete removes the entry, and it is gone from `flags.json` in the user-data folder
- [ ] "This person is fine" removes the entry from `flags.json`
- [ ] `flags.json` contains no message text (open it in a text editor and check)

## Privacy checks

- [ ] Guardian mode does not start until Yes is clicked
- [ ] The green dot shows whenever watching is active
- [ ] No outbound network request is made in mock mode (for example, check with a firewall prompt or by disconnecting the network and confirming all features still work)

## Known open items

- `AI_MODE` is read from `process.env.MAIN_VITE_AI_MODE` in `src/main/ai.js`. Confirm the value is picked up when set in `.env`, before relying on it.
- The textbox area keeps its height when hidden, so there is an empty transparent strip under the cat while Guardian mode is off. This keeps the cat from moving.
- The full-screen capture fallback is accepted (see [PRIVACY.md](PRIVACY.md)).
