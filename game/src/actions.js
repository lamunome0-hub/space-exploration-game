// Nova Drift — game actions and the per-frame update.
// One job: build the game state, advance it one tick, and run the
// player's verbs (scan, dock and survey, refuel, repair). Both the live
// game (main.js) and the screenshot driver (shots.js) use these, so a
// screenshot scene is the real game, staged.

import { MISSION_SECONDS, SHIP_MAX_FUEL, SHIP_MAX_HULL } from './config.js';
import { buyFuel, buyRepair, cargoValue, collectYields, createCargo, surveyPayout, totalWealth } from './economy.js';
import { logEntry, createLog, createScan, stepScan, triggerScan } from './scan.js';
import { createShip, dockTarget, stepShip } from './ship.js';
import { allSurveyed, createSystem, relicFound, stepSystem, surveyedCount, totalSites } from './world.js';

export function createGame(seed) {
  return {
    seed,
    world: createSystem(seed),
    ship: createShip(1150, 1060), // parked just off Haven Station
    scan: createScan(),
    cargo: createCargo(),
    log: createLog(),
    particles: [],
    camera: { x: 1150, y: 1060 },
    time: 0,
    timeLeft: MISSION_SECONDS,
    state: 'title', // title | playing | paused | complete | gameover
    endReason: null,
    dockedAt: null,
    surveyTarget: null,
    surveyTimer: 0,
    lowFuelWarned: false,
    score: 0,
  };
}

export function addBurst(game, x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (speed || 90) * (0.3 + Math.random() * 0.7);
    game.particles.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.5 + Math.random() * 0.5, maxLife: 1,
      size: 2 + Math.random() * 2.5, color,
    });
  }
  if (game.particles.length > 400) game.particles.splice(0, game.particles.length - 400);
}

function updateParticles(game, dt) {
  for (const p of game.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.98;
    p.vy *= 0.98;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
}

export function gameScore(game) {
  return surveyedCount(game.world) * 150 + cargoValue(game.cargo) + (relicFound(game.world) ? 300 : 0);
}

// Fire the scanner. Returns {ready, found} — found is the list of
// newly revealed sites.
export function scanPulse(game, hooks) {
  if (game.scan.cooldown > 0) return { ready: false, found: [] };
  const found = triggerScan(game.scan, game.ship, game.world);
  if (found.length > 0) {
    for (const f of found) {
      addBurst(game, f.body.x ?? 0, f.body.y ?? 0, '#8dff9e', 14, 70);
      logEntry(game.log, game.time, `Scan: ${f.body.name} found — ${f.body.kind}`, 'good');
    }
    if (hooks && hooks.discover) hooks.discover(found);
  } else {
    logEntry(game.log, game.time, 'Scan complete — nothing new in range', 'info');
  }
  return { ready: true, found };
}

// Dock at the nearest dockable body (slow approach required).
// Planets start a survey; stations open trading. Returns the target or null.
export function dockAndSurvey(game, hooks) {
  const target = dockTarget(game.ship, game.world);
  if (!target) return null;
  if (target.kind === 'station') {
    game.dockedAt = target;
    game.ship.dockedAt = target;
    logEntry(game.log, game.time, `Docked at ${target.body.name} — fuel and repairs available`, 'info');
    if (hooks && hooks.station) hooks.station(target);
    return target;
  }
  const planet = target.body;
  if (planet.surveyed) {
    logEntry(game.log, game.time, `${planet.name} already surveyed`, 'info');
    return target;
  }
  planet.discovered = true; // docking at a site charts it, so it renders
  game.dockedAt = target;
  game.ship.dockedAt = target;
  game.surveyTarget = target;
  game.surveyTimer = 6;
  logEntry(game.log, game.time, `Surveying ${planet.name}…`, 'info');
  if (hooks && hooks.surveyStart) hooks.surveyStart(target);
  return target;
}

// Finish a survey that ran its timer out: collect yields, pay out.
function finishSurvey(game, hooks) {
  const target = game.surveyTarget;
  game.surveyTarget = null;
  game.ship.dockedAt = null;
  game.dockedAt = null;
  if (!target) return;
  const body = target.body;
  const isRelic = body.id === 'relic';
  body.surveyed = true;
  body.discovered = true; // surveying a site charts it — it must render
  collectYields(game.cargo, body.yields);
  const pay = surveyPayout(game.cargo, isRelic);
  const parts = [];
  if (body.yields.he3) parts.push(`+${body.yields.he3} He-3`);
  if (body.yields.ti) parts.push(`+${body.yields.ti} Ti`);
  if (body.yields.xc) parts.push(`+${body.yields.xc} Xc`);
  logEntry(game.log, game.time, `${body.name} surveyed: ${parts.join(', ')} · +${pay} cr`, 'good');
  addBurst(game, game.ship.x, game.ship.y, '#8dff9e', 22, 110);
  if (hooks && hooks.surveyed) hooks.surveyed(target, pay);
}

export function leaveStation(game) {
  game.dockedAt = null;
  game.ship.dockedAt = null;
}

export function refuel(game, wanted) {
  const units = buyFuel(game.cargo, game.ship, wanted);
  if (units > 0) logEntry(game.log, game.time, `Refuelled +${units} fuel (−${units * 4} cr)`, 'info');
  return units;
}

export function repair(game, wanted) {
  const points = buyRepair(game.cargo, game.ship, wanted);
  if (points > 0) logEntry(game.log, game.time, `Hull repaired +${points} (−${points * 2} cr)`, 'info');
  return points;
}

// One tick of the live game. hooks: {collide, discover, surveyed,
// surveyStart, station, complete, gameover, warn} — all optional.
export function stepGame(game, input, dt, hooks) {
  if (game.state !== 'playing') return;
  hooks = hooks || {};
  game.time += dt;
  game.timeLeft -= dt;
  if (game.timeLeft <= 0) {
    game.timeLeft = 0;
    game.state = 'gameover';
    game.endReason = 'time';
    game.score = gameScore(game);
    if (hooks.gameover) hooks.gameover('time');
    return;
  }

  stepSystem(game.world, dt);
  stepScan(game.scan, dt);

  if (game.surveyTimer > 0) {
    game.surveyTimer -= dt;
    if (game.surveyTimer <= 0) finishSurvey(game, hooks);
  } else {
    const events = stepShip(game.ship, input, dt, game.world);
    for (const ev of events) {
      if (ev.type === 'collide') {
        logEntry(game.log, game.time, `Hull hit — asteroid impact (−${ev.damage})`, 'bad');
        addBurst(game, game.ship.x, game.ship.y, '#ff9a5a', 18, 140);
        if (hooks.collide) hooks.collide(ev);
        if (game.ship.hull <= 0) {
          game.state = 'gameover';
          game.endReason = 'hull';
          game.score = gameScore(game);
          if (hooks.gameover) hooks.gameover('hull');
          return;
        }
      }
      if (ev.type === 'stranded') {
        game.state = 'gameover';
        game.endReason = 'stranded';
        game.score = gameScore(game);
        if (hooks.gameover) hooks.gameover('stranded');
        return;
      }
    }
    // Engine exhaust while thrusting.
    if (game.ship.thrusting) {
      const back = game.ship.angle + Math.PI;
      game.particles.push({
        x: game.ship.x + Math.cos(back) * 12,
        y: game.ship.y + Math.sin(back) * 12,
        vx: Math.cos(back) * 60 + (Math.random() - 0.5) * 30,
        vy: Math.sin(back) * 60 + (Math.random() - 0.5) * 30,
        life: 0.4, maxLife: 0.4, size: 2.5, color: '#ffb35a',
      });
    }
  }

  if (!game.lowFuelWarned && game.ship.fuel < 20) {
    game.lowFuelWarned = true;
    logEntry(game.log, game.time, 'Warning: fuel below 20 — find a station', 'bad');
    if (hooks.warn) hooks.warn('fuel');
  }
  if (game.ship.fuel >= 25) game.lowFuelWarned = false;

  updateParticles(game, dt);

  // Camera eases after the ship.
  game.camera.x += (game.ship.x - game.camera.x) * Math.min(1, dt * 4);
  game.camera.y += (game.ship.y - game.camera.y) * Math.min(1, dt * 4);
  const hw = 640;
  const hh = 360;
  game.camera.x = Math.max(hw, Math.min(3600 - hw, game.camera.x));
  game.camera.y = Math.max(hh, Math.min(2600 - hh, game.camera.y));

  game.score = gameScore(game);
  if (allSurveyed(game.world)) {
    game.state = 'complete';
    game.endReason = 'surveyed';
    game.score = gameScore(game) + 500;
    if (hooks.complete) hooks.complete();
  }
}

export { totalSites, surveyedCount };
export function wealth(game) {
  return totalWealth(game.cargo);
}
export { SHIP_MAX_FUEL, SHIP_MAX_HULL };
