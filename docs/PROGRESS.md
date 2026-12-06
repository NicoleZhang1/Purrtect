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

## M4: Contact Flag Store and Panel (Planned)

---

## M5: README + Privacy Note + TEST_CHECKLIST.md (Planned)
