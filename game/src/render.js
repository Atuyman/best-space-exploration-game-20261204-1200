// Canvas drawing: the sector, the ship, the HUD, the minimap and every screen.
// One job: paint what the state holds, nothing else.
import { BEACON, RESOURCE_COLORS, RESOURCE_LABELS, SCAN, STATION, VIEW_HEIGHT, VIEW_WIDTH, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
const MONO = 'ui-monospace, "Cascadia Mono", Menlo, Consolas, monospace';

function bar(ctx, x, y, w, h, frac, fill, label, value) {
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = '#dfe9f5';
  ctx.font = `600 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y - 8);
  ctx.textAlign = 'right';
  ctx.fillText(value, x + w, y - 8);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const camera = { x: 0, y: 0 };

  function updateCamera(state, screen) {
    if (screen === SCREEN_TITLE) {
      // The title drifts slowly across the sector so the map shows behind it.
      const t = state.time * 0.02;
      camera.x = 2600 + Math.cos(t) * 1400;
      camera.y = 1900 + Math.sin(t * 0.7) * 900;
    } else {
      camera.x = state.ship.x - VIEW_WIDTH / 2;
      camera.y = state.ship.y - VIEW_HEIGHT / 2;
    }
    camera.x = Math.max(0, Math.min(WORLD.width - VIEW_WIDTH, camera.x));
    camera.y = Math.max(0, Math.min(WORLD.height - VIEW_HEIGHT, camera.y));
  }

  function drawBackground(state) {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
    grad.addColorStop(0, '#050914');
    grad.addColorStop(0.6, '#0a1024');
    grad.addColorStop(1, '#120a24');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    for (const neb of state.nebulae) {
      const sx = neb.x - camera.x * 0.25;
      const sy = neb.y - camera.y * 0.25;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, neb.r * 0.4);
      g.addColorStop(0, `${neb.color}55`);
      g.addColorStop(1, `${neb.color}00`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, neb.r * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const star of state.stars) {
      const parallax = 0.3 + star.layer * 0.25;
      const sx = ((star.x * parallax - camera.x * parallax) % VIEW_WIDTH + VIEW_WIDTH) % VIEW_WIDTH;
      const sy = ((star.y * parallax - camera.y * parallax) % VIEW_HEIGHT + VIEW_HEIGHT) % VIEW_HEIGHT;
      const tw = 0.55 + 0.45 * Math.sin(state.time * 1.5 + star.twinkle);
      ctx.globalAlpha = tw * (0.5 + star.layer * 0.25);
      ctx.fillStyle = star.layer === 2 ? '#cfe4ff' : '#ffffff';
      ctx.fillRect(sx, sy, star.r, star.r);
    }
    ctx.globalAlpha = 1;
  }

  function drawStar(state) {
    const x = state.star.x - camera.x;
    const y = state.star.y - camera.y;
    const pulse = 1 + 0.02 * Math.sin(state.time * 0.8);
    const glow = ctx.createRadialGradient(x, y, 0, x, y, state.star.radius * 2.4);
    glow.addColorStop(0, 'rgba(255,214,120,0.55)');
    glow.addColorStop(0.4, 'rgba(255,150,60,0.18)');
    glow.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, state.star.radius * 2.4, 0, Math.PI * 2);
    ctx.fill();
    const body = ctx.createRadialGradient(x - 60, y - 60, 10, x, y, state.star.radius * pulse);
    body.addColorStop(0, '#fff6d8');
    body.addColorStop(0.6, '#ffb347');
    body.addColorStop(1, '#e85d04');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, state.star.radius * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('VEYL', x, y + state.star.radius + 18);
  }

  function drawSiteDetails(site, x, y) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, site.radius, 0, Math.PI * 2);
    ctx.clip();
    if (site.id === 'halcyon') {
      const bands = ['#d9a7f0', '#b57edc', '#8e5bb5', '#e8c8f8', '#a86fd0'];
      for (let i = 0; i < 7; i += 1) {
        ctx.fillStyle = bands[i % bands.length];
        const by = y - site.radius + (i * 2 * site.radius) / 7;
        ctx.fillRect(x - site.radius, by, site.radius * 2, (2 * site.radius) / 7 + 1);
      }
      ctx.fillStyle = 'rgba(240,220,255,0.5)';
      ctx.beginPath();
      ctx.ellipse(x + 40, y + 30, 34, 16, 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (site.id === 'ember') {
      ctx.fillStyle = '#3d0f08';
      ctx.fillRect(x - site.radius, y - site.radius, site.radius * 2, site.radius * 2);
      ctx.strokeStyle = '#ffb347';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 70, y - 20);
      ctx.lineTo(x - 20, y + 10);
      ctx.lineTo(x + 30, y - 30);
      ctx.lineTo(x + 70, y + 20);
      ctx.stroke();
      ctx.strokeStyle = '#ff6b35';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 50, y + 50);
      ctx.lineTo(x + 10, y + 30);
      ctx.lineTo(x + 60, y + 60);
      ctx.stroke();
    } else if (site.id === 'thalassa') {
      ctx.fillStyle = '#bfe3f5';
      ctx.fillRect(x - site.radius, y - site.radius, site.radius * 2, site.radius * 2);
      ctx.strokeStyle = '#5a9ec7';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x - 80 + i * 40, y - 60);
        ctx.lineTo(x - 40 + i * 30, y + 70);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.ellipse(x - 20, y - 40, 46, 18, -0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (site.id === 'choir') {
      ctx.fillStyle = '#5a6474';
      ctx.fillRect(x - site.radius, y - site.radius, site.radius * 2, site.radius * 2);
      ctx.strokeStyle = '#cfd6e4';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, site.radius * 0.55, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - site.radius, y);
      ctx.lineTo(x + site.radius, y);
      ctx.stroke();
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.arc(x + 18, y - 14, 4, 0, Math.PI * 2);
      ctx.arc(x - 22, y + 20, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Ocean, desert, hollow rock: base colour, then patches and craters.
      ctx.fillStyle = site.dark;
      ctx.fillRect(x - site.radius, y - site.radius, site.radius * 2, site.radius * 2);
      ctx.fillStyle = site.color;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.ellipse(x - site.radius * 0.3, y - site.radius * 0.25, site.radius * 0.55, site.radius * 0.35, 0.5, 0, Math.PI * 2);
      ctx.ellipse(x + site.radius * 0.35, y + site.radius * 0.3, site.radius * 0.45, site.radius * 0.3, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (site.id === 'hollow' || site.id === 'kethra') {
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        for (let i = 0; i < 6; i += 1) {
          const cx = x + ((i * 37) % 120) - 60;
          const cy = y + ((i * 53) % 100) - 50;
          ctx.beginPath();
          ctx.arc(cx, cy, 6 + (i % 3) * 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  function drawSite(state, site) {
    const x = site.x - camera.x;
    const y = site.y - camera.y;
    if (x < -260 || x > VIEW_WIDTH + 260 || y < -260 || y > VIEW_HEIGHT + 260) return;
    if (site.id === 'halcyon') {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.35);
      ctx.strokeStyle = 'rgba(217,167,240,0.75)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.ellipse(0, 0, site.radius * 1.7, site.radius * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(240,220,255,0.4)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, site.radius * 1.95, site.radius * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    const glow = ctx.createRadialGradient(x, y, site.radius * 0.6, x, y, site.radius * 1.5);
    glow.addColorStop(0, `${site.color}22`);
    glow.addColorStop(1, `${site.color}00`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, site.radius * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = site.color;
    ctx.beginPath();
    ctx.arc(x, y, site.radius, 0, Math.PI * 2);
    ctx.fill();
    drawSiteDetails(site, x, y);
    // Surveyed sites wear a green ring; the targeted one a white bracket.
    if (site.surveyed) {
      ctx.strokeStyle = '#7dff9e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, site.radius + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#7dff9e';
      ctx.font = `700 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('✓', x, y - site.radius - 14);
    }
    if (state.targetId === site.id) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(x, y, site.radius + 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(site.name.toUpperCase(), x, y + site.radius + 18);
    ctx.fillStyle = 'rgba(223,233,245,0.75)';
    ctx.font = `11px ${FONT}`;
    const res = site.surveyed
      ? (site.harvested >= site.yield ? `${site.resource} depleted` : `${site.resource}: ${Math.floor(site.yield - site.harvested)} left`)
      : `${site.resource} — unsurveyed`;
    ctx.fillText(res, x, y + site.radius + 34);
  }

  function drawStation(state) {
    const s = state.station;
    const x = s.x - camera.x;
    const y = s.y - camera.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(state.time * 0.3) * 0.08);
    ctx.strokeStyle = '#9fb8d8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#2a3d5c';
    ctx.fill();
    ctx.fillStyle = '#7fb2e5';
    ctx.fillRect(-52, -6, 104, 12);
    ctx.fillStyle = '#e8b13d';
    ctx.fillRect(-8, -52, 16, 104);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('WAYSTATION GULL', x, y + 62);
    ctx.fillStyle = state.docked ? '#7dff9e' : 'rgba(223,233,245,0.75)';
    ctx.font = `11px ${FONT}`;
    ctx.fillText(state.docked ? 'DOCKED — REFUEL / REPAIR' : 'Fuel & repairs — dock slow and close', x, y + 78);
  }

  function drawBeacon(state) {
    const b = state.beacon;
    const x = b.x - camera.x;
    const y = b.y - camera.y;
    if (x < -220 || x > VIEW_WIDTH + 220 || y < -220 || y > VIEW_HEIGHT + 220) return;
    const pulse = 0.6 + 0.4 * Math.sin(state.time * 2);
    const glow = ctx.createRadialGradient(x, y, 0, x, y, 190);
    glow.addColorStop(0, `rgba(255,215,120,${0.35 * pulse})`);
    glow.addColorStop(1, 'rgba(255,215,120,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, 190, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd778';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, b.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(state.time * 0.5);
    ctx.setLineDash([14, 10]);
    ctx.strokeStyle = 'rgba(255,215,120,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius + 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.setLineDash([]);
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(x, y, 10 + pulse * 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd778';
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('ANCIENT BEACON', x, y + b.radius + 40);
    ctx.fillStyle = state.surveyedCount === 7 ? '#7dff9e' : 'rgba(223,233,245,0.75)';
    ctx.font = `11px ${FONT}`;
    ctx.fillText(state.surveyedCount === 7 ? 'All sites surveyed — fly in!' : `Needs ${7 - state.surveyedCount} more survey${7 - state.surveyedCount === 1 ? '' : 's'}`, x, y + b.radius + 56);
  }

  function drawAsteroids(state) {
    for (const rock of state.asteroids) {
      const x = rock.x - camera.x;
      const y = rock.y - camera.y;
      if (x < -40 || x > VIEW_WIDTH + 40 || y < -40 || y > VIEW_HEIGHT + 40) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rock.rot);
      ctx.fillStyle = '#6b7280';
      ctx.strokeStyle = '#9aa3b2';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < rock.verts.length; i += 1) {
        const a = (i / rock.verts.length) * Math.PI * 2;
        const r = rock.r * rock.verts[i];
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawShip(state) {
    const ship = state.ship;
    const x = ship.x - camera.x;
    const y = ship.y - camera.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flick = 16 + Math.sin(state.time * 40) * 5 + Math.sin(state.time * 97) * 3;
      const flame = ctx.createLinearGradient(-14, 0, -14 - flick, 0);
      flame.addColorStop(0, 'rgba(255,220,120,0.95)');
      flame.addColorStop(0.5, 'rgba(255,140,60,0.7)');
      flame.addColorStop(1, 'rgba(255,80,40,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-12, -6);
      ctx.lineTo(-14 - flick, 0);
      ctx.lineTo(-12, 6);
      ctx.closePath();
      ctx.fill();
    }
    // The SS Astraea: a swept dart with a cyan spine.
    ctx.fillStyle = '#e8eef7';
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, -11);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#37b6ff';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-4, -4);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0b1526';
    ctx.beginPath();
    ctx.arc(6, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Hit flash: a red ring when the hull just took a strike.
    if (state.time - state.lastHit < 0.25) {
      ctx.strokeStyle = 'rgba(255,70,70,0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 26, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawScanRing(state) {
    const scan = state.scan;
    if (!scan.siteId || scan.progress <= 0) return;
    const site = state.sites.find((s) => s.id === scan.siteId);
    if (!site) return;
    const x = site.x - camera.x;
    const y = site.y - camera.y;
    const r = site.radius + 26 + Math.sin(state.time * 6) * 4;
    ctx.save();
    ctx.strokeStyle = scan.harvesting ? '#7dff9e' : '#37b6ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * scan.progress);
    ctx.stroke();
    // A sweeping dashed ring so the scan reads even at a glance.
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(state.time * 1.6);
    ctx.setLineDash([18, 22]);
    ctx.strokeStyle = 'rgba(55,182,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r + 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(55,182,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, r + 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = scan.harvesting ? '#7dff9e' : '#bfe3ff';
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'center';
    const label = scan.harvesting
      ? `HARVESTING ${site.resource.toUpperCase()} +${SCAN.harvestRate}/s`
      : `SCANNING ${site.name.toUpperCase()} ${Math.floor(scan.progress * 100)}%`;
    // Keep the label inside the frame when the world sits near a screen edge.
    const lx = Math.max(140, Math.min(VIEW_WIDTH - 140, x));
    const ly = Math.max(66, Math.min(VIEW_HEIGHT - 46, y - site.radius - 30));
    ctx.fillText(label, lx, ly);
    ctx.restore();
  }

  function drawTargetLine(state) {
    const ship = state.ship;
    const target = state.targetId ? state.sites.find((s) => s.id === state.targetId) : null;
    const point = target ? { x: target.x, y: target.y } : state.waypoint;
    if (!point) return;
    const x1 = ship.x - camera.x;
    const y1 = ship.y - camera.y;
    const x2 = point.x - camera.x;
    const y2 = point.y - camera.y;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.setLineDash([6, 8]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
    if (!target) {
      ctx.save();
      ctx.translate(x2, y2);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = '#ffd778';
      ctx.lineWidth = 2;
      ctx.strokeRect(-7, -7, 14, 14);
      ctx.restore();
    }
    // Off-screen target: a bearing arrow on the screen edge.
    if (x2 < 0 || x2 > VIEW_WIDTH || y2 < 0 || y2 > VIEW_HEIGHT) {
      const cx = Math.max(24, Math.min(VIEW_WIDTH - 24, x2));
      const cy = Math.max(56, Math.min(VIEW_HEIGHT - 24, y2));
      const ang = Math.atan2(y2 - y1, x2 - x1);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.fillStyle = '#ffd778';
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-8, -8);
      ctx.lineTo(-8, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawTopBar(state) {
    ctx.fillStyle = 'rgba(6,12,24,0.88)';
    ctx.fillRect(0, 0, VIEW_WIDTH, 38);
    ctx.fillStyle = 'rgba(120,160,220,0.35)';
    ctx.fillRect(0, 38, VIEW_WIDTH, 1);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('SS ASTRAEA', 12, 17);
    ctx.fillStyle = '#8fa8c8';
    ctx.font = `11px ${FONT}`;
    ctx.fillText('VEIL SECTOR', 12, 31);

    let x = 150;
    bar(ctx, x, 24, 110, 8, state.ship.fuel / 100, state.ship.fuel < 25 ? '#ff5d5d' : '#37b6ff', 'FUEL', `${Math.floor(state.ship.fuel)}`);
    x += 140;
    bar(ctx, x, 24, 110, 8, state.ship.hull / 100, state.ship.hull < 30 ? '#ff5d5d' : '#7dff9e', 'HULL', `${Math.floor(state.ship.hull)}`);
    x += 140;
    ctx.fillStyle = '#ffd778';
    ctx.font = `700 14px ${MONO}`;
    ctx.fillText(`◈ ${Math.floor(state.credits)} cr`, x, 22);
    x += 108;
    ctx.font = `12px ${MONO}`;
    let rx = x;
    for (const kind of ['helium', 'ore', 'bio', 'relic']) {
      ctx.fillStyle = RESOURCE_COLORS[kind];
      ctx.fillText(`${RESOURCE_LABELS[kind]} ${Math.floor(state.resources[kind])}`, rx, 22);
      rx += ctx.measureText(`${RESOURCE_LABELS[kind]} ${Math.floor(state.resources[kind])}   `).width;
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 14px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`SURVEY ${state.surveyedCount}/7`, VIEW_WIDTH - 96, 17);
    ctx.fillStyle = '#8fa8c8';
    ctx.font = `11px ${FONT}`;
    ctx.fillText(`DAY ${state.day}  ·  VEL ${Math.floor(Math.hypot(state.ship.vx, state.ship.vy))}`, VIEW_WIDTH - 96, 31);
    ctx.textAlign = 'left';
  }

  function objectiveText(state) {
    if (state.won) return 'OBJECTIVE COMPLETE — the Veil Sector is charted.';
    if (state.surveyedCount === 7) {
      return state.beaconBearing
        ? 'OBJECTIVE: Fly to the ANCIENT BEACON (far spinward edge) — all 7 sites surveyed.'
        : 'OBJECTIVE: Fly to the ANCIENT BEACON — all 7 sites surveyed.';
    }
    const next = state.sites.find((s) => !s.surveyed);
    return `OBJECTIVE: Survey all 7 sites — next: ${next ? next.name : '—'} (${next ? next.blurb : ''}). Click a planet to target it.`;
  }

  function drawMinimap(state) {
    const mw = 210;
    const mh = 140;
    const mx = 12;
    const my = VIEW_HEIGHT - mh - 12;
    const sx = mw / WORLD.width;
    const sy = mh / WORLD.height;
    ctx.fillStyle = 'rgba(6,12,24,0.85)';
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeStyle = 'rgba(140,170,220,0.5)';
    ctx.strokeRect(mx + 0.5, my + 0.5, mw, mh);
    ctx.fillStyle = '#8fa8c8';
    ctx.font = `600 10px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('SECTOR MAP', mx + 6, my + 12);
    const px = (wx) => mx + wx * sx;
    const py = (wy) => my + wy * sy;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(px(state.star.x), py(state.star.y), 5, 0, Math.PI * 2);
    ctx.fill();
    for (const site of state.sites) {
      ctx.fillStyle = site.surveyed ? '#7dff9e' : site.color;
      ctx.beginPath();
      ctx.arc(px(site.x), py(site.y), site.surveyed ? 3.5 : 3, 0, Math.PI * 2);
      ctx.fill();
      if (state.targetId === site.id) {
        ctx.strokeStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(px(site.x), py(site.y), 6, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#7fb2e5';
    ctx.fillRect(px(state.station.x) - 3, py(state.station.y) - 3, 6, 6);
    ctx.fillStyle = state.beaconBearing || state.surveyedCount >= 1 ? '#ffd778' : '#5a6a84';
    ctx.beginPath();
    ctx.arc(px(state.beacon.x), py(state.beacon.y), 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.save();
    ctx.translate(px(state.ship.x), py(state.ship.y));
    ctx.rotate(state.ship.angle);
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-4, -4);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.strokeRect(px(camera.x) + 0.5, py(camera.y) + 0.5, VIEW_WIDTH * sx, VIEW_HEIGHT * sy);
  }

  function drawLog(state) {
    const lw = 300;
    const lx = VIEW_WIDTH - lw - 12;
    const ly = 46;
    const lh = 190;
    ctx.fillStyle = 'rgba(6,12,24,0.82)';
    ctx.fillRect(lx, ly, lw, lh);
    ctx.strokeStyle = 'rgba(140,170,220,0.4)';
    ctx.strokeRect(lx + 0.5, ly + 0.5, lw, lh);
    ctx.fillStyle = '#ffd778';
    ctx.font = `700 11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('DISCOVERY LOG', lx + 10, ly + 16);
    ctx.font = `12px ${FONT}`;
    let y = ly + 34;
    const entries = state.log.slice(-4);
    for (const entry of entries) {
      const lines = wrapText(ctx, `D${entry.day} — ${entry.text}`, lw - 20);
      for (const line of lines.slice(0, 2)) {
        ctx.fillStyle = '#dfe9f5';
        ctx.fillText(line, lx + 10, y);
        y += 14;
      }
      y += 4;
    }
    if (entries.length === 0) {
      ctx.fillStyle = '#8fa8c8';
      ctx.fillText('No discoveries yet — fly to a site and scan it.', lx + 10, y);
    }
  }

  function buttonRects(screen) {
    if (screen === SCREEN_TITLE) {
      return [{ id: 'start', label: '▶  START SURVEY', x: VIEW_WIDTH / 2 - 130, y: 330, w: 260, h: 46 }];
    }
    if (screen === SCREEN_OVER || screen === SCREEN_WIN) {
      return [{ id: 'restart', label: '↻  FLY AGAIN  (R)', x: VIEW_WIDTH / 2 - 130, y: 330, w: 260, h: 46 }];
    }
    return [
      { id: 'scan', label: 'SCAN  (E)', x: VIEW_WIDTH - 330, y: VIEW_HEIGHT - 40, w: 96, h: 28 },
      { id: 'pause', label: 'PAUSE  (P)', x: VIEW_WIDTH - 224, y: VIEW_HEIGHT - 40, w: 96, h: 28 },
      { id: 'restart', label: 'RESTART  (R)', x: VIEW_WIDTH - 118, y: VIEW_HEIGHT - 40, w: 106, h: 28 },
    ];
  }

  function drawButtons(screen) {
    for (const b of buttonRects(screen)) {
      ctx.fillStyle = 'rgba(20,40,70,0.9)';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = '#5a8fd0';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w, b.h);
      ctx.fillStyle = '#dfe9f5';
      ctx.font = `700 12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
      ctx.textBaseline = 'alphabetic';
    }
  }

  function contextPrompt(state) {
    if (state.docked) return 'DOCKED AT WAYSTATION GULL — refuelling & repairing…';
    if (state.ship.fuel <= 0) {
      return state.strandedTimer > 0
        ? `OUT OF FUEL — drifting… rescue in ${Math.max(0, 3 - state.strandedTimer).toFixed(0)}s unless you reach the station`
        : 'OUT OF FUEL — drifting. If you stop, the mission ends.';
    }
    if (state.ship.fuel < 25) return 'LOW FUEL — return to Waystation Gull (click it on the map to target it).';
    const scan = state.scan;
    const site = scan.siteId ? state.sites.find((s) => s.id === scan.siteId) : null;
    if (site) {
      if (!site.surveyed) return `Hold E — SCAN ${site.name.toUpperCase()} (${Math.floor(scan.progress * 100)}%)`;
      if (site.harvested < site.yield) return `Hold E — HARVEST ${site.resource.toUpperCase()} from ${site.name.toUpperCase()}`;
      return `${site.name.toUpperCase()} depleted — pick another site.`;
    }
    if (state.targetId) {
      const t = state.sites.find((s) => s.id === state.targetId);
      return t ? `Target: ${t.name} — ${t.blurb}. Thrust with WASD / arrows.` : '';
    }
    return 'WASD / arrows — thrust · E — scan / harvest · Space — brake · Click a planet to target it';
  }

  function drawHud(state, screen) {
    drawTopBar(state);
    ctx.fillStyle = 'rgba(6,12,24,0.7)';
    ctx.fillRect(0, 39, VIEW_WIDTH, 20);
    ctx.fillStyle = '#cfe0f5';
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(objectiveText(state), 12, 53);
    drawMinimap(state);
    drawLog(state);
    ctx.fillStyle = '#dfe9f5';
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(contextPrompt(state), VIEW_WIDTH / 2, VIEW_HEIGHT - 14);
    drawButtons(screen);
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(4,8,18,0.72)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.fillStyle = accent;
    ctx.font = `800 44px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(title, VIEW_WIDTH / 2, 150);
    ctx.fillStyle = '#dfe9f5';
    ctx.font = `15px ${FONT}`;
    let y = 196;
    for (const line of lines) {
      ctx.fillText(line, VIEW_WIDTH / 2, y);
      y += 26;
    }
  }

  function drawTitle(state, best) {
    overlay('ASTRAEA SURVEY', [
      'Chart the Veil Sector — a survey expedition across seven worlds.',
      'Thrust with WASD or arrows · E scans and harvests · Space brakes · P pauses.',
      'Survey all 7 sites, then reach the Ancient Beacon at the far edge.',
      'Fuel is life: thrust burns it, Waystation Gull sells it back for credits.',
    ], '#ffd778');
    ctx.fillStyle = '#8fa8c8';
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Click a planet to target it · click empty space to set a waypoint · sound on first keypress', VIEW_WIDTH / 2, 312);
    if (best > 0) {
      ctx.fillStyle = '#ffd778';
      ctx.font = `13px ${FONT}`;
      ctx.fillText(`Best survey so far: ${best} of 7 sites`, VIEW_WIDTH / 2, 396);
    }
    drawButtons(SCREEN_TITLE);
  }

  function drawOver(state, best) {
    overlay('MISSION LOST', [
      state.loseReason,
      `Surveyed ${state.surveyedCount} of 7 sites · Day ${state.day} · ${Math.floor(state.credits)} credits banked.`,
      'The Astraea is gone, but the sector keeps its secrets.',
    ], '#ff6b6b');
    drawButtons(SCREEN_OVER);
  }

  function drawWin(state) {
    const total = state.resources.helium + state.resources.ore + state.resources.bio + state.resources.relic;
    overlay('SECTOR CHARTED', [
      'The Ancient Beacon answers — 7 of 7 sites surveyed. The Veil Sector is yours.',
      `Days out: ${state.day} · Resources gathered: ${Math.floor(total)} · Credits: ${Math.floor(state.credits)}`,
      `Helium-3 ${Math.floor(state.resources.helium)} · Ore ${Math.floor(state.resources.ore)} · Biomass ${Math.floor(state.resources.bio)} · Relics ${Math.floor(state.resources.relic)}`,
    ], '#7dff9e');
    drawButtons(SCREEN_WIN);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(4,8,18,0.6)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 36px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 10);
    ctx.fillStyle = '#8fa8c8';
    ctx.font = `14px ${FONT}`;
    ctx.fillText('P or click PAUSE to resume · R to restart', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 22);
  }

  return {
    camera,
    buttonRects,
    screenToWorld(sx, sy) {
      return { x: sx + camera.x, y: sy + camera.y };
    },
    draw(state, screen, best) {
      updateCamera(state, screen);
      drawBackground(state);
      drawStar(state);
      drawBeacon(state);
      drawStation(state);
      for (const site of state.sites) drawSite(state, site);
      drawAsteroids(state);
      drawScanRing(state);
      drawTargetLine(state);
      drawShip(state);
      if (screen === SCREEN_TITLE) {
        drawTitle(state, best);
        return;
      }
      drawHud(state, screen);
      if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_OVER) drawOver(state, best);
      else if (screen === SCREEN_WIN) drawWin(state);
    },
  };
}
