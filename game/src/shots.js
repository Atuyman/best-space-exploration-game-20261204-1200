// Deterministic screenshot scenes: ?shot=chart|survey|beacon|end (with &seed=N).
// Each one plays the real rules forward from a fresh sector, steered by an autopilot
// (a PD controller that flies to the nearest unfinished site, scans and harvests it,
// refuels at the station when low), so every frame is what real play looks like and
// the same seed always gives the same frame.
import { SCAN, STEP, VIEW_HEIGHT, VIEW_WIDTH, WORLD } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const SAMPLE = STEP;
const CHART_LIMIT = 150;
const SURVEY_LIMIT = 400;
const BEACON_LIMIT = 900;
const END_LIMIT = 900;

/** Steer the ship: fly to `target`, stop inside `arrive`, hold still while scanning. */
function autopilot(state, refuelling) {
  const ship = state.ship;
  let target = null;
  let arrive = 0;
  let site = null;

  if (refuelling) {
    target = { x: state.station.x, y: state.station.y };
    arrive = 60;
  } else {
    let best = null;
    let bestDist = Infinity;
    for (const s of state.sites) {
      if (s.surveyed && s.harvested >= s.yield) continue;
      const d = Math.hypot(s.x - ship.x, s.y - ship.y);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    if (best) {
      site = best;
      target = { x: best.x, y: best.y };
      arrive = best.radius + 130;
    } else {
      target = { x: state.beacon.x, y: state.beacon.y };
      arrive = 220;
    }
  }

  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = Math.hypot(ship.vx, ship.vy);

  // In scan reach and slow enough: hold still and work the scanner.
  let scan = false;
  if (site) {
    const reach = dist - site.radius;
    if (reach < SCAN.reach - 10 && speed < 130) scan = true;
  }
  const cruise = dist > 900 ? 235 : 150;
  let desVx = 0;
  let desVy = 0;
  if (!scan && dist > arrive) {
    desVx = (dx / dist) * cruise;
    desVy = (dy / dist) * cruise;
  }
  // PD controller: thrust along the gap between wanted and actual velocity.
  let ax = (desVx - ship.vx) * 1.4;
  let ay = (desVy - ship.vy) * 1.4;
  const mag = Math.hypot(ax, ay);
  if (mag > 300) {
    ax = (ax / mag) * 300;
    ay = (ay / mag) * 300;
  }
  const control = { ax: ax / 300, ay: ay / 300, brake: scan && speed > 40, scan };
  if (mag < 12) {
    control.ax = 0;
    control.ay = 0;
  }
  return control;
}

/** Run the autopilot until `stop(state)` is true or `limitSeconds` pass. */
function simulate(world, limitSeconds, stop) {
  let refuelling = false;
  for (let t = 0; t < limitSeconds; t += SAMPLE) {
    const state = world.state;
    if (state.ship.fuel < 30) refuelling = true;
    if (state.ship.fuel > 85) refuelling = false;
    if (state.docked && state.ship.fuel > 85) refuelling = false;
    world.step(SAMPLE, autopilot(state, refuelling), false);
    if (state.won || state.lost) break;
    if (stop && stop(state)) break;
  }
  return world.state;
}

/** Where a world point lands on screen, using the renderer's camera rule. */
function screenPos(state, x, y) {
  const cx = Math.max(0, Math.min(WORLD.width - VIEW_WIDTH, state.ship.x - VIEW_WIDTH / 2));
  const cy = Math.max(0, Math.min(WORLD.height - VIEW_HEIGHT, state.ship.y - VIEW_HEIGHT / 2));
  return { x: x - cx, y: y - cy };
}

function inWindow(p, x0, x1, y0, y1) {
  return p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1;
}

/**
 * Set `world` to the named scene and return the screen to draw over it
 * and the best survey count to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'chart') {
    // Mid-flight near the ringed giant, at least one site already surveyed,
    // the giant sitting in the clear part of the frame.
    const halcyon = world.state.sites.find((s) => s.id === 'halcyon');
    simulate(world, CHART_LIMIT, (state) => {
      const d = Math.hypot(state.ship.x - halcyon.x, state.ship.y - halcyon.y);
      const p = screenPos(state, halcyon.x, halcyon.y);
      return state.surveyedCount >= 1
        && (inWindow(p, 500, 780, 130, 340) || d < 300)
        && Math.hypot(state.ship.vx, state.ship.vy) > 40;
    });
    world.state.targetId = 'halcyon';
    return { screen: SCREEN_PLAY, best: world.state.surveyedCount };
  }
  if (name === 'survey') {
    // Frozen mid-scan, the ring half closed on a world.
    simulate(world, SURVEY_LIMIT, (state) => {
      const scan = state.scan;
      return scan.siteId !== null && scan.progress > 0.25 && scan.progress < 0.85 && !scan.harvesting;
    });
    if (world.state.scan.siteId) world.state.targetId = world.state.scan.siteId;
    return { screen: SCREEN_PLAY, best: world.state.surveyedCount };
  }
  if (name === 'beacon') {
    // On final approach to the Ancient Beacon, survey complete, the beacon
    // in the clear part of the frame (left of the discovery log).
    simulate(world, BEACON_LIMIT, (state) => {
      const d = Math.hypot(state.ship.x - state.beacon.x, state.ship.y - state.beacon.y);
      const p = screenPos(state, state.beacon.x, state.beacon.y);
      return state.surveyedCount === 7 && (inWindow(p, 420, 920, 90, 360) || d < 200);
    });
    // A dashed bearing line to the beacon, so the destination reads in one frame.
    world.state.waypoint = { x: world.state.beacon.x, y: world.state.beacon.y };
    return { screen: SCREEN_PLAY, best: world.state.surveyedCount };
  }
  if (name === 'end') {
    simulate(world, END_LIMIT, (state) => state.won);
    const over = world.state.lost;
    return { screen: world.state.won ? SCREEN_WIN : over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.surveyedCount };
  }
  // 'start' and anything else: the title over a live, drifting sector.
  for (let i = 0; i < 5 / STEP; i += 1) world.step(STEP, { ax: 0, ay: 0, brake: false, scan: false }, true);
  return { screen: SCREEN_TITLE, best: 0 };
}
