# UVbunny Architecture Research

Research date: 2026-04-16

## Executive Recommendation

For this project, the cleanest modern setup is:

- Angular with standalone components
- Angular signals for local UI state
- Angular Router with lazy-loaded feature routes
- `@angular/fire` for Firebase integration
- Firestore as the event store
- Cloud Functions v2 for server-side command handling and projections where needed
- Firebase Hosting for the frontend
- Firebase Local Emulator Suite for local development
- Nx monorepo only if we intentionally want shared libraries and multiple deployable units from day one

My recommendation for UVbunny:

- Use Nx, but keep it small and disciplined
- Treat this as a modular monolith, not a microservices architecture
- Share TypeScript contracts and domain code between frontend and functions through internal libraries
- Start with Angular Material or CDK, not Bootstrap and Material together

## Why Not Call This Microservices

Cloud Functions does not automatically mean microservices.

For this project, the better framing is:

- One product
- One repo
- One Firestore database
- One frontend
- One serverless backend composed of a few functions
- Clear internal module boundaries

That is a modular monolith with serverless functions, which is a better fit for a POC and for learning event sourcing.

If the app later grows, you can split functions by codebase or domain boundary. Firebase explicitly supports organizing large function sets with multiple codebases in `firebase.json`.

## Should We Use Nx

### Recommendation

Yes, with a narrow purpose:

- shared libraries
- clear project boundaries
- consistent commands
- easier growth into app + functions + shared domain packages

### Why Nx fits this project

Nx is a good match when you want:

- one repo with frontend, backend, and shared code
- atomic changes across app and functions
- shared types, validators, and domain logic
- project graph and boundary enforcement
- task orchestration and caching

This is exactly the shape of an Angular + Firebase app with shared event contracts.

### Why not overdo it

Do not use Nx because you think you need enterprise architecture. Use it because it gives a clean workspace for:

- Angular app
- Cloud Functions package
- shared domain libraries
- optional UI library

### Practical decision

Use Nx if we plan to have:

- `apps/web`
- `apps/functions`
- `libs/domain`
- `libs/firebase-types`
- `libs/ui`

Skip Nx only if you want the absolute smallest possible starter and are fine with a plain Angular workspace plus a separate `functions/` folder. That is simpler initially, but weaker for shared code.

## Angular Version Recommendation

Use Angular 20, not the latest Angular 21 line, at least initially.

Reason:

- Angular itself has newer releases available
- the current AngularFire release explicitly peers on Angular v20

That makes Angular 20 the safer compatibility choice for a Firebase-focused Angular app today.

## Angular Architecture Recommendations

### Use standalone components

For new Angular development, the Angular team recommends standalone components.

That means:

- no feature NgModules by default
- route-first composition
- simpler dependency wiring

### Use feature-based folders

Use folders by feature, not by artifact type.

Good:

- `bunnies`
- `bunny-details`
- `config`

Avoid:

- `components`
- `services`
- `models`

### Use signals for local state

Use Angular signals for:

- page state
- derived view state
- filters and form-adjacent reactive state

Do not introduce NgRx unless complexity actually demands it.

For UVbunny, NgRx is probably unnecessary at the start because:

- Firebase already gives you reactive data streams
- event sourcing complexity is in the domain model, not in client-side global state

### Use lazy-loaded routes

Use route-level lazy loading for:

- main dashboard
- bunny details
- configuration

This keeps startup smaller and matches current Angular direction.

## Firebase Architecture Recommendations

### Firestore role

Use Firestore as:

- source of domain events
- storage for bunny aggregates or projections
- storage for configuration history

Suggested collections:

- `bunnies`
- `bunnyEvents`
- `configEvents`
- `projections`

For a cleaner event-sourcing model, another valid option is:

- `bunnies/{bunnyId}/events/{eventId}`
- `system/config-events/{eventId}`

### Cloud Functions role

Use Cloud Functions for:

- validated command handling
- projection updates
- derived calculations that should not trust the client
- retroactive rebuild logic if configuration changes

Prefer callable or HTTPS functions for user-triggered commands that require trusted logic.

Examples:

- `createBunny`
- `recordEatingEvent`
- `recordPlayEvent`
- `updateScoringConfig`
- `rebuildBunnyProjection`

### Avoid overloading triggers

Do not put all business logic into Firestore triggers. Use triggers selectively.

Better split:

- client calls a function for commands
- function validates and writes events
- trigger or explicit projector updates read models if needed

This gives clearer flow and is easier to reason about than client-writing arbitrary event documents directly.

### Emulator-first workflow

Use the Firebase Local Emulator Suite from the start:

- Firestore emulator
- Functions emulator
- Hosting emulator

Add Auth emulator later if login is introduced.

## Recommended Project Structure

If we use Nx, I recommend:

```text
uvbunny/
  apps/
    web/
      src/
        app/
          core/
          shell/
          features/
            dashboard/
            bunny-details/
            configuration/
          shared/
    functions/
      src/
        index.ts
        commands/
        projectors/
        triggers/
        shared/
  libs/
    domain/
      src/
        bunny/
        config/
        events/
        projections/
    contracts/
      src/
        commands/
        dto/
    data-access/
      src/
        firebase/
        repositories/
    ui/
      src/
        lib/
  docs/
```

### Responsibility split

- `apps/web`: Angular UI only
- `apps/functions`: Firebase Functions entry points and server workflows
- `libs/domain`: pure TypeScript domain rules with no Angular and ideally no Firebase SDK
- `libs/contracts`: shared DTOs, command payloads, event payloads
- `libs/data-access`: Firebase-specific repository adapters for the app
- `libs/ui`: reusable presentational components if reuse actually appears

## Recommended Build and Local Dev Flow

### Frontend

Use Angular CLI or Nx wrapping Angular CLI for:

- `serve`
- `build`
- `test`

Angular now uses the modern application build system and new projects use Vitest by default for testing.

### Functions

Use TypeScript in Cloud Functions with build output to `lib/`, as Firebase documents.

For local watch:

- run TypeScript build in watch mode for functions
- run Firebase emulators
- run Angular dev server

### Clean developer flow

Recommended command model:

- `web:serve`
- `functions:build --watch`
- `emulators:start`
- `test`
- `lint`

If using Nx, expose these as project targets so the repo has one consistent command surface.

## UI Library Recommendation

Pick one primary UI direction.

### Best default for this project

Choose Angular Material plus CDK.

Reasons:

- first-party Angular ecosystem fit
- very widely used
- accessible base components
- good overlays, dialogs, lists, menus, forms
- CDK is useful even when not using many Material components

### When Bootstrap makes sense

Use Bootstrap only if you specifically want:

- utility-first layout speed
- classic Bootstrap visual style
- lower dependence on Material design patterns

If you want Bootstrap widgets with Angular integration, `@ng-bootstrap/ng-bootstrap` is the cleaner Angular-native choice.

### What not to do

Do not mix Bootstrap and Material broadly across the app. Pick one main component system and use the other sparingly, if at all.

## Angular Packages Worth Considering

### Strong defaults

- `@angular/router`
- `@angular/forms`
- `rxjs`
- `@angular/fire`
- `firebase`
- `@angular/material`
- `@angular/cdk`

### Add only if needed

- `@ngx-translate/core` if runtime language switching is needed
- `@ng-bootstrap/ng-bootstrap` if choosing Bootstrap instead of Material
- `zod` if you want runtime validation for shared command payloads

### Usually not needed at the start

- `@ngrx/store`
- `@ngrx/effects`
- `@tanstack/angular-query-experimental`

Reason:

- NgRx is powerful, but usually overkill for a Firebase-backed POC
- Angular Query is still explicitly experimental
- Firebase real-time streams already solve part of the async data problem

## Firebase Packages Worth Using

### Core

- `firebase`
- `@angular/fire`
- `firebase-admin`
- `firebase-functions`
- `firebase-tools`

### Optional later

- `@firebase/rules-unit-testing` for security rules tests

## Firestore and Functions Best Practices Relevant Here

### Firestore

- avoid sequential document IDs
- be careful with hotspotting on narrow key ranges
- disable unnecessary indexes to reduce write fanout
- use transactions only where contention-sensitive consistency is needed

### Functions

- use TypeScript
- keep functions idempotent
- avoid unnecessary dependencies to reduce cold start cost
- organize larger function sets into multiple modules or codebases when needed

## Concrete Recommendation For UVbunny

If I were setting this up now, I would choose:

- Nx workspace
- Angular 20
- standalone components
- signals
- Angular Router lazy routes
- Angular Material + CDK
- `@angular/fire`
- Firestore event store
- Cloud Functions v2 for commands and projections
- Emulator Suite in daily development
- Vitest for frontend unit tests
- shared pure TypeScript libraries for domain and contracts

## Suggested First Implementation Shape

1. `apps/web`
2. `apps/functions`
3. `libs/domain`
4. `libs/contracts`
5. `libs/data-access`
6. Firebase emulator config
7. minimal event model for bunny creation, eating, playing, and config updates

## Sources

- Angular style guide: https://angular.dev/style-guide
- Angular standalone guidance: https://v18.angular.dev/guide/components/importing/
- Angular signals: https://angular.dev/guide/signals/
- Angular routing: https://angular.dev/guide/routing
- Angular testing with Vitest: https://angular.dev/guide/testing
- Angular workspace configuration: https://angular.dev/reference/configs/workspace-config
- Angular build system: https://angular.dev/tools/cli/build
- Angular releases: https://github.com/angular/angular/releases
- AngularFire repository: https://github.com/angular/angularfire
- AngularFire releases: https://github.com/angular/angularfire/releases
- Nx monorepo guidance: https://canary.nx.dev/docs/concepts/decisions/why-monorepos
- Nx and Angular: https://nx.dev/docs/technologies/angular/guides/nx-and-angular
- Nx Angular plugin: https://nx.dev/docs/technologies/angular/introduction
- Firebase Local Emulator Suite: https://firebase.google.com/docs/emulator-suite
- Firebase emulator install/config: https://firebase.google.com/docs/emulator-suite/install_and_configure
- Cloud Functions TypeScript: https://firebase.google.com/docs/functions/typescript
- Cloud Functions local emulator: https://firebase.google.com/docs/functions/local-emulator
- Cloud Functions callable functions: https://firebase.google.com/docs/functions/callable
- Cloud Functions tips: https://firebase.google.com/docs/functions/tips
- Organize multiple functions: https://firebase.google.com/docs/functions/organize-functions
- Firestore best practices: https://firebase.google.com/docs/firestore/best-practices
- Firestore transactions: https://firebase.google.com/docs/firestore/manage-data/transactions
- Angular Material package: https://www.npmjs.com/package/@angular/material
- Angular CDK package: https://www.npmjs.com/package/@angular/cdk
- NG Bootstrap package: https://npm.io/package/@ng-bootstrap/ng-bootstrap
- ngx-translate package: https://www.npmjs.com/package/@ngx-translate/core
- Angular Query package: https://npm.io/package/@tanstack/angular-query-experimental
