# Purrtect - Decisions Log

**Started:** December 6, 2026  
**Policy:** Record all decisions that aren't explicitly in the PROJECT_BRIEF.md but affect implementation. Never silently promote DEFAULT/PROPOSED/OPEN to CONFIRMED.

---

## 2026-12-06: Baseline Decisions (M0)

### 1. AI Adapter Architecture

**Decision:** Single adapter file at `src/main/ai.js` with MOCK mode as default. Real providers added later by user.
**Rationale:** User explicitly specified: "build everything behind one adapter file (src/main/ai.js) with a MOCK mode that returns canned replies. Use the mock whenever no key is configured."
**Status:** Planned for M2

### 2. Textbox Placement

**Decision:** Small no-drag textbox beneath the cat. Enter sends to adapter, reply appears in speech bubble. Make room without moving cat or breaking dot strip.
**Rationale:** User explicitly specified. Visual design deferred until M2 implementation.
**Status:** Planned for M2

### 3. Chat Analysis Pipeline

**Decision:** Local change detector (low-res screenshots, compare, wait for settle) → calls adapter at most once per 10s with daily cap. Adapter returns `{risk: none|caution|danger, reason, message}`. Risk→mood: caution=surprised/displeased, danger=angry, anxious=sad. Uses existing `showAlert()`. Never save screenshots/transcripts.
**Rationale:** User explicitly specified.
**Status:** Planned for M3

### 4. Contact Flag Store

**Decision:** Local JSON in userData folder. Fields: app, contact display name, level, short reason, count, first seen, last seen. Panel to view/delete flags + "this person is fine" button. Flags expire ~60 days unless seen again. Cat phrases as observation. Match on app+display name. Saved note injected into AI prompt for escalation.
**Rationale:** User explicitly specified, matching brief section 2.10.
**Status:** Planned for M4

### 5. Guardian Mode Toggle

**Decision:** Triple-click the cat toggles Guardian Mode ON/OFF. Preserve single-click drag. Remove global shortcuts (Ctrl+Shift+P, Ctrl+Shift+Q). Watching indicator updates immediately.
**Rationale:** User explicitly specified: "No global keyboard shortcuts for Guardian Mode. Triple-clicking the cat toggles Guardian Mode ON/OFF."
**Status:** To implement in M0

### 6. Consent Persistence

**Decision:** Preserve existing opt-in consent behavior (memory only, asks each launch). Do not change without asking. Consent must explicitly explain screenshots sent to Gemini API.
**Rationale:** User explicitly specified.
**Status:** Current behavior maintained

### 7. Discord-Window Capture Priority

**Decision:** Prioritize Discord-window-specific capture over whole-screen. If not technically possible, explain limitation and ask before alternative.
**Rationale:** User explicitly specified: "Prioritize Discord-window-specific capture rather than whole-screen capture."
**Status:** To implement in M3

### 8. API Key Handling

**Decision:** Locally configured API key in `.env` (MAIN_VITE_ prefix), git-ignored. Keys only in main process. Main-process storage is NOT protection against extraction from distributed app - backend proxy for public release later.
**Rationale:** User explicitly specified.
**Status:** Architecture ready, .env.gitignore needed

### 9. Free-Tier Only

**Decision:** No automatic paid fallback, no billing. Prototype must operate within free quota. Handle rate limits/quota exhaustion gracefully with in-character messages.
**Rationale:** User explicitly specified.
**Status:** To implement in AI adapter

### 10. Hotkey Conflict Resolution

**Decision:** Remove Ctrl+Shift+P (conflicts with VS Code Command Palette) and Ctrl+Shift+Q (quits Chrome/Firefox) as global shortcuts. Replace with triple-click on cat.
**Rationale:** User decision + known risk in brief section 4.6.1.
**Status:** To implement in M0

---

## Ambiguities Resolved (Simplest Option Per Rules)

| Ambiguity                    | Resolution                                      | Reason                                                                                                                                                                                                |
| ---------------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "non the bottom" (wandering) | Interpreted as "on the bottom edge"             | Brief section 2.5: "Claude read 'non' as 'on' (stay along the bottom edge). [OPEN: typo interpretation, never challenged]" - keeping existing implementation                                          |
| Throw + Box together         | Cat thrown while in Box1, 3s hold after landing | Brief section 2.4: "How Claude combined... cat is in the box during the whole throw and for about 3s after landing. The developer never said whether... meant to happen together." - keeping existing |
| "cry" = Sad.png              | Yes                                             | Brief section 2.2: "The developer also said 'cry'; Claude assumed this means Sad.png"                                                                                                                 |
| Discord desktop vs browser   | Both supported via title keywords               | Current implementation handles both                                                                                                                                                                   |
| Consent persistence          | Per session (current)                           | User said "Preserve the existing opt-in consent behaviour"                                                                                                                                            |
| Perk-up sprite               | Faster idle (12fps)                             | Current implementation; no dedicated ears-up sprite                                                                                                                                                   |
| Sleep frame mapping          | Frame 0=inhale, 2=exhale                        | Brief: "By silhouette size: frame 0 = breath in (largest), frame 2 = breath out (smallest)"                                                                                                           |
| Window width                 | 150px (CAT_W) / 190px (BASE_W)                  | Current implementation; brief says "150 wide"                                                                                                                                                         |

---

## Technical Decisions (Implementation Details)

### Sprite Frame Rate Handling

- FPS table in App.jsx: idle=4, box1=3, box2=12, else=8
- PERKY_FPS=12 for asking state
- Timeline-based animations (sleep, sleepy) use explicit [frame, ms] pairs
- Loop-based animations use setInterval at 1000/fps

### Guardian State Machine

- States: `pet` | `asking` | `watching` | `paused`
- Single `publish()` function sends `{state, text, mood, buttons}` to renderer
- Auto-ask: 1.2s in chat window (ASK_AFTER_MS)
- Cooldown: 30min after Not Now or manual stop (COOLDOWN_MS)
- Pause: 1s away from chat (PAUSE_AFTER_MS)
- Alert TTL: 10min (ALERT_TTL_MS)

### Window Geometry

- BASE_W = 190, BASE_H = 180 + DOT_STRIP (14) = 194
- CAT_W = 150 (sprite display width)
- DOT_STRIP = 14px (matches CSS padding-bottom)
- Bubble grows window upward via `cat-bubble` IPC

### Head Position Measurement

- Scans top 11 rows (HEAD_ROWS) of idle sprite frames
- Finds horizontal center of opaque pixels
- Fallback: 0.4 of frame width (HEAD_X_FALLBACK)
- Used for bubble centering and dot positioning

---

## Deferred / Not Yet Decided

| Topic                      | Status      | Blocking                     |
| -------------------------- | ----------- | ---------------------------- |
| Real AI provider selection | Deferred    | User will add later          |
| Hackathon details          | Unknown     | Not needed for prototype     |
| Audience (teens/adults)    | Unknown     | Tone: calm, non-alarming     |
| Canadian resources         | Unverified  | Not implemented              |
| Multi-monitor support      | Not handled | Brief: "not handled"         |
| Packaging/installer        | Later       | M5                           |
| Sprite license check       | Later       | M5                           |
| Accessibility              | Basic only  | Brief: "don't over-engineer" |

---

## Commit Policy

- One commit per milestone (M0, M1, M2, M3, M4, M5)
- Clear messages: "M0: baseline fixes", "M1: guardian shell verified", etc.
- Never push, stay on current branch
- Run `npm run lint` and `npm run build` before each commit
