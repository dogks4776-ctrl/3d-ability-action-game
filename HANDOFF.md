# AI DEVELOPMENT HANDOFF

## Purpose
This file allows a new AI chat to resume development without rereading the entire previous conversation.

## Project Location
GitHub repository: 3d-ability-action-game
Main branch: main

## Current Status
The project is in the preparation phase.
No playable game implementation has started.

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
1. Finalize the 3D engine and physics library.
2. Establish a free browser-based development environment compatible with iPad.
3. Verify that the development environment can run a basic 3D scene.
4. Begin incremental game implementation.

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
Phase: STEP 3-3 (initial 3D screen) code written
Playable build: Not started (only an empty 3D stage)
Stack: Vite + Vanilla JS in game/, Three.js 0.187.0, Rapier 0.21.0 (installed, unused so far)
Modified files: game/index.html, game/src/main.js, game/src/style.css, new game/src/core/Engine.js, new game/src/world/Stage.js
Verified: syntax and stubbed logic test only. Browser rendering and device tests (PC/iPad/iPhone) are NOT done.
Known: game/src/counter.js and src/assets/* are unused Vite template leftovers (kept, not deleted).
Next task: user confirms the screen in a browser (cd game && npm run dev), then the next step.
