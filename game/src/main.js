// Nova Drift — the live game.
// One job: wire the state (actions.js) to the screen — the animation
// loop, the HUD, the title/complete/game-over overlays and the station
// panel — plus the ?shot= mode that stages one screenshot scene and
// draws a single frame.

import { GAME_NAME, GAME_TAGLINE, MISSION_SECONDS, RANKS, SHIP_NAME } from './config.js';
import {
  createGame, dockAndSurvey, gameScore, leaveStation, refuel, repair,
  scanPulse, stepGame, wealth,
} from './actions.js';
import { clearPressed, createInput } from './input.js';
import { formatClock } from './scan.js';
import { dockTarget } from './ship.js';
import { surveyedCount, totalSites } from './world.js';
import { drawGame } from './render.js';
import { setupShot } from './shots.js';
import {
  createAudio, playAlarm, playChime, playClick, playDock, playHit,
  playPing, setThrust, unlockAudio,
} from './audio.js';

const $ = (id) => document.getElementById(id);

function rankFor(score) {
  let title = RANKS[0].title;
  for (const r of RANKS) if (score >= r.min) title = r.title;
  return title;
}

function startGame() {
  const params = new URLSearchParams(window.location.search);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const seed = Number(params.get('seed') || 7);
  const game = createGame(seed);
  const input = createInput();
  const audio = createAudio();
  const shot = params.get('shot');

  // ---- HUD ----
  function updateHUD() {
    $('fuel-fill').style.width = `${game.ship.fuel}%`;
    $('fuel-text').textContent = `${Math.round(game.ship.fuel)}`;
    $('hull-fill').style.width = `${game.ship.hull}%`;
    $('hull-text').textContent = `${Math.round(game.ship.hull)}`;
    $('credits').textContent = `${game.cargo.credits} cr`;
    $('cargo').textContent = `He-3 ${game.cargo.he3} · Ti ${game.cargo.ti} · Xc ${game.cargo.xc} · value ${wealth(game) - game.cargo.credits} cr`;
    $('clock').textContent = formatClock(game.timeLeft);
    $('clock').classList.toggle('danger', game.timeLeft < 60);
    $('discoveries').textContent = `${surveyedCount(game.world)}/${totalSites(game.world)} surveyed`;
    $('score').textContent = `Score ${game.score}`;
    const scanEl = $('scan-state');
    scanEl.textContent = game.scan.cooldown > 0 ? `SCAN ${Math.ceil(game.scan.cooldown)}s` : 'SCAN ready [E]';
    scanEl.classList.toggle('ready', game.scan.cooldown <= 0);

    const list = $('log-list');
    list.innerHTML = '';
    for (const e of game.log.entries) {
      const li = document.createElement('li');
      li.className = `log-${e.tone}`;
      li.textContent = e.text;
      list.appendChild(li);
    }

    const dock = game.state === 'playing' && !game.dockedAt && dockTarget(game.ship, game.world);
    $('dock-prompt').style.display = dock ? 'block' : 'none';
    if (dock) {
      $('dock-prompt').textContent = dock.kind === 'station'
        ? `Press F — dock at ${dock.body.name}`
        : `Press F — survey ${dock.body.name}`;
    }
    const station = game.state === 'playing' && game.dockedAt && game.dockedAt.kind === 'station';
    $('station-panel').style.display = station ? 'block' : 'none';
    if (station) {
      $('station-name').textContent = game.dockedAt.body.name;
      $('station-fuel').textContent = `Fuel ${Math.round(game.ship.fuel)}/100 — 4 cr/unit`;
      $('station-hull').textContent = `Hull ${Math.round(game.ship.hull)}/100 — 2 cr/point`;
      $('station-credits').textContent = `${game.cargo.credits} cr`;
    }
  }

  // ---- Overlays ----
  function showOverlay(kind) {
    const ov = $('overlay');
    ov.style.display = 'flex';
    if (kind === 'title') {
      $('overlay-title').textContent = GAME_NAME;
      $('overlay-sub').textContent = GAME_TAGLINE;
      $('overlay-body').innerHTML = [
        `Pilot the survey ship <b>${SHIP_NAME}</b> across the Kepler Verge.`,
        'Scan planets to chart them, dock to survey, and find the <b>Aurora Relic</b> before the mission clock runs out.',
        'Fuel is the real route-planner: thrust burns it, stations sell it.',
        '<b>WASD / arrows</b> thrust &nbsp;·&nbsp; <b>E</b> scan &nbsp;·&nbsp; <b>F</b> dock / survey &nbsp;·&nbsp; <b>P</b> pause &nbsp;·&nbsp; <b>M</b> mute',
      ].join('<br>');
      $('overlay-action').textContent = 'Click or press Enter to launch';
    } else if (kind === 'complete') {
      $('overlay-title').textContent = 'SURVEY COMPLETE';
      $('overlay-sub').textContent = `Rank: ${rankFor(game.score)}`;
      $('overlay-body').innerHTML = [
        `All ${totalSites(game.world)} sites surveyed — including the Aurora Relic.`,
        `Score <b>${game.score}</b> · Cargo value <b>${wealth(game) - game.cargo.credits} cr</b> · Time left <b>${formatClock(game.timeLeft)}</b>`,
        'The Kepler Verge is charted. The Lumen flies home a legend.',
      ].join('<br>');
      $('overlay-action').textContent = 'Press Enter to fly again';
    } else if (kind === 'paused') {
      $('overlay-title').textContent = 'PAUSED';
      $('overlay-sub').textContent = '';
      $('overlay-body').textContent = 'The Lumen holds position.';
      $('overlay-action').textContent = 'Press P to resume';
    } else {
      const why = {
        time: 'The mission clock ran out over the Verge.',
        hull: 'The Lumen broke apart on the rocks.',
        stranded: 'Out of fuel, adrift between the stars.',
      }[game.endReason] || 'Mission over.';
      $('overlay-title').textContent = 'MISSION FAILED';
      $('overlay-sub').textContent = why;
      $('overlay-body').innerHTML = [
        `${surveyedCount(game.world)}/${totalSites(game.world)} sites surveyed · Score <b>${game.score}</b>`,
        'The Verge keeps its secrets — for now.',
      ].join('<br>');
      $('overlay-action').textContent = 'Press Enter to try again';
    }
  }

  function hideOverlay() {
    $('overlay').style.display = 'none';
  }

  // ---- Station panel buttons ----
  $('btn-fuel').addEventListener('click', () => {
    unlockAudio(audio);
    const n = refuel(game, 25);
    if (n > 0) playDock(audio);
    updateHUD();
  });
  $('btn-repair').addEventListener('click', () => {
    unlockAudio(audio);
    const n = repair(game, 25);
    if (n > 0) playDock(audio);
    updateHUD();
  });
  $('btn-undock').addEventListener('click', () => {
    unlockAudio(audio);
    leaveStation(game);
    playClick(audio);
    updateHUD();
  });
  $('overlay').addEventListener('click', () => {
    unlockAudio(audio);
    if (game.state === 'title' || game.state === 'complete' || game.state === 'gameover') launch();
  });

  const hooks = {
    collide: () => playHit(audio),
    discover: () => playChime(audio),
    surveyed: () => playChime(audio),
    surveyStart: () => playDock(audio),
    station: () => playDock(audio),
    warn: () => playAlarm(audio),
    complete: () => { playChime(audio); showOverlay('complete'); },
    gameover: () => { playAlarm(audio); showOverlay('gameover'); },
  };

  function launch() {
    if (game.state === 'title') {
      game.state = 'playing';
      hideOverlay();
      playClick(audio);
    } else if (game.state === 'complete' || game.state === 'gameover') {
      const fresh = createGame((Math.random() * 1e9) | 0);
      Object.keys(fresh).forEach((k) => { game[k] = fresh[k]; });
      game.state = 'playing';
      hideOverlay();
      playClick(audio);
    }
  }

  // ---- Screenshot mode: stage one scene, draw one frame, stop. ----
  if (shot) {
    setupShot(game, shot);
    if (game.state === 'title') showOverlay('title');
    if (game.state === 'complete') showOverlay('complete');
    if (game.state === 'gameover') showOverlay('gameover');
    if (game.state === 'playing') hideOverlay(); // the overlay div is visible by default in the HTML
    updateHUD();
    drawGame(ctx, game);
    window.__game = game;
    return;
  }

  // ---- Live loop ----
  showOverlay('title');
  updateHUD();
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    if (input.pressed.start) launch();
    if (input.pressed.mute) {
      audio.muted = !audio.muted;
      setThrust(audio, false);
    }
    if (input.pressed.pause && game.state === 'playing') {
      game.state = 'paused';
      showOverlay('paused');
    } else if (input.pressed.pause && game.state === 'paused') {
      game.state = 'playing';
      hideOverlay();
    }

    if (game.state === 'playing') {
      unlockAudio(audio);
      if (input.pressed.scan) {
        const r = scanPulse(game, hooks);
        if (r.ready) playPing(audio);
      }
      if (input.pressed.dock) dockAndSurvey(game, hooks);
      stepGame(game, input, dt, hooks);
      setThrust(audio, game.ship.thrusting && game.state === 'playing');
    } else {
      setThrust(audio, false);
    }

    updateHUD();
    drawGame(ctx, game);
    clearPressed(input);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.__game = game;
}

startGame();
export { MISSION_SECONDS };
