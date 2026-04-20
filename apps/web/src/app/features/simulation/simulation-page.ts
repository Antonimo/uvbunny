import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import type { BunnyEventPayload } from '@uvbunny/domain';
import { ConfigurationStore } from '../configuration/configuration-store';
import { BunnyEventStore } from '../bunnies/bunny-event-store';
import { BunnyStore, type BunnyRecord } from '../bunnies/bunny-store';

type BunnyMode = 'walking' | 'playing' | 'eating' | 'sleeping';

interface FloatingText {
  id: number;
  text: string;
  dx: number;
  startedAt: number;
}

interface SimBunny {
  id: string;
  name: string;
  photoUrl: string | null;
  x: number;
  y: number;
  angle: number;
  mode: BunnyMode;
  modeEndsAt: number;
  partnerId: string | null;
  playCx: number;
  playCy: number;
  playRadius: number;
  playPhase: number;
  playRecorded: boolean;
  playCooldownWith: Map<string, number>;
  nextPoopAt: number;
  nextSleepAt: number;
  floats: FloatingText[];
  nextZAt: number;
}

interface FoodItem {
  id: string;
  foodKey: string;
  visual: string;
  x: number;
  y: number;
}

interface PoopItem {
  id: string;
  bunnyId: string;
  x: number;
  y: number;
}

interface FoodOption {
  key: string;
  label: string;
  visual: string;
}

const BUNNY_RADIUS = 26;
const FOOD_RADIUS = 18;
const WALK_SPEED = 55; // px/s
const PLAY_DURATION_MS = 6000;
const EAT_DURATION_MS = 3000;
const SLEEP_DURATION_MS_MIN = 3000;
const SLEEP_DURATION_MS_MAX = 7000;
const PLAY_COOLDOWN_MS = 8000;
const PLAY_ORBIT_SPEED = 2.4; // radians/s
const POOP_INTERVAL_MIN_MS = 15000;
const POOP_INTERVAL_MAX_MS = 45000;
const SLEEP_INTERVAL_MIN_MS = 20000;
const SLEEP_INTERVAL_MAX_MS = 60000;
const Z_INTERVAL_MS = 700;
const FLOAT_DURATION_MS = 1200;

let floatIdCounter = 0;
let itemIdCounter = 0;

@Component({
  selector: 'app-simulation-page',
  imports: [MatButtonModule, MatIconModule],
  template: `
    <section class="uv-page sim-page">
      <section class="uv-page-header">
        <p class="uv-eyebrow">Simulation</p>
        <h1>Bunny Daycare</h1>
        <p class="uv-lede">
          Watch your bunnies roam, play, and nap. Click a bunny to pet, drop food with the feed
          buttons, and clean up poop by clicking it.
        </p>
      </section>

      <div class="sim-controls">
        <div class="sim-controls-left">
          <button
            mat-flat-button
            type="button"
            [color]="running() ? 'warn' : 'primary'"
            (click)="toggleRun()"
            [disabled]="bunnies().length === 0"
          >
            <mat-icon>{{ running() ? 'stop' : 'play_arrow' }}</mat-icon>
            {{ running() ? 'Stop simulation' : 'Start simulation' }}
          </button>
          <button mat-stroked-button type="button" (click)="reset()">
            <mat-icon>refresh</mat-icon>
            Reset
          </button>
        </div>

        <div class="sim-controls-right">
          @if (foodOptions().length === 0) {
            <span class="uv-muted">No foods configured</span>
          }
          @for (food of foodOptions(); track food.key) {
            <button
              mat-stroked-button
              type="button"
              class="feed-button"
              [class.is-active]="activeFood() === food.key"
              (click)="selectFood(food.key)"
            >
              <span class="feed-visual">{{ food.visual }}</span>
              <span class="feed-label">{{ food.label }}</span>
            </button>
          }
        </div>
      </div>

      <div
        class="sim-arena"
        #arena
        [class.is-feeding]="activeFood() !== null"
        (click)="onArenaClick($event)"
      >
        @for (poop of poops(); track poop.id) {
          <div
            class="sim-poop"
            [style.transform]="translate(poop.x, poop.y)"
            (click)="onPoopClick($event, poop)"
            title="Clean up poop"
          >
            💩
          </div>
        }

        @for (food of foods(); track food.id) {
          <div class="sim-food" [style.transform]="translate(food.x, food.y)">
            {{ food.visual }}
          </div>
        }

        @for (bunny of bunnies(); track bunny.id) {
          <div
            class="sim-bunny"
            [class.is-playing]="bunny.mode === 'playing'"
            [class.is-eating]="bunny.mode === 'eating'"
            [class.is-sleeping]="bunny.mode === 'sleeping'"
            [style.transform]="translate(bunny.x, bunny.y)"
            (click)="onBunnyClick($event, bunny)"
            title="Pet {{ bunny.name }}"
          >
            <img
              class="sim-bunny-img"
              [src]="bunny.photoUrl || placeholder"
              [alt]="bunny.name"
              draggable="false"
            />
            <span class="sim-bunny-name">{{ bunny.name }}</span>
            @for (float of bunny.floats; track float.id) {
              <span class="sim-float" [style.--dx]="float.dx + 'px'">{{ float.text }}</span>
            }
          </div>
        }

        @if (bunnies().length === 0) {
          <div class="sim-empty">
            <p>No bunnies yet. Add some from the dashboard to start the simulation.</p>
          </div>
        }
      </div>
    </section>
  `,
  styles: [
    `
      .sim-page {
        display: grid;
        gap: var(--uv-space-4);
      }

      .sim-controls {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: var(--uv-space-3);
        padding: var(--uv-space-3);
        background: rgba(255, 255, 255, 0.72);
        border: 1px solid var(--uv-color-line);
        border-radius: var(--uv-radius-md);
      }

      .sim-controls-left,
      .sim-controls-right {
        display: flex;
        gap: var(--uv-space-2);
        flex-wrap: wrap;
        align-items: center;
      }

      .feed-button {
        display: inline-flex;
        gap: 0.4rem;
        align-items: center;
      }

      .feed-button.is-active {
        background: rgba(20, 99, 255, 0.14);
        color: var(--uv-color-accent-strong, #1463ff);
        border-color: var(--uv-color-accent-strong, #1463ff);
      }

      .feed-visual {
        font-size: 1.2rem;
      }

      .sim-arena {
        position: relative;
        width: 100%;
        height: 560px;
        border: 1px solid var(--uv-color-line);
        border-radius: var(--uv-radius-md);
        background:
          radial-gradient(circle at 20% 20%, rgba(120, 200, 120, 0.18), transparent 50%),
          radial-gradient(circle at 80% 80%, rgba(120, 180, 255, 0.15), transparent 55%),
          linear-gradient(180deg, #f6fbe9, #e8f5d8);
        overflow: hidden;
        user-select: none;
        cursor: default;
      }

      .sim-arena.is-feeding {
        cursor: crosshair;
      }

      .sim-empty {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        color: var(--uv-color-muted);
      }

      .sim-bunny {
        position: absolute;
        top: 0;
        left: 0;
        width: 52px;
        height: 52px;
        margin-left: -26px;
        margin-top: -26px;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.85);
        border: 2px solid rgba(20, 99, 255, 0.25);
        box-shadow: 0 4px 10px rgba(15, 23, 42, 0.12);
        cursor: pointer;
        display: grid;
        place-items: center;
        overflow: visible;
        transition: border-color 0.2s ease;
      }

      .sim-bunny.is-playing {
        border-color: #ff66aa;
      }

      .sim-bunny.is-eating {
        border-color: #f59e0b;
      }

      .sim-bunny.is-sleeping {
        border-color: #7c3aed;
        filter: grayscale(0.3);
      }

      .sim-bunny-img {
        width: 80%;
        height: 80%;
        object-fit: contain;
        border-radius: 50%;
        pointer-events: none;
      }

      .sim-bunny-name {
        position: absolute;
        bottom: -18px;
        left: 50%;
        transform: translateX(-50%);
        font-size: 0.72rem;
        font-weight: 600;
        color: var(--uv-color-ink);
        background: rgba(255, 255, 255, 0.8);
        padding: 1px 6px;
        border-radius: 8px;
        white-space: nowrap;
        pointer-events: none;
      }

      .sim-float {
        position: absolute;
        top: -4px;
        left: 50%;
        transform: translateX(-50%);
        font-weight: 700;
        font-size: 0.9rem;
        color: #ff4d8d;
        pointer-events: none;
        animation: sim-float ${FLOAT_DURATION_MS}ms ease-out forwards;
        --dx: 0;
      }

      @keyframes sim-float {
        0% {
          transform: translate(calc(-50% + 0px), 0);
          opacity: 1;
        }
        100% {
          transform: translate(calc(-50% + var(--dx, 0px)), -42px);
          opacity: 0;
        }
      }

      .sim-food {
        position: absolute;
        top: 0;
        left: 0;
        width: 36px;
        height: 36px;
        margin-left: -18px;
        margin-top: -18px;
        display: grid;
        place-items: center;
        font-size: 1.4rem;
        pointer-events: none;
        filter: drop-shadow(0 2px 4px rgba(15, 23, 42, 0.2));
      }

      .sim-poop {
        position: absolute;
        top: 0;
        left: 0;
        width: 32px;
        height: 32px;
        margin-left: -16px;
        margin-top: -16px;
        display: grid;
        place-items: center;
        font-size: 1.3rem;
        cursor: pointer;
        transition: transform 0.15s ease;
      }

      .sim-poop:hover {
        filter: drop-shadow(0 2px 4px rgba(15, 23, 42, 0.25));
      }

      .uv-muted {
        color: var(--uv-color-muted);
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SimulationPage implements AfterViewInit, OnDestroy {
  private readonly bunnyStore = inject(BunnyStore);
  private readonly eventStore = inject(BunnyEventStore);
  private readonly configStore = inject(ConfigurationStore);

  private readonly arenaRef = viewChild.required<ElementRef<HTMLDivElement>>('arena');
  private rafHandle = 0;
  private lastFrameTime = 0;
  private arenaWidth = 800;
  private arenaHeight = 560;
  private resizeObserver: ResizeObserver | null = null;

  protected readonly placeholder = '/img/bunny-placeholder.png';
  protected readonly running = signal(false);
  protected readonly bunnies = signal<SimBunny[]>([]);
  protected readonly foods = signal<FoodItem[]>([]);
  protected readonly poops = signal<PoopItem[]>([]);
  protected readonly activeFood = signal<string | null>(null);

  protected readonly foodOptions = computed<FoodOption[]>(() => {
    const state = this.configStore.state();
    if (state.status !== 'loaded') return [];
    return Object.entries(state.config.BunnyFed.foods).map(([key, food]) => ({
      key,
      label: food.label,
      visual: food.visual || '🥕',
    }));
  });

  private lastSeededSignature = '';

  constructor() {
    effect(() => {
      const records = this.bunnyStore.bunnies();
      const signature = idSignature(records);
      if (signature === this.lastSeededSignature) return;
      if (this.running()) return;
      if (!this.viewReady) return;
      this.seedFromStore(records);
      this.lastSeededSignature = signature;
    });
  }

  private viewReady = false;

  ngAfterViewInit(): void {
    const el = this.arenaRef().nativeElement;
    this.measureArena();
    this.resizeObserver = new ResizeObserver(() => this.measureArena());
    this.resizeObserver.observe(el);
    this.viewReady = true;
    const records = this.bunnyStore.bunnies();
    this.seedFromStore(records);
    this.lastSeededSignature = idSignature(records);
  }

  ngOnDestroy(): void {
    this.stopLoop();
    this.resizeObserver?.disconnect();
  }

  protected toggleRun(): void {
    if (this.running()) {
      this.running.set(false);
      this.stopLoop();
    } else {
      this.running.set(true);
      this.lastFrameTime = performance.now();
      this.loop();
    }
  }

  protected reset(): void {
    this.stopLoop();
    this.running.set(false);
    this.foods.set([]);
    this.poops.set([]);
    this.activeFood.set(null);
    this.seedFromStore(this.bunnyStore.bunnies());
  }

  protected selectFood(key: string): void {
    this.activeFood.update((current) => (current === key ? null : key));
  }

  protected translate(x: number, y: number): string {
    return `translate3d(${x}px, ${y}px, 0)`;
  }

  protected onArenaClick(event: MouseEvent): void {
    const foodKey = this.activeFood();
    if (!foodKey) return;
    const option = this.foodOptions().find((f) => f.key === foodKey);
    if (!option) return;
    const rect = this.arenaRef().nativeElement.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    this.foods.update((list) => [
      ...list,
      { id: `f-${++itemIdCounter}`, foodKey: option.key, visual: option.visual, x, y },
    ]);
  }

  protected onBunnyClick(event: MouseEvent, bunny: SimBunny): void {
    event.stopPropagation();
    this.spawnFloat(bunny.id, 'pet');
    void this.recordEvent(bunny.id, { type: 'BunnyPetted' });
  }

  protected onPoopClick(event: MouseEvent, poop: PoopItem): void {
    event.stopPropagation();
    this.poops.update((list) => list.filter((p) => p.id !== poop.id));
    // Find nearest bunny — clean up is credited to that bunny
    const nearest = this.nearestBunnyId(poop.x, poop.y);
    const targetId = nearest ?? poop.bunnyId;
    void this.recordEvent(targetId, { type: 'PoopCleaned' });
  }

  private nearestBunnyId(x: number, y: number): string | null {
    let best: string | null = null;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const b of this.bunnies()) {
      const dx = b.x - x;
      const dy = b.y - y;
      const d = dx * dx + dy * dy;
      if (d < bestDist) {
        bestDist = d;
        best = b.id;
      }
    }
    return best;
  }

  private measureArena(): void {
    const el = this.arenaRef().nativeElement;
    const rect = el.getBoundingClientRect();
    this.arenaWidth = rect.width;
    this.arenaHeight = rect.height;
  }

  private seedFromStore(records: BunnyRecord[]): void {
    const now = performance.now();
    const w = this.arenaWidth;
    const h = this.arenaHeight;
    const seeded: SimBunny[] = records.map((r) => ({
      id: r.id,
      name: r.name,
      photoUrl: r.photoUrl,
      x: rand(BUNNY_RADIUS + 10, w - BUNNY_RADIUS - 10),
      y: rand(BUNNY_RADIUS + 10, h - BUNNY_RADIUS - 10),
      angle: rand(0, Math.PI * 2),
      mode: 'walking',
      modeEndsAt: 0,
      partnerId: null,
      playCx: 0,
      playCy: 0,
      playRadius: 0,
      playPhase: 0,
      playRecorded: false,
      playCooldownWith: new Map(),
      nextPoopAt: now + rand(POOP_INTERVAL_MIN_MS, POOP_INTERVAL_MAX_MS),
      nextSleepAt: now + rand(SLEEP_INTERVAL_MIN_MS, SLEEP_INTERVAL_MAX_MS),
      floats: [],
      nextZAt: 0,
    }));
    this.bunnies.set(seeded);
  }

  private stopLoop(): void {
    if (this.rafHandle) cancelAnimationFrame(this.rafHandle);
    this.rafHandle = 0;
  }

  private loop = (): void => {
    if (!this.running()) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    this.step(dt, now);
    this.rafHandle = requestAnimationFrame(this.loop);
  };

  private step(dt: number, now: number): void {
    const bunnies = this.bunnies().map((b) => ({
      ...b,
      floats: b.floats.filter((f) => now - f.startedAt < FLOAT_DURATION_MS),
    }));
    const foods = [...this.foods()];
    const poops = [...this.poops()];
    const w = this.arenaWidth;
    const h = this.arenaHeight;

    for (const b of bunnies) {
      if (b.mode === 'walking') {
        b.x += Math.cos(b.angle) * WALK_SPEED * dt;
        b.y += Math.sin(b.angle) * WALK_SPEED * dt;

        // Wall collision — reflect into the opposite half-plane
        if (b.x < BUNNY_RADIUS) {
          b.x = BUNNY_RADIUS;
          b.angle = rand(-Math.PI / 2, Math.PI / 2);
        } else if (b.x > w - BUNNY_RADIUS) {
          b.x = w - BUNNY_RADIUS;
          b.angle = rand(Math.PI / 2, (3 * Math.PI) / 2);
        }
        if (b.y < BUNNY_RADIUS) {
          b.y = BUNNY_RADIUS;
          b.angle = rand(0, Math.PI);
        } else if (b.y > h - BUNNY_RADIUS) {
          b.y = h - BUNNY_RADIUS;
          b.angle = rand(-Math.PI, 0);
        }

        // Food collision
        for (let i = 0; i < foods.length; i++) {
          const f = foods[i];
          const dx = f.x - b.x;
          const dy = f.y - b.y;
          if (Math.hypot(dx, dy) <= BUNNY_RADIUS + FOOD_RADIUS) {
            foods.splice(i, 1);
            b.mode = 'eating';
            b.modeEndsAt = now + EAT_DURATION_MS;
            void this.recordEvent(b.id, { type: 'BunnyFed', food: f.foodKey });
            break;
          }
        }

        if (b.mode !== 'walking') continue;

        // Natural sleep
        if (now >= b.nextSleepAt) {
          b.mode = 'sleeping';
          b.modeEndsAt = now + rand(SLEEP_DURATION_MS_MIN, SLEEP_DURATION_MS_MAX);
          b.nextZAt = now;
          void this.recordEvent(b.id, { type: 'BunnyFellAsleep' });
          continue;
        }

        // Poop
        if (now >= b.nextPoopAt) {
          poops.push({
            id: `p-${++itemIdCounter}`,
            bunnyId: b.id,
            x: b.x,
            y: b.y,
          });
          b.nextPoopAt = now + rand(POOP_INTERVAL_MIN_MS, POOP_INTERVAL_MAX_MS);
          void this.recordEvent(b.id, { type: 'BunnyPooped' });
        }
      } else if (b.mode === 'playing') {
        b.playPhase += PLAY_ORBIT_SPEED * dt;
        b.x = b.playCx + Math.cos(b.playPhase) * b.playRadius;
        b.y = b.playCy + Math.sin(b.playPhase) * b.playRadius;
        if (now >= b.modeEndsAt) {
          b.mode = 'walking';
          b.angle = rand(0, Math.PI * 2);
          b.partnerId = null;
          b.playRecorded = false;
        }
      } else if (b.mode === 'eating') {
        if (now >= b.modeEndsAt) {
          b.mode = 'walking';
          b.angle = rand(0, Math.PI * 2);
        }
      } else if (b.mode === 'sleeping') {
        if (now >= b.nextZAt) {
          b.floats = [
            ...b.floats,
            { id: ++floatIdCounter, text: 'Z', dx: rand(-18, 18), startedAt: now },
          ];
          b.nextZAt = now + Z_INTERVAL_MS;
        }
        if (now >= b.modeEndsAt) {
          b.mode = 'walking';
          b.angle = rand(0, Math.PI * 2);
          b.nextSleepAt = now + rand(SLEEP_INTERVAL_MIN_MS, SLEEP_INTERVAL_MAX_MS);
          void this.recordEvent(b.id, { type: 'BunnyWokeUp' });
        }
      }
    }

    // Bunny–bunny collisions → start play
    for (let i = 0; i < bunnies.length; i++) {
      const a = bunnies[i];
      if (a.mode !== 'walking') continue;
      for (let j = i + 1; j < bunnies.length; j++) {
        const c = bunnies[j];
        if (c.mode !== 'walking') continue;
        const dx = c.x - a.x;
        const dy = c.y - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist > BUNNY_RADIUS * 2) continue;
        const aCool = a.playCooldownWith.get(c.id) ?? 0;
        const cCool = c.playCooldownWith.get(a.id) ?? 0;
        if (now < aCool || now < cCool) continue;

        const cx = (a.x + c.x) / 2;
        const cy = (a.y + c.y) / 2;
        const radius = Math.max(BUNNY_RADIUS + 6, dist / 2);
        const phaseA = Math.atan2(a.y - cy, a.x - cx);
        const phaseC = phaseA + Math.PI;
        a.mode = 'playing';
        a.partnerId = c.id;
        a.playCx = cx;
        a.playCy = cy;
        a.playRadius = radius;
        a.playPhase = phaseA;
        a.modeEndsAt = now + PLAY_DURATION_MS;
        a.playRecorded = true;
        c.mode = 'playing';
        c.partnerId = a.id;
        c.playCx = cx;
        c.playCy = cy;
        c.playRadius = radius;
        c.playPhase = phaseC;
        c.modeEndsAt = now + PLAY_DURATION_MS;
        c.playRecorded = false;
        const cooldownUntil = now + PLAY_DURATION_MS + PLAY_COOLDOWN_MS;
        a.playCooldownWith.set(c.id, cooldownUntil);
        c.playCooldownWith.set(a.id, cooldownUntil);
        void this.recordEvent(a.id, { type: 'BunniesPlayed', partnerBunnyId: c.id });
      }
    }

    this.bunnies.set(bunnies);
    if (foods.length !== this.foods().length) this.foods.set(foods);
    if (poops.length !== this.poops().length) this.poops.set(poops);
  }

  private spawnFloat(bunnyId: string, text: string): void {
    const now = performance.now();
    this.bunnies.update((list) =>
      list.map((b) =>
        b.id === bunnyId
          ? {
              ...b,
              floats: [
                ...b.floats,
                { id: ++floatIdCounter, text, dx: rand(-12, 12), startedAt: now },
              ],
            }
          : b,
      ),
    );
  }

  private async recordEvent(bunnyId: string, payload: BunnyEventPayload): Promise<void> {
    try {
      await this.eventStore.record(bunnyId, payload);
    } catch {
      // Simulation tolerates backend hiccups; events are best-effort.
    }
  }
}

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function idSignature(records: BunnyRecord[]): string {
  return records
    .map((r) => r.id)
    .sort()
    .join(',');
}
