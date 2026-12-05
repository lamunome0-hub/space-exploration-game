// Nova Drift — the scanner.
// One job: the scan pulse that reveals hidden sites, and the discovery
// log entries a scan (or a survey) writes.

import { SCAN_COOLDOWN, SCAN_RADIUS, SCAN_REVEAL_RADIUS } from './config.js';
import { planetPosition } from './world.js';

export function createScan() {
  return {
    cooldown: 0,
    active: false, // a pulse is expanding right now
    x: 0, y: 0,
    radius: 0,
    t: 0,
  };
}

export function stepScan(scan, dt) {
  if (scan.cooldown > 0) scan.cooldown -= dt;
  if (scan.active) {
    scan.t += dt;
    scan.radius = Math.min(SCAN_RADIUS, scan.radius + 900 * dt);
    if (scan.t > 0.9) scan.active = false;
  }
}

// Fire a scan pulse from the ship. Returns the sites it revealed
// (planets and anomalies inside the reveal radius), each once.
export function triggerScan(scan, ship, world) {
  if (scan.cooldown > 0) return [];
  scan.cooldown = SCAN_COOLDOWN;
  scan.active = true;
  scan.x = ship.x;
  scan.y = ship.y;
  scan.radius = 30;
  scan.t = 0;
  const found = [];
  for (const p of world.planets) {
    if (p.discovered) continue;
    const pos = planetPosition(p, world.time);
    if (Math.hypot(pos.x - ship.x, pos.y - ship.y) <= SCAN_REVEAL_RADIUS) {
      p.discovered = true;
      found.push({ kind: 'planet', body: p });
    }
  }
  for (const a of world.anomalies) {
    if (a.discovered) continue;
    if (Math.hypot(a.x - ship.x, a.y - ship.y) <= SCAN_REVEAL_RADIUS) {
      a.discovered = true;
      found.push({ kind: 'anomaly', body: a });
    }
  }
  return found;
}

// A discovery log. Entries are {time, text, tone}.
export function createLog() {
  return { entries: [] };
}

export function logEntry(log, time, text, tone) {
  log.entries.push({ time, text, tone: tone || 'info' });
  if (log.entries.length > 7) log.entries.shift();
}

export function formatClock(secondsLeft) {
  const s = Math.max(0, Math.ceil(secondsLeft));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `T-${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}
