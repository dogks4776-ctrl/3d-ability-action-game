# AI DEVELOPMENT HANDOFF

## Purpose
This file allows a new AI chat to resume development without rereading the entire previous conversation.

## Project Location
GitHub repository: 3d-ability-action-game
Main branch: main

## Current Status
Early development (STEP 3). A 3D stage exists; the player (red placeholder box) moves with the keyboard and the camera looks around with the mouse (PC).
No abilities, enemies, combat, physics or touch controls yet.
Work branch: claude/step-3-3-initial-3d-screen (not merged into main; do not merge unless the user asks).

## Documentation
- PROJECT_MASTER.md: Complete project vision and specifications.
- AI_RULES.md: Development, quality, and token-efficiency rules.
- PROGRESS.md: Current project progress and pending tasks.
- HANDOFF.md: This file.

## Current Environment
- Primary device: iPad.
- Main implementation AI: Claude Free.
- Planning AI: ChatGPT Free.
- Source control: GitHub.
- Target platforms: iPad, iPhone, smartphones, and PC.
- Budget: Free tools and services preferred.

## Important Instructions for a New Chat
1. Read AI_RULES.md first.
2. Read PROJECT_MASTER.md to understand the complete game vision.
3. Read PROGRESS.md to identify the actual development status.
4. Read this HANDOFF.md for the latest handoff information.
5. Do not assume that planned features have already been implemented.
6. Do not recreate existing work unnecessarily.
7. Continue from the next unfinished task in PROGRESS.md.
8. Preserve existing working code and architecture.
9. Keep token usage low by reading only relevant files.
10. Ask the user before making major changes to the agreed direction.

## Immediate Next Steps
1. User checks STEP 3-4b (PC) and 3-4c (iPad/phone; ?touch forces the touch UI on a PC; also ?orbit) and runs npm run build, then reports.
2. Only after the user's approval: the next step (not defined yet; abilities, enemies, collision and Rapier are all still unstarted).
3. Later: Rapier physics/collision, effects, abilities (see PROJECT_MASTER.md and the reference-video plan).

## Handoff Update Rules
At the end of each meaningful development session:
- Update PROGRESS.md.
- Update this HANDOFF.md.
- Record important technical decisions.
- Record modified files.
- Record verified tests and known issues.
- Identify the single next task.

Keep this document short and factual.

## Last Handoff Status
STEP 3-5a (physics foundation): game/src/core/Physics.js (new) + main.js (loads Rapier after start; failure -> no physics). Unused by gameplay yet. Verified with fake Rapier only; real Rapier/build NOT verified. Plan: 3-5b static colliders + ?debug, 3-5c player capsule/character controller, 3-5d tuning/camera, 3-5e destruction hooks. Each stage waits for user approval. Stage.js landmark-dimension handoff and ?debug are approved; package files need prior permission.

Phase: STEP 3-4c (touch controls for iPad/phone) code written
Playable build: keyboard + mouse look (PC) and touch stick/swipe/buttons (iPad/phone) on an empty stage (3-4b and 3-4c NOT yet confirmed on real browsers/devices)
Stack: Vite + Vanilla JS in game/, Three.js 0.187.0, Rapier 0.21.0 (installed, unused so far)

STEP 3-3 (user-verified in a browser): camera rotation and grey boxes display; PC and phone widths display; npm run build succeeded.
STEP 3-4a: the user states it works normally (player, WASD/arrows, Shift dash, Space jump, R reset, follow camera).

STEP 3-4c changed files: core/Input.js (touch), main.js (enables touch UI on touch devices; ?touch forces it), style.css (touch UI). Unchanged: FollowCamera.js, Player.js, PlaceholderModel.js, Engine.js, Stage.js, package.json, package-lock.json.
Touch: left half = move stick (appears where touched; tilt = speed), right half swipe = look (same limits as the mouse), bottom-right Jump and Dash buttons (Dash = toggle, auto-off when the stick is released; DASH_BUTTON_MODE in Input.js switches to hold). Multi-touch via pointerId. Touch never requests pointer lock. ?orbit: stick/buttons move the player, swipes do not move the camera.
Verified (AI): real Chromium touch emulation (layout at 6 sizes incl. iPad/iPhone, multi-touch, cancel, touch-action) and stubbed three wiring tests; 3-4a/3-4b checks re-run. NOT verified: npm run build/dev, real iPad/iPhone/Android, safe-area on notched devices, finger feel/sensitivity (TOUCH_LOOK_SCALE in Input.js).

STEP 3-4b changed files: core/Input.js, core/FollowCamera.js, main.js, style.css (small on-screen guide). Unchanged: Player.js, PlaceholderModel.js, Engine.js, Stage.js, package.json, package-lock.json.
Mouse look: click to lock the cursor, Esc releases; if the lock is unavailable, hold the left button and drag. Pitch limited to -0.3..1.35 rad. Movement is relative to the camera yaw. R also resets the view. ?orbit: no mouse look, no pointer lock, same as 3-3.
Verified (AI, stubbed three, fake events): syntax; import/export resolution; 30 mouse-look checks; all 3-4a checks re-run.
NOT verified: npm run build / npm run dev (no node_modules in the AI environment), real pointer lock in browsers, mouse feel and sensitivity (constant `sensitivity` in FollowCamera), iPad/phone.
Known: game/src/counter.js and src/assets/* are unused Vite template leftovers (kept, not deleted). No camera collision, no collision with the landmark boxes.
Next task: user checks 3-4b/3-4c on real browsers/devices and runs npm run build; nothing further is started without approval.
