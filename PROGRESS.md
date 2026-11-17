# DEVELOPMENT PROGRESS

## Project Status
Current phase: STEP 3-5 (collision), stage 3-5a done; 3-5b..3-5e wait for approval
Overall status: 3D stage done (user-verified). Player, keyboard and follow camera (3-4a): the user states it works normally. Mouse look (3-4b) and touch controls (3-4c): code written; real-device behavior not yet confirmed.

## Completed
- [x] GitHub repository created; visibility Private.
- [x] README.md, PROJECT_MASTER.md, AI_RULES.md, HANDOFF.md created.
- [x] Vite (Vanilla JS) project in game/; Three.js 0.187.0 and Rapier 0.21.0 installed (per user; dev server startup confirmed by user).
- [x] STEP 3-3: initial 3D screen. User-verified in a browser (2026-11-16): camera rotation and grey boxes display, PC and phone widths display, `npm run build` succeeds.

## STEP 3-3: Initial 3D screen
- game/src/core/Engine.js: renderer, scene, camera, loop, resize, pixel-ratio cap.
- game/src/world/Stage.js: 1000 m ground (grid texture), HemisphereLight, DirectionalLight with shadows, fog, 14 placeholder boxes.
- game/src/main.js, style.css, index.html: full-screen layout.

## STEP 3-5a: Physics foundation (2026-11-17) - code written, NOT run with real Rapier
Implemented:
- game/src/core/Physics.js (new): Rapier World (gravity -28, same as Player), fixed 1/60 s step with accumulator (max 5 steps per frame, extra lag dropped). Rapier is loaded by dynamic import; `createPhysics()` returns null on failure so the game keeps running without physics. No Three.js dependency.
- game/src/main.js: after `engine.start()`, `createPhysics().then(...)` registers `physics.update(dt)`. The game starts without waiting. DEV: `window.game.physics`.
- Nothing uses physics yet: Player, Stage, camera, input are unchanged (movement is identical to 3-4c). Colliders come in 3-5b, player movement in 3-5c.
Verified (AI): syntax; 12 checks with a fake Rapier (fixed step at 60/30/144 fps, cap and drop, negative dt, dispose, load/init failure -> null). git shows only main.js and Physics.js changed.
NOT verified: `npm run build` / `dev`, real Rapier 0.21.0 (WASM load in Vite, startup time on phones), real browser.

## STEP 3-4c: Touch controls for iPad / phone (2026-11-16) - code written, NOT verified on real devices
Implemented:
- game/src/core/Input.js: touch input via Pointer Events (each finger tracked by pointerId, so multi-touch works).
  - Left half of the screen: move stick. It appears where the finger lands (kept inside the screen) and returns to the bottom-left when released. Tilt amount = speed (dead zone 12%; Player already scales speed by the input strength). Up = forward, relative to the camera.
  - Right half: swipe to look (finger px x 2.2 = mouse-px equivalent; same pitch/yaw limits as 3-4b; one move capped at 250 px). Works while the stick is held.
  - Bottom-right buttons: Jump (existing jump) and Dash (existing dash). Dash button is a toggle (tap on/off, turns off automatically when the stick is released). Set `DASH_BUTTON_MODE = 'hold'` at the top of Input.js to make it hold-to-dash.
  - Touch never requests pointer lock. Touch cancel, window blur and tab hide reset the sticks/buttons so nothing keeps moving.
  - Blocks unintended scroll/zoom/long-press menu (touch-action: none, touchmove/gesture/contextmenu prevented).
- game/src/style.css: touch UI. Sizes scale with the screen (stick 112-176 px, buttons 60-110 px). Margins use safe-area insets (notch / home bar). The mouse guide is hidden on touch devices.
- game/src/main.js: touch UI is enabled on touch devices (maxTouchPoints > 0 and pointer: coarse). `?touch` forces it on a PC (mouse can operate it, for testing). With `?orbit`, the stick and buttons still move the player but swiping does not change the orbit camera (same as 3-3).
- Player.js, PlaceholderModel.js, FollowCamera.js, Engine.js, Stage.js, package.json, package-lock.json unchanged. PC keyboard/mouse behavior unchanged.

Verified (AI environment):
- Real Chromium (touch emulation, CDP multi-touch) on Input.js + style.css: layout at 6 screen sizes (iPhone SE/14 landscape and portrait, iPad portrait/landscape, iPad Pro 12.9): controls stay 16 px or more from the edges, do not overlap each other, the page does not overflow or scroll. Stick/look/jump/dash used at the same time, stick follows the first finger only, a finger that starts on the right never becomes the stick, touch cancel stops movement, touch-action is none, no pointer lock requested by touch, a mouse click still requests it.
- Stubbed `three` with Player and camera (touch / ?orbit / PC modes): analog speed scaling, camera-relative movement, look limits, jump, dash toggle with auto-off, R reset, keyboard still works, ?orbit camera unchanged.
- Re-ran all 3-4a and 3-4b checks: pass. Syntax and import/export resolution check: OK.
NOT verified: `npm run build` / `npm run dev` (no node_modules here), real iPad/iPhone/Android devices (Safari-specific behavior, safe-area insets on notched devices, finger feel, size comfort, sensitivity), performance.

Not implemented (by design for 3-4c): ability buttons, enemies, combat, destruction, collision, camera zoom (pinch is blocked on purpose), left-handed layout, settings screen.

## STEP 3-4b: Mouse look (2026-11-16) - code written, NOT browser-verified
Implemented:
- game/src/core/Input.js: mouse look. Click the screen to lock the cursor (pointer lock); Esc releases. If pointer lock is unavailable or refused, hold the left button and drag. Only mouse pointers (not touch) start it. A single mouse move is capped at 250 px to suppress browser spikes. `consumeLook()` returns the accumulated movement; `locked` tells the lock state. Enabled only when `mouseLook` is true.
- game/src/core/FollowCamera.js: `rotate(dx, dy)` (mouse right = look right, mouse down = look down; sensitivity 0.0022 rad/px), pitch limited to -0.3..1.35 rad, yaw kept within -pi..pi, `resetView()`.
- game/src/main.js: feeds mouse look to the camera; R now also resets the view; with `?orbit` the mouse look and pointer lock are off (same as 3-3).
- game/src/style.css: small on-screen guide (hidden while the cursor is locked and on touch devices).
- Movement stays camera-relative, so turning the view changes the W/A/S/D directions. Player.js, PlaceholderModel.js, Engine.js, Stage.js, package.json, package-lock.json unchanged.

Verified (AI environment, stubbed `three` and fake events): syntax; import/export resolution check; 30 mouse-look checks (lock request, look direction, pitch limits, camera not below ground, spike cap, yaw wrap incl. around pi, movement direction follows the view, release by Esc, drag fallback incl. refused/throwing lock requests, blur, R reset, Shift dash and Space jump still work, ?orbit ignores the mouse and is unchanged); all 3-4a checks re-run and pass.
NOT verified: `npm run build` / `npm run dev` (no node_modules in the AI environment), real pointer lock behavior in browsers, mouse feel and sensitivity, camera look in real rendering, iPad with a mouse.

Not implemented (by design for 3-4b): touch controls and on-screen stick/buttons (added later in 3-4c), mouse wheel zoom, camera collision with objects, collision with the landmark boxes, enemies, abilities, combat, destruction, Rapier physics.

## STEP 3-4a: Player, keyboard, follow camera (2026-11-16)
Implemented:
- game/src/player/Player.js: movement, jump, dash, bounds, state (config values in PLAYER_CONFIG).
- game/src/player/PlaceholderModel.js: red box with orange rim (swappable via player.setModel).
- game/src/core/Input.js: keyboard only. WASD/arrows, Shift = dash, Space = jump, R = reset (Ctrl/Cmd+R ignored).
- game/src/core/FollowCamera.js: third-person follow camera (yaw/pitch exposed; look control added in 3-4b).
- game/src/main.js: wiring. `?orbit` keeps the STEP 3-3 orbit camera.
- Engine.js, Stage.js, package.json, package-lock.json unchanged.

Verified (AI environment, stubbed `three`): syntax of all files; direction/speed (walk 6, dash 14 m/s), diagonal not faster, jump arc and landing, state changes, bounds at 480 m, reset, camera follow and snap, blur clears keys, ?orbit behavior.
NOT verified by the AI: real browser rendering and operation, how the player looks, key feel, performance, iPad/phone. (The user states 3-4a works normally.)

Not implemented (by design for 3-4a): collision with the landmark boxes, trail ribbon, flight, abilities, enemies, combat, Rapier physics. The "R = Reset" label is replaced by the on-screen guide added in 3-4b.

## Pending Tasks
- [ ] Confirm STEP 3-4b in a browser (user): pointer lock, look feel, `npm run build`.
- [ ] Confirm STEP 3-4c on a real iPad and phone (user): stick/swipe/buttons feel, safe-area, no scroll/zoom, `npm run build`.
- [ ] Rapier physics and collision.
- [ ] Implement physics-based object manipulation.
- [ ] Develop supernatural abilities.
- [ ] Develop combat and enemy AI.
- [ ] Implement destruction and visual effects.
- [ ] Optimize for iPad, smartphones, and PC (quality tiers).

## Current Technical Decisions
- Primary development device: iPad. Source control: GitHub. Budget: free tools preferred.
- 3D engine: Three.js 0.187.0. Physics: Rapier 0.21.0 (installed, not used yet). Build: Vite, Vanilla JS, ES modules.
- Work branch: claude/step-3-3-initial-3d-screen; not merged into main.
- Player logic (Player.js) is independent of rendering and of Rapier; the model is swappable.

## Known Limitations
- Claude Free usage limits apply. ChatGPT Free usage limits apply.
- Three.js and Vite are not installed in the AI environment, so `npm run build`/`dev` and browser rendering cannot be run there; the user must run them.
- Mobile browser performance must be considered.
- All platform compatibility claims require actual testing.

## Current Next Action
User checks STEP 3-4b (PC) and 3-4c (iPad/phone; `?touch` on a PC for a quick look) in real browsers/devices, runs `npm run build`, and reports. Nothing beyond 3-4c is started.

## Progress Reporting Rules
Only mark tasks complete after implementation or setup has actually been verified.
Distinguish planned, implemented, and tested features.
Update this document after meaningful development milestones.
Keep this file concise to reduce AI context and token usage.
