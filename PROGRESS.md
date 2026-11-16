# DEVELOPMENT PROGRESS

## Project Status
Current phase: STEP 3 (initial 3D scene and player)
Overall status: 3D stage done (user-verified). Player, keyboard and follow camera (3-4a): the user states it works normally. Mouse look (3-4b): code written, browser behavior not yet confirmed.

## Completed
- [x] GitHub repository created; visibility Private.
- [x] README.md, PROJECT_MASTER.md, AI_RULES.md, HANDOFF.md created.
- [x] Vite (Vanilla JS) project in game/; Three.js 0.187.0 and Rapier 0.21.0 installed (per user; dev server startup confirmed by user).
- [x] STEP 3-3: initial 3D screen. User-verified in a browser (2026-11-16): camera rotation and grey boxes display, PC and phone widths display, `npm run build` succeeds.

## STEP 3-3: Initial 3D screen
- game/src/core/Engine.js: renderer, scene, camera, loop, resize, pixel-ratio cap.
- game/src/world/Stage.js: 1000 m ground (grid texture), HemisphereLight, DirectionalLight with shadows, fog, 14 placeholder boxes.
- game/src/main.js, style.css, index.html: full-screen layout.

## STEP 3-4b: Mouse look (2026-11-16) - code written, NOT browser-verified
Implemented:
- game/src/core/Input.js: mouse look. Click the screen to lock the cursor (pointer lock); Esc releases. If pointer lock is unavailable or refused, hold the left button and drag. Only mouse pointers (not touch) start it. A single mouse move is capped at 250 px to suppress browser spikes. `consumeLook()` returns the accumulated movement; `locked` tells the lock state. Enabled only when `mouseLook` is true.
- game/src/core/FollowCamera.js: `rotate(dx, dy)` (mouse right = look right, mouse down = look down; sensitivity 0.0022 rad/px), pitch limited to -0.3..1.35 rad, yaw kept within -pi..pi, `resetView()`.
- game/src/main.js: feeds mouse look to the camera; R now also resets the view; with `?orbit` the mouse look and pointer lock are off (same as 3-3).
- game/src/style.css: small on-screen guide (hidden while the cursor is locked and on touch devices).
- Movement stays camera-relative, so turning the view changes the W/A/S/D directions. Player.js, PlaceholderModel.js, Engine.js, Stage.js, package.json, package-lock.json unchanged.

Verified (AI environment, stubbed `three` and fake events): syntax; import/export resolution check; 30 mouse-look checks (lock request, look direction, pitch limits, camera not below ground, spike cap, yaw wrap incl. around pi, movement direction follows the view, release by Esc, drag fallback incl. refused/throwing lock requests, blur, R reset, Shift dash and Space jump still work, ?orbit ignores the mouse and is unchanged); all 3-4a checks re-run and pass.
NOT verified: `npm run build` / `npm run dev` (no node_modules in the AI environment), real pointer lock behavior in browsers, mouse feel and sensitivity, camera look in real rendering, iPad with a mouse.

Not implemented (by design for 3-4b): touch controls and on-screen stick/buttons (3-4c), mouse wheel zoom, camera collision with objects, collision with the landmark boxes, enemies, abilities, combat, destruction, Rapier physics.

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
- [ ] STEP 3-4c: touch controls for phone/iPad (after approval).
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
User checks STEP 3-4b (mouse look) in a browser, runs `npm run build`, and approves before 3-4c.

## Progress Reporting Rules
Only mark tasks complete after implementation or setup has actually been verified.
Distinguish planned, implemented, and tested features.
Update this document after meaningful development milestones.
Keep this file concise to reduce AI context and token usage.
