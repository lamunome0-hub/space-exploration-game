// Nova Drift — tuning constants and world content.
// One job: every number and name the game balances on, in one place.

export const GAME_NAME = 'Nova Drift';
export const GAME_TAGLINE = 'Survey the Kepler Verge';
export const SHIP_NAME = 'SS Lumen';

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 3600;
export const WORLD_H = 2600;

// Mission clock: 6 real minutes per run (shown as T-minus).
export const MISSION_SECONDS = 360;

// Ship: thrust in px/s^2, drag keeps drift controllable, fuel in units.
export const SHIP_THRUST = 260;
export const SHIP_DRAG = 0.35;
export const SHIP_MAX_SPEED = 420;
export const SHIP_RADIUS = 14;
export const SHIP_MAX_FUEL = 100;
export const SHIP_FUEL_BURN = 2.6; // per second at full thrust
export const SHIP_MAX_HULL = 100;
export const SHIP_DOCK_SPEED = 60; // must be slower than this to dock

// Scanner: pulse radius in px, cooldown in seconds.
export const SCAN_RADIUS = 520;
export const SCAN_COOLDOWN = 6;
export const SCAN_REVEAL_RADIUS = 460;

// Economy: credits buy fuel and repairs at stations; survey data sells.
export const FUEL_PRICE = 4; // credits per fuel unit
export const REPAIR_PRICE = 2; // credits per hull point
export const SURVEY_VALUE = 120; // credits per surveyed planet, paid on dock
export const ARTIFACT_VALUE = 250;

// Planets of the Kepler Verge. orbitR is distance from the star (px),
// angle is the starting angle (radians), speed is rad/s. yields are the
// cargo a survey collects. Outer planets pay more — the map rewards
// going further.
export const PLANETS = [
  { id: 'thalassa', name: 'Thalassa', kind: 'Ocean world', color: '#2fa8c9', dark: '#155e75', orbitR: 320, angle: 0.6, speed: 0.045, radius: 46, yields: { he3: 18, ti: 10, xc: 0 } },
  { id: 'ferros', name: 'Ferros', kind: 'Rust desert', color: '#d97b3f', dark: '#7c3f16', orbitR: 520, angle: 2.4, speed: 0.033, radius: 40, yields: { he3: 12, ti: 26, xc: 0 } },
  { id: 'glaciem', name: 'Glaciem', kind: 'Ice world', color: '#a8d8ea', dark: '#5b8ca3', orbitR: 720, angle: 4.2, speed: 0.026, radius: 42, yields: { he3: 30, ti: 8, xc: 4 } },
  { id: 'verdant', name: 'Verdant', kind: 'Garden world', color: '#4caf6d', dark: '#1f6b3a', orbitR: 950, angle: 1.1, speed: 0.020, radius: 52, yields: { he3: 22, ti: 14, xc: 8 } },
  { id: 'pyra', name: 'Pyra', kind: 'Volcanic world', color: '#e0452f', dark: '#7a1f12', orbitR: 1180, angle: 5.3, speed: 0.016, radius: 44, yields: { he3: 16, ti: 30, xc: 10 } },
  { id: 'aether', name: 'Aether', kind: 'Gas giant', color: '#c9a35a', dark: '#8a6d2f', orbitR: 1420, angle: 3.0, speed: 0.012, radius: 78, yields: { he3: 48, ti: 6, xc: 14 } },
];

// Anomalies: hidden sites a scan reveals. The Aurora Relic is the
// mission's final discovery.
export const ANOMALIES = [
  { id: 'derelict', name: 'Derelict Freighter', kind: 'Wreck', x: 2350, y: 620, yields: { he3: 0, ti: 34, xc: 6 } },
  { id: 'comet', name: 'Comet K-77', kind: 'Comet', x: 620, y: 2050, yields: { he3: 26, ti: 0, xc: 10 } },
  { id: 'relic', name: 'Aurora Relic', kind: 'Artifact', x: 3050, y: 1980, yields: { he3: 0, ti: 0, xc: 40 } },
];

export const STATIONS = [
  { id: 'haven', name: 'Haven Station', x: 1150, y: 900 },
  { id: 'outpost', name: 'Far Outpost', x: 2650, y: 1500 },
];

export const ASTEROID_COUNT = 90;
export const STAR_COLORS = ['#ffffff', '#ffe9b0', '#bcd8ff', '#ffc9a3'];

// Rank titles for the mission-complete screen.
export const RANKS = [
  { min: 0, title: 'Rookie Surveyor' },
  { min: 400, title: 'Star Charter' },
  { min: 800, title: 'Void Cartographer' },
  { min: 1200, title: 'Master of the Verge' },
];
