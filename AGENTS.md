# AGENTS.md

## Project purpose

This repository contains `radonc-bottleneck-sim`, a local simulation tool for radiation oncology workflow bottlenecks. It is a frontend-only React + TypeScript app with a deterministic discrete-event simulation engine and a `tldraw`-based workflow canvas.

Clinical assumptions in this repo are defaults for simulation only. Do not present them as universal standards or connect this project to clinical systems.

## Priorities for future agents

1. Keep simulation logic independent from rendering. The engine consumes a `WorkflowGraph` (stages + paths); the canvas is just one editor for it.
2. The canvas is the runtime source of truth for graph topology (`extractScenarioFromCanvas`); `src/model/defaultScenario.ts` holds default assumptions and the seeded graph. Avoid scattering magic values.
3. Prefer extending tests before expanding UI complexity.
4. Preserve deterministic seeded runs (routing draws come from the seeded RNG).
5. Avoid backend, EMR, DICOM, ARIA, or device integrations in this repo.

## Architecture

- `src/model`
  - Domain types (graph: `StageDefinition`, `PathDefinition`), default graph template, default scenario
- `src/simulation`
  - RNG, distributions, patient generation, per-stage scheduling, weighted graph routing engine, metrics, bottleneck scoring
- `src/analysis`
  - Little's Law, utilization, playback frame computation
- `src/nodes`, `src/ports`, `src/connection`, `src/components`
  - Custom tldraw editor: node shapes (start/stage/treatment), ports, connections with % open + complexity restrictions, toolbar, pickers
- `src/app`
  - React app shell, scenario panel, playback clock/controls, summary panels, tldraw container
- `src/tldraw`
  - Canvas seed/extract commands, playback token projection, patient token shape
- `src/tests`
  - Vitest coverage for engine, routing, and playback math

## Commands

- `npm install`
- `npm run dev`
- `npm run build`
- `npm test`
- `npm run lint`

## Implementation rules

- Use TypeScript strictly and keep domain types explicit.
- Add new configurable assumptions in `src/model` rather than hardcoding inside engine code.
- When adding new workflow behaviors, update both simulation tests and UI summaries.
- Keep the first-class metric outputs stable:
  - throughput
  - cycle times
  - overdue rates
  - queue length
  - wait times
  - utilization
  - bottleneck ranking
  - WIP
  - machine occupancy
- Prefer small pure helpers in `src/simulation` and `src/analysis`.

## Notes on legacy files

This repo started from a `tldraw` workflow starter kit. If old starter files remain in `src/`, treat them as legacy and remove or ignore them only when they interfere with the simulator build.
