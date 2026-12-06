Purrtect: Project Brief for Kilo Code
Prepared December 6, 2026 from the full chat history between the developer and Claude. Give this to the coding agent together with the initial instruction prompt in Part B. Open questions are in Part C.
How to read this brief
Every item carries a status label:
• IMPORTANT REQUIREMENT STATUS RULES:

- CONFIRMED: Treat as an actual requirement.
- DEFAULT: Treat as a provisional implementation assumption, not an explicitly approved decision. Preserve it if it already works, but flag it for review before making significant changes based on it.
- PROPOSED: Do not implement without my approval.
- OPEN: Investigate what you can from the actual repository. Ask me only when a decision is necessary to proceed.

Never silently promote DEFAULT, PROPOSED or OPEN items to CONFIRMED.

PRIVACY REQUIREMENTS:

- Never capture or transmit chat screenshots to an external AI provider until I have explicitly approved the provider, capture scope and consent flow.
- Maintain a clearly visible indicator whenever chat monitoring is active.
- Never store screenshots or full conversation transcripts.
- Keep API keys outside the renderer and out of source control.
- Do not silently expand monitoring to other applications.
- Explain what information leaves the computer and where it goes before implementing external AI analysis.

1. PROJECT OVERVIEW
   What it is
   • Purrtect is a Windows desktop pet: a small, frameless, transparent, always-on-top Electron window showing an animated pixel-art cat. [CONFIRMED]
   • Folder name: purrtect. The developer once typed “purrfect”. [OPEN: official spelling]
   • Two modes [CONFIRMED]:
   1. Pet mode: the cat acts like a normal desktop pet.
   2. Guardian (texting) mode: the cat notices the user is texting and helps when the messaging app's screen changes.
      • Stack: Electron + React + Vite via the electron-vite template, plain JavaScript (no TypeScript), Windows, VS Code, run with npm run dev (which runs electron-vite dev). Vite v8.3.8 appeared in an error log. [CONFIRMED by files and logs]
      Purpose, audience and problem
      In the developer's words: “a pet that keeps you safe online. for example if someone is asking you for weird photos it will try and guide you and say that thats really weird basically and suggest you to stop talking to that person. its also just for people who are texting and anxious in general, and they can also prompt the kitty with a little textbox beneath it (sends prompt to ai), which will send back info.” [CONFIRMED]
      • Problem: people can be pressured or made uncomfortable in private chats and may not know what is normal or what to do. Anxious texters may want reassurance.
      • Audience: people who text and may be anxious or pressured. Whether this specifically means teens or minors was never stated. Claude designed for that possibility (calm tone, trusted-adult guidance, privacy). [DEFAULT / OPEN]
      • Context: the developer said this was discussed in an earlier chat “for hackathons”. Claude could not see that chat. The hackathon's name, theme, rules, deadline, judging criteria and required tech were asked for and never provided. [OPEN]
      • The developer's only messaging app is Discord (“I lwk only use discord”). Whether that is the desktop app or Discord in a browser was never stated. [OPEN]
      Vision for the finished product
      Developer's vision [CONFIRMED]: a cute pet that normally idles and wanders; when the user is texting it asks permission, then keeps an eye on the chat; it reacts with moods and speech bubbles (for example, saying a request for photos is really weird and suggesting the user stop talking to that person); the user can also type to it.
      Claude's elaboration [PROPOSED; consistent with the approved flow but never formally approved]:
      • A screenshot of the chat goes to a vision-capable AI, which returns a risk level and a short message; the code maps the risk to a cat mood and a speech bubble.
      • The cat suggests and never panics. For serious cases (threats, pressure for intimate photos) it encourages telling a trusted adult.
      • Canadian resources Claude mentioned: Cybertip.ca, NeedHelpNow.ca, Kids Help Phone (text CONNECT to 686868). Claude told the developer to double-check these before use. They are unverified.
2. REQUIREMENTS
   2.1 Window and platform
   • Frameless, transparent (no white or gray box), always on top, hidden from the taskbar, no shadow, not resizable. Frameless, transparent and draggable are [CONFIRMED]; the rest is [DEFAULT].
   • Draggable by pressing and dragging the cat. [CONFIRMED: the developer reported losing dragging as a bug.] Implemented with -webkit-app-region: drag on the cat container. The sprite has pointer-events: none; the bubble, buttons and any future textbox must be no-drag.
   • Small. The developer wanted it “definitely smaller” than the original 300×350. Width is 150. Height went 350 → 180 → 194 (180 plus a 14px strip for the dot). She may later size it to match texting messages but said “probably not”. [CONFIRMED small; exact size DEFAULT]
   • Quit shortcut Ctrl+Shift+Q (global). The developer asked for a faster way to quit than Task Manager; Claude proposed this. It is not confirmed to be in her file. [DEFAULT]
   2.2 Sprite and animation system
   • Sprites are horizontal strips in src/renderer/src/assets/sprites/. The code assumes 32px-wide frames and derives the frame count from image width ÷ 32. [DEFAULT assumption]
   • Each sheet is drawn as a CSS background on a div (image-rendering: pixelated) and stepped by a JavaScript timer. A CSS steps() animation was tried and made frames glide sideways, so it was replaced. [CONFIRMED bug; fix DEFAULT]
   • All sheets are loaded and decoded at startup so switching animations never flashes a whole squashed sheet. [CONFIRMED bug: the animations “glitch for a split sec” when switching]
   • Sprites must not look vertically stretched. [CONFIRMED bug] The fix gives .sprite width 100% and height auto with the sheet's aspect ratio.
   • Sprite inventory:
   File
   Frames
   Notes
   Idle.png
   9 (seen in a screenshot)
   Loops at 4 fps because the developer asked for slower idle
   Dance.png, Eating.png, LayDown.png
   Not verified
   8 fps default. LayDown may be a shorter image
   Sleepy.png
   8 (256×32)
   Frames 0–3 yawn with mouth open, 4 half-closed, 5–7 relaxed and droopy (Claude's reading)
   Sleep.png
   4 (128×32)
   By silhouette size: frame 0 = breath in (largest), frame 2 = breath out (smallest), 1 and 3 in between. Not confirmed by the developer
   Sad.png
   Not verified
   Reserved for guardian mode. The developer also said “cry”; Claude assumed this means Sad.png
   Angry.png, Surprised.png
   Not verified
   Reserved for guardian mode
   Displeased.png
   4 (128×32)
   Cropped by Claude from the pack sheet (region x 0–128, y 576–608). Reserved
   Box1.png
   Not verified
   Cat sitting in a box, tail slightly waving, blinking
   Box2.png
   Not verified
   Cat leaving the box
   • Source pack: 2Jul2025Update.png (512×800), a sheet of many poses (loaf, box variants, paws-up and others), most of them unused. Its author and license are unknown. [OPEN]
   2.3 Pet mode behavior
   • [CONFIRMED] Sad/cry, angry, displeased and surprised must never appear in pet mode; they are saved for texting mode.
   • [CONFIRMED] Sleepy then sleep always run together, and sleep lasts longer than the other activities.
   • Current rotation [numbers are DEFAULT]: idle for 5–10 s (random), then one random activity, then idle again. Activities: dance 4 s; eating 6 s; laydown 6 s; sleepy (about 7.6 s) followed by sleep (24 s).
   • Hand-timed animations [CONFIRMED intent: more realistic, hold on the breath-out frame and the breath-in frame, yawn slower]. Timelines are [frame, ms]: sleep = [0,1700],[1,200],[2,2000],[3,200] looped; sleepy = [5,900],[6,600],[7,700],[4,450],[0,500],[1,500],[2,800],[3,500],[4,450],[5,500],[6,600],[7,900]. Sleepy must start on frame 5 (an earlier bug flashed frame 0 first).
   • FPS table: idle 4, box1 3, box2 12, everything else 8.
   • The temporary mood test buttons were removed at the developer's request. [CONFIRMED]
   2.4 Startup intro
   • [CONFIRMED] On first start the cat flies in on a parabolic arc from the top left or top right of the screen “as if it was thrown”, bounces a couple of times against the bottom of the screen (as if recoiling), and stops near the opposite corner from where it was thrown, with a squeaky sound on each bounce.
   • Implementation [numbers are DEFAULT]: the path is precomputed at 120 Hz and played back every 16 ms; gravity 2200 px/s², initial upward speed 700 px/s, 3 bounces with restitution 0.5, horizontal speed ×0.8 on each bounce, scaled so the cat lands about 40px from the far side. Primary display only. The window starts off-screen at (-3000, -3000).
   • Squeak: synthesized with WebAudio (no audio file): a triangle oscillator with a fast pitch sweep; volume scales with impact speed. The developer said the sound came “a bit late”. Fixes delivered: the audio context is created and warmed up at launch, a 3 ms attack, and the main process sends the bounce event 60 ms early (SOUND_LEAD_MS). Not yet confirmed as fixed.
   • Box sequence [CONFIRMED wording]: “As soon as the app is started, it should start on Box1 for a bit, then should go once through box 2 (a bit faster than the other ones, since it is moving), then it should never go to those during any mode.” Later she asked Box1 to run slower (“not last longer, just make the animation slower”).
   • How Claude combined the throw and the box [DEFAULT / OPEN]: the cat is in the box (Box1) during the whole throw and for about 3 s after landing (BOX_HOLD_MS), then Box2 plays once at 12 fps and holds its last frame, then pet mode begins. Box1 plays at 3 fps. The developer never said whether the throw and the box are meant to happen together.
   2.5 Wandering (teleporting)
   • [CONFIRMED] The cat changes place every 30–50 seconds and should avoid the center bottom of the screen; it may sit a bit higher or lower. Her sentence said “only change position to be non the bottom of the screen”. Claude read “non” as “on” (stay along the bottom edge). [OPEN: typo interpretation, never challenged]
   • Implemented: random 30–50 s timer; target positions are in the left or right 35% of the screen, up to 120px above the bottom.
   • [CONFIRMED] It may only teleport at the moment it switches animation, never while sleepy or sleeping, and not on the sleepy-to-sleep switch. Implemented as: when the timer expires a flag is set, and the jump happens at the next animation change where neither the old nor the new animation is sleepy, sleep, box1 or box2.
   • [DEFAULT] No teleporting while the guardian is asking or watching.
   • Moves use setBounds rather than setPosition to avoid a Windows scaling bug that can resize transparent windows. [DEFAULT; Claude's reasoning, unverified]
   2.6 Guardian mode: triggers and lifecycle
   Final flow, in the developer's words and decisions [CONFIRMED]:
3. When the app has started and Discord is first opened, the cat perks up and shows a speech-bubble question: “Want me to keep an eye on this chat?” with Yes and Not now buttons.
4. A keyboard shortcut also makes the cat perk up with the same prompt (this works in any app).
5. After Yes, it watches, shown by a small green dot.
6. If the user alt-tabs away, it stops watching, and any bubble about a text disappears.
7. When the user returns to Discord (“or like just opening that tab again however the user does it”), the last bubble comes back if there was one, and the green dot reappears beneath the cat without moving the cat.
8. The developer is unsure whether this works for non-Discord applications.
   History: early on she was undecided between a keystroke and auto-detection. Claude recommended both; she then asked for exactly that hybrid. Claude argued against analyzing only on a key press and against always-on scanning without consent; she did not push back.
   Implemented state machine (delivered, unverified). It lives in the main process, and one publish() function sends {state, text, mood, buttons} to the renderer on the channel cat-guard:
   • States: pet (normal), asking (the Yes / Not now bubble is showing), watching (dot on), paused (she said yes earlier but another window is in front).
   • Auto-ask: a chat window must be in front for 1.2 s (ASK_AFTER_MS). Not now, or no answer within 12 s, starts a 30-minute cooldown. Alt-tabbing away during the question cancels it without a cooldown. [DEFAULT numbers]
   • After Yes: being away from the chat for 1 s pauses; returning resumes with no new question. A saved alert comes back only if it is under 10 minutes old and was not dismissed. [DEFAULT numbers]
   • Hotkey Ctrl+Shift+P: while watching it stops watching and starts the 30-minute cooldown; while asking it counts as Yes; while paused it forgets the old chat and asks about the window now in front; otherwise it asks about the window in front and ignores the cooldown. The developer was asked which hotkey she wanted and never answered, so this one is Claude's default. [DEFAULT]
   • What counts as a chat: process name discord, or a browser (chrome, msedge, firefox, brave, opera, vivaldi) whose window title contains discord, whatsapp, messenger, instagram, telegram or snapchat. After Yes the cat follows the window it asked about: the whole program for desktop apps, or the site keyword in the title for browsers (so switching tabs pauses it). An unknown site in a browser can only follow the whole browser. [DEFAULT]
   • Consent is held in memory only, so the cat asks again after the app restarts. [DEFAULT / OPEN]
   • While asking, the cat shows idle at 12 fps (“perks up”). Claude suggested cropping a dedicated ears-up sprite; not decided. While watching it keeps doing dance, eating and laydown but never sleepy or sleep. [CONFIRMED that she likes it staying idle-cute while watching; the no-sleep exception is DEFAULT]
   • Alert display: while an alert bubble is up, the cat shows the alert's mood (displeased, surprised, angry or sad). Clicking an alert bubble dismisses it for good (Claude's invention). [PROPOSED] A dev-only shortcut, Ctrl+Alt+T, fakes an alert for testing. showAlert(text, mood) is the function the AI step should call.
   2.7 Speech bubble
   • [CONFIRMED] Above the cat's head and directly centered over the head, with the tail pointing at the head.
   • [CONFIRMED] The tail has the same constant-width border as the bubble (not a solid black triangle).
   • [CONFIRMED] Use a pixel font that is still readable.
   • Content [DEFAULT]: the question with Yes / Not now buttons, short status lines (“Okay, I'll keep an eye out. Mrow!”, “Okay, I'll stop watching.”) and alert messages.
   • Style [DEFAULT]: white background, 2px #2b2b2b border, 12px radius, tail made from a rotated square with two borders, Pixelify Sans (weights 400 and 600) from the @fontsource/pixelify-sans npm package (Claude confirmed the package exists on npm), 13px text, 11px buttons. Fonts must come from the app bundle, not a CDN, so it works offline. The developer must run npm install @fontsource/pixelify-sans; whether this was done is unknown.
   • Layout [DEFAULT]: a 150px-wide window cannot fit a 128px bubble centered on a head that sits left of the window's middle, so the bubble width shrinks until it is exactly centered over the head. The head position is measured at startup from the idle sprite by scanning the top 11 rows of opaque pixels (fallback 0.4 of the frame width).
   • The window grows upward by the bubble's height (IPC cat-bubble) and shrinks back afterwards. The cat's position on the screen must not change.
   • Detection feel: the developer noticed the prompt appeared “a little bit late” and said it was fine if it cannot be fixed. Claude cut the check interval from 1 s to 0.4 s and the in-front delay from 3 s to 1.2 s. Anything faster would need a native module. [OPEN: is the current delay acceptable?]
   2.8 Watching indicator
   • [CONFIRMED] No “watching” text, just a green dot that is “slightly bigger” than the first 7px version.
   • Position history [CONFIRMED, latest wins]: she first marked a spot on a screenshot to the right of the cat's head, then said “maybe just move the dot slightly below where the cat sits”, then said it should appear “beneath the cat... which should not translate the cat's position”.
   • Implemented: a 12px #4ade80 dot with a 2px dark border and a slow pulse, in a permanent 14px transparent strip under the cat (DOT_STRIP in the main process, matched by padding-bottom: 14px in the CSS), placed horizontally under the head position. Side effect: the cat now sits about 14px higher above the screen bottom than before. [DEFAULT; unconfirmed]
   2.9 AI features
   • Textbox [CONFIRMED concept, NOT BUILT]. A small textbox beneath the cat sends the user's prompt to an AI and shows the reply. Claude wrote one version (IPC ask-cat, a fetch to the Anthropic Messages API from the main process, key in .env as MAIN_VITE_ANTHROPIC_KEY, model claude-sonnet-5-5, and a calm system prompt capped at 3 sentences that tells the user to stop replying and tell a trusted adult if something unsafe happens). The developer asked to do dragging and moods first, and none of it was applied; the later full-file replacements do not contain it. The bottom strip is now used by the dot, so the textbox placement needs design.
   • Chat analysis [PROPOSED]. While watching, a local change detector takes tiny screenshots about every 2 s and compares them. When the screen has changed and then stayed still for about 1.5 s, a proper screenshot goes to a vision model. Limits: about one call per 10 s, a daily cap, downscaled images, and later capture of only the Discord window. The model replies with JSON like {risk: none|caution|danger, reason, message}. The code maps risk to a mood (idle = fine, surprised = something odd, displeased = uncomfortable, angry = not okay, sad = comfort for an anxious user) and shows the message in the bubble. The developer asked whether the AI should detect screen changes; Claude's answer was that change detection should be local and free, and the AI should only be called once something has changed. She did not formally approve the pipeline or the mood mapping.
   • Provider and limits [OPEN]. The developer mentioned a free model and not knowing the usage limits. No provider is chosen. Claude suggested handling rate limits with a friendly in-character message rather than failing.
   • Training an AI to recognize chat websites, or using a Google search for that, was discussed and rejected as unnecessary: a keyword list plus the hotkey is enough. A small AI classifier on window titles was mentioned only as an optional stretch, with a privacy caveat because titles can contain names.
   2.10 Memory of suspicious contacts [ACCEPTED in principle, NOT BUILT]
   The developer asked whether the cat should remember text conversations to recall suspicious people. Claude's design, which she answered with “okay sure, that seems fine”:
   • Remember patterns, not conversations. One record per flagged contact: app, contact display name, level, short reason, count, first seen, last seen. No message text and no screenshots.
   • Store it locally (a JSON file in the app's userData folder), handled only by the main process.
   • A “what I remember” panel lets the user see and delete flags, plus a “this person is fine” button. Flags expire after about 60 days unless seen again.
   • The cat phrases it as an observation (“this chat had something worrying last time”), never a verdict. Contacts match on app plus display name, which is imperfect but accepted for a first version.
   • The saved note is added to the AI prompt so a repeat can escalate (caution the first time, danger on a repeat).
   • A separate pet memory (for example when it was last fed) was mentioned and left out.
   2.11 Privacy and safety principles [PROPOSED]
   Proposed by Claude and consistent with the developer's approved opt-in flow: guardian mode is opt-in; a visible indicator shows while it is watching; screenshots are never saved; the API key stays in the main process and .env is git-ignored; no raw transcripts or images are stored; the tone is calm and non-alarming; the cat suggests rather than commands. Claude also noted that Canadian privacy law (PIPEDA) should be checked before collecting data about minors. This was not verified.
9. DECISIONS ALREADY MADE
   3.1 Technology
   • Electron + React + Vite (electron-vite template with @electron-toolkit/utils and @electron-toolkit/preload), JavaScript. [CONFIRMED by the files]
   • Process split [DEFAULT]: the main process owns window geometry, global shortcuts, foreground-window detection, future screenshots, the API key, AI calls and the memory store. The renderer owns drawing, animation and bubble UI. The preload exposes a narrow window.cat API through contextBridge (sandbox is false).
   • Foreground-window detection [DEFAULT]: a hidden PowerShell process (-EncodedCommand, user32 GetForegroundWindow and GetWindowText, process name) prints pid|process|title every 400 ms. Chosen over the active-win package because of ESM-only and packaging trouble in electron-vite, and to avoid a native module. Windows only.
   • Audio: WebAudio synthesis, no audio files.
   • Font: Pixelify Sans via @fontsource/pixelify-sans.
   • AI: provider undecided (see 2.9). electron-vite only exposes environment variables with the MAIN_VITE_ prefix to the main process.
   • Window moves use setBounds.
   3.2 Design and architecture decisions, with reasons
   • JavaScript frame timer instead of CSS steps(), because CSS made the frames glide.
   • Decode every sheet before showing anything, to stop flashes when animations switch.
   • Intro path precomputed and scaled horizontally so the cat lands on the target corner exactly; sound sent early to hide latency.
   • Layout anchored to the bottom so the window can grow upward for the bubble while the cat stays put; a permanent 14px strip under the cat so the dot never shifts the cat.
   • Bubble width shrinks so it can be centered over the head inside a 150px window.
   • One publish() function in the main process turns the guardian state into what the renderer shows.
   • Local change detection before any AI call, to save cost and limit what is sent (proposed).
   • The green dot doubles as the visible “I am looking” consent indicator.
   3.3 Approved by the developer
   • Two modes; the hybrid trigger (auto prompt when Discord is in front plus a hotkey prompt).
   • Discord as the only target for now (she only uses Discord); browser chats are a stretch.
   • A speech bubble above the head; a plain green dot with no text; the dot beneath the cat; alt-tab pause and resume with the last alert restored.
   • Reserved moods kept out of pet mode; sleepy always followed by sleep; teleport only on animation switches and never around sleep; box intro played once.
   • The contact-flag memory design (in principle).
   • A pixel font for the bubble; a small window.
   • Getting full files to paste every time (she said so twice).
   3.4 Rejected or superseded
   • CSS steps() sprite animation (glided sideways).
   • The temporary mood test buttons.
   • The “watching” text pill (she disliked the word).
   • The dot beside the head (superseded by the dot beneath the cat).
   • A random mood picker that included every sprite (it let reserved moods appear).
   • Scanning only on a key press, and always-on scanning without consent. Claude advised against both and the developer chose the hybrid.
   • Storing full conversations (rejected in the memory design).
   • Training an AI, or using Google search, to recognize chat websites.
   • Partial snippets and edit instructions as a way of delivering code.
   3.5 Claude's recommendations that remain undecided
   • Build order: pet mode, then hotkey, then active-window detection, then screenshot AI last.
   • Capturing only the Discord window instead of the whole screen.
   • The risk-to-mood mapping and the Canadian resource list.
   • A dedicated ears-up sprite for the perk-up.
   • Splitting main/index.js into modules (it now holds the intro, wandering, window watcher and guardian logic in one file).
10. CURRENT IMPLEMENTATION
    Do not assume anything below is in the project just because it was discussed. The agent must verify it against the real files.
    4.1 Project layout (observed in a screenshot)
    • Folders: .vscode, build, node_modules, out, resources, src (with main, preload, renderer/src/assets/sprites). The sprite files showed a U (untracked) mark in VS Code, so the project is in git.
    • Files discussed: src/main/index.js, src/preload/index.js, src/renderer/src/App.jsx, src/renderer/src/moods.js, the main CSS (probably src/renderer/src/assets/main.css; never confirmed which file), and src/renderer/index.html (never seen; may contain a Content-Security-Policy). resources/icon.png is imported in main.
    • Sprites in the folder at last sight: Angry, Dance, Displeased, Eating, Idle, LayDown, Sad, Sleep, Sleepy, Surprised (all .png). Box1 and Box2 were added later. Surprised (2).png was renamed to Surprised.png.
    4.2 Things the developer's feedback shows were working
    • The cat renders after a dev-server restart (the original import error was a stale dev server).
    • After the JavaScript frame timer, she wrote “Okay now it works!” about the animation.
    • The window was made small (her pasted main file had width 150, height 180).
    • A screenshot showed the Yes / Not now bubble above the cat, and she said it detected Discord “a little bit late”, so the PowerShell watcher worked at that time.
    • She said the green dot was “a bit better”.
    • She raised tweaks to the box, sleep, teleport and sound features, which implies they ran, but she never explicitly confirmed each one.
    4.3 Delivered in chat but not confirmed running
    • The complete latest versions of main/index.js, preload/index.js, App.jsx and the main CSS (dot beneath the cat, centered bubble, Pixelify Sans, alt-tab pause and resume, restored alerts, click-to-dismiss, showAlert, dev shortcut Ctrl+Alt+T).
    • The npm install @fontsource/pixelify-sans step.
    • The earlier sound-latency fix, the no-sleep-while-watching rotation, the stretch fix in the .sprite CSS, the box intro, and the FPS table.
    4.4 Not built at all
    • The textbox and any AI call; API key setup; screenshot capture; the local change detector; the risk-to-mood pipeline; the contact flag store and its panel; persistence of consent across restarts; non-Discord polish beyond the title keywords; packaging or an installer; tests; a README or privacy notice.
    4.5 Architecture of the delivered code (for comparing against the real files)
    • IPC channels: cat-bounce (main to renderer, impact strength), cat-intro-done, cat-guard (main to renderer, {state, text, mood, buttons}), cat-mood (renderer to main, current animation), cat-ready (renderer says the box is done, which starts the window watcher), cat-answer (Yes or Not now), cat-dismiss, cat-bubble (renderer asks the main process to grow the window upward by N px).
    • Preload API on window.cat: onBounce, onIntroDone, setMood, ready, onGuard, answer, dismiss, setBubbleSize.
    • Constants: base window 150×194, DOT_STRIP 14, ASK_AFTER_MS 1200, ASK_TIMEOUT_MS 12000, COOLDOWN_MS 30 min, PAUSE_AFTER_MS 1000, ALERT_TTL_MS 10 min, watcher interval 400 ms, wandering 30–50 s, BUBBLE_MAX_W 128, BUBBLE_EDGE 3, HEAD_X_FALLBACK 0.4, HEAD_ROWS 11, BOX_HOLD_MS 3000.
    • Global shortcuts: Ctrl+Shift+Q (quit), Ctrl+Shift+P (guardian prompt and stop), Ctrl+Alt+T (dev only, fake alert).
    4.6 Known bugs, risks and limitations
11. Hotkey conflicts (not yet discussed with the developer). Ctrl+Shift+P is the VS Code Command Palette (and a Chrome and Firefox shortcut); Ctrl+Shift+Q quits Chrome and Firefox. Global shortcuts take these over system-wide while Purrtect runs. She develops in VS Code, so this will bite immediately.
12. Unresolved report: “all it does now is idle and dance”. After the pet-rotation and wandering code she reported this. Claude's reply was cut off partway through a moods.js file (it stopped at import sleepy from “./assets/sprites/Sleepy.) and no diagnosis was delivered. Her next message was about stretching, so it may have been fixed or dropped. A full moods.js with all twelve sprites was re-delivered later. Likely cause was missing imports or exports in moods.js.
13. Detection delay: about 0.4 s polling plus a 1.2 s in-front delay. She said it is fine if it cannot be fixed.
14. The cat-mood listener is registered inside startWandering, which only runs after the intro, so animation changes sent earlier are dropped. This coupling is tech debt.
15. The cat sits about 14px higher than before. The window has about 30px of empty transparent space above the sprite, and transparent areas block clicks on whatever is behind.
16. Only the primary display is handled. The startup position (-3000, -3000) could be visible on a monitor placed to the left.
17. PowerShell watcher: startup cost, an execution-policy bypass flag, windows of elevated programs may not be readable, and titles can be empty.
18. Browser chat detection by tab title is brittle. An unknown site can only follow the whole browser.
19. Consent is forgotten on restart.
20. In dev, hot reload replays the startup sequence. A window.__bounceHooked flag stops the bounce listener being added twice.
21. The head position is a heuristic (alpha scan of the top 11 rows of the idle frames) and the dot and bubble depend on it.
22. All sheets are assumed to have 32px frames. Box1 and Box2 sizes, the frame counts of several sheets, and which Sleep frame is breath in or out are unverified.
23. The font needs npm install; without it Vite fails on the import. The Content-Security-Policy in index.html may block fonts (the fix is to add font-src 'self' data:).
24. The hotkey does nothing until the window watcher starts (after the box sequence).
25. No tests, no packaging, and no error UI for AI failures.
    4.7 Previous attempts and outcomes
26. Import error for Idle.png: path was correct; a dev-server restart fixed it.
27. Cat not draggable and only idling: a rewrite with a CSS drag region and a random mood timer.
28. First version of the textbox, AI and bubble code: deferred by the developer and never applied.
29. Dragging and moods only, with test buttons: the whole sprite sheet showed as one image.
30. CSS steps() animation: glided to the left.
31. JavaScript frame timer: worked.
32. Window shrunk to 150×180, a quit shortcut proposed.
33. Displeased.png cropped from the pack sheet.
34. New moods, pet rotation and wandering: the developer's main/index.js had a call pasted inside the window options and a duplicate electron import (a parse error); the full file was re-supplied.
35. The reserved moods appeared in rotation because an old random picker survived; a new App.jsx fixed that.
36. Box intro, thrown-in animation, realistic sleep and yawn: delivered. Follow-ups: flicker on animation switch, teleport rules, late sound, idle speed. Her pasted App.jsx was missing the audio warm-up call and had an FPS table that was never wired in, which led to her request for full files.
37. “All it does now is idle and dance”: unresolved (see 4.6).
38. Vertical stretch: fixed in the .sprite CSS (unconfirmed).
39. First guardian version (PowerShell watcher, bubble, Yes / Not now, a “watching” pill): worked but was late, the bubble was off-center and the tail was black.
40. Second pass: bubble tail border, head-aimed tail, faster polling. She then asked for a dot instead of text, marked a spot for it, and received snippets, which led to her “always give me the entire codes” instruction.
41. Third pass (the latest): dot beneath the cat, centered bubble, pixel font, pause and resume. Unconfirmed.
42. REMAINING WORK
    Priority 0: establish the real baseline (blocks everything)
    • Inspect the files, install dependencies (including the font), run npm run dev and record every console error.
    • Check each item in Part 9 and mark it working, broken or missing.
    • Find out whether the idle-and-dance-only bug still exists.
    • Raise the hotkey conflict with the developer and agree new shortcuts.
    • Done when: a written status table exists, the app starts without errors, and the developer has seen it.
    Priority 1: finish and verify the guardian shell (depends on P0)
    • Walk through: start, box, Discord in front, prompt, Yes, dot beneath the cat, alt-tab (dot and bubble vanish), return (dot and last alert return), hotkey stop and re-ask, Not now and its cooldown.
    • Confirm the bubble is centered over the head and the cat does not move when the dot or bubble appears.
    • Decide whether consent should persist across restarts.
    • Done when: the developer signs off on each step.
    Priority 2: AI textbox (depends on P0 and on choosing a provider)
    • Textbox beneath the cat (no-drag, Enter to send), IPC to the main process, key in .env, reply in the speech bubble, friendly errors and rate-limit messages, and a calm system prompt.
    • Make room for it without moving the cat and without breaking the bubble and dot strip.
    • Done when: a question returns a calm answer in the bubble, no key exists in the renderer bundle, and failures show an in-character message.
    Priority 3: chat analysis (depends on P1 and the AI plumbing from P2)
    • Local change detector, capture (later only the Discord window), a vision call with JSON validation, showAlert with the mood mapping, rate limits and a daily cap, and no saved screenshots.
    • Done when: a test chat with a photo request produces a displeased or angry bubble with a calm suggestion, an unchanged screen causes no new call, and the call count respects the limits.
    Priority 4: contact flag store (depends on P3)
    • Local JSON store with the agreed fields, the “what I remember” panel with delete and “this person is fine”, expiry, and injection into the prompt.
    • Done when: a repeat offender is escalated, a deleted flag is really gone, and no message text is on disk.
    Priority 5: polish and hackathon readiness (can run alongside P2 to P4)
    • Perk-up sprite (optional), README and privacy note, a packaged build, a demo script, a sprite license check, a Windows scaling check, and basic accessibility.
    • Done when: the developer can run a smooth demo on a clean machine.
43. DESIGN AND QUALITY EXPECTATIONS
    Visual style
    • Cute pixel art with a calm feel. Sprites are always drawn with nearest-neighbor scaling (image-rendering: pixelated) and must never be stretched; keep the frame's proportions. [CONFIRMED: she complained about vertical stretching]
    • Speech bubble: white, 2px #2b2b2b border, 12px radius, a tail with the same border width, dark text in Pixelify Sans. [CONFIRMED for border, centering and pixel font; exact colors and sizes are DEFAULT]
    • Watching dot: 12px #4ade80 with a 2px dark border and a slow pulse. [CONFIRMED as a plain green dot; exact style DEFAULT]
    • The window is fully transparent with no visible chrome. Any other colors or fonts were never specified. [OPEN]
    • Tone of the cat's words: warm, calm and a little in-character (for example “Mrow!”), never alarming. [PROPOSED, consistent with her anxious-texter audience]
    Behavior quality
    • Animations are smooth: no flashes when switching, no gliding, and the bounce sound lands on the impact. [CONFIRMED complaints]
    • The cat's on-screen position stays stable when the bubble or dot appears. [CONFIRMED]
    • Only things she asked for should change. When she asked for a slower animation, she did not want a longer one.
    Code quality [mostly DEFAULT; she never specified standards]
    • Keep tunable values as named constants at the top of a file with a short comment. Her edits so far rely on this.
    • Comment the non-obvious parts, and keep the main-process, preload and renderer responsibilities separate.
    • Security: the API key only in the main process; a narrow preload API; render AI output as plain text; no Node access in the renderer.
    • Handle failures: network errors, rate limits, empty or malformed AI replies, and a PowerShell spawn failure (it already logs one).
    • Maintainability [PROPOSED]: consider moving the intro, wandering, window watcher and guardian logic out of main/index.js into modules, and putting sprite timelines and FPS in one data file. Ask first.
    Performance, accessibility, responsiveness
    • Performance: the window watcher and any change detector must stay cheap (low-resolution screenshots, no per-frame React work beyond the sprite's frame state, clear timers on unmount). Limit AI calls (see 2.9).
    • The window is fixed-size. Windows display scaling is handled by using setBounds. Multi-monitor behavior is not handled.
    • Accessibility was never discussed. Keep text contrast high (it is dark text on white now) and do not over-engineer beyond that unless asked. [OPEN]
44. THE DEVELOPER'S PREFERENCES
    • Always give the entire file to copy and paste. Not snippets, diffs or “edit this part”. She said this twice (“js give me the whole thing to copy paste” and “always give me the entire codes to paste”). She applies code by hand and partial edits have already caused mistakes. With an agent that edits files directly, the equivalent is to tell her exactly which files changed, and if code is shown in chat, show whole files. [CONFIRMED]
    • Direct instructions over open questions. When Claude asked diagnostic questions she answered with “okay just tell me what to do and what to change”. Make a reasonable assumption, state it in one line, and build. Ask only what blocks the work. [CONFIRMED]
    • Incremental. She wants each stage working before the next (“do the dragging and moods things first”). [CONFIRMED]
    • Small, specific changes. She states exactly what to change and expects nothing else to move.
    • Feedback style. Short, informal messages with screenshots, sometimes with typos (“non the bottom”). Read for intent and state your interpretation.
    • Experience level (inferred from the chat, not stated): she can scaffold an electron-vite project, run npm and PowerShell commands and paste code, but she is not an Electron expert and said she is unsure about browser-based messenger detection and API limits. Explain Electron-specific ideas briefly.
    • How to communicate. Short plain explanation of what changed, how to test it, which constants to tweak, and whether a restart is needed. Changes to the main process or preload need a full restart of npm run dev; renderer changes hot reload. She was told this repeatedly.
    • Things she disliked about previous AI work: regressions (dragging disappearing), stretched sprites, gliding animation, flicker on switching animations, a late sound, an off-center bubble, a black tail, the word “watching”, partial code, and having to re-explain context (“remember, I talked to you about this in a different chat”).
    • Context keeping [PROPOSED]: keep a short running decisions log in the repo (for example docs/DECISIONS.md) so context is not lost again. Ask first.
45. IMPORTANT DETAILS AND CONSTRAINTS
    Do not overlook or change without asking
46. Platform is Windows with PowerShell; electron-vite; main and preload edits need a restart.
47. Entire-file delivery (see section 7).
48. Sad (the developer's “cry”), angry, displeased and surprised never appear in pet mode.
49. Box1 and Box2 play only at startup, once, then never again.
50. Sleepy is always followed by sleep, and sleep is the longest activity. No teleporting on or around sleepy and sleep. Teleporting happens only when switching animations, every 30–50 s, avoiding the bottom center.
51. The cat's position never shifts when the dot or bubble appears. The dot is only a dot beneath the cat, with no text.
52. The bubble is centered over the cat's head, the tail border matches the bubble's, and the pixel font stays readable.
53. Guardian flow: first prompt when Discord is in front after startup; Yes starts watching with the dot; alt-tab hides the bubble and dot; returning restores the dot and the last alert.
54. Privacy: opt-in, a visible indicator while watching, no saved screenshots or transcripts, the API key only in the main process.
55. Keep the cat draggable: the drag region on the cat and no-drag on every interactive element.
56. Do not go back to CSS steps() animation or to unloaded sprite sheets.
57. Global shortcuts must not collide with VS Code or browser shortcuts (unresolved, see Part C).
58. The sprite pack's license is unknown. Check it before any public release.
    Contradictions and ambiguities found in the conversation
    • The dot's position changed three times: beside the head, slightly below the cat, then beneath the cat without moving the cat. The latest instruction applies.
    • She said to ask when the app first starts and Discord first opens, but the implementation also re-asks after Not now (after 30 minutes), after an alt-tab cancel, and after every restart.
    • Her teleport sentence (“non the bottom”) is ambiguous and was interpreted without confirmation.
    • She described the box intro and the thrown-in intro separately. Claude combined them (the cat is thrown while in the box); this was never confirmed.
    • She first said the mode switch was undecided (keystroke or auto-detect); it was later decided as both.
    • The textbox with AI was part of her original idea but was deferred, and none of the later requests mention it. Whether it is still in scope for the first release is unclear.
    • She said the project came from a hackathon chat, but no hackathon facts exist in this conversation.
    • The window size changed several times (300×350, 150×180, then 150×194).
59. FINAL PRODUCT ACCEPTANCE CRITERIA
    Items marked (proposed) come from Claude's suggestions, not her requests.
    Window and pet mode
    [ ] A small, transparent, frameless, always-on-top window with no visible box; the cat can be dragged from anywhere on its body.
    [ ] All animations step frame by frame with no stretching, flashing or gliding. No test buttons.
    [ ] Idle runs slower than the other animations.
    [ ] Pet mode uses only idle, dance, eating, laydown and sleepy followed by sleep. Sad, angry, displeased and surprised never appear.
    [ ] Sleep holds the breath-in and breath-out frames; the yawn is slow; sleep lasts longer than every other activity.
    Startup and movement
    [ ] At launch the cat flies in on an arc from the top left or right, bounces about three times on the bottom edge, and settles near the opposite corner.
    [ ] A squeak is heard on every bounce, in sync with the impact.
    [ ] The cat starts in Box1 (slow animation), then plays Box2 once, then never uses either again.
    [ ] Every 30–50 s it moves to a bottom area that avoids the center, only at an animation switch, and never when sleepy or sleeping or on the sleepy-to-sleep switch.
    Guardian mode
    [ ] When Discord is first in front after startup, the cat perks up and asks in a bubble with Yes and Not now. The same prompt appears from the hotkey in any app.
    [ ] Yes shows a small green dot beneath the cat with no text, and the cat does not move. The cat keeps pet animations but does not sleep.
    [ ] Alt-tabbing away hides the dot and any alert bubble. Returning brings back the dot and the last alert.
    [ ] The bubble is centered over the head, the tail border matches the bubble border, the font is a readable pixel font, and the window grows only upward.
    [ ] Hotkeys do not collide with VS Code or browser shortcuts.
    AI features (proposed unless noted)
    [ ] A textbox beneath the cat sends a prompt to the AI and shows a calm reply in the bubble. (The textbox idea is the developer's own.)
    [ ] While watching, a risky message (for example a request for photos) produces a fitting mood and a calm suggestion to stop replying and tell a trusted adult.
    [ ] Unchanged screens cause no AI calls; call limits and rate-limit errors are handled in character.
    [ ] No screenshots or transcripts are saved; the API key is never in the renderer; the dot shows whenever the cat is looking.
    [ ] Contact flags are stored locally with minimal fields, can be viewed and deleted, expire, and are used to escalate repeat offenders.
    Overall
    [ ] A clean npm install and npm run dev start with no console errors, and the quit shortcut works.
    [ ] A demo-ready build and short README with a privacy note.
    Part B: Initial instruction prompt for the coding agent
    Copy everything in the box below into Kilo Code, and attach this brief.
    You are joining an existing project called Purrtect: a Windows desktop-pet app built with Electron, React and Vite (the electron-vite template, plain JavaScript). I have attached a project brief written from my earlier chat history with a different AI. The brief may be wrong or out of date about the real code, because I applied that AI's code by hand and some of it may never have been applied correctly.
    Before you change anything:
60. Read the whole brief, including the status labels CONFIRMED, DEFAULT, PROPOSED and OPEN.
61. Inspect the real project: package.json, src/main/index.js, src/preload/index.js, src/renderer/index.html (check its Content-Security-Policy), src/renderer/src/App.jsx, moods.js, the main CSS file, and every PNG in the sprites folder (read each image's pixel size to get its frame count).
62. Check whether @fontsource/pixelify-sans is installed. Run npm run dev and note every console error.
63. Compare the code with the brief and give me a status table: each feature marked Working, Implemented but untested, Partial, Missing, or Different from the brief, with file and line evidence. List any bugs or conflicts, including the risks in section 4.6 of the brief (global hotkey conflicts with VS Code and browsers, and the unresolved idle-and-dance-only report).
64. Do not edit any file until I have seen that report. Then ask me only the questions from Part C that block your next task.
    Rules once we start: never regress anything listed in section 8 of the brief; do not add features that are not in the brief, and do not refactor without asking; work on one task at a time; treat PROPOSED items as suggestions and ask before building them; keep API keys in the main process and never save screenshots or transcripts. When you change files, tell me exactly which ones changed, and if you show code in chat, show the entire file. Tell me whether each change needs a restart of npm run dev (main and preload changes do; renderer changes hot reload). I am comfortable with npm and VS Code but I am not an Electron expert, so explain briefly what changed, how to test it, and which constants I can tweak. I am on Windows.
    Part C: Questions that still need the developer's input
    Block the AI work
65. Which hackathon is this for, and what are its theme, rules, deadline, judging criteria and required technology?
66. Which AI provider and model will you use, who pays, and what are the limits of the “free model” you mentioned?
67. Are you comfortable sending screenshots of chats to a third-party AI API? What should the consent text say? Should it capture only the Discord window or the whole screen?
68. Which hotkeys do you want? Ctrl+Shift+P is the VS Code Command Palette, and Ctrl+Shift+Q quits Chrome and Firefox, and both are now global shortcuts.
69. Is the textbox under the cat still in the first release? If yes, where should it sit given the bubble and the dot strip, and what should replies look like?
70. Who is the audience (teens, adults, both) and which region? Should the Canadian resources Claude suggested (Cybertip.ca, NeedHelpNow.ca, Kids Help Phone) be used, after verification?
71. Is the proposed risk-to-mood mapping right (idle fine, surprised odd, displeased uncomfortable, angry not okay, sad comfort)?
72. Should the contact-flag memory be built, and when?
    Behavior to confirm
73. Is Discord the desktop app or in a browser?
74. Did “only change position to be non the bottom” mean “on the bottom”?
75. Should the throw and the box happen together (cat thrown inside the box, about 3 s in the box after landing), or something else?
76. Is “cry” the same as Sad.png?
77. Should consent persist across app restarts, or should the cat ask once per launch? Are the 30-minute cooldown, 1.2 s delay, 1 s pause delay and 10-minute alert lifetime acceptable?
78. Should the cat be allowed to wander while paused (it currently can) and while watching (it currently cannot)?
79. Should the perk-up use a dedicated ears-up sprite (which one) or keep idle at a faster speed? Is click-to-dismiss on alerts wanted?
80. Is the prompt delay (about 1.5 s) acceptable? Is the dot beneath the cat in the right place, and is the cat sitting 14px higher fine?
81. Is the Sleep frame mapping right (frame 0 breath in, frame 2 breath out), and is the yawn timing good?
82. Is 150 wide the final width, or should it match message size later?
    Project housekeeping
83. What is the official name: Purrtect or purrfect?
84. What are the author and license of the sprite pack 2Jul2025Update.png? Will the app be shared publicly?
85. Will you need a packaged installer or only a demo from npm run dev? Do you need multi-monitor support?
86. Is the “idle and dance only” bug gone, is the font package installed, and is the Ctrl+Shift+Q quit shortcut in your file? (The agent can partly find these out from the files.)
87. Which CSS file holds the styles, and what are Box1 and Box2's pixel sizes? (The agent can find these out from the files.)
