# Purrtect - Progress Log

## M0: Baseline Fixes (December 6, 2026) ✅

### Changes Made

**Files Modified:**

1. `src/renderer/index.html` - Added `font-src 'self' data:` to CSP for Pixelify Sans font loading
2. `.gitignore` - Added `.env` and `.env.*` entries
3. `src/main/index.js` - Removed global hotkeys (Ctrl+Shift+P, Ctrl+Shift+Q); added `cat-toggle-guardian` IPC handler for triple-click
4. `src/preload/index.js` - Added `toggleGuardian()` to window.cat API
5. `src/renderer/src/App.jsx` - Added triple-click detection on cat sprite; added PropTypes for Sprite component; fixed useLayoutEffect setState warning
6. `src/renderer/src/Pet.jsx` - Added PropTypes for mood prop
7. `docs/STATUS.md` - Created baseline status report
8. `docs/DECISIONS.md` - Created decisions log

**Issues Fixed:**

- ✅ CSP font-src directive missing (was blocking Pixelify Sans)
- ✅ .env not in .gitignore
- ✅ Global hotkey conflicts (Ctrl+Shift+P, Ctrl+Shift+Q) removed
- ✅ Triple-click Guardian Mode toggle implemented
- ✅ Lint errors: unused BUBBLE_EDGE, missing PropTypes, setState in layout effect
- ✅ Build passes

**Verification:**

- ✅ `npm run lint` - passes (0 errors, 0 warnings)
- ✅ `npm run build` - passes

### Next: M1 - Guardian Shell Verification

Need to verify at runtime:

- [ ] App starts without console errors
- [ ] Font loads correctly (Pixelify Sans)
- [ ] Cat renders and is draggable
- [ ] Intro animation plays (throw + bounces + squeaks)
- [ ] Box1 → Box2 → Pet mode transition works
- [ ] All 12 moods render without stretching/flashing
- [ ] Pet mode rotation: idle → random activity → idle
- [ ] Sleepy → Sleep sequence plays correctly
- [ ] Wandering teleports every 30-50s, only on animation switch
- [ ] No teleport during sleepy/sleep/box1/box2
- [ ] Guardian: Discord in front → ask bubble appears
- [ ] Yes → green dot appears, watching state
- [ ] Alt-tab → dot and bubble hide (paused)
- [ ] Return to Discord → dot and last alert restore
- [ ] Triple-click cat toggles Guardian Mode
- [ ] No global shortcut conflicts
- [ ] Speech bubble centered over head, tail points correctly
- [ ] Window grows upward for bubble, cat stays put
- [ ] Click alert bubble dismisses it
- [ ] Dev Ctrl+Alt+T fakes alert (dev mode)

---

## M2: Textbox with Mock AI (In Progress)

---

## M3: Chat Analysis Pipeline with Mock AI (Planned)

---

## M4: Contact Flag Store and Panel (Code done, runtime untested)

**Files:** `src/main/flags.js` (JSON store in userData, 60-day expiry, no message text), `src/main/index.js` (flag written after each alert; flag context passed to AI; `flags-get/delete/clear` IPC), `src/main/ai.js` (mock escalates caution to danger when a prior flag exists), `src/preload/index.js`, `src/renderer/src/components/FlagsPanel.jsx`, `src/renderer/src/App.jsx`, `src/renderer/src/assets/main.css`.

**Decisions:**
- The panel opens by typing `/flags` in the textbox (no extra UI; the window is only 190px wide).
- "This person is fine" removes the flag (same as Delete).
- Contact key is the window title, a v1 proxy noted in code. It will change per channel in Discord.

**Verified:** `npm run lint` (0 errors), `npm run build` pass.

**Still to check at runtime:** panel opens and closes; delete and "fine" remove the entry from `flags.json`; a second caution on the same title shows danger; no message text in `flags.json`.

---

## M5: README + Privacy Note + TEST_CHECKLIST.md (Docs written, not yet checked against a run)

**Files:** `README.md` (rewritten), `docs/PRIVACY.md` (new), `docs/TEST_CHECKLIST.md` (new).

**Developer decisions applied after the first M5 pass:**
- Full-screen capture fallback in `src/main/screenshot.js` is accepted. Capture only runs while guardian mode is on.
- Guardian starts only by triple-click (any window or browser tab) or by Discord-in-front plus Yes. Browser chat tabs no longer trigger the automatic prompt.
- Triple-click in a browser follows that tab's leading name (`src/main/windowTitle.js`, `tabKey`), so switching channels inside Discord does not pause.
- The textbox and `/flags` exist only while guardian is on (watching or paused).
- After the cat leaves the box, a one-line bubble says how to start (triple-click, or open Discord).
- Right-click the cat for a native menu with **Quit Purrtect** (replaces Ctrl+Shift+Q, which M0 removed).

**Open items:**
- `src/main/ai.js` reads `process.env.MAIN_VITE_AI_MODE`. Not yet confirmed that a value in `.env` reaches it.
- The textbox strip stays reserved (empty) while guardian is off, so the cat does not move.
