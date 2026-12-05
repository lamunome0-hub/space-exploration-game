// Nova Drift — canvas rendering.
// One job: draw the whole game in one frame — space, star, planets,
// stations, anomalies, asteroids, the ship, effects and the minimap —
// from the game state, never changing it.

import { VIEW_H, VIEW_W, WORLD_H, WORLD_W } from './config.js';
import { planetPosition } from './world.js';

function toScreen(camera, x, y) {
  return { x: x - camera.x + VIEW_W / 2, y: y - camera.y + VIEW_H / 2 };
}

function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function ring(ctx, x, y, r, stroke, width) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width || 1;
  ctx.stroke();
}

function drawStarfield(ctx, world, camera, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#050914');
  g.addColorStop(0.55, '#0a1030');
  g.addColorStop(1, '#12082b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Nebula blobs, fixed in world space, drawn very faint.
  ctx.save();
  ctx.globalAlpha = 0.16;
  for (const [nx, ny, nr, col] of [
    [900, 500, 420, '#3b2d7a'],
    [2600, 1800, 520, '#173d5e'],
    [1900, 2200, 380, '#5e2a4a'],
  ]) {
    const s = toScreen(camera, nx, ny);
    const rg = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, nr);
    rg.addColorStop(0, col);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(s.x, s.y, nr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Parallax stars: layer 0 moves least, layer 2 most. Positions wrap so
  // the field tiles as the camera moves across the system.
  for (const st of world.stars) {
    const par = 0.25 + st.layer * 0.3;
    const wrapW = WORLD_W + 200;
    const wrapH = WORLD_H + 200;
    const x = (((st.x - camera.x * par) % wrapW) + wrapW) % wrapW - 100;
    const y = (((st.y - camera.y * par) % wrapH) + wrapH) % wrapH - 100;
    const twinkle = 0.55 + 0.45 * Math.sin(time * 1.5 + st.tw);
    ctx.globalAlpha = twinkle * (0.5 + st.layer * 0.25);
    ctx.fillStyle = '#dfe9ff';
    ctx.fillRect(x, y, st.size, st.size);
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, world, camera, time) {
  const s = toScreen(camera, world.star.x, world.star.y);
  const pulse = 1 + 0.03 * Math.sin(time * 2);
  const r = world.star.radius * pulse;
  const glow = ctx.createRadialGradient(s.x, s.y, r * 0.4, s.x, s.y, r * 2.4);
  glow.addColorStop(0, 'rgba(255, 214, 120, 0.55)');
  glow.addColorStop(0.5, 'rgba(255, 150, 60, 0.18)');
  glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r * 2.4, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(s.x - r * 0.25, s.y - r * 0.25, r * 0.1, s.x, s.y, r);
  body.addColorStop(0, '#fff7d6');
  body.addColorStop(0.6, '#ffd76a');
  body.addColorStop(1, '#ff9a3c');
  circle(ctx, s.x, s.y, r, body);
  ctx.fillStyle = 'rgba(255, 240, 200, 0.9)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HELIOS PRIME', s.x, s.y + r + 20);
}

function drawPlanet(ctx, world, camera, time, planet) {
  if (!planet.discovered) return;
  const pos = planetPosition(planet, world.time);
  const s = toScreen(camera, pos.x, pos.y);
  const r = planet.radius;

  // Orbit ring.
  ctx.save();
  ctx.strokeStyle = 'rgba(140, 170, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(
    VIEW_W / 2 - (camera.x - WORLD_W / 2),
    VIEW_H / 2 - (camera.y - WORLD_H / 2),
    planet.orbitR, planet.orbitR * 0.82, 0, 0, Math.PI * 2,
  );
  ctx.stroke();
  ctx.restore();

  // Atmosphere glow.
  const glow = ctx.createRadialGradient(s.x, s.y, r * 0.8, s.x, s.y, r * 1.6);
  glow.addColorStop(0, planet.color + '44');
  glow.addColorStop(1, planet.color + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r * 1.6, 0, Math.PI * 2);
  ctx.fill();

  // Body with a light-side gradient.
  const body = ctx.createRadialGradient(s.x - r * 0.4, s.y - r * 0.4, r * 0.1, s.x, s.y, r);
  body.addColorStop(0, planet.color);
  body.addColorStop(1, planet.dark);
  circle(ctx, s.x, s.y, r, body);

  // Surface marks, rotating slowly with the planet's spin.
  ctx.save();
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = planet.dark;
  ctx.lineWidth = 3;
  if (planet.id === 'aether') {
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(s.x - r, s.y + i * r * 0.32);
      ctx.bezierCurveTo(s.x - r * 0.3, s.y + i * r * 0.32 - 6, s.x + r * 0.3, s.y + i * r * 0.32 + 6, s.x + r, s.y + i * r * 0.32);
      ctx.stroke();
    }
  } else {
    const sp = planet.spin + world.time * 0.02;
    for (let i = 0; i < 4; i++) {
      const a = sp + (i * Math.PI * 2) / 4;
      const cx = s.x + Math.cos(a) * r * 0.45;
      const cy = s.y + Math.sin(a) * r * 0.45;
      circle(ctx, cx, cy, r * 0.16, planet.dark);
    }
  }
  // Terminator: the night side.
  ctx.fillStyle = 'rgba(2, 6, 18, 0.35)';
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, -0.4, Math.PI - 0.4);
  ctx.fill();
  ctx.restore();

  ring(ctx, s.x, s.y, r, 'rgba(255,255,255,0.25)', 1);

  // Label and survey mark.
  ctx.fillStyle = planet.surveyed ? '#8dff9e' : '#eaf2ff';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${planet.surveyed ? '✓ ' : ''}${planet.name.toUpperCase()}`, s.x, s.y + r + 20);
  ctx.fillStyle = 'rgba(220, 232, 255, 0.75)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(planet.kind, s.x, s.y + r + 37);
}

function drawStation(ctx, camera, station, time) {
  const s = toScreen(camera, station.x, station.y);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(Math.sin(time * 0.5) * 0.06);
  ctx.fillStyle = '#1b2b4a';
  ctx.strokeStyle = '#7fd4ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const px = Math.cos(a) * 26;
    const py = Math.sin(a) * 26;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7fd4ff';
  ctx.fillRect(-14, -3, 28, 6);
  ctx.fillRect(-3, -14, 6, 28);
  const blink = 0.5 + 0.5 * Math.sin(time * 3);
  circle(ctx, 0, 0, 4 + blink * 2, `rgba(255, 220, 120, ${0.5 + blink * 0.5})`);
  ctx.restore();
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(station.name.toUpperCase(), s.x, s.y + 44);
  ctx.fillStyle = 'rgba(220, 232, 255, 0.7)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('Fuel · Repairs', s.x, s.y + 59);
}

function drawAnomaly(ctx, camera, anomaly, time) {
  if (!anomaly.discovered) return;
  const s = toScreen(camera, anomaly.x, anomaly.y);
  const pulse = 0.6 + 0.4 * Math.sin(time * 2.5);
  if (anomaly.kind === 'Artifact') {
    const glow = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, 60);
    glow.addColorStop(0, `rgba(190, 140, 255, ${0.5 * pulse + 0.2})`);
    glow.addColorStop(1, 'rgba(190, 140, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(time * 0.4);
    ctx.fillStyle = '#c9a6ff';
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(12, 0);
    ctx.lineTo(0, 18);
    ctx.lineTo(-12, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (anomaly.kind === 'Comet') {
    const tail = ctx.createLinearGradient(s.x, s.y, s.x - 70, s.y + 30);
    tail.addColorStop(0, 'rgba(180, 230, 255, 0.7)');
    tail.addColorStop(1, 'rgba(180, 230, 255, 0)');
    ctx.strokeStyle = tail;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x - 70, s.y + 30);
    ctx.stroke();
    circle(ctx, s.x, s.y, 11, '#cfeeff');
    circle(ctx, s.x - 3, s.y - 3, 4, '#ffffff');
  } else {
    // Derelict freighter: a broken hull, dark with a blinking beacon.
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(0.5);
    ctx.fillStyle = '#5a6274';
    ctx.fillRect(-26, -7, 52, 14);
    ctx.fillStyle = '#3a4152';
    ctx.fillRect(-26, -7, 16, 14);
    ctx.fillStyle = '#8a93a6';
    ctx.fillRect(8, -4, 12, 8);
    circle(ctx, 30, 0, 3 + pulse * 2, `rgba(255, 90, 90, ${0.6 + pulse * 0.4})`);
    ctx.restore();
  }
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${anomaly.surveyed ? '✓ ' : ''}${anomaly.name.toUpperCase()}`, s.x, s.y + 42);
  ctx.fillStyle = 'rgba(220, 232, 255, 0.7)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(anomaly.kind, s.x, s.y + 57);
}

function drawAsteroids(ctx, world, camera) {
  for (const a of world.asteroids) {
    const s = toScreen(camera, a.x, a.y);
    if (s.x < -40 || s.x > VIEW_W + 40 || s.y < -40 || s.y > VIEW_H + 40) continue;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(a.rot);
    ctx.fillStyle = `rgb(${Math.round(110 * a.shade)}, ${Math.round(108 * a.shade)}, ${Math.round(118 * a.shade)})`;
    ctx.beginPath();
    ctx.moveTo(-a.r, -a.r * 0.4);
    ctx.lineTo(-a.r * 0.3, -a.r);
    ctx.lineTo(a.r * 0.7, -a.r * 0.6);
    ctx.lineTo(a.r, a.r * 0.2);
    ctx.lineTo(a.r * 0.4, a.r);
    ctx.lineTo(-a.r * 0.6, a.r * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawShip(ctx, ship, camera, time) {
  const s = toScreen(camera, ship.x, ship.y);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 14 + Math.random() * 10;
    const flame = ctx.createLinearGradient(-10, 0, -10 - flick, 0);
    flame.addColorStop(0, 'rgba(255, 220, 130, 0.95)');
    flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(-10 - flick, 0);
    ctx.lineTo(-10, 5);
    ctx.closePath();
    ctx.fill();
  }
  if (ship.invulnerable > 0 && Math.floor(time * 12) % 2 === 0) {
    ring(ctx, 0, 0, 24, 'rgba(140, 220, 255, 0.8)', 2);
  }
  ctx.fillStyle = '#f2f6ff';
  ctx.strokeStyle = '#ff8c42';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(17, 0);
  ctx.lineTo(-11, 11);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-11, -11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  circle(ctx, 6, 0, 3.5, '#37c8ff');
  ctx.restore();
}

function drawParticles(ctx, camera, particles) {
  for (const p of particles) {
    const s = toScreen(camera, p.x, p.y);
    const a = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = a;
    circle(ctx, s.x, s.y, p.size * a + 0.5, p.color);
  }
  ctx.globalAlpha = 1;
}

function drawScan(ctx, scan, camera) {
  if (!scan.active) return;
  const s = toScreen(camera, scan.x, scan.y);
  const a = Math.max(0, 1 - scan.t / 0.9);
  ring(ctx, s.x, s.y, scan.radius, `rgba(80, 220, 255, ${0.7 * a})`, 3);
  ring(ctx, s.x, s.y, scan.radius * 0.6, `rgba(80, 220, 255, ${0.35 * a})`, 1.5);
}

function drawMinimap(ctx, world, ship) {
  const mw = 200;
  const mh = 146;
  const mx = VIEW_W - mw - 16;
  const my = 16;
  ctx.save();
  ctx.fillStyle = 'rgba(4, 10, 24, 0.72)';
  ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = 'rgba(140, 170, 255, 0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(mx, my, mw, mh);
  const sx = (x) => mx + (x / WORLD_W) * mw;
  const sy = (y) => my + (y / WORLD_H) * mh;
  circle(ctx, sx(world.star.x), sy(world.star.y), 5, '#ffd76a');
  for (const p of world.planets) {
    if (!p.discovered) continue;
    const pos = planetPosition(p, world.time);
    circle(ctx, sx(pos.x), sy(pos.y), p.surveyed ? 4 : 3, p.surveyed ? '#8dff9e' : p.color);
  }
  for (const st of world.stations) {
    ctx.fillStyle = '#7fd4ff';
    ctx.fillRect(sx(st.x) - 2.5, sy(st.y) - 2.5, 5, 5);
  }
  for (const a of world.anomalies) {
    if (!a.discovered) continue;
    circle(ctx, sx(a.x), sy(a.y), 3, '#c9a6ff');
  }
  // Ship marker: a small white triangle pointing along its heading.
  ctx.save();
  ctx.translate(sx(ship.x), sy(ship.y));
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, 4);
  ctx.lineTo(-4, -4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(220, 232, 255, 0.8)';
  ctx.font = '10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('KEPLER VERGE', mx + 6, my + mh - 7);
  ctx.restore();
}

// The full frame. game: {world, ship, scan, camera, particles, time}.
export function drawGame(ctx, game) {
  const { world, ship, scan, camera, particles, time } = game;
  drawStarfield(ctx, world, camera, time);
  drawStar(ctx, world, camera, time);
  for (const p of world.planets) drawPlanet(ctx, world, camera, time, p);
  for (const st of world.stations) drawStation(ctx, camera, st, time);
  for (const a of world.anomalies) drawAnomaly(ctx, camera, a, time);
  drawAsteroids(ctx, world, camera);
  drawScan(ctx, scan, camera);
  drawParticles(ctx, camera, particles);
  drawShip(ctx, ship, camera, time);
  drawMinimap(ctx, world, ship);
}
