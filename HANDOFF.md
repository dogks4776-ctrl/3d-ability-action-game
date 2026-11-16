# AI DEVELOPMENT HANDOFF

## Purpose
This file allows a new AI chat to resume development without rereading the entire previous conversation.

## Project Location
GitHub repository: 3d-ability-action-game
Main branch: main

## Current Status
Early development (STEP 3). A 3D stage exists and the player (red placeholder box) can move with the keyboard.
No abilities, enemies, combat, physics or touch/mouse controls yet.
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
1. User checks STEP 3-4a in a browser (cd game && npm run dev; also ?orbit) and reports.
2. After the user's approval only: STEP 3-4b (mouse camera look), then 3-4c (touch: virtual stick, look drag, jump/dash buttons).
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
Phase: STEP 3-4a (player + keyboard + follow camera) code written
Playable build: keyboard-only movement on an empty stage (browser behavior of 3-4a NOT yet confirmed)
Stack: Vite + Vanilla JS in game/, Three.js 0.187.0, Rapier 0.21.0 (installed, unused so far)

STEP 3-3 (user-verified in a browser): camera rotation and grey boxes display; PC and phone widths display; npm run build succeeded.

STEP 3-4a files: new core/Input.js, core/FollowCamera.js, player/Player.js, player/PlaceholderModel.js; changed main.js. Unchanged: Engine.js, Stage.js, package.json, package-lock.json.
Controls: WASD/arrows move, Shift dash, Space jump, R reset. ?orbit restores the 3-3 orbit camera. Camera yaw is fixed (no look control until 3-4b). No collision with landmark boxes (by plan).
Verified (AI, stubbed three): syntax; movement direction/speeds, jump arc, state changes, bounds, reset, follow camera, ?orbit behavior.
NOT verified: real browser rendering, key feel, how the red box looks, performance, iPad/phone behavior.
Known: game/src/counter.js and src/assets/* are unused Vite template leftovers (kept, not deleted). The "R = Reset" on-screen label from the plan is not added yet.
Next task: user confirms 3-4a in a browser and approves; then 3-4b only if approved.
