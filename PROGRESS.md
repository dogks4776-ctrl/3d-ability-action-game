# DEVELOPMENT PROGRESS

## Project Status
Current phase: STEP 3 (initial 3D scene and player)
Overall status: 3D stage done (user-verified); player + keyboard + follow camera code written (3-4a), browser behavior not yet confirmed.

## Completed
- [x] GitHub repository created; visibility Private.
- [x] README.md, PROJECT_MASTER.md, AI_RULES.md, HANDOFF.md created.
- [x] Vite (Vanilla JS) project in game/; Three.js 0.187.0 and Rapier 0.21.0 installed (per user; dev server startup confirmed by user).
- [x] STEP 3-3: initial 3D screen. User-verified in a browser (2026-11-16): camera rotation and grey boxes display, PC and phone widths display, `npm run build` succeeds.

## STEP 3-3: Initial 3D screen
- game/src/core/Engine.js: renderer, scene, camera, loop, resize, pixel-ratio cap.
- game/src/world/Stage.js: 1000 m ground (grid texture), HemisphereLight, DirectionalLight with shadows, fog, 14 placeholder boxes.
- game/src/main.js, style.css, index.html: full-screen layout.

## STEP 3-4a: Player, keyboard, follow camera (2026-11-16) - code written, NOT browser-verified
Implemented:
- game/src/player/Player.js: movement, jump, dash, bounds, state (config values in PLAYER_CONFIG).
- game/src/player/PlaceholderModel.js: red box with orange rim (swappable via player.setModel).
- game/src/core/Input.js: keyboard only. WASD/arrows, Shift = dash, Space = jump, R = reset (Ctrl/Cmd+R ignored).
- game/src/core/FollowCamera.js: third-person follow camera (yaw/pitch exposed for later look control).
- game/src/main.js: wiring. `?orbit` keeps the STEP 3-3 orbit camera.
- Engine.js, Stage.js, package.json, package-lock.json unchanged.

Verified (AI environment, stubbed `three`): syntax of all files; direction/speed (walk 6, dash 14 m/s), diagonal not faster, jump arc and landing, state changes, bounds at 480 m, reset, camera follow and snap, blur clears keys, ?orbit behavior.
NOT verified: real browser rendering and operation, how the player looks, key feel, performance, iPad/phone.

Not implemented (by design for 3-4a): mouse look (3-4b), touch controls and on-screen buttons (3-4c), collision with the landmark boxes, "R = Reset" on-screen label, trail ribbon, flight, abilities, enemies, combat, Rapier physics.

## Pending Tasks
- [ ] Confirm STEP 3-4a in a browser (user).
- [ ] STEP 3-4b: mouse camera look (after approval).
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
- Three.js is not installed in the AI environment, so browser rendering cannot be tested there.
- Mobile browser performance must be considered.
- All platform compatibility claims require actual testing.

## Current Next Action
User checks STEP 3-4a in a browser and approves before 3-4b.

## Progress Reporting Rules
Only mark tasks complete after implementation or setup has actually been verified.
Distinguish planned, implemented, and tested features.
Update this document after meaningful development milestones.
Keep this file concise to reduce AI context and token usage.
