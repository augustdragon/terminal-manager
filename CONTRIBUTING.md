# Contributing

Thanks for your interest in Terminal Manager! Contributions are welcome.

## Getting Started

1. Fork and clone the repo
2. `npm install` from the root
3. `npm run dev` to start both server and client in dev mode

## Project Structure

| Package | Role |
|---------|------|
| `packages/shared` | TypeScript types and Zod schemas shared between server and client |
| `packages/server` | Express API — manages config, syncs to WT, launches terminals |
| `packages/client` | React dashboard — profile editor, group builder, settings |

## Development

- `npm run dev` — Start dev server with hot reload
- `npm run build` — Build all packages
- `npm test` — Run tests

## Pull Requests

- Keep changes focused — one fix or feature per PR
- Run `npm run build` and `npm test` before submitting
- Describe what changed and why in the PR description
