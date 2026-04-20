# UVbunny Project Details

## Overview

UVbunny is a small proof-of-concept web application for learning and experimentation with:

- Firebase
- Angular
- AngularFire
- Firestore
- Cloud Functions
- Firebase Hosting
- Event sourcing
- UI styling with Bootstrap and/or Angular Material

The application helps users manage their bunnies and monitor each bunny's wellbeing through happiness-related events.

## Goal

The main goal of the project is to explore event sourcing in a practical application while also getting familiar with Firebase services, Angular integration, and deployment workflows.

## Core Concept

The app tracks bunnies and the events that affect their happiness. Instead of only storing the latest happiness score, the system should be designed around events so that happiness can be recalculated from history. This enables retroactive updates when scoring rules change.

## Main Features

### 1. Main Page

The main page should allow the user to:

- View all bunnies
- View the happiness of each bunny
- View the overall average happiness across all bunnies
- Add a new bunny
- Navigate to a bunny details page by clicking a bunny

### 2. Bunny Details Page

The bunny details page should allow the user to:

- View events related to a bunny
- Add new events that affect happiness

Supported event types:

- Eating
  - Lettuce increases happiness by 1 point
  - Carrot increases happiness by 3 points
- Playing
  - Playing with another bunny gives 2 points
  - If the same pair has played together before, the event is worth double points

### 3. Configuration Page

The configuration page should allow the user to:

- Adjust the point values for bunny activities
- Apply those changes retroactively

Retroactive recalculation is a key reason for modeling the system with event sourcing.

## Suggested Technical Stack

### Frontend

- Angular
- AngularFire
- Bootstrap and/or Angular Material

### Backend and Infrastructure

- Firebase Firestore
- Firebase Cloud Functions
- Firebase Hosting

## Event Sourcing Direction

Happiness is modelled as a per-bunny stream of past-tense domain events
(`BunnyFed`, `BunniesPlayed`, `BunnyPetted`, `ScoringConfigUpdated`, etc.).
Each bunny is its own aggregate — events, commands, and projections all
live under `bunnies/{bunnyId}/`. Projections are derived by a pure reducer,
never mutated in place. A commands collection records how the system
reacted to each event, for per-bunny audit visibility.

See [event-sourcing-architecture.md](./event-sourcing-architecture.md) for
the full design: Firestore layout, reducer flow, dispatch registry, and
how config changes fan out per bunny.

## Learning Objectives

This project is intended to help explore:

- Event-sourced domain modeling
- Firestore data modeling
- Angular + Firebase integration with AngularFire
- Firebase deployment flows
- Cloud Functions usage where server-side logic is helpful
- Basic UI composition with Bootstrap or Angular Material

## Initial Notes

- This is a fun pet project and a proof of concept, not a production system
- Simplicity is preferred over heavy architecture
- The design should stay flexible enough to support retroactive recalculation of happiness
- Firebase services should be used as the primary backend platform

## Possible Next Steps

1. Define the domain model and event types in more detail
2. Decide on Firestore collections/documents structure
3. Scaffold the Angular app
4. Add Firebase configuration and AngularFire integration
5. Implement the bunny list, bunny details, and configuration pages
6. Add happiness projection logic based on stored events
