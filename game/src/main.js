// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, play, paused, game over and victory.
//
// ?seed=N fixes the sector. ?shot=chart|survey|beacon|end|start (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_WIN, EVENT_OVER, EVENT_SURVEYED, EVENT_DISCOVER, EVENT_HIT } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const BEST_KEY = 'astraea-best-survey';
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
// The screen the game is on, shared so the play-test handle can read it.
let screen = SCREEN_TITLE;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  // The SCAN button latches the scanner on until the ship leaves scan reach.
  let scanLatch = false;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    scanLatch = false;
    screen = SCREEN_PLAY;
    announce('Playing. Survey all 7 sites, then reach the Ancient Beacon.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.surveyedCount > best) {
      best = world.state.surveyedCount;
      saveBest(best);
    }
    announce(`Mission lost. ${world.state.loseReason} Surveyed ${world.state.surveyedCount} of 7.`);
  }

  function winGame() {
    screen = SCREEN_WIN;
    best = 7;
    saveBest(best);
    announce('Sector charted. All 7 sites surveyed and the Ancient Beacon reached.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) startGame();
    else if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function handleClicks() {
    for (const click of input.takeClicks()) {
      audio.ensure();
      // On-screen buttons first.
      let handled = false;
      for (const b of renderer.buttonRects(screen)) {
        if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
          handled = true;
          if (b.id === 'start' || b.id === 'restart') startGame();
          else if (b.id === 'scan') scanLatch = !scanLatch;
          else if (b.id === 'pause') {
            if (screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
            else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
          }
          break;
        }
      }
      if (handled || screen !== SCREEN_PLAY) continue;
      // Click a world to target it; click empty space to set a waypoint.
      const point = renderer.screenToWorld(click.x, click.y);
      const site = world.state.sites.find((s) => Math.hypot(point.x - s.x, point.y - s.y) < s.radius + 30);
      if (site) {
        world.state.targetId = site.id;
        world.state.waypoint = null;
        announce(`Target: ${site.name}. ${site.blurb}.`);
      } else if (Math.hypot(point.x - world.state.station.x, point.y - world.state.station.y) < world.state.station.radius + 40) {
        world.state.targetId = null;
        world.state.waypoint = { x: world.state.station.x, y: world.state.station.y };
        announce('Waypoint: Waystation Gull. Dock slow and close to refuel.');
      } else if (Math.hypot(point.x - world.state.beacon.x, point.y - world.state.beacon.y) < world.state.beacon.radius + 40) {
        world.state.targetId = null;
        world.state.waypoint = { x: world.state.beacon.x, y: world.state.beacon.y };
        announce('Waypoint: the Ancient Beacon.');
      } else {
        world.state.targetId = null;
        world.state.waypoint = point;
      }
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { ax: 0, ay: 0, brake: false, scan: false }, true);
      return;
    }
    const dir = input.direction();
    const scanning = input.scanHeld() || scanLatch;
    if (scanning && !world.state.scan.siteId) scanLatch = false;
    const events = world.step(STEP, { ax: dir.x, ay: dir.y, brake: input.brake(), scan: scanning }, false);
    audio.setThrust(world.state.ship.thrusting ? 1 : 0);
    if (events & EVENT_SURVEYED) {
      audio.chime();
      announce(`Surveyed! ${world.state.surveyedCount} of 7 sites. ${world.state.log[world.state.log.length - 1]?.text ?? ''}`);
    }
    if (events & EVENT_DISCOVER) audio.chime();
    if (events & EVENT_HIT) {
      audio.thud();
      announce(`Asteroid strike! Hull ${Math.floor(world.state.ship.hull)}.`);
    }
    if (events & EVENT_WIN) winGame();
    else if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleClicks();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting it fly unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // First gesture unlocks sound; keys also start the game from the title.
  window.addEventListener('keydown', () => audio.ensure(), { once: true });
  announce('Astraea Survey. Press Enter or click Start to fly.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

// A read-only handle for automated play-testing: the state and the screen,
// so a test can watch the ship fly without touching the game.
window.__astraea = {
  state: () => world.state,
  screen: () => screen,
};
