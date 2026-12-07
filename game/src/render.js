// Harbour Lights Cup — everything the eye sees, drawn on one canvas.
// One clear job: pitch, goals, stands and crowd, players, ball, particles
// and banners. No game logic lives here; the match loop hands it a snapshot.

import { PITCH, CROWD, BALL } from './config.js';

/** Deterministic crowd dots, seeded so screenshots are stable run to run. */
export function buildCrowd(seed) {
  let s = seed >>> 0 || 1;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const palette = ['#f2d492', '#e07a5f', '#81b29a', '#f4f1de', '#e76f51', '#8ecae6', '#ffb703', '#ffffff'];
  const dots = [];
  const rows = (y0, count) => {
    for (let r = 0; r < count; r++) {
      for (let x = PITCH.left - 60; x < PITCH.right + 60; x += CROWD.dotGap) {
        dots.push({
          x: x + rnd() * 6,
          y: y0 + r * 14 + rnd() * 4,
          c: palette[Math.floor(rnd() * palette.length)],
          ph: rnd() * Math.PI * 2,
        });
      }
    }
  };
  rows(18, CROWD.rowsTop);
  rows(PITCH.height - 52, CROWD.rowsBottom);
  return dots;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.crowd = buildCrowd(20261207);
    this.confetti = [];
    this.shake = 0;
  }

  burstConfetti(x, y, colors) {
    for (let i = 0; i < 90; i++) {
      this.confetti.push({
        x, y,
        vx: (Math.random() - 0.5) * 420,
        vy: -Math.random() * 320 - 60,
        c: colors[i % colors.length],
        s: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 9,
        life: 1,
      });
    }
    this.shake = 9;
  }

  draw(state, time) {
    const { ctx } = this;
    ctx.save();
    if (this.shake > 0.3) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= 0.86;
    }
    this.drawStands(state, time);
    this.drawPitch();
    this.drawGoals();
    this.drawPlayers(state, time);
    this.drawBall(state.ball, time);
    this.drawConfetti(state.dt);
    this.drawBanner(state);
    ctx.restore();
  }

  drawStands(state, time) {
    const { ctx } = this;
    ctx.fillStyle = '#1d3a24';
    ctx.fillRect(0, 0, PITCH.width, PITCH.height);
    // Stands: dark green terraces top and bottom, crowd dots bouncing with excitement.
    ctx.fillStyle = '#2c5233';
    ctx.fillRect(0, 8, PITCH.width, 52);
    ctx.fillRect(0, PITCH.height - 60, PITCH.width, 52);
    const excitement = state.crowdExcitement; // 0 calm .. 1 roaring
    for (const d of this.crowd) {
      const jump = excitement > 0.05 ? Math.abs(Math.sin(time * 9 + d.ph)) * 7 * excitement : 0;
      ctx.fillStyle = d.c;
      ctx.beginPath();
      ctx.arc(d.x, d.y - jump, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Floodlight glow in the corners.
    const glow = ctx.createRadialGradient(60, 30, 4, 60, 30, 130);
    glow.addColorStop(0, 'rgba(255,244,180,0.5)');
    glow.addColorStop(1, 'rgba(255,244,180,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 220, 130);
    const glow2 = ctx.createRadialGradient(PITCH.width - 60, 30, 4, PITCH.width - 60, 30, 130);
    glow2.addColorStop(0, 'rgba(255,244,180,0.5)');
    glow2.addColorStop(1, 'rgba(255,244,180,0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(PITCH.width - 220, 0, 220, 130);
  }

  drawPitch() {
    const { ctx } = this;
    const { left, top, right, bottom } = PITCH;
    // Mowed stripes.
    const stripes = 10;
    const sw = (right - left) / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#3f9e4d' : '#379145';
      ctx.fillRect(left + i * sw, top, sw + 1, bottom - top);
    }
    // Border shadow and line.
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 6;
    ctx.strokeRect(left - 3, top - 3, right - left + 6, bottom - top + 6);
    ctx.strokeStyle = '#f5f5f0';
    ctx.lineWidth = PITCH.lineWidth;
    ctx.strokeRect(left, top, right - left, bottom - top);
    // Halfway line and centre circle + spot.
    const midX = (left + right) / 2;
    const midY = (top + bottom) / 2;
    ctx.beginPath();
    ctx.moveTo(midX, top);
    ctx.lineTo(midX, bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(midX, midY, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f5f5f0';
    ctx.beginPath();
    ctx.arc(midX, midY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes and penalty spots, both ends.
    for (const dir of [1, -1]) {
      const edge = dir === 1 ? right : left;
      const bx = dir === 1 ? edge - 150 : edge;
      ctx.strokeRect(bx, midY - 130, 150, 260);
      const sx = dir === 1 ? edge - 62 : edge;
      ctx.strokeRect(sx, midY - 78, 62, 156);
      ctx.beginPath();
      ctx.arc(edge - dir * 104, midY, 3.5, 0, Math.PI * 2);
      ctx.fill();
      // Corner arcs.
      const cy = dir === 1 ? top : top;
      ctx.beginPath();
      ctx.arc(dir === 1 ? right : left, top, 14, 0, Math.PI / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(dir === 1 ? right : left, bottom, 14, -Math.PI / 2, 0);
      ctx.stroke();
      void cy;
    }
  }

  drawGoals() {
    const { ctx } = this;
    const midY = (PITCH.top + PITCH.bottom) / 2;
    for (const dir of [1, -1]) {
      const edge = dir === 1 ? PITCH.right : PITCH.left;
      const gx = dir === 1 ? edge : edge - PITCH.goalDepth;
      // Net: white mesh on a dark frame.
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fillRect(gx, midY - PITCH.goalHalf, PITCH.goalDepth, PITCH.goalHalf * 2);
      ctx.strokeStyle = 'rgba(120,120,120,0.55)';
      ctx.lineWidth = 1;
      for (let x = gx + 6; x < gx + PITCH.goalDepth; x += 8) {
        ctx.beginPath();
        ctx.moveTo(x, midY - PITCH.goalHalf);
        ctx.lineTo(x, midY + PITCH.goalHalf);
        ctx.stroke();
      }
      for (let y = midY - PITCH.goalHalf + 8; y < midY + PITCH.goalHalf; y += 8) {
        ctx.beginPath();
        ctx.moveTo(gx, y);
        ctx.lineTo(gx + PITCH.goalDepth, y);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(edge - 3, midY - PITCH.goalHalf - 3, 6, 8);
      ctx.fillRect(edge - 3, midY + PITCH.goalHalf - 5, 6, 8);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(edge, midY - PITCH.goalHalf);
      ctx.lineTo(edge, midY + PITCH.goalHalf);
      ctx.stroke();
    }
  }

  drawPlayers(state, time) {
    const { ctx } = this;
    const all = [...state.home.players, ...state.away.players];
    // Shadows first, then bodies, so nobody is drawn under a shadow.
    for (const p of all) {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(p.x + 3, p.y + 6, 14, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const p of all) {
      const def = p.teamDef;
      // Controlled player: a bright ring and a bouncing arrow above.
      if (p.controlled) {
        ctx.strokeStyle = '#ffd94d';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER_RING, 0, Math.PI * 2);
        ctx.stroke();
        const bob = Math.sin(time * 6) * 3;
        ctx.fillStyle = '#ffd94d';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 30 + bob);
        ctx.lineTo(p.x - 7, p.y - 40 + bob);
        ctx.lineTo(p.x + 7, p.y - 40 + bob);
        ctx.closePath();
        ctx.fill();
      }
      // Body: shirt circle with a darker ring, shorts arc, number.
      ctx.fillStyle = p.role === 'keeper' ? def.keeperShirt : def.shirt;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = def.shirtDark;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = def.shorts;
      ctx.beginPath();
      ctx.arc(p.x, p.y + 9, 9, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(p.number), p.x, p.y - 1);
      // Stamina arc under a tired player.
      if (p.stamina < 35) {
        ctx.strokeStyle = p.stamina < 20 ? '#ff5a4d' : '#ffb13d';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 19, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * p.stamina) / 100);
        ctx.stroke();
      }
    }
  }

  drawBall(ball, time) {
    const { ctx } = this;
    const lift = ball.height * 26; // a rising shot lifts off the grass visually
    const x = ball.x;
    const y = ball.y - lift;
    // Shadow shrinks as the ball rises.
    const shScale = 1 - Math.min(0.5, ball.height * 0.4);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ball.x + 2, ball.y + 5, BALL.radius * shScale, (BALL.radius * 0.6) * shScale, 0, 0, Math.PI * 2);
    ctx.fill();
    // White ball with spinning pentagon dots so it reads at speed.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#222222';
    for (let i = 0; i < 5; i++) {
      const a = ball.spin + (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    // Motion trail on a fast ball.
    if (ball.speed > 320) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - (ball.vx / ball.speed) * 26, y - (ball.vy / ball.speed) * 26);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    void time;
  }

  drawConfetti(dt) {
    const { ctx } = this;
    this.confetti = this.confetti.filter((c) => c.life > 0);
    for (const c of this.confetti) {
      c.vy += 520 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
      c.life -= dt * 0.55;
      ctx.save();
      ctx.globalAlpha = Math.max(0, c.life);
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.c;
      ctx.fillRect(-c.s / 2, -c.s / 4, c.s, c.s / 2);
      ctx.restore();
    }
  }

  drawBanner(state) {
    const { ctx } = this;
    if (state.phase === 'goal') {
      const pulse = 1 + Math.sin(performance.now() / 130) * 0.04;
      ctx.save();
      ctx.translate(PITCH.width / 2, 250);
      ctx.scale(pulse, pulse);
      ctx.font = '900 84px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 12;
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.strokeText('GOAL!', 0, 0);
      ctx.fillStyle = '#ffd94d';
      ctx.fillText('GOAL!', 0, 0);
      ctx.font = '700 26px system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${state.lastScorerName} scores — ${state.home.score} : ${state.away.score}`, 0, 66);
      ctx.restore();
    }
    if (state.phase === 'fulltime') {
      ctx.save();
      ctx.fillStyle = 'rgba(10,20,14,0.72)';
      ctx.fillRect(0, 0, PITCH.width, PITCH.height);
      ctx.restore();
    }
  }
}

const PLAYER_RING = 21;
