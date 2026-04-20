# UVbunny

Nx-managed npm workspace. Modular monolith with shared domain code.

- `docs/` — requirements, research, event-sourcing architecture
- `apps/web/` — Angular frontend
- `apps/functions/` — Firebase Cloud Functions backend
- `libs/domain/` — pure TypeScript shared by web and functions (`@uvbunny/domain`)

## Prerequisites

- Node 22 (see `.nvmrc`)
- `nvm use` to match

## Install

```bash
npm install
```

Runs from the repo root and installs all workspaces.

## Develop

Three terminals:

```bash
npm run serve:web                # Angular dev server
npm run watch:functions          # esbuild --watch for functions
npm run emulators                # Firebase emulators
```

## Build

```bash
npm run build                    # builds all projects via nx
npm run build:web
npm run build:functions
```

## Deploy web app

Project aliases `staging` and `prod` are configured in `.firebaserc`.

```bash
# Staging
npm run build:web:staging
npx firebase deploy --only hosting --project staging

# Production
npm run build:web:prod
npx firebase deploy --only hosting --project prod
```

`--only hosting` skips functions, Firestore, and storage.

## Seed the emulator

```bash
npm run seed:config
npm run seed:bunnies
```

## Shared code

Import shared domain logic via the `@uvbunny/domain` path mapping:

```ts
import { BunnyEvent, project } from '@uvbunny/domain';
```

The lib is non-buildable — source lives at `libs/domain/src/` and is compiled into each consuming app's build (Angular via esbuild, functions via esbuild bundling). No separate compile step.
