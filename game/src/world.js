// Nova Drift — the star system.
// One job: build the Kepler Verge from a seed (star, planets on orbits,
// stations, asteroid belts, hidden anomalies) and advance it in time.

import { ASTEROID_COUNT, ANOMALIES, PLANETS, STATIONS, WORLD_W, WORLD_H } from './config.js';
import { mulberry32, range } from './random.js';

// A planet's current position from its orbit angle and the elapsed time.
export function planetPosition(planet, t) {
  const a = planet.angle + planet.speed * t;
  return {
    x: WORLD_W / 2 + Math.cos(a) * planet.orbitR,
    y: WORLD_H / 2 + Math.sin(a) * planet.orbitR * 0.82,
  };
}

export function createSystem(seed) {
  const rng = mulberry32(seed);
  const star = { x: WORLD_W / 2, y: WORLD_H / 2, radius: 110 };

  const planets = PLANETS.map((p) => ({
    ...p,
    yields: { ...p.yields },
    surveyed: false,
    discovered: p.orbitR <= 520, // inner planets are charted; outer ones need a scan
    spin: range(rng, 0, Math.PI * 2),
  }));

  const stations = STATIONS.map((s) => ({ ...s }));

  const anomalies = ANOMALIES.map((a) => ({
    ...a,
    yields: { ...a.yields },
    discovered: false,
    surveyed: false,
  }));

  // Two asteroid belts: one between Ferros and Glaciem, one past Aether.
  const asteroids = [];
  for (let i = 0; i < ASTEROID_COUNT; i++) {
    const belt = i % 2 === 0 ? 620 : 1330;
    const a = range(rng, 0, Math.PI * 2);
    const r = belt + range(rng, -70, 70);
    asteroids.push({
      x: WORLD_W / 2 + Math.cos(a) * r,
      y: WORLD_H / 2 + Math.sin(a) * r * 0.82,
      r: range(rng, 7, 18),
      vx: range(rng, -6, 6),
      vy: range(rng, -6, 6),
      rot: range(rng, 0, Math.PI * 2),
      spin: range(rng, -0.4, 0.4),
      shade: range(rng, 0.55, 1),
    });
  }

  // Background stars, three parallax layers, fixed per seed.
  const stars = [];
  for (let i = 0; i < 420; i++) {
    stars.push({
      x: range(rng, 0, WORLD_W),
      y: range(rng, 0, WORLD_H),
      layer: i % 3,
      size: range(rng, 0.6, 2.2),
      tw: range(rng, 0, Math.PI * 2),
    });
  }

  return { seed, star, planets, stations, anomalies, asteroids, stars, time: 0 };
}

// Advance orbits and asteroid drift by dt seconds.
export function stepSystem(world, dt) {
  world.time += dt;
  for (const a of world.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.spin * dt;
    if (a.x < 40) a.x = WORLD_W - 40;
    if (a.x > WORLD_W - 40) a.x = 40;
    if (a.y < 40) a.y = WORLD_H - 40;
    if (a.y > WORLD_H - 40) a.y = 40;
  }
}

export function undiscoveredCount(world) {
  let n = 0;
  for (const p of world.planets) if (!p.discovered) n++;
  for (const a of world.anomalies) if (!a.discovered) n++;
  return n;
}

export function surveyedCount(world) {
  let n = 0;
  for (const p of world.planets) if (p.surveyed) n++;
  for (const a of world.anomalies) if (a.surveyed) n++;
  return n;
}

export function totalSites(world) {
  return world.planets.length + world.anomalies.length;
}

export function relicFound(world) {
  const relic = world.anomalies.find((a) => a.id === 'relic');
  return relic ? relic.surveyed : false;
}

export function allSurveyed(world) {
  return surveyedCount(world) === totalSites(world);
}
