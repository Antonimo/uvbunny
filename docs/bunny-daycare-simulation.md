# Bunny Daycare Simulation

## Scope

This simulation is inspired by the original Tamagotchi loop, but the current version focuses mainly on interactions that may influence `happiness`.

The simulation app does not calculate happiness directly.

Its role is to generate domain events that are sent into the event-sourcing system.

The event-sourcing system is responsible for reacting to those events and producing happiness projections.

Other states such as `hunger` and `health` are intentionally deferred to later versions.

## Simulation Setup

- The play area contains many bunnies moving around randomly
- The area also contains interactive items, especially food
- The simulation should feel ambient and self-running, with the player influencing it through selective actions
- The simulation acts as an event producer for the wider system

## Bunny Interactions

- Bunnies can bump into food items and eat them
- Bunnies can bump into each other and play together
- Bunnies occasionally poop and leave poop in the area until it is cleaned
- Bunnies occasionally fall asleep and remain asleep for a short period
- Clicking a bunny performs a `pet` action

## Event Generation

The simulation should emit events based on what happens in the play area.

Examples:

- A bunny eats food
- Two bunnies play together
- A bunny is petted by the player
- A bunny falls asleep
- A bunny poops
- Poop is cleaned up

These events are inputs to the event-sourcing system, which applies business rules and calculates happiness projections elsewhere.

## Design Direction

The current goal is to build a lightweight interaction sandbox where everyday bunny behavior and player attention generate a steady stream of meaningful events.

Future versions may expand the model with:

- hunger
- health
- hygiene
- more item types
- richer bunny-to-bunny behaviors
