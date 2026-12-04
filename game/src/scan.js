// Scanning, harvesting and the discovery log.
// One job: turn "fly close and hold E" into surveys, resources and log entries.
import { SCAN } from './config.js';

export const EVENT_SURVEYED = 1;
export const EVENT_HARVEST = 16;
export const EVENT_DISCOVER = 64;

export const LOG_MAX = 5;

/** Append a dated entry to the on-screen discovery log (newest last, kept short). */
export function addLog(state, text) {
  state.log.push({ day: state.day, text });
  while (state.log.length > LOG_MAX) state.log.shift();
}

/** The nearest site inside scan reach, or null when the ship is out in the dark. */
export function siteInReach(state) {
  const ship = state.ship;
  let best = null;
  let bestDist = Infinity;
  for (const site of state.sites) {
    const dist = Math.hypot(ship.x - site.x, ship.y - site.y) - site.radius;
    if (dist < SCAN.reach && dist < bestDist) {
      best = site;
      bestDist = dist;
    }
  }
  return best;
}

/** Survey one site: mark it, pay its first discovery, and change what comes next. */
function surveySite(state, site) {
  site.surveyed = true;
  state.surveyedCount += 1;
  addLog(state, site.survey);
  let events = EVENT_SURVEYED;
  // The first survey triangulates the beacon's bearing.
  if (state.surveyedCount === 1 && !state.beaconBearing) {
    state.beaconBearing = true;
    addLog(state, 'Beacon bearing found: the Ancient Beacon lies far spinward, past Thalassa Deep.');
    events |= EVENT_DISCOVER;
  }
  // The derelict's relic tunes the drive: thrust goes further on less fuel.
  if (site.id === 'choir' && !state.driveTuned) {
    state.driveTuned = true;
    addLog(state, 'Relic drive tuning installed: thrust +40%, fuel burn -30%.');
    events |= EVENT_DISCOVER;
  }
  return events;
}

/**
 * Advance scanning and harvesting one step. `scanHeld` is true while E is held.
 * Returns the event bits this step raised.
 */
export function updateScan(state, dt, scanHeld) {
  const ship = state.ship;
  const scan = state.scan;
  let events = 0;
  const site = siteInReach(state);
  scan.siteId = site ? site.id : null;

  if (!site) {
    scan.progress = 0;
    scan.harvesting = false;
    return events;
  }

  // Survey first: hold the scanner on an unsurveyed world until the ring closes.
  if (!site.surveyed) {
    if (scanHeld) {
      scan.progress += dt / SCAN.time;
      scan.harvesting = false;
      if (scan.progress >= 1) {
        scan.progress = 0;
        events |= surveySite(state, site);
      }
    } else if (scan.progress > 0) {
      scan.progress = Math.max(0, scan.progress - dt * 0.5);
    }
    return events;
  }

  // Then harvest: hold E to draw the site's resource out, until it runs dry.
  scan.progress = 1;
  if (scanHeld && site.harvested < site.yield) {
    scan.harvesting = true;
    const take = Math.min(SCAN.harvestRate * dt, site.yield - site.harvested);
    site.harvested += take;
    state.resources[site.kind] += take;
    state.credits += take * SCAN.creditPerUnit;
    events |= EVENT_HARVEST;
    if (site.harvested >= site.yield) {
      addLog(state, `${site.name} depleted: ${site.resource} exhausted.`);
    }
  } else {
    scan.harvesting = false;
  }
  return events;
}
