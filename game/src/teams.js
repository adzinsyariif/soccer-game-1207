// Harbour Lights Cup — the two teams: players, roles, AI and stamina.
// One clear job: where every player stands, how they move, and who the human controls.
// The human plays for the home team; the away team is fully AI-driven, and so
// are the home teammates — the human controls one player at a time.

import { PITCH, PLAYER, FORMATION, BALL, TEAMS } from './config.js';

let nextNumber = 1;

export class Player {
  constructor(team, def, role, homeX, homeY, number) {
    this.team = team; // the Team instance (for possession comparisons)
    this.teamDef = def; // the team's kit/identity (shirt, attack direction)
    this.role = role;
    this.homeX = homeX; // formation anchor (attacking-direction space)
    this.homeY = homeY;
    this.x = homeX;
    this.y = homeY;
    this.vx = 0;
    this.vy = 0;
    this.number = number;
    this.stamina = PLAYER.staminaMax;
    this.kickTimer = 0;
    this.controlled = false;
    this.hasBall = false;
    this.pressTarget = null;
  }

  get tired() {
    return this.stamina < 20;
  }

  topSpeed() {
    return PLAYER.walkSpeed * (this.tired ? PLAYER.tiredSpeedFactor : 1);
  }

  /** Move toward a target point, capped at this player's top speed. */
  steer(tx, ty, dt, sprint) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) {
      this.vx *= Math.exp(-8 * dt);
      this.vy *= Math.exp(-8 * dt);
    } else {
      const want = Math.min(this.topSpeed() * (sprint ? 1.4 : 1), d * 6);
      const ax = (dx / d) * PLAYER.accel;
      const ay = (dy / d) * PLAYER.accel;
      this.vx += ax * dt;
      this.vy += ay * dt;
      const s = Math.hypot(this.vx, this.vy);
      if (s > want) {
        this.vx = (this.vx / s) * want;
        this.vy = (this.vy / s) * want;
      }
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.x = Math.max(PITCH.left - 10, Math.min(PITCH.right + 10, this.x));
    this.y = Math.max(PITCH.top - 6, Math.min(PITCH.bottom + 6, this.y));
    if (sprint && d > 10) this.stamina = Math.max(0, this.stamina - PLAYER.sprintDrain * dt);
    else this.stamina = Math.min(PLAYER.staminaMax, this.stamina + PLAYER.staminaRegen * dt);
    if (this.kickTimer > 0) this.kickTimer -= dt;
  }

  canKick() {
    return this.kickTimer <= 0;
  }

  markKick() {
    this.kickTimer = PLAYER.kickCooldown;
  }
}

export class Team {
  constructor(def, ball) {
    this.def = def;
    this.ball = ball;
    this.players = FORMATION.map((slot, i) => {
      // Formation x is in attacking direction; flip it for the away team.
      const fx = def.attackDir === 1 ? slot.x : 1 - slot.x;
      const x = PITCH.left + fx * (PITCH.right - PITCH.left);
      const y = PITCH.top + slot.y * (PITCH.bottom - PITCH.top);
      const number = slot.role === 'keeper' ? 1 : nextNumber++;
      return new Player(this, def, slot.role, x, y, number);
    });
    this.score = 0;
    this.keeper = this.players[0];
  }

  resetPositions(kickoffTeam) {
    for (const p of this.players) {
      p.x = p.homeX;
      p.y = p.homeY;
      p.vx = 0;
      p.vy = 0;
      p.stamina = PLAYER.staminaMax;
      p.kickTimer = 0;
    }
    // The team kicking off puts its forward on the ball at the centre spot.
    if (kickoffTeam === this) {
      const fwd = this.players.find((p) => p.role === 'forward');
      fwd.x = (PITCH.left + PITCH.right) / 2 - this.def.attackDir * 24;
      fwd.y = (PITCH.top + PITCH.bottom) / 2;
    }
  }

  /** The outfield player nearest the ball — the pressing / chasing candidate. */
  nearestOutfield() {
    let best = null;
    let bestD = Infinity;
    for (const p of this.players) {
      if (p.role === 'keeper') continue;
      const d = Math.hypot(p.x - this.ball.x, p.y - this.ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }
}

/**
 * One AI tick for a team that nobody controls (away team, and home teammates
 * when the human is not the nearest player). Simple, readable team shape:
 * - the nearest outfielder presses the ball carrier,
 * - the others hold formation spots shifted toward the ball,
 * - the keeper shuffles along the goal line tracking the ball,
 * - a player with the ball dribbles upfield, passes when pressed, and shoots
 *   when the goal is in range.
 */
export function aiTick(team, opponent, ball, dt, decide) {
  const midY = (PITCH.top + PITCH.bottom) / 2;
  const goalX = team.def.attackDir === 1 ? PITCH.right : PITCH.left;
  const ownGoalX = team.def.attackDir === 1 ? PITCH.left : PITCH.right;
  const chaser = team.nearestOutfield();

  for (const p of team.players) {
    if (p.controlled) continue;
    const ballD = Math.hypot(p.x - ball.x, p.y - ball.y);

    if (p.role === 'keeper') {
      // Shuffle on the goal line, tracking the ball's height, never wandering.
      const gx = ownGoalX + (team.def.attackDir === 1 ? 26 : -26);
      const gy = midY + (ball.y - midY) * 0.32;
      p.steer(gx, gy, dt, false);
      // Dive at a close, fast ball.
      if (ballD < 70 && ball.speed > 260) p.steer(ball.x, ball.y, dt, true);
      continue;
    }

    if (p.hasBall) {
      // Dribble upfield; shoot inside range, pass when a defender closes in.
      const goalD = Math.hypot(goalX - ball.x, midY - ball.y);
      const presser = opponent.nearestOutfield();
      const pressD = presser ? Math.hypot(presser.x - ball.x, presser.y - ball.y) : 999;
      if (goalD < 300 && p.canKick()) {
        decide.shoot(p, 0.65 + Math.random() * 0.35);
      } else if (pressD < 55 && p.canKick()) {
        decide.pass(p);
      } else {
        const lane = p.y < midY ? 1 : -1;
        p.steer(ball.x + team.def.attackDir * 60, ball.y + lane * 26, dt, false);
      }
      continue;
    }

    if (p === chaser) {
      // Press the ball: chase the ball itself, or the carrier's lane.
      p.steer(ball.x, ball.y, dt, ball.speed > 120);
      continue;
    }

    // Support shape: formation anchor pulled a third of the way toward the ball.
    const sx = p.homeX + (ball.x - p.homeX) * 0.3;
    const sy = p.homeY + (ball.y - p.homeY) * 0.35;
    // Forwards push up when their team has the ball.
    const push = team === decide.possession ? 40 * team.def.attackDir : 0;
    p.steer(sx + push, sy, dt, false);
  }
}

/** Build both teams. Numbers restart so the two kits read 1–5 and 1–5. */
export function buildTeams(ball) {
  nextNumber = 2;
  const home = new Team(TEAMS.home, ball);
  nextNumber = 2;
  const away = new Team(TEAMS.away, ball);
  return { home, away };
}
