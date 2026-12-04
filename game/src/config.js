// Tuning, world layout and the names of every place in the Veil Sector.
// One job: every number and name the rest of the game reads, in one place.
export const STEP = 1 / 60;
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 480;

// The sector the ship flies in, in world pixels.
export const WORLD = { width: 7200, height: 4800 };

// Ship tuning.
export const SHIP = {
  radius: 14,
  accel: 300,
  maxSpeed: 330,
  drag: 0.12,
  brake: 260,
  fuelMax: 100,
  hullMax: 100,
  // Fuel burned per second at full thrust.
  thrustDrain: 1.05,
  // Hull lost on one asteroid strike.
  hitDamage: 9,
  // Seconds of grace after a strike before the next one can hurt.
  hitGrace: 1.0,
};

// Gravity: the star pulls hard, each world a little. Capped so no well traps the ship.
export const GRAVITY = { star: 260000, planet: 26000, maxAccel: 130 };

// Scanning and harvesting.
export const SCAN = {
  // Extra reach past a site's own radius.
  reach: 175,
  // Seconds of holding the scanner to finish one survey.
  time: 2.4,
  // Resource units gathered per second while harvesting.
  harvestRate: 9,
  // Credits paid per resource unit as it is gathered.
  creditPerUnit: 2,
};

// One mission day lasts this many seconds of flight.
export const DAY_SECONDS = 90;

// The station: dock inside this range, slow enough, and it refuels and repairs.
export const STATION = {
  name: 'Waystation Gull',
  x: 520,
  y: 2400,
  radius: 64,
  dockRange: 150,
  dockSpeed: 95,
  refuelRate: 26,
  repairRate: 12,
  // Credits per unit of fuel / per point of hull.
  fuelPrice: 0.8,
  repairPrice: 0.6,
};

// The star at the sector's heart.
export const STAR = { name: 'Veyl', x: 3600, y: 2400, radius: 250 };

// The Ancient Beacon: the far edge of the sector, the end of the mission.
export const BEACON = { name: 'Ancient Beacon', x: 6800, y: 700, radius: 58 };

// The seven places worth reaching. kind is the resource they hold;
// yield is how many units the site gives before it runs dry.
export const SITES = [
  {
    id: 'virelle', name: 'Virelle', kind: 'bio', resource: 'Biomass',
    x: 1500, y: 1150, radius: 96, yield: 28,
    color: '#3ec8a0', dark: '#0d5c46',
    blurb: 'an ocean world under a green sky',
    survey: 'Virelle surveyed: shallow seas, rich biomass. The beacon bearing triangulates spinward.',
  },
  {
    id: 'kethra', name: 'Kethra', kind: 'ore', resource: 'Ore',
    x: 2450, y: 3350, radius: 86, yield: 36,
    color: '#e0a458', dark: '#7a4d16',
    blurb: 'a dune sea hiding metal veins',
    survey: 'Kethra surveyed: iron-rich dunes, ore veins mapped. Old landing scars dot the equator.',
  },
  {
    id: 'halcyon', name: 'Halcyon Reef', kind: 'helium', resource: 'Helium-3',
    x: 3650, y: 850, radius: 152, yield: 30,
    color: '#c98de8', dark: '#5a2d78',
    blurb: 'a ringed giant, scooping helium-3',
    survey: 'Halcyon Reef surveyed: helium-3 skimmed from the ring plane. Storm bands hide a calm eye.',
  },
  {
    id: 'choir', name: 'The Pale Choir', kind: 'relic', resource: 'Relics',
    x: 4850, y: 1500, radius: 72, yield: 12,
    color: '#cfd6e4', dark: '#4a5568',
    blurb: 'a derelict that still hums',
    survey: 'The Pale Choir surveyed: a derelict choir-ship. Its drive tuning unlocks +40% thrust efficiency.',
  },
  {
    id: 'ember', name: 'Ember Drift', kind: 'ore', resource: 'Ore',
    x: 5250, y: 3650, radius: 92, yield: 36,
    color: '#e85d3d', dark: '#7a1f0d',
    blurb: 'a volcanic world, rivers of glass',
    survey: 'Ember Drift surveyed: volcanic glass fields, ore in the lava tubes. Heat shields held.',
  },
  {
    id: 'thalassa', name: 'Thalassa Deep', kind: 'bio', resource: 'Biomass',
    x: 6250, y: 2450, radius: 102, yield: 28,
    color: '#8fd0f0', dark: '#2d5a78',
    blurb: 'an ice world with a warm ocean below',
    survey: 'Thalassa Deep surveyed: life under the ice shelf. Warm vents glow on the sonar.',
  },
  {
    id: 'hollow', name: 'Murmuring Hollow', kind: 'relic', resource: 'Relics',
    x: 1400, y: 3950, radius: 82, yield: 12,
    color: '#a8b08a', dark: '#4d5535',
    blurb: 'a hollow asteroid that whispers',
    survey: 'Murmuring Hollow surveyed: relic caches in the hollow core. The walls hum back when scanned.',
  },
];

// Asteroid fields: two belts the route crosses.
export const ASTEROID_FIELDS = [
  { x: 2700, y: 2000, radius: 620, count: 22 },
  { x: 5600, y: 2900, radius: 560, count: 20 },
];

export const RESOURCE_LABELS = {
  helium: 'He3',
  ore: 'Ore',
  bio: 'Bio',
  relic: 'Relic',
};

export const RESOURCE_COLORS = {
  helium: '#c98de8',
  ore: '#e0a458',
  bio: '#3ec8a0',
  relic: '#cfd6e4',
};

// Start credits: enough for a refuel or two before the first harvest pays.
export const START_CREDITS = 150;
