// Ship physics: thrust, inertia, gravity wells, fuel burn, asteroid strikes, docking.
// One job: move the ship through the sector and tell the world what happened.
import { GRAVITY, SHIP, STAR, STATION, WORLD } from './config.js';

export const EVENT_HIT = 2;
export const EVENT_DOCKED = 32;

/** Pull of one body on the ship, capped so no well can trap it. */
function gravityPull(ship, body, strength) {
  const dx = body.x - ship.x;
  const dy = body.y - ship.y;
  const distSq = dx * dx + dy * dy;
  const dist = Math.sqrt(distSq) || 1;
  const pull = Math.min(GRAVITY.maxAccel, strength / Math.max(distSq, body.radius * body.radius));
  return { x: (dx / dist) * pull, y: (dy / dist) * pull };
}

function collideAsteroids(state, events) {
  const ship = state.ship;
  for (const rock of state.asteroids) {
    const dx = ship.x - rock.x;
    const dy = ship.y - rock.y;
    const dist = Math.hypot(dx, dy);
    const min = rock.r + SHIP.radius;
    if (dist >= min || dist === 0) continue;
    // Push the ship out and bounce it off the rock.
    const nx = dx / dist;
    const ny = dy / dist;
    ship.x = rock.x + nx * min;
    ship.y = rock.y + ny * min;
    const closing = ship.vx * nx + ship.vy * ny;
    if (closing < 0) {
      ship.vx -= 1.7 * closing * nx;
      ship.vy -= 1.7 * closing * ny;
    }
    if (state.hitGrace <= 0) {
      ship.hull = Math.max(0, ship.hull - SHIP.hitDamage);
      state.hitGrace = SHIP.hitGrace;
      state.lastHit = state.time;
      events |= EVENT_HIT;
    }
  }
  return events;
}

/**
 * Advance the ship one step. `control` is { ax, ay } (thrust direction, -1..1 each,
 * length 0..1) plus { brake }. Returns the event bits this step raised.
 */
export function stepShip(state, control, dt) {
  const ship = state.ship;
  let events = 0;
  if (state.hitGrace > 0) state.hitGrace -= dt;

  // Gravity: the star, then a whisper from every world.
  const starPull = gravityPull(ship, STAR, GRAVITY.star);
  let gx = starPull.x;
  let gy = starPull.y;
  for (const site of state.sites) {
    const pull = gravityPull(ship, site, GRAVITY.planet);
    gx += pull.x;
    gy += pull.y;
  }
  ship.vx += gx * dt;
  ship.vy += gy * dt;

  // Thrust: costs fuel, and a relic-tuned drive (from The Pale Choir) goes further.
  const thrustMag = Math.min(1, Math.hypot(control.ax, control.ay));
  ship.thrusting = false;
  if (thrustMag > 0.05 && ship.fuel > 0) {
    const efficiency = state.driveTuned ? 1.4 : 1;
    const accel = SHIP.accel * efficiency;
    ship.vx += (control.ax / (thrustMag || 1)) * accel * thrustMag * dt;
    ship.vy += (control.ay / (thrustMag || 1)) * accel * thrustMag * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.thrustDrain * thrustMag * dt * (state.driveTuned ? 0.7 : 1));
    ship.thrusting = true;
    ship.angle = Math.atan2(control.ay, control.ax);
  }

  // Brake: kill drift fast, at no fuel cost.
  if (control.brake) {
    const damp = Math.max(0, 1 - SHIP.brake * dt / Math.max(1, Math.hypot(ship.vx, ship.vy)));
    ship.vx *= damp;
    ship.vy *= damp;
    if (Math.hypot(ship.vx, ship.vy) < 4) {
      ship.vx = 0;
      ship.vy = 0;
    }
  }

  // Drag and the speed cap, then integrate.
  ship.vx *= 1 - SHIP.drag * dt;
  ship.vy *= 1 - SHIP.drag * dt;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The sector edge is a soft wall: bounce back in, gently.
  if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD.width - 40) { ship.x = WORLD.width - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD.height - 40) { ship.y = WORLD.height - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // Face the way the ship is moving when it is moving.
  if (speed > 20) ship.angle = Math.atan2(ship.vy, ship.vx);

  events = collideAsteroids(state, events);

  // Docking: slow and close to Waystation Gull, fuel and hull top up for credits.
  const station = state.station;
  const dockDist = Math.hypot(ship.x - station.x, ship.y - station.y);
  const wasDocked = state.docked;
  state.docked = dockDist < STATION.dockRange && speed < STATION.dockSpeed;
  if (state.docked) {
    if (!wasDocked) events |= EVENT_DOCKED;
    const fuelNeed = SHIP.fuelMax - ship.fuel;
    const hullNeed = SHIP.hullMax - ship.hull;
    const fuelBuy = Math.min(fuelNeed, STATION.refuelRate * dt, state.credits / STATION.fuelPrice);
    const hullBuy = Math.min(hullNeed, STATION.repairRate * dt, (state.credits - fuelBuy * STATION.fuelPrice) / STATION.repairPrice);
    if (fuelBuy > 0) {
      ship.fuel += fuelBuy;
      state.credits -= fuelBuy * STATION.fuelPrice;
    }
    if (hullBuy > 0) {
      ship.hull += hullBuy;
      state.credits -= hullBuy * STATION.repairPrice;
    }
  }
  return events;
}
