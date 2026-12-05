// Nova Drift — the survey ship.
// One job: the SS Lumen's motion (thrust with drift), fuel, hull and
// collisions, plus docking checks against planets and stations.

import {
  SHIP_DRAG,
  SHIP_FUEL_BURN,
  SHIP_MAX_FUEL,
  SHIP_MAX_HULL,
  SHIP_MAX_SPEED,
  SHIP_RADIUS,
  SHIP_THRUST,
  SHIP_DOCK_SPEED,
  WORLD_W,
  WORLD_H,
} from './config.js';
import { planetPosition } from './world.js';

export function createShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2, // nose up
    fuel: SHIP_MAX_FUEL,
    hull: SHIP_MAX_HULL,
    thrusting: false,
    thrustLevel: 0,
    invulnerable: 0, // seconds of post-hit grace
    dockedAt: null,
  };
}

function clampSpeed(ship) {
  const sp = Math.hypot(ship.vx, ship.vy);
  if (sp > SHIP_MAX_SPEED) {
    ship.vx = (ship.vx / sp) * SHIP_MAX_SPEED;
    ship.vy = (ship.vy / sp) * SHIP_MAX_SPEED;
  }
}

// Step the ship one tick. input: {up,down,left,right} booleans.
// Returns events: [{type:'collide', damage, what} | {type:'stranded'}].
export function stepShip(ship, input, dt, world) {
  const events = [];
  ship.thrusting = false;
  ship.thrustLevel = 0;
  if (ship.dockedAt) return events;

  let ax = 0;
  let ay = 0;
  if (input.up) ay -= 1;
  if (input.down) ay += 1;
  if (input.left) ax -= 1;
  if (input.right) ax += 1;
  const len = Math.hypot(ax, ay);
  if (len > 0 && ship.fuel > 0) {
    ax /= len;
    ay /= len;
    ship.vx += ax * SHIP_THRUST * dt;
    ship.vy += ay * SHIP_THRUST * dt;
    ship.angle = Math.atan2(ay, ax);
    ship.thrusting = true;
    ship.thrustLevel = 1;
    ship.fuel = Math.max(0, ship.fuel - SHIP_FUEL_BURN * dt);
  }

  // Drag: space is not empty here — gentle, so drift stays visible.
  const drag = Math.exp(-SHIP_DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  clampSpeed(ship);
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // World edge: soft bounce, the Verge is charted space.
  if (ship.x < 30) { ship.x = 30; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD_W - 30) { ship.x = WORLD_W - 30; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 30) { ship.y = 30; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD_H - 30) { ship.y = WORLD_H - 30; ship.vy = -Math.abs(ship.vy) * 0.5; }

  if (ship.invulnerable > 0) ship.invulnerable -= dt;

  // Collisions: asteroids hurt, planets and the star push the ship away.
  if (ship.invulnerable <= 0) {
    for (const a of world.asteroids) {
      const dx = ship.x - a.x;
      const dy = ship.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d < SHIP_RADIUS + a.r) {
        const dmg = 9 + Math.min(10, Math.hypot(ship.vx, ship.vy) / 40);
        ship.hull = Math.max(0, ship.hull - dmg);
        ship.invulnerable = 1.2;
        // Bounce off the rock.
        const nx = dx / (d || 1);
        const ny = dy / (d || 1);
        ship.vx = nx * 140;
        ship.vy = ny * 140;
        events.push({ type: 'collide', damage: Math.round(dmg), what: 'asteroid' });
        break;
      }
    }
  }
  for (const p of world.planets) {
    const pos = planetPosition(p, world.time);
    const dx = ship.x - pos.x;
    const dy = ship.y - pos.y;
    const d = Math.hypot(dx, dy);
    const min = p.radius + SHIP_RADIUS + 2;
    if (d < min && d > 0.01) {
      const nx = dx / d;
      const ny = dy / d;
      ship.x = pos.x + nx * min;
      ship.y = pos.y + ny * min;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= into * nx * 1.6;
        ship.vy -= into * ny * 1.6;
      }
    }
  }
  const sdx = ship.x - world.star.x;
  const sdy = ship.y - world.star.y;
  const sd = Math.hypot(sdx, sdy);
  const smin = world.star.radius + SHIP_RADIUS + 6;
  if (sd < smin && sd > 0.01) {
    ship.x = world.star.x + (sdx / sd) * smin;
    ship.y = world.star.y + (sdy / sd) * smin;
    ship.vx *= 0.9;
    ship.vy *= 0.9;
  }

  if (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 4 && !ship.dockedAt) {
    events.push({ type: 'stranded' });
  }
  return events;
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

// Nearest dockable body within range, or null. Docking needs a slow approach.
export function dockTarget(ship, world) {
  const speed = shipSpeed(ship);
  if (speed > SHIP_DOCK_SPEED) return null;
  for (const p of world.planets) {
    const pos = planetPosition(p, world.time);
    const d = Math.hypot(ship.x - pos.x, ship.y - pos.y);
    if (d < p.radius + 70) return { kind: 'planet', body: p, x: pos.x, y: pos.y };
  }
  for (const s of world.stations) {
    const d = Math.hypot(ship.x - s.x, ship.y - s.y);
    if (d < 90) return { kind: 'station', body: s, x: s.x, y: s.y };
  }
  return null;
}
