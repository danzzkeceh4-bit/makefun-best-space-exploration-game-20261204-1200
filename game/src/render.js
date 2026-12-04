// Starlight Salvage — everything drawn: the sector (nebulae, starfield,
// planets, derelicts, asteroids), the ship Kestrel-9, the mining beam, the
// HUD (Fuel / Ore / Credits / Hull), the discovery log, the minimap and the
// title / win / lose overlays. Canvas 2D only, no images, no network.

import { CONFIG, COLORS } from './config.js';
import { formatClock, scoreOf, surveySites } from './world.js';

function bar(ctx, x, y, w, h, frac, color, label, valueText) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * Math.min(1, Math.max(0, frac))), h - 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w - 6, y + h / 2 + 0.5);
  ctx.textAlign = 'left';
}

function drawNebulae(ctx, camera, world) {
  for (const n of world.nebulae) {
    const p = camera.worldToScreen(n.x, n.y);
    if (p.x < -n.radius || p.y < -n.radius || p.x > camera.viewWidth + n.radius || p.y > camera.viewHeight + n.radius) continue;
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, n.radius);
    g.addColorStop(0, `hsla(${n.hue}, 70%, 55%, ${n.alpha})`);
    g.addColorStop(1, `hsla(${n.hue}, 70%, 55%, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, n.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStars(ctx, camera, world) {
  for (const s of world.stars) {
    const p = camera.worldToScreen(s.x, s.y);
    if (p.x < 0 || p.y < 0 || p.x > camera.viewWidth || p.y > camera.viewHeight) continue;
    const tw = 0.55 + 0.45 * Math.sin(world.time * 1.5 + s.twinkle);
    ctx.globalAlpha = tw;
    ctx.fillStyle = s.warm ? '#ffe9b0' : '#dbe7ff';
    ctx.fillRect(p.x, p.y, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

function drawPlanet(ctx, camera, site, time) {
  const p = camera.worldToScreen(site.x, site.y);
  const r = site.radius;
  if (p.x < -r * 2 || p.y < -r * 2 || p.x > camera.viewWidth + r * 2 || p.y > camera.viewHeight + r * 2) return;
  const g = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.35, r * 0.1, p.x, p.y, r);
  g.addColorStop(0, lighten(site.color));
  g.addColorStop(0.55, site.color);
  g.addColorStop(1, shade(site.color));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  // Surface bands, so each world reads as a place, not a flat disc.
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#000';
  ctx.fillRect(p.x - r, p.y - r * 0.25, r * 2, r * 0.4);
  ctx.fillRect(p.x - r, p.y + r * 0.45, r * 2, r * 0.3);
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = '#fff';
  ctx.fillRect(p.x - r, p.y - r * 0.7, r * 2, r * 0.18);
  ctx.restore();
  // Atmosphere rim.
  ctx.strokeStyle = hexWithAlpha(site.color, 0.55);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r + 1.5, 0, Math.PI * 2);
  ctx.stroke();
  // Ring for the ocean world, a slow shimmer for the jungle world.
  if (site.id === 'thalassa') {
    ctx.strokeStyle = 'rgba(219, 231, 255, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 1.5, r * 0.36, -0.3, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (site.id === 'mycelis') {
    ctx.fillStyle = `rgba(128, 237, 153, ${0.25 + 0.2 * Math.sin(time * 2)})`;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + time * 0.1;
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * r * 0.6, p.y + Math.sin(a) * r * 0.6, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  drawSiteLabel(ctx, p, site);
}

function drawDerelict(ctx, camera, site, time) {
  const p = camera.worldToScreen(site.x, site.y);
  const r = site.radius;
  if (p.x < -r * 2 || p.y < -r * 2 || p.x > camera.viewWidth + r * 2 || p.y > camera.viewHeight + r * 2) return;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.sin(time * 0.2) * 0.06);
  // Broken ring station: a hull arc, a spar, blinking beacons.
  ctx.strokeStyle = site.color;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.7, 0.3, Math.PI * 1.5);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-r * 0.9, r * 0.4);
  ctx.lineTo(r * 0.9, -r * 0.4);
  ctx.stroke();
  ctx.fillStyle = '#2a2f45';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();
  const blink = Math.sin(time * 3) > 0;
  ctx.fillStyle = blink ? '#ff5d8f' : '#5a2a3a';
  ctx.beginPath();
  ctx.arc(-r * 0.55, -r * 0.3, 3.5, 0, Math.PI * 2);
  ctx.arc(r * 0.5, r * 0.35, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  drawSiteLabel(ctx, p, site);
}

function drawBase(ctx, camera, site, time) {
  const p = camera.worldToScreen(site.x, site.y);
  const r = site.radius;
  if (p.x < -r * 2 || p.y < -r * 2 || p.x > camera.viewWidth + r * 2 || p.y > camera.viewHeight + r * 2) return;
  // Meridian Anchorage: a lit ring with docking arms and a beacon.
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(time * 0.08);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#1b2340';
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.stroke();
  const pulse = 0.5 + 0.5 * Math.sin(time * 2.5);
  ctx.fillStyle = `rgba(255, 209, 102, ${0.4 + 0.6 * pulse})`;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
  ctx.fill();
  drawSiteLabel(ctx, p, site);
}

function drawSiteLabel(ctx, p, site) {
  ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const label = site.visited ? site.name : `${site.name}  ?`;
  const w = ctx.measureText(label).width + 12;
  ctx.fillStyle = 'rgba(4, 8, 20, 0.72)';
  ctx.fillRect(p.x - w / 2, p.y + site.radius + 8, w, 18);
  ctx.fillStyle = site.visited ? '#dbe7ff' : '#8fa3c8';
  ctx.fillText(label, p.x, p.y + site.radius + 11);
  ctx.textAlign = 'left';
}

function drawAsteroids(ctx, camera, world) {
  ctx.fillStyle = '#6b7280';
  for (const rock of world.asteroids) {
    const p = camera.worldToScreen(rock.x, rock.y);
    if (p.x < -30 || p.y < -30 || p.x > camera.viewWidth + 30 || p.y > camera.viewHeight + 30) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(rock.angle + world.time * rock.spin * 0.2);
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const rr = rock.radius * (0.75 + 0.25 * Math.sin(i * 2.7));
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
}

function drawShip(ctx, camera, world) {
  const ship = world.ship;
  const p = camera.worldToScreen(ship.x, ship.y);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.angle + Math.PI / 2);
  // Engine flame while thrusting. The flicker is a function of world time,
  // never Math.random(), so a staged screenshot renders identically.
  if (ship.thrusting) {
    const flicker = 16 + 8 * Math.abs(Math.sin(world.time * 31));
    const g = ctx.createLinearGradient(0, 10, 0, 10 + flicker + 14);
    g.addColorStop(0, 'rgba(255, 214, 64, 0.95)');
    g.addColorStop(1, 'rgba(255, 80, 40, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-6, 10);
    ctx.lineTo(0, 10 + flicker + 12);
    ctx.lineTo(6, 10);
    ctx.closePath();
    ctx.fill();
  }
  // Kestrel-9: a dart hull with a gold spine and cyan cockpit.
  ctx.fillStyle = '#c9d4e8';
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(11, 12);
  ctx.lineTo(4, 8);
  ctx.lineTo(0, 11);
  ctx.lineTo(-4, 8);
  ctx.lineTo(-11, 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5a6b8c';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-1.5, -12, 3, 16);
  ctx.fillStyle = '#4cc9f0';
  ctx.beginPath();
  ctx.arc(0, -6, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Mining beam: ship to docked planet, with drifting ore motes.
  if (world.mining) {
    const site = world.sites.find((s) => s.id === world.docked);
    if (site) {
      const q = camera.worldToScreen(site.x, site.y);
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 183, 3, 0.8)';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.lineDashOffset = -world.time * 60;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#ffb703';
      for (let i = 0; i < 4; i++) {
        const t = (world.time * 0.5 + i / 4) % 1;
        const mx = p.x + (q.x - p.x) * t;
        const my = p.y + (q.y - p.y) * t;
        ctx.beginPath();
        ctx.arc(mx, my, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawWaypoint(ctx, camera, world) {
  const wp = world.waypoint;
  if (!wp) return;
  const p = camera.worldToScreen(wp.x, wp.y);
  const ship = camera.worldToScreen(world.ship.x, world.ship.y);
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.5)';
  ctx.setLineDash([4, 6]);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = COLORS.waypoint;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(p.x - 14, p.y);
  ctx.lineTo(p.x + 14, p.y);
  ctx.moveTo(p.x, p.y - 14);
  ctx.lineTo(p.x, p.y + 14);
  ctx.stroke();
  ctx.restore();
}

function drawHud(ctx, world) {
  const w = CONFIG.canvasWidth;
  ctx.fillStyle = COLORS.hudPanel;
  ctx.fillRect(0, 0, w, 52);
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 52.5);
  ctx.lineTo(w, 52.5);
  ctx.stroke();
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('STARLIGHT SALVAGE', 14, 27);
  ctx.font = '11px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText('Kestrel-9 · survey sector 7', 14, 42);

  const barW = 150;
  const barH = 15;
  const y1 = 10;
  const y2 = 30;
  bar(ctx, 300, y1, barW, barH, world.fuel / CONFIG.fuelMax, COLORS.fuel, 'FUEL', `${Math.floor(world.fuel)}`);
  bar(ctx, 300, y2, barW, barH, world.hull / CONFIG.hullMax, COLORS.hull, 'HULL', `${Math.floor(world.hull)}`);
  bar(ctx, 470, y1, barW, barH, Math.min(1, world.ore / 60), COLORS.ore, 'ORE', `${Math.floor(world.ore)}`);
  ctx.fillStyle = COLORS.hudPanel;
  ctx.fillRect(470, y2, barW, barH);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.strokeRect(470.5, y2 + 0.5, barW, barH);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('CREDITS', 476, y2 + barH / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(`${world.credits}`, 470 + barW - 6, y2 + barH / 2 + 0.5);
  ctx.textAlign = 'left';

  const visited = surveySites(world).filter((s) => s.visited).length;
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '12px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`SITES ${visited}/7`, 650, 20);
  ctx.fillText(`SCORE ${scoreOf(world)}`, 650, 38);
  ctx.fillStyle = COLORS.hudText;
  ctx.fillText(`T+ ${formatClock(world.elapsed)}`, 760, 20);
  const near = world.docked
    ? world.sites.find((s) => s.id === world.docked)
    : null;
  ctx.fillStyle = near ? COLORS.credits : COLORS.hudDim;
  ctx.fillText(near ? `DOCKED: ${near.name}` : 'FREE FLIGHT', 760, 38);
  if (world.stormWarn > 0) {
    ctx.fillStyle = COLORS.danger;
    ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`⚠ ASTEROID STORM IN ${Math.ceil(world.stormWarn)}s`, 950, 20);
  } else if (world.storm > 0) {
    ctx.fillStyle = COLORS.danger;
    ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('⚠ ASTEROID STORM — TAKE COVER', 950, 20);
  }
  if (world.fuel < 20 && world.status === 'playing') {
    ctx.fillStyle = COLORS.danger;
    ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('LOW FUEL — RETURN TO MERIDIAN', 950, 38);
  }
}

function drawDiscoveryLog(ctx, world) {
  const x = CONFIG.canvasWidth - 316;
  const y = 64;
  const w = 302;
  const h = 196;
  ctx.fillStyle = COLORS.hudPanel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = COLORS.logTitle;
  ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText('DISCOVERY LOG', x + 12, y + 10);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '11px "Segoe UI", system-ui, sans-serif';
  if (world.log.length === 0) {
    ctx.fillText('No discoveries yet.', x + 12, y + 34);
    ctx.fillText('Fly to a planet or station', x + 12, y + 52);
    ctx.fillText('and press E to scan it.', x + 12, y + 70);
  } else {
    let ly = y + 32;
    for (const entry of world.log) {
      // Each entry gets a fixed 46px slot and at most two lines of text, so
      // a long discovery can never spill past the panel's bottom edge.
      if (ly + 46 > y + h - 6) break;
      ctx.fillStyle = COLORS.logTitle;
      ctx.fillText(`#${entry.n}  ${entry.at}`, x + 12, ly);
      ctx.fillStyle = COLORS.hudText;
      wrapTextClamped(ctx, entry.text, x + 12, ly + 15, w - 24, 14, 2);
      ly += 46;
    }
  }
  ctx.textBaseline = 'alphabetic';
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cy);
}

/** Like wrapText, but never more than `maxLines` lines: the rest is cut and
 *  the last visible line ends with an ellipsis. */
function wrapTextClamped(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  const shown = lines.slice(0, maxLines);
  if (lines.length > maxLines && shown.length > 0) {
    let last = shown[shown.length - 1];
    while (last.length > 0 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    shown[shown.length - 1] = `${last}…`;
  }
  shown.forEach((ln, i) => ctx.fillText(ln, x, y + i * lineHeight));
}

function drawMinimap(ctx, world) {
  const mw = CONFIG.minimapWidth;
  const mh = CONFIG.minimapHeight;
  const x = CONFIG.canvasWidth - mw - 14;
  const y = CONFIG.canvasHeight - mh - 14;
  ctx.fillStyle = COLORS.hudPanel;
  ctx.fillRect(x, y, mw, mh);
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, mw, mh);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText('SECTOR MAP', x + 8, y + 6);
  const sx = (wx) => x + 8 + (wx / CONFIG.sectorWidth) * (mw - 16);
  const sy = (wy) => y + 22 + (wy / CONFIG.sectorHeight) * (mh - 30);
  for (const site of world.sites) {
    ctx.fillStyle = site.visited ? site.color : 'rgba(143, 163, 200, 0.7)';
    ctx.beginPath();
    ctx.arc(sx(site.x), sy(site.y), site.kind === 'base' ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (site.kind === 'base') {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sx(site.x), sy(site.y), 7, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  if (world.waypoint) {
    ctx.strokeStyle = COLORS.waypoint;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx(world.waypoint.x), sy(world.waypoint.y), 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  // The ship: a bright triangle that reads at a glance.
  const px = sx(world.ship.x);
  const py = sy(world.ship.y);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(world.ship.angle + Math.PI / 2);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(5, 5);
  ctx.lineTo(-5, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
}

function drawDockPrompt(ctx, world) {
  if (world.docked || world.status !== 'playing') return;
  const ship = world.ship;
  let near = null;
  for (const site of world.sites) {
    const d = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (d < CONFIG.dockRadius) {
      near = site;
      break;
    }
  }
  if (!near) return;
  const cx = CONFIG.canvasWidth / 2;
  ctx.fillStyle = 'rgba(4, 8, 20, 0.8)';
  ctx.fillRect(cx - 190, CONFIG.canvasHeight - 84, 380, 30);
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.strokeRect(cx - 190 + 0.5, CONFIG.canvasHeight - 84 + 0.5, 380, 30);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const action = near.kind === 'base'
    ? 'E dock · Q sell ore · R refuel'
    : 'E dock — hold E to mine ore';
  ctx.fillText(`Near ${near.name} — press ${action}`, cx, CONFIG.canvasHeight - 68);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function drawFlashMessage(ctx, world) {
  if (!world.message || world.elapsed - world.messageAt > 4) return;
  const alpha = Math.min(1, 4 - (world.elapsed - world.messageAt));
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(4, 8, 20, 0.8)';
  const w = ctx.measureText(world.message).width + 28;
  ctx.fillRect((CONFIG.canvasWidth - w) / 2, 64, w, 30);
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.strokeRect((CONFIG.canvasWidth - w) / 2 + 0.5, 64.5, w, 30);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(world.message, CONFIG.canvasWidth / 2, 80);
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function drawBigMap(ctx, world) {
  ctx.fillStyle = 'rgba(2, 4, 12, 0.88)';
  ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SECTOR MAP — press M to close', CONFIG.canvasWidth / 2, 90);
  ctx.textAlign = 'left';
  const mapX = 140;
  const mapY = 120;
  const mapW = CONFIG.canvasWidth - 280;
  const mapH = CONFIG.canvasHeight - 220;
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.strokeRect(mapX, mapY, mapW, mapH);
  const sx = (wx) => mapX + (wx / CONFIG.sectorWidth) * mapW;
  const sy = (wy) => mapY + (wy / CONFIG.sectorHeight) * mapH;
  for (const site of world.sites) {
    ctx.fillStyle = site.color;
    ctx.beginPath();
    ctx.arc(sx(site.x), sy(site.y), site.kind === 'base' ? 12 : 9, 0, Math.PI * 2);
    ctx.fill();
    // Labels run toward the middle of the screen, so a site near the right
    // edge never pushes its text off the canvas.
    const labelRight = sx(site.x) > CONFIG.canvasWidth * 0.62;
    ctx.textAlign = labelRight ? 'right' : 'left';
    const tx = labelRight ? sx(site.x) - 16 : sx(site.x) + 16;
    ctx.fillStyle = site.visited ? COLORS.hudText : COLORS.hudDim;
    ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`${site.visited ? '✓' : '?'} ${site.name}`, tx, sy(site.y) + 5);
    ctx.font = '12px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = COLORS.hudDim;
    const extra = site.kind === 'planet' ? `ore left: ${Math.floor(site.oreLeft)}` : site.blurb;
    ctx.fillText(extra, tx, sy(site.y) + 23);
    ctx.textAlign = 'left';
  }
  ctx.save();
  ctx.translate(sx(world.ship.x), sy(world.ship.y));
  ctx.rotate(world.ship.angle + Math.PI / 2);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(8, 8);
  ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(2, 4, 12, 0.85)';
  ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 54px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('STARLIGHT SALVAGE', CONFIG.canvasWidth / 2, 250);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Pilot the survey ship Kestrel-9 across sector 7.', CONFIG.canvasWidth / 2, 292);
  ctx.fillText('Chart 5 planets and 2 derelict stations — then come home.', CONFIG.canvasWidth / 2, 322);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '16px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('WASD / arrows — fly      E — dock & mine      Q — sell ore      R — refuel      M — map', CONFIG.canvasWidth / 2, 380);
  ctx.fillText('Fuel is the clock. Ore pays the bills. Come home before the tanks run dry.', CONFIG.canvasWidth / 2, 410);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 18px "Segoe UI", system-ui, sans-serif';
  const blink = 0.6 + 0.4 * Math.sin(world.time * 3);
  ctx.globalAlpha = blink;
  ctx.fillText('Press ENTER or click to launch', CONFIG.canvasWidth / 2, 470);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawEnd(ctx, world) {
  const won = world.status === 'won';
  ctx.fillStyle = 'rgba(2, 4, 12, 0.78)';
  ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#80ed99' : COLORS.danger;
  ctx.font = 'bold 46px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(won ? 'SURVEY COMPLETE' : 'KESTREL-9 LOST', CONFIG.canvasWidth / 2, 210);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '18px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(world.endReason, CONFIG.canvasWidth / 2, 252);
  const visited = surveySites(world).filter((s) => s.visited).length;
  ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`SCORE  ${scoreOf(world)}`, CONFIG.canvasWidth / 2, 310);
  ctx.font = '16px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText(`Sites charted ${visited}/7   ·   Ore mined ${Math.floor(world.oreMined)}   ·   Credits ${world.credits}   ·   Time ${formatClock(world.elapsed)}`, CONFIG.canvasWidth / 2, 348);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px "Segoe UI", system-ui, sans-serif';
  const blink = 0.6 + 0.4 * Math.sin(world.time * 3);
  ctx.globalAlpha = blink;
  ctx.fillText('Press R to fly again', CONFIG.canvasWidth / 2, 410);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

/** Draw one frame. `phase` is 'title' | 'playing' | 'won' | 'lost'. */
export function render(ctx, world, camera, phase) {
  const grad = ctx.createLinearGradient(0, 0, 0, CONFIG.canvasHeight);
  grad.addColorStop(0, COLORS.spaceTop);
  grad.addColorStop(1, COLORS.spaceBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);

  drawNebulae(ctx, camera, world);
  drawStars(ctx, camera, world);
  drawAsteroids(ctx, camera, world);
  for (const site of world.sites) {
    if (site.kind === 'planet') drawPlanet(ctx, camera, site, world.time);
    else if (site.kind === 'derelict') drawDerelict(ctx, camera, site, world.time);
    else drawBase(ctx, camera, site, world.time);
  }
  drawWaypoint(ctx, camera, world);
  drawShip(ctx, camera, world);

  if (phase !== 'title') {
    drawHud(ctx, world);
    drawDiscoveryLog(ctx, world);
    drawMinimap(ctx, world);
    drawDockPrompt(ctx, world);
    drawFlashMessage(ctx, world);
  }
  if (world.mapOpen && phase === 'playing') drawBigMap(ctx, world);
  if (phase === 'title') drawTitle(ctx, world);
  if (phase === 'won' || phase === 'lost') drawEnd(ctx, world);
}

// --- small colour helpers (hex -> lighter / darker / alpha) ---

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lighten(hex) {
  const [r, g, b] = hexToRgb(hex);
  return `rgb(${Math.min(255, r + 70)}, ${Math.min(255, g + 70)}, ${Math.min(255, b + 70)})`;
}

function shade(hex) {
  const [r, g, b] = hexToRgb(hex);
  return `rgb(${Math.floor(r * 0.45)}, ${Math.floor(g * 0.45)}, ${Math.floor(b * 0.45)})`;
}

function hexWithAlpha(hex, alpha) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
