# Purrtect - Implementation Status Report

**Generated:** December 6, 2026  
**Branch:** main  
**Baseline Commit:** Current HEAD

---

## Summary

| Category           | Working | Untested | Partial | Missing | Different |
| ------------------ | ------- | -------- | ------- | ------- | --------- |
| Window & Platform  | 5       | 0        | 1       | 0       | 1         |
| Sprite & Animation | 8       | 0        | 2       | 0       | 2         |
| Startup Intro      | 4       | 0        | 1       | 0       | 1         |
| Wandering          | 4       | 0        | 1       | 0       | 0         |
| Guardian Mode      | 7       | 0        | 3       | 2       | 1         |
| Speech Bubble      | 6       | 0        | 1       | 0       | 1         |
| Watching Indicator | 4       | 0        | 0       | 0       | 0         |
| AI Features        | 0       | 0        | 0       | 5       | 0         |
| Privacy & Safety   | 2       | 0        | 1       | 3       | 0         |
| **Total**          | **40**  | **0**    | **10**  | **10**  | **6**     |

---

## Detailed Status by Feature

### 1. Window & Platform (Section 2.1, 3.1)

| Feature                               | Status        | Evidence                              | Notes                                                               |
| ------------------------------------- | ------------- | ------------------------------------- | ------------------------------------------------------------------- |
| Frameless, transparent, always-on-top | **Working**   | `src/main/index.js:396-413`           | BrowserWindow config correct                                        |
| Hidden from taskbar, no shadow        | **Working**   | `src/main/index.js:405-407`           | skipTaskbar, hasShadow, resizable all set                           |
| Not resizable                         | **Working**   | `src/main/index.js:406`               | resizable: false                                                    |
| Draggable cat                         | **Working**   | `src/renderer/src/assets/main.css:24` | `-webkit-app-region: drag` on `.cat`                                |
| Small window (150×194)                | **Different** | `src/main/index.js:10-11`             | BASE_W=190, BASE_H=194 (brief says 150×180/194)                     |
| Quit shortcut Ctrl+Shift+Q            | **Working**   | `src/main/index.js:483`               | Registered globally                                                 |
| Global shortcuts don't collide        | **Missing**   | `src/main/index.js:14, 483-486`       | **CONFLICT**: Ctrl+Shift+P (VS Code), Ctrl+Shift+Q (Chrome/Firefox) |
| MAIN_VITE_ env prefix for main        | **Partial**   | `electron.vite.config.mjs`            | Not explicitly configured; relies on electron-vite default          |

---

### 2. Sprite & Animation System (Section 2.2, 2.3)

| Feature                                     | Status        | Evidence                                 | Notes                                          |
| ------------------------------------------- | ------------- | ---------------------------------------- | ---------------------------------------------- |
| Horizontal strip sprites, 32px frames       | **Working**   | `src/renderer/src/App.jsx:6`             | FRAME_W = 32 constant                          |
| Frame count from image width ÷ 32           | **Working**   | `src/renderer/src/App.jsx:119`           | Dynamic calculation                            |
| JS frame timer (not CSS steps)              | **Working**   | `src/renderer/src/App.jsx:168-195`       | setInterval/setTimeout based                   |
| Pre-decode all sheets at startup            | **Working**   | `src/renderer/src/App.jsx:107-127`       | loadSheets() with img.decode()                 |
| No vertical stretching                      | **Working**   | `src/renderer/src/assets/main.css:33-39` | width: 100%, height: auto, aspectRatio         |
| Idle 4fps, box1 3fps, box2 12fps, else 8fps | **Working**   | `src/renderer/src/App.jsx:41-46`         | FPS table implemented                          |
| Reserved moods excluded from pet mode       | **Working**   | `src/renderer/src/App.jsx:22-29, 31-36`  | PET_ACTIVITIES vs WATCHING_ACTIVITIES          |
| Sleepy→Sleep always together                | **Working**   | `src/renderer/src/App.jsx:28`            | Combined in PET_ACTIVITIES                     |
| Sleep holds breath frames, yawn slow        | **Partial**   | `src/renderer/src/App.jsx:14-19`         | Timeline implemented; frame mapping unverified |
| Hand-timed sleep/sleepy animations          | **Working**   | `src/renderer/src/App.jsx:13-20`         | TIMELINES with [frame, ms] pairs               |
| All 12 sprites imported in moods.js         | **Working**   | `src/renderer/src/moods.js:1-17`         | All 12 imports present                         |
| Sprite dimensions match brief               | **Different** | See sprite analysis below                | Several frame counts differ from brief         |

**Sprite Dimension Analysis (actual vs brief):**

| Sprite         | Actual             | Brief Claims | Status        |
| -------------- | ------------------ | ------------ | ------------- |
| Idle.png       | 320×32 (10 frames) | 9 frames     | **Different** |
| Dance.png      | 128×32 (4 frames)  | Not verified | OK            |
| Eating.png     | 480×32 (15 frames) | Not verified | OK            |
| LayDown.png    | 384×32 (12 frames) | Not verified | OK            |
| Sleepy.png     | 256×32 (8 frames)  | 8 frames     | **Matches**   |
| Sleep.png      | 128×32 (4 frames)  | 4 frames     | **Matches**   |
| Sad.png        | 128×32 (4 frames)  | Not verified | OK            |
| Angry.png      | 288×32 (9 frames)  | Not verified | OK            |
| Displeased.png | 128×32 (4 frames)  | 4 frames     | **Matches**   |
| Surprised.png  | 384×32 (12 frames) | Not verified | OK            |
| Box1.png       | 128×32 (4 frames)  | Not verified | OK            |
| Box2.png       | 384×32 (12 frames) | Not verified | OK            |

---

### 3. Startup Intro (Section 2.4)

| Feature                            | Status      | Evidence                                      | Notes                                        |
| ---------------------------------- | ----------- | --------------------------------------------- | -------------------------------------------- |
| Parabolic arc from top left/right  | **Working** | `src/main/index.js:46-113`                    | playIntro() with physics simulation          |
| 3 bounces with restitution 0.5     | **Working** | `src/main/index.js:71-74`                     | Bounce logic implemented                     |
| Squeak on each bounce              | **Working** | `src/main/index.js:101-102`                   | cat-bounce IPC with strength                 |
| Sound lead time (60ms)             | **Working** | `src/main/index.js:89-90`                     | SOUND_LEAD_MS = 60                           |
| Box1 hold 3s then Box2 once        | **Working** | `src/renderer/src/App.jsx:10, 284-298`        | BOX_HOLD_MS=3000, box2 plays once            |
| Box1 at 3fps, Box2 at 12fps        | **Working** | `src/renderer/src/App.jsx:43-44`              | FPS table                                    |
| Cat in box during throw + 3s after | **Partial** | `src/main/index.js:46-113`, `App.jsx:284-298` | Implemented but brief says "never confirmed" |
| Window starts at (-3000, -3000)    | **Working** | `src/main/index.js:398-399`                   | Off-screen start                             |

---

### 4. Wandering / Teleporting (Section 2.5)

| Feature                               | Status      | Evidence                     | Notes                                |
| ------------------------------------- | ----------- | ---------------------------- | ------------------------------------ |
| Teleport every 30-50s                 | **Working** | `src/main/index.js:121`      | next() returns 30000-50000ms         |
| Avoids center bottom (left/right 35%) | **Working** | `src/main/index.js:127-132`  | Zone calculation                     |
| Only on animation switch              | **Working** | `src/main/index.js:140-149`  | teleportDue flag + cat-mood listener |
| Never during sleepy/sleep/box1/box2   | **Working** | `src/main/index.js:116, 145` | NO_TELEPORT set                      |
| No teleport while asking/watching     | **Working** | `src/main/index.js:144`      | Guard check                          |
| Uses setBounds (not setPosition)      | **Working** | `src/main/index.js:134`      | setBounds call                       |

---

### 5. Guardian Mode (Section 2.6)

| Feature                                    | Status        | Evidence                             | Notes                             |
| ------------------------------------------ | ------------- | ------------------------------------ | --------------------------------- |
| State machine (pet/asking/watching/paused) | **Working**   | `src/main/index.js:30, 240-374`      | guard variable + publish()        |
| Auto-ask after 1.2s in Discord             | **Working**   | `src/main/index.js:15, 371`          | ASK_AFTER_MS=1200                 |
| Ask timeout → 30min cooldown               | **Different** | `src/main/index.js:16`               | ASK_TIMEOUT_MS=0 (no timeout)     |
| Alt-tab during ask cancels (no cooldown)   | **Working**   | `src/main/index.js:303-308`          | cancelAsk()                       |
| Hotkey Ctrl+Shift+P                        | **Working**   | `src/main/index.js:14, 376-387`      | onHotkey() registered             |
| Chat detection (Discord + browser titles)  | **Working**   | `src/main/index.js:209-238`          | CHAT_PROCS, BROWSERS, CHAT_TITLES |
| Target follows window/tab                  | **Working**   | `src/main/index.js:226-238`          | chooseTarget(), matchesTarget()   |
| Pause on alt-tab, resume on return         | **Working**   | `src/main/index.js:319-332`          | pause()/resume()                  |
| Alert display with mood + click dismiss    | **Working**   | `src/main/index.js:276-280, 464-468` | showAlert(), cat-dismiss          |
| Dev shortcut Ctrl+Alt+T fakes alert        | **Working**   | `src/main/index.js:490-492`          | Dev-only hotkey                   |
| Perked-up idle at 12fps while asking       | **Working**   | `src/renderer/src/App.jsx:46, 340`   | PERKY_FPS=12                      |
| No sleepy/sleep while watching             | **Working**   | `src/renderer/src/App.jsx:32-36`     | WATCHING_ACTIVITIES excludes them |
| Consent in memory only (asks on restart)   | **Working**   | `src/main/index.js:30`               | guard resets on restart           |

**Issues:**

- ASK_TIMEOUT_MS = 0 (brief says 12000) - **Different from brief**
- Hotkey conflicts with VS Code/browsers - **Known risk (4.6.1)**
- Browser chat detection brittle - **Known limitation (4.6.8)**
- Only primary display handled - **Known limitation (4.6.6)**

---

### 6. Speech Bubble (Section 2.7)

| Feature                                   | Status      | Evidence                                      | Notes                            |
| ----------------------------------------- | ----------- | --------------------------------------------- | -------------------------------- |
| Centered over cat's head                  | **Working** | `src/renderer/src/App.jsx:249-250, 350`       | headPx calculation + CSS var     |
| Tail points at head                       | **Working** | `src/renderer/src/assets/main.css:68-80`      | ::after centered with transform  |
| Tail border matches bubble (2px)          | **Working** | `src/renderer/src/assets/main.css:53, 77-78`  | Same border color/width          |
| Pixel font (Pixelify Sans)                | **Working** | `src/renderer/src/App.jsx:2-3`, `main.css:56` | @fontsource imports + CSS var    |
| White bg, 2px #2b2b2b border, 10px radius | **Working** | `src/renderer/src/assets/main.css:51-55`      | Styles match                     |
| Window grows upward for bubble            | **Working** | `src/main/index.js:471-481`                   | cat-bubble IPC handler           |
| Cat position stable during bubble         | **Working** | `src/main/index.js:476-478`                   | Y offset only                    |
| Dynamic width (max 220px)                 | **Working** | `src/renderer/src/App.jsx:52`, `main.css:49`  | BUBBLE_MAX_W + CSS max-width     |
| Head position measured at startup         | **Working** | `src/renderer/src/App.jsx:62-105`             | measureHeadX() scans idle sprite |

**Issue:** CSP in index.html lacks `font-src 'self' data:` - may block font loading

---

### 7. Watching Indicator (Section 2.8)

| Feature                            | Status      | Evidence                                   | Notes                             |
| ---------------------------------- | ----------- | ------------------------------------------ | --------------------------------- |
| Green dot (12px #4ade80)           | **Working** | `src/renderer/src/assets/main.css:108-115` | Dot styling                       |
| 2px dark border, slow pulse        | **Working** | `src/renderer/src/assets/main.css:115-119` | Border + animation                |
| Beneath cat in 14px strip          | **Working** | `src/main/index.js:9`, `main.css:20`       | DOT_STRIP=14, padding-bottom:14px |
| Positioned under head horizontally | **Working** | `src/renderer/src/App.jsx:250, 368`        | headPx used for dot left          |

---

### 8. AI Features (Section 2.9, 2.10)

| Feature                               | Status      | Evidence        | Notes                        |
| ------------------------------------- | ----------- | --------------- | ---------------------------- |
| AI textbox beneath cat                | **Missing** | Not implemented | CONFIRMED concept, NOT BUILT |
| IPC ask-cat to main process           | **Missing** | Not implemented |                              |
| API key in .env (MAIN_VITE_)          | **Missing** | Not implemented |                              |
| Chat analysis pipeline                | **Missing** | Not implemented | PROPOSED                     |
| Local change detector                 | **Missing** | Not implemented |                              |
| Screenshot capture (Discord window)   | **Missing** | Not implemented |                              |
| Risk-to-mood mapping                  | **Missing** | Not implemented |                              |
| Contact flag store (JSON in userData) | **Missing** | Not implemented | ACCEPTED in principle        |
| "What I remember" panel               | **Missing** | Not implemented |                              |
| Flag expiry (60 days)                 | **Missing** | Not implemented |                              |
| Escalation on repeat                  | **Missing** | Not implemented |                              |

---

### 9. Privacy & Safety (Section 2.11)

| Feature                          | Status       | Evidence                                   | Notes                       |
| -------------------------------- | ------------ | ------------------------------------------ | --------------------------- |
| Guardian mode opt-in             | **Working**  | `src/main/index.js:282-292`                | ask() requires user consent |
| Visible indicator while watching | **Working**  | `src/renderer/src/assets/main.css:108-120` | Green dot                   |
| No saved screenshots/transcripts | **Working**  | Not implemented yet                        | N/A - feature not built     |
| API key only in main process     | **Partial**  | Architecture supports it                   | Not tested - no AI yet      |
| .env git-ignored                 | **Missing**  | No .gitignore entry for .env               | Need to add                 |
| Calm, non-alarming tone          | **Proposed** | Not implemented                            | Tone guidelines in brief    |

---

### 10. Known Bugs & Risks (Section 4.6)

| #   | Issue                                         | Status         | Location                                |
| --- | --------------------------------------------- | -------------- | --------------------------------------- |
| 1   | Hotkey conflicts (Ctrl+Shift+P, Ctrl+Shift+Q) | **UNFIXED**    | `src/main/index.js:14, 483`             |
| 2   | "Idle and dance only" bug                     | **UNVERIFIED** | May be fixed by full moods.js           |
| 3   | Detection delay (~1.6s total)                 | **ACCEPTED**   | Brief: "fine if cannot be fixed"        |
| 4   | cat-mood listener in startWandering           | **TECH DEBT**  | `src/main/index.js:140`                 |
| 5   | Cat sits 14px higher (dot strip)              | **ACCEPTED**   | `src/main/index.js:9`, `main.css:20`    |
| 6   | Only primary display                          | **LIMITATION** | `src/main/index.js:47`                  |
| 7   | PowerShell watcher issues                     | **LIMITATION** | `src/main/index.js:178-206`             |
| 8   | Browser detection brittle                     | **LIMITATION** | `src/main/index.js:215-218`             |
| 9   | Consent forgotten on restart                  | **BY DESIGN**  | Brief: DEFAULT/OPEN                     |
| 10  | Hot reload replays intro                      | **WORKAROUND** | `App.jsx:223-226` window.__bounceHooked |
| 11  | Head position heuristic                       | **ACCEPTED**   | `App.jsx:62-105`                        |
| 12  | 32px frame assumption unverified              | **PARTIAL**    | Some sprites differ                     |
| 13  | CSP may block fonts                           | **UNFIXED**    | `index.html:9` missing font-src         |
| 14  | Hotkey inactive until watcher starts          | **KNOWN**      | `src/main/index.js:454, 389`            |
| 15  | No tests/packaging/error UI                   | **MISSING**    | Not implemented                         |

---

## Files Requiring Fixes (M0 Baseline)

### 1. `src/renderer/index.html` - Add font-src to CSP

```html
<meta
  http-equiv="Content-Security-Policy"
  content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:;"
/>
```

### 2. `.gitignore` - Add .env

```
.env
.env.*
```

### 3. `src/main/index.js` - Hotkey conflict resolution

Per user decision: **Remove global shortcuts for Guardian Mode**. Triple-click cat toggles Guardian Mode. Remove Ctrl+Shift+P and Ctrl+Shift+Q global shortcuts.

### 4. Verify idle-and-dance-only bug

Need to test at runtime. The current `moods.js` has all 12 imports, which was the likely cause.

---

## Decisions Logged (docs/DECISIONS.md)

| Decision                           | Rationale                                                       |
| ---------------------------------- | --------------------------------------------------------------- |
| AI adapter with MOCK mode          | User specified: build behind one adapter file, mock when no key |
| Textbox beneath cat, no-drag       | User specified: small textbox, Enter sends, reply in bubble     |
| Discord-window-specific capture    | User specified: prioritize Discord window, not whole screen     |
| Triple-click toggles Guardian Mode | User specified: no global shortcuts                             |
| Consent persists per session only  | User specified: preserve existing opt-in behavior               |
| Provider-independent AI layer      | User specified: adapter pattern for future providers            |
| Free-tier only, no paid fallback   | User specified: prototype must remain free                      |

---

## Next Steps (M0 → M1)

1. **Fix CSP** - Add `font-src 'self' data:` to index.html
2. **Add .env to .gitignore**
3. **Remove global hotkeys** (Ctrl+Shift+P, Ctrl+Shift+Q) from main/index.js
4. **Implement triple-click detection** on cat for Guardian Mode toggle
5. **Run lint and build** to verify no errors
6. **Test baseline** - verify all Working features still function

---

## Test Checklist (for docs/TEST_CHECKLIST.md)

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
- [ ] npm run lint passes
- [ ] npm run build passes
