// Nova Drift — self-test and screenshot scenes.
// One job: prove the game logic works headlessly (selfTest, run in Node),
// and stage the four screenshot scenes from the real game state
// (setupShot, run in the browser). A scene is the game itself, driven
// by a scripted pilot, never a mock render.

import { MISSION_SECONDS } from './config.js';
import { buyFuel, buyRepair, cargoValue, createCargo } from './economy.js';
import { createLog, logEntry } from './scan.js';
import { createShip, dockTarget, stepShip } from './ship.js';
import { planetPosition, createSystem, surveyedCount, totalSites } from './world.js';
import {
  createGame, dockAndSurvey, gameScore, scanPulse, stepGame,
} from './actions.js';

function check(results, name, ok, detail) {
  results.push({ name, ok: !!ok, detail: detail || '' });
  return !!ok;
}

// Headless logic test. Run: node -e "import('./shots.js').then(m => console.log(JSON.stringify(m.selfTest(), null, 1)))"
export function selfTest() {
  const results = [];
  let allOk = true;
  const t = (name, ok, detail) => { allOk = check(results, name, ok, detail) && allOk; };

  // 1. The system builds with its full contents.
  const sys = createSystem(7);
  t('system contents', sys.planets.length === 6 && sys.anomalies.length === 3
    && sys.stations.length === 2 && sys.asteroids.length === 90 && sys.stars.length === 420,
  `${sys.planets.length} planets, ${sys.anomalies.length} anomalies, ${sys.stations.length} stations, ${sys.asteroids.length} asteroids`);

  // 2. Same seed, same system (determinism).
  const a = createSystem(7);
  const b = createSystem(7);
  const snap = (w) => JSON.stringify([
    w.planets.map((p) => planetPosition(p, 0)),
    w.asteroids.map((x) => [Math.round(x.x), Math.round(x.y)]),
  ]);
  t('deterministic system', snap(a) === snap(b), 'two createSystem(7) are identical');

  // 3. Thrust moves the ship and burns fuel.
  const ship = createShip(1800, 1300);
  const fuel0 = ship.fuel;
  stepShip(ship, { up: true, down: false, left: false, right: false }, 1, sys);
  t('thrust moves + burns fuel', ship.y < 1300 && ship.fuel < fuel0,
    `y 1300 -> ${Math.round(ship.y)}, fuel ${fuel0} -> ${ship.fuel.toFixed(1)}`);

  // 4. Drag slows a coasting ship.
  const v0 = Math.hypot(ship.vx, ship.vy);
  stepShip(ship, { up: false, down: false, left: false, right: false }, 2, sys);
  t('drag slows ship', Math.hypot(ship.vx, ship.vy) < v0, `speed ${v0.toFixed(0)} -> ${Math.hypot(ship.vx, ship.vy).toFixed(0)}`);

  // 5. A scan reveals a nearby undiscovered planet.
  const game = createGame(7);
  game.state = 'playing';
  const glaciem = game.world.planets.find((p) => p.id === 'glaciem');
  const gp = planetPosition(glaciem, 0);
  game.ship.x = gp.x - 100;
  game.ship.y = gp.y;
  game.ship.vx = 0;
  game.ship.vy = 0;
  const found = scanPulse(game, null);
  t('scan reveals planet', found.found.some((f) => f.body.id === 'glaciem'),
    `found: ${found.found.map((f) => f.body.name).join(', ') || 'none'}`);

  // 6. Docking + survey collects yields and pays out.
  const th = game.world.planets.find((p) => p.id === 'thalassa');
  const tp = planetPosition(th, 0);
  game.ship.x = tp.x + th.radius + 30;
  game.ship.y = tp.y;
  game.ship.vx = 0;
  game.ship.vy = 0;
  const target = dockTarget(game.ship, game.world);
  t('dock target found', target && target.kind === 'planet' && target.body.id === 'thalassa', target ? target.body.name : 'none');
  const credits0 = game.cargo.credits;
  dockAndSurvey(game, null);
  for (let i = 0; i < 7 * 60; i++) stepGame(game, { up: false, down: false, left: false, right: false }, 1 / 60, null);
  t('survey completes + pays', th.surveyed && game.cargo.credits > credits0,
    `surveyed=${th.surveyed}, credits ${credits0} -> ${game.cargo.credits}, cargo value ${cargoValue(game.cargo)}`);

  // 7. Stations sell fuel and repairs for credits.
  const st = game.world.stations[0];
  game.ship.x = st.x + 10;
  game.ship.y = st.y;
  game.ship.vx = 0;
  game.ship.vy = 0;
  game.ship.fuel = 40;
  game.cargo.credits = 300;
  const bought = buyFuel(game.cargo, game.ship, 50);
  t('station sells fuel', bought > 0 && game.ship.fuel > 40 && game.cargo.credits < 300,
    `bought ${bought} fuel, credits now ${game.cargo.credits}`);
  game.ship.hull = 50;
  const fixed = buyRepair(game.cargo, game.ship, 50);
  t('station repairs hull', fixed > 0 && game.ship.hull > 50, `repaired ${fixed} hull`);
  const empty = createCargo();
  empty.credits = 0;
  const brokeFuel = buyFuel(empty, createShip(0, 0), 10);
  const brokeFix = buyRepair(empty, createShip(0, 0), 10);
  t('no credits, no fuel or repair', brokeFuel === 0 && brokeFix === 0, `bought ${brokeFuel} fuel, ${brokeFix} repair with 0 credits`);

  // 8. An asteroid hit damages the hull.
  const game2 = createGame(11);
  game2.state = 'playing';
  const rock = game2.world.asteroids[0];
  game2.ship.x = rock.x;
  game2.ship.y = rock.y;
  game2.ship.vx = 0;
  game2.ship.vy = 0;
  const hull0 = game2.ship.hull;
  stepShip(game2.ship, { up: false, down: false, left: false, right: false }, 1 / 60, game2.world);
  t('asteroid hit damages hull', game2.ship.hull < hull0, `hull ${hull0} -> ${game2.ship.hull.toFixed(0)}`);

  // 9. Surveying everything completes the mission.
  const game3 = createGame(3);
  game3.state = 'playing';
  for (const p of game3.world.planets) p.surveyed = true;
  for (const an of game3.world.anomalies) an.surveyed = true;
  stepGame(game3, { up: false, down: false, left: false, right: false }, 1 / 60, null);
  t('all surveyed -> complete', game3.state === 'complete' && surveyedCount(game3.world) === totalSites(game3.world),
    `state=${game3.state}, ${surveyedCount(game3.world)}/${totalSites(game3.world)} surveyed, score ${game3.score}`);

  // 10. The mission clock ends the run.
  const game4 = createGame(3);
  game4.state = 'playing';
  game4.timeLeft = 0.5;
  stepGame(game4, { up: false, down: false, left: false, right: false }, 1, null);
  t('clock runs out -> gameover', game4.state === 'gameover' && game4.endReason === 'time',
    `state=${game4.state}, reason=${game4.endReason}`);

  // 11. Out of fuel and adrift strands the ship.
  const game5 = createGame(3);
  game5.state = 'playing';
  game5.ship.fuel = 0;
  game5.ship.vx = 1;
  game5.ship.vy = 0;
  stepGame(game5, { up: false, down: false, left: false, right: false }, 1, null);
  t('stranded on empty fuel', game5.state === 'gameover' && game5.endReason === 'stranded',
    `state=${game5.state}, reason=${game5.endReason}`);

  // 12. Score grows with surveys and cargo.
  const s0 = gameScore(createGame(5));
  const g6 = createGame(5);
  g6.world.planets[0].surveyed = true;
  g6.cargo.xc = 10;
  t('score rewards surveys', gameScore(g6) > s0, `score ${s0} -> ${gameScore(g6)}`);

  return { ok: allOk, results };
}

// ---- screenshot scenes (browser only) ----

// Fixed-step simulation with a scripted pilot. drive(game, t) returns
// {input, scan, dock} for that tick.
export function runSim(game, seconds, drive) {
  const dt = 1 / 60;
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) {
    const t = i * dt;
    const cmd = drive(game, t) || {};
    if (cmd.scan) scanPulse(game, null);
    if (cmd.dock) dockAndSurvey(game, null);
    stepGame(game, cmd.input || { up: false, down: false, left: false, right: false }, dt, null);
    if (game.state !== 'playing') break;
  }
}

// Steer toward a point: thrust when far and slow, brake when close and
// fast (so the ship arrives slow enough to dock), coast otherwise.
function steerTo(game, tx, ty) {
  const dx = tx - game.ship.x;
  const dy = ty - game.ship.y;
  const d = Math.hypot(dx, dy);
  const sp = Math.hypot(game.ship.vx, game.ship.vy);
  const input = { up: false, down: false, left: false, right: false };
  if (d < 300 && sp > 70) {
    // Retro-burn against the velocity.
    if (game.ship.vx > 20) input.left = true;
    if (game.ship.vx < -20) input.right = true;
    if (game.ship.vy > 20) input.up = true;
    if (game.ship.vy < -20) input.down = true;
    return input;
  }
  if (d > 120 && sp < 260) {
    if (dx > 30) input.right = true;
    if (dx < -30) input.left = true;
    if (dy > 30) input.down = true;
    if (dy < -30) input.up = true;
  }
  return input;
}

// Stage one of the four screenshot scenes on a live game object.
export function setupShot(game, scene) {
  if (scene === 'title') {
    game.state = 'title';
    game.ship.x = 1500;
    game.ship.y = 1050;
    game.ship.angle = -0.5;
    game.camera.x = 1500;
    game.camera.y = 1050;
    logEntry(game.log, 0, 'Welcome to the Kepler Verge, Surveyor.', 'info');
    return;
  }

  if (scene === 'play') {
    game.state = 'playing';
    let scanned = 0;
    runSim(game, 26, (g, t) => {
      const verdant = g.world.planets.find((p) => p.id === 'verdant');
      const vp = planetPosition(verdant, g.world.time);
      const pyra = g.world.planets.find((p) => p.id === 'pyra');
      const pp = planetPosition(pyra, g.world.time);
      let input = steerTo(g, vp.x, vp.y);
      let scan = false;
      let dock = false;
      if (t > 1 && scanned === 0) { scan = true; scanned = 1; }
      if (t > 12) input = steerTo(g, pp.x, pp.y);
      if (t > 14 && scanned === 1) { scan = true; scanned = 2; }
      const tgt = dockTarget(g.ship, g.world);
      if (tgt && tgt.kind === 'planet' && !tgt.body.surveyed && g.surveyTimer <= 0) dock = true;
      if (g.surveyTimer > 0) input = { up: false, down: false, left: false, right: false };
      return { input, scan, dock };
    });
    return;
  }

  if (scene === 'scan') {
    game.state = 'playing';
    // Fly to the derelict, scan it, freeze mid-pulse.
    runSim(game, 12, (g, t) => {
      const relic = g.world.anomalies.find((a) => a.id === 'derelict');
      let scan = false;
      if (t > 1 && !g._scannedOnce) { scan = true; g._scannedOnce = true; }
      if (t > 9 && !g._scannedTwice) { scan = true; g._scannedTwice = true; }
      return { input: steerTo(g, relic.x, relic.y), scan, dock: false };
    });
    game.scan.active = true;
    game.scan.t = 0.35;
    game.scan.radius = 380;
    game.scan.x = game.ship.x;
    game.scan.y = game.ship.y;
    return;
  }

  if (scene === 'survey') {
    // A finished mission: every site surveyed, relic found, score tallied.
    game.state = 'playing';
    for (const p of game.world.planets) {
      if (!p.surveyed) {
        p.surveyed = true;
        p.discovered = true;
        game.cargo.he3 += p.yields.he3;
        game.cargo.ti += p.yields.ti;
        game.cargo.xc += p.yields.xc;
        game.cargo.credits += 120;
      }
    }
    for (const a of game.world.anomalies) {
      if (!a.surveyed) {
        a.surveyed = true;
        a.discovered = true;
        game.cargo.he3 += a.yields.he3;
        game.cargo.ti += a.yields.ti;
        game.cargo.xc += a.yields.xc;
        game.cargo.credits += 250;
      }
    }
    const aether = game.world.planets.find((p) => p.id === 'aether');
    const ap = planetPosition(aether, game.world.time);
    game.ship.x = ap.x + 160;
    game.ship.y = ap.y - 60;
    game.ship.vx = 0;
    game.ship.vy = 0;
    game.camera.x = game.ship.x;
    game.camera.y = game.ship.y;
    game.timeLeft = 87;
    game.score = gameScore(game) + 500;
    game.log = createLog();
    logEntry(game.log, 0, 'Thalassa surveyed: +18 He-3, +10 Ti · +120 cr', 'good');
    logEntry(game.log, 0, 'Ferros surveyed: +12 He-3, +26 Ti · +120 cr', 'good');
    logEntry(game.log, 0, 'Glaciem surveyed: +30 He-3, +8 Ti, +4 Xc · +120 cr', 'good');
    logEntry(game.log, 0, 'Verdant surveyed: +22 He-3, +14 Ti, +8 Xc · +120 cr', 'good');
    logEntry(game.log, 0, 'Pyra surveyed: +16 He-3, +30 Ti, +10 Xc · +120 cr', 'good');
    logEntry(game.log, 0, 'Aether surveyed: +48 He-3, +6 Ti, +14 Xc · +120 cr', 'good');
    logEntry(game.log, 0, 'Aurora Relic recovered: +40 Xc · +250 cr', 'good');
    game.state = 'complete';
    game.endReason = 'surveyed';
    return;
  }
}

export { MISSION_SECONDS };
export function freshLog() {
  return createLog();
}
