// The sector itself: generation from a seed, the game state, and one fixed step.
// One job: hold everything the game is, and advance it.
import {
  ASTEROID_FIELDS, BEACON, DAY_SECONDS, SHIP, SITES, STAR, STATION, START_CREDITS, WORLD,
} from './config.js';
import { createRandom } from './random.js';
import { stepShip, EVENT_HIT } from './ship.js';
import { updateScan, addLog, EVENT_SURVEYED, EVENT_DISCOVER } from './scan.js';

export const EVENT_OVER = 4;
export const EVENT_WIN = 8;

function buildStars(random, count) {
  const stars = [];
  for (let i = 0; i < count; i += 1) {
    stars.push({
      x: random.range(0, WORLD.width),
      y: random.range(0, WORLD.height),
      r: random.range(0.6, 2.2),
      layer: random.int(0, 2),
      twinkle: random.range(0, Math.PI * 2),
    });
  }
  return stars;
}

function buildNebulae(random, count) {
  const colors = ['#1d2f5e', '#3d1d4e', '#0f3d33', '#4e2a1d'];
  const nebulae = [];
  for (let i = 0; i < count; i += 1) {
    nebulae.push({
      x: random.range(400, WORLD.width - 400),
      y: random.range(400, WORLD.height - 400),
      r: random.range(500, 1100),
      color: colors[i % colors.length],
    });
  }
  return nebulae;
}

function buildAsteroids(random) {
  const rocks = [];
  for (const field of ASTEROID_FIELDS) {
    for (let i = 0; i < field.count; i += 1) {
      const angle = random.range(0, Math.PI * 2);
      const dist = Math.sqrt(random.next()) * field.radius;
      const verts = [];
      const points = random.int(7, 10);
      for (let v = 0; v < points; v += 1) verts.push(random.range(0.7, 1.3));
      rocks.push({
        x: field.x + Math.cos(angle) * dist,
        y: field.y + Math.sin(angle) * dist,
        vx: random.range(-9, 9),
        vy: random.range(-9, 9),
        r: random.range(9, 26),
        rot: random.range(0, Math.PI * 2),
        vr: random.range(-0.25, 0.25),
        verts,
      });
    }
  }
  return rocks;
}

/** A fresh state for one run, built from the seed. */
export function createWorld(random) {
  const world = {
    random,
    state: null,
    reset() {
      const rng = this.random;
      const sites = SITES.map((s) => ({
        ...s, surveyed: false, harvested: 0,
      }));
      this.state = {
        time: 0,
        day: 1,
        ship: {
          x: STATION.x + 130, y: STATION.y + 40, vx: 0, vy: 0,
          angle: -Math.PI / 2, fuel: SHIP.fuelMax, hull: SHIP.hullMax, thrusting: false,
        },
        sites,
        station: { ...STATION },
        beacon: { ...BEACON, revealed: false },
        star: { ...STAR },
        asteroids: buildAsteroids(rng),
        stars: buildStars(rng, 420),
        nebulae: buildNebulae(rng, 7),
        resources: { helium: 0, ore: 0, bio: 0, relic: 0 },
        credits: START_CREDITS,
        surveyedCount: 0,
        log: [],
        scan: { siteId: null, progress: 0, harvesting: false },
        targetId: null,
        waypoint: null,
        docked: false,
        hitGrace: 0,
        lastHit: -10,
        driveTuned: false,
        beaconBearing: false,
        strandedTimer: 0,
        won: false,
        lost: false,
        loseReason: '',
      };
      addLog(this.state, 'SS Astraea clears Waystation Gull. Survey the 7 sites of the Veil Sector.');
      addLog(this.state, 'Fuel is life: thrust burns it, the station sells it back.');
      return this.state;
    },
    /**
     * Advance the world one fixed step. `control` is { ax, ay, brake, scan }.
     * `attract` runs the background (asteroids drift) without the ship.
     * Returns the event bits this step raised.
     */
    step(dt, control, attract) {
      const state = this.state;
      // Asteroids always drift, even on the title screen.
      for (const rock of state.asteroids) {
        rock.x += rock.vx * dt;
        rock.y += rock.vy * dt;
        rock.rot += rock.vr * dt;
        if (rock.x < 0) rock.x += WORLD.width;
        if (rock.x > WORLD.width) rock.x -= WORLD.width;
        if (rock.y < 0) rock.y += WORLD.height;
        if (rock.y > WORLD.height) rock.y -= WORLD.height;
      }
      if (attract) return 0;

      state.time += dt;
      state.day = 1 + Math.floor(state.time / DAY_SECONDS);

      let events = stepShip(state, control, dt);
      events |= updateScan(state, dt, control.scan);

      // The beacon answers only a full survey: reach it with 7/7 to win.
      const beaconDist = Math.hypot(state.ship.x - state.beacon.x, state.ship.y - state.beacon.y);
      if (!state.won && state.surveyedCount === 7 && beaconDist < state.beacon.radius + 90) {
        state.won = true;
        events |= EVENT_WIN;
        addLog(state, 'The Ancient Beacon answers. Sector charted: 7 of 7 sites.');
      }

      // Losing: hull gone to the rocks, or fuel gone and adrift.
      if (!state.won && !state.lost) {
        if (state.ship.hull <= 0) {
          state.lost = true;
          state.loseReason = 'Hull destroyed in the asteroid fields.';
          events |= EVENT_OVER;
        } else if (state.ship.fuel <= 0) {
          const speed = Math.hypot(state.ship.vx, state.ship.vy);
          if (speed < 8 && !state.docked) {
            state.strandedTimer += dt;
            if (state.strandedTimer > 3) {
              state.lost = true;
              state.loseReason = 'Out of fuel, adrift between the stars.';
              events |= EVENT_OVER;
            }
          } else {
            state.strandedTimer = 0;
          }
        } else {
          state.strandedTimer = 0;
        }
      }
      return events;
    },
  };
  world.reset();
  return world;
}

// Re-exported so main.js and shots.js read one module for the event bits.
export { EVENT_HIT, EVENT_SURVEYED, EVENT_DISCOVER };
export { createRandom };
