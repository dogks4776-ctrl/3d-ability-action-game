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
1. User checks STEP 3-4b in a browser (cd game && npm run dev; also ?orbit) and runs npm run build, then reports.
2. After the user's approval only: STEP 3-4c (touch: virtual stick, look drag, jump/dash buttons).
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
Phase: STEP 3-4b (PC mouse look) code written
Playable build: keyboard movement + mouse look on an empty stage (3-4b browser behavior NOT yet confirmed)
Stack: Vite + Vanilla JS in game/, Three.js 0.187.0, Rapier 0.21.0 (installed, unused so far)

STEP 3-3 (user-verified in a browser): camera rotation and grey boxes display; PC and phone widths display; npm run build succeeded.
STEP 3-4a: the user states it works normally (player, WASD/arrows, Shift dash, Space jump, R reset, follow camera).

STEP 3-4b changed files: core/Input.js, core/FollowCamera.js, main.js, style.css (small on-screen guide). Unchanged: Player.js, PlaceholderModel.js, Engine.js, Stage.js, package.json, package-lock.json.
Mouse look: click to lock the cursor, Esc releases; if the lock is unavailable, hold the left button and drag. Pitch limited to -0.3..1.35 rad. Movement is relative to the camera yaw. R also resets the view. ?orbit: no mouse look, no pointer lock, same as 3-3. Touch is not handled (3-4c).
Verified (AI, stubbed three, fake events): syntax; import/export resolution; 30 mouse-look checks; all 3-4a checks re-run.
NOT verified: npm run build / npm run dev (no node_modules in the AI environment), real pointer lock in browsers, mouse feel and sensitivity (constant `sensitivity` in FollowCamera), iPad/phone.
Known: game/src/counter.js and src/assets/* are unused Vite template leftovers (kept, not deleted). No camera collision, no collision with the landmark boxes.
Next task: user checks 3-4b in a browser and runs npm run build; 3-4c only after approval.
