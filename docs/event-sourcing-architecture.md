# UVbunny Event Sourcing Architecture

Last updated: 2026-04-19

## Scope

This doc describes how UVbunny models bunny happiness as an event-sourced system. It covers event shape, storage layout, reducer flow, the commands/audit layer, and how configuration changes propagate.

Out of scope for now:

- Cross-bunny audit UI (all visibility is per-bunny for this iteration)
- Snapshots / incremental projection updates
- Validating commands for event creation (clients append events directly)
- Reactors that emit new events in response to other events

## Guiding Principles

1. **Events are facts, named in the past tense.** `BunnyFed`, `BunniesPlayed`, `BunnyPetted`, `BunnyPooped`, `PoopCleaned`, `BunnyFellAsleep`, `BunnyCreated`, `ScoringConfigUpdated`. Immutable once written.
2. **Every bunny is its own aggregate.** Each bunny owns its event stream, its projection, and its command audit trail. No global event or command collections.
3. **Projections are derived, never mutated in place.** The reducer always folds the full event log; it does not increment prior projection values.
4. **Reducer is a pure function.** Same `(events, config)` input always produces the same projection output. Lives in `libs/domain`, runs inside a Cloud Function wrapper.
5. **Commands record work, not intent.** In this iteration, clients do not go through commands to _create_ events. Commands exist to record how the system _reacted_ to events — one row per dispatched unit of work, with status and result.

## Firestore Layout

```
bunnies/{bunnyId}/
  events/{eventId}             ← domain facts, append-only
  commands/{commandId}         ← dispatched work + status + result
  projection/current           ← derived read model (singleton doc)

system/
  config/current               ← live scoring config
  config/events/{eventId}      ← ScoringConfigUpdated, etc.
```

Config events live outside the bunny namespace because they are not facts about any one bunny. When a config change needs to affect bunnies, it fans out into per-bunny commands (see Config Changes below).

## Event Types

Past-tense, camelCase on the wire, PascalCase as TypeScript types.

| Type                   | Participants | Notes                                        |
| ---------------------- | ------------ | -------------------------------------------- |
| `BunnyFed`             | 1            | Carries `food: 'lettuce' \| 'carrot' \| ...` |
| `BunniesPlayed`        | 2            | Duplicated under both bunnies (see below)    |
| `BunnyPetted`          | 1            | User action                                  |
| `BunnyFellAsleep`      | 1            | Ambient                                      |
| `BunnyWokeUp`          | 1            | Ambient                                      |
| `BunnyPooped`          | 1            | Ambient                                      |
| `PoopCleaned`          | 1            | Associated with a specific bunny's poop      |
| `ScoringConfigUpdated` | 0 (system)   | Written under `system/config/events/*`       |

Bunny creation itself is not an event. The `bunnies/{bunnyId}` entity doc
records existence and `createdAt`; the event stream is only for things
that happen in the bunny's life and affect happiness. A newly-created
bunny with zero events projects to the zero state automatically.

Event shape:

```ts
{
  id: string,
  type: EventType,
  occurredAt: Timestamp,
  // type-specific payload fields
}
```

## Multi-Participant Events: `BunniesPlayed`

A play event is a fact about **both** bunnies' lives. It is written twice, once under each participant's subcollection, in a Firestore `writeBatch` for atomicity. Both copies share a `playId` correlation field.

```
bunnies/A/events/{eventIdA}: { type: 'BunniesPlayed', playId: 'p-123', partnerBunnyId: 'B', ... }
bunnies/B/events/{eventIdB}: { type: 'BunniesPlayed', playId: 'p-123', partnerBunnyId: 'A', ... }
```

Why duplicate:

- Each bunny's subcollection is a complete record of things that happened to it.
- Bunny A's reducer reads only `bunnies/A/events/*` — no `collectionGroup` queries needed.
- Pair-play doubling ("if A and B have played before, the event is worth double") is a projection concern, computed locally from A's own event stream by counting prior `BunniesPlayed` events with `partnerBunnyId === B`.

This is not a violation of single-source-of-truth. Each aggregate records its own history; a play event genuinely is an event in two lives.

## Projection

Stored at `bunnies/{bunnyId}/projection/current`. Written only by the reducer. Read directly by the UI via Firestore listener.

Shape (sketch):

```ts
{
  happiness: number,
  eventCount: number,
  lastAppliedEventId: string,
  updatedAt: Timestamp,
  // any derived breakdowns the UI needs (counts per event type, playmates, etc.)
}
```

`lastAppliedEventId` exists for idempotency short-circuits; it is not a checkpoint for incremental updates (we always full-fold).

## Reducer

Pure function:

```ts
project(events: Event[], config: ScoringConfig): Projection
```

Lives in `libs/domain`. No Firebase imports, no side effects. Unit-tested directly.

The Cloud Function wrapper:

1. Reads all events under `bunnies/{id}/events/*`.
2. Reads `system/config`.
3. Calls `project(events, config)`.
4. Writes the result to `bunnies/{id}/projection/current` inside a Firestore transaction.

Full fold on every run. Always safe, always idempotent. Acceptable at POC scale (tens–hundreds of events per bunny).

### Concurrency

If N events land simultaneously, N reducer invocations fire. The transaction on the projection doc serializes them. Each run re-reads the full event set (which only grows) and produces the same final projection. Worst case: redundant work. Never a wrong value, never a lost update.

## Commands and Audit

Commands represent _dispatched work_ — not domain commands in the strict CQRS sense. They exist to answer "what did the system do in response to this event, and what was the result?"

Schema:

```ts
bunnies/{bunnyId}/commands/{commandId}
{
  type: 'ComputeHappiness' | 'RebuildProjection' | ...,
  triggeredByEventIds: string[],
  status: 'pending' | 'running' | 'succeeded' | 'failed',
  input?: unknown,
  result?: unknown,
  error?: { message: string },
  attempts: number,
  createdAt: Timestamp,
  startedAt?: Timestamp,
  completedAt?: Timestamp,
}
```

Command ID is deterministic: `${triggeringEventId}:${commandType}`. Prevents duplicate commands if a trigger fires twice.

### Dispatch Registry

One explicit map from event type to commands, in `libs/domain`:

```ts
const dispatchRules: Record<EventType, CommandType[]> = {
  BunnyFed: ['ComputeHappiness'],
  BunniesPlayed: ['ComputeHappiness'],
  BunnyPetted: ['ComputeHappiness'],
  BunnyPooped: ['ComputeHappiness'],
  PoopCleaned: ['ComputeHappiness'],
  BunnyFellAsleep: ['ComputeHappiness'],
  BunnyWokeUp: ['ComputeHappiness'],
  // ScoringConfigUpdated handled via its own fan-out path
};
```

Adding a reaction is a one-line registry change plus the handler implementation.

## Flow: New Event

```
1. Client (UI or simulation) appends event to bunnies/A/events/*
     (play events: writeBatch, two docs under A and B)

2. Firestore trigger: Dispatcher (onDocumentCreated on bunnies/{id}/events/*)
     - Looks up dispatchRules[event.type]
     - Writes one bunnies/A/commands/{cmdId} per target command, status='pending'

3. Firestore trigger: Handler (onDocumentCreated on bunnies/{id}/commands/*)
     - Flips status to 'running', stamps startedAt
     - Executes the work:
         ComputeHappiness  → runs the reducer, writes projection
         RebuildProjection → same reducer, no special case
     - Writes status='succeeded'|'failed', result or error, completedAt

4. UI on bunny detail page subscribes to:
     bunnies/A/events/*          → event list
     bunnies/A/commands/*        → audit trail ("what happened to this bunny")
     bunnies/A/projection/current → current happiness
```

## Flow: Config Change

Config updates are not scoped to a bunny, so they enter through the system namespace and fan out per bunny.

```
1. User edits scoring on the config page
2. Callable `updateScoringConfig`:
     - Writes ScoringConfigUpdated to system/config/events/*
     - Updates system/config

3. Firestore trigger on system/config/events/* (Config Fan-out):
     - Lists all bunny IDs
     - For each bunny, writes bunnies/{id}/commands/{cmdId}:
         { type: 'RebuildProjection', triggeredByEventIds: [configEventId] }

4. Handler trigger on bunnies/{id}/commands/* runs per bunny:
     - Runs the same reducer
     - Each bunny gets its own audit row for the rebuild, referencing the same config event ID
```

Rebuild is not a special code path — it is the reducer doing what it always does, invoked because a new command was dispatched.

## Idempotency and Retries

- Deterministic command IDs (`${eventId}:${type}`) prevent duplicate commands from duplicate trigger deliveries.
- The reducer is a pure full-fold, so repeated runs produce the same projection.
- Handlers that fail leave `status='failed'` with an error. Retry policy: re-run by resetting status to `pending` (triggers handler again), or write a new command with a `:retry-N` suffix — pick one convention in implementation.

## Security Rules (Summary)

- `bunnies/*/events/*`: client create only (append-only); no update or delete.
- `bunnies/*/commands/*`: client read only; writes from Cloud Functions only.
- `bunnies/*/projection/*`: client read only; writes from Cloud Functions only.
- `system/config`: writes only via the `updateScoringConfig` callable.
- `system/config/events/*`: append-only via the same callable.

## Module Layout

```
apps/
  web/                       Angular UI; writes events, reads projections + commands
  functions/
    src/
      triggers/
        dispatch.ts          ← bunnies/{id}/events/* onCreate → dispatches commands
        handle.ts            ← bunnies/{id}/commands/* onCreate → runs the handler
        configFanOut.ts      ← system/config/events/* onCreate → per-bunny RebuildProjection
      handlers/
        computeHappiness.ts
        rebuildProjection.ts
      callables/
        updateScoringConfig.ts

libs/
  domain/                    pure TS: event types, project(), dispatchRules, no Firebase
  contracts/                 shared DTOs / wire types
```

## Deferred / Future

- **Snapshots**: add `bunnies/{id}/projection/snapshots/{seq}` if full-fold becomes expensive. Not needed yet.
- **Cross-bunny audit UI**: a system-level view over all commands. Requires `collectionGroup('commands')` and a composite index. Deferred; per-bunny visibility is enough for now.
- **Reactors emitting new events**: if a future rule like "3 unclean poops → emit `HabitatFouled`" appears, introduce a strict CQRS commands layer at that point (command validates → emits event). Today nothing needs it.
- **Validating commands for event creation**: clients append events directly under current security rules. If trust boundaries change, route event creation through callables.
