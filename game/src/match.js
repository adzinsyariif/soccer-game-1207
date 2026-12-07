// Harbour Lights Cup — the match: states, clock, score, shooting and passing.
// One clear job: turn input + AI into a match that starts, scores and ends.
// Phases: menu -> playing -> goal (celebration) -> playing ... -> fulltime.
// The human plays for Harbour Lights; Tab / Q switches the controlled player.

import { PITCH, MATCH, BALL, PLAYER } from './config.js';
import { Ball } from './physics.js';
import { buildTeams, aiTick } from './teams.js';

export class Match {
  constructor(sound) {
    this.sound = sound;
    this.ball = new Ball();
    const teams = buildTeams(this.ball);
    this.home = teams.home;
    this.away = teams.away;
    this.phase = 'menu'; // menu | playing | goal | fulltime | paused
    this.phaseBeforePause = 'playing';
    this.clock = MATCH.lengthSeconds;
    this.goalTimer = 0;
    this.kickoffTeam = this.home;
    this.possession = null; // the team that last touched the ball
    this.controlled = null;
    this.charge = 0; // shot charge while Space is held, 0..1
    this.crowdExcitement = 0;
    this.lastScorerName = '';
    this.lastGoalTeam = null;
    this.shots = { home: 0, away: 0 };
    this.events = []; // plain log the self-test reads back
    this.resetPositions(this.home);
    this.pickControlled();
  }

  resetPositions(kickoffTeam) {
    this.home.resetPositions(kickoffTeam);
    this.away.resetPositions(kickoffTeam);
    this.ball.reset();
    for (const p of [...this.home.players, ...this.away.players]) p.hasBall = false;
    this.possession = kickoffTeam;
  }

  pickControlled() {
    // Control the home outfielder nearest the ball.
    let best = null;
    let bestD = Infinity;
    for (const p of this.home.players) {
      if (p.role === 'keeper') continue;
      const d = Math.hypot(p.x - this.ball.x, p.y - this.ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    this.setControlled(best);
  }

  setControlled(p) {
    if (this.controlled) this.controlled.controlled = false;
    this.controlled = p;
    if (p) p.controlled = true;
  }

  switchControlled() {
    const outfield = this.home.players.filter((p) => p.role !== 'keeper' && p !== this.controlled);
    outfield.sort((a, b) => {
      const da = Math.hypot(a.x - this.ball.x, a.y - this.ball.y);
      const db = Math.hypot(b.x - this.ball.x, b.y - this.ball.y);
      return da - db;
    });
    if (outfield.length > 0) this.setControlled(outfield[0]);
  }

  startMatch() {
    this.home.score = 0;
    this.away.score = 0;
    this.shots = { home: 0, away: 0 };
    this.clock = MATCH.lengthSeconds;
    this.kickoffTeam = this.home;
    this.phase = 'playing';
    this.events.push('kickoff');
    this.resetPositions(this.home);
    this.pickControlled();
    this.sound.whistle(1);
  }

  togglePause() {
    if (this.phase === 'playing' || this.phase === 'goal') {
      this.phaseBeforePause = this.phase;
      this.phase = 'paused';
    } else if (this.phase === 'paused') {
      this.phase = this.phaseBeforePause;
    }
  }

  /** A player strikes the ball: aim at the goal they attack, with lift on a hard shot. */
  shoot(player, power01) {
    if (!player.canKick()) return false;
    const goalX = player.teamDef.attackDir === 1 ? PITCH.right : PITCH.left;
    const midY = (PITCH.top + PITCH.bottom) / 2;
    const spread = (Math.random() - 0.5) * 0.35;
    const angle = Math.atan2(midY + Math.sin(spread) * 40 - this.ball.y, goalX - this.ball.x);
    const power = BALL.kickPower + (BALL.chargedPower - BALL.kickPower) * power01;
    this.ball.kick(angle, power, power01 > 0.55 ? 1.6 : 0.4);
    player.markKick();
    player.hasBall = false;
    this.shots[player.teamDef.key === 'home' ? 'home' : 'away']++;
    this.sound.kick(0.6 + power01 * 0.6);
    return true;
  }

  /** A pass toward the best teammate in the given direction (or toward a point). */
  pass(player, tx, ty) {
    if (!player.canKick()) return false;
    let target = null;
    let bestScore = -Infinity;
    for (const mate of player.team.players) {
      if (mate === player) continue;
      const dx = mate.x - player.x;
      const dy = mate.y - player.y;
      const d = Math.hypot(dx, dy);
      if (d < 20) continue;
      let score = -d * 0.4;
      if (tx !== undefined) {
        const want = Math.atan2(ty - player.y, tx - player.x);
        const got = Math.atan2(dy, dx);
        let diff = Math.abs(want - got);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        score -= diff * 160;
      }
      // Prefer a teammate ahead of the ball, up the pitch.
      score += dx * player.teamDef.attackDir * 0.25;
      if (score > bestScore) {
        bestScore = score;
        target = mate;
      }
    }
    if (!target) return false;
    const angle = Math.atan2(target.y - this.ball.y, target.x - this.ball.x);
    const dist = Math.hypot(target.x - this.ball.x, target.y - this.ball.y);
    this.ball.kick(angle, Math.min(BALL.passPower, 240 + dist * 0.9), 0.15);
    player.markKick();
    player.hasBall = false;
    this.sound.kick(0.45);
    return true;
  }

  /** Ball trapping: a slow ball near a player sticks to them. */
  trapCheck() {
    if (this.ball.speed > 300) return;
    for (const p of [...this.home.players, ...this.away.players]) {
      if (p.role === 'keeper' && this.ball.speed > 120) continue;
      const d = Math.hypot(p.x - this.ball.x, p.y - this.ball.y);
      if (d < BALL.trapRadius) {
        for (const q of [...this.home.players, ...this.away.players]) q.hasBall = false;
        p.hasBall = true;
        this.possession = p.team;
        this.ball.vx = 0;
        this.ball.vy = 0;
        this.ball.x = p.x + p.teamDef.attackDir * 18;
        this.ball.y = p.y;
        return;
      }
    }
  }

  onGoal(concededTeamKey) {
    // concededTeamKey is the team whose goal was entered; the other team scores.
    const scoring = concededTeamKey === 'home' ? this.away : this.home;
    scoring.score++;
    this.lastGoalTeam = scoring;
    this.lastScorerName = scoring.def.name;
    this.phase = 'goal';
    this.goalTimer = MATCH.goalPauseSeconds;
    this.crowdExcitement = 1;
    this.events.push(`goal:${scoring.key}:${scoring.score}-${scoring === this.home ? this.away.score : this.home.score}`);
    this.sound.cheer(2.2);
    this.sound.whistle(2);
  }

  endMatch() {
    this.phase = 'fulltime';
    this.events.push(`fulltime:${this.home.score}-${this.away.score}`);
    this.sound.whistle(3);
  }

  /** One frame. Input is read, AI runs, physics steps, clock ticks. */
  update(dt, input) {
    this.crowdExcitement = Math.max(0, this.crowdExcitement - dt * 0.25);

    if (this.phase === 'menu' || this.phase === 'fulltime' || this.phase === 'paused') {
      // The scene stays alive behind the overlay: gentle AI drift, no clock.
      return;
    }

    if (this.phase === 'goal') {
      this.goalTimer -= dt;
      this.ball.step(dt);
      if (this.goalTimer <= 0) {
        this.kickoffTeam = this.lastGoalTeam === this.home ? this.away : this.home;
        this.resetPositions(this.kickoffTeam);
        this.pickControlled();
        this.phase = 'playing';
        this.sound.whistle(1);
      }
      return;
    }

    // --- playing ---
    this.clock -= dt;
    if (this.clock <= 0) {
      this.clock = 0;
      this.endMatch();
      return;
    }

    input.update();

    // A shot can only be charged while the controlled player actually has the ball.
    if (!this.controlled || !this.controlled.hasBall) this.charge = 0;
    // Charge a shot while Space is held; release fires it.
    if (input.shootHeld) this.charge = Math.min(1, this.charge + dt * 1.4);
    if (input.shootPressed && this.controlled && this.controlled.hasBall) {
      this.charge = 0.15;
    }
    if (!input.shootHeld && this.charge > 0 && this.controlled && this.controlled.hasBall) {
      this.shoot(this.controlled, this.charge);
      this.charge = 0;
    }
    if (input.passPressed && this.controlled && this.controlled.hasBall) {
      this.pass(this.controlled);
    }
    if (input.switchPressed) this.switchControlled();
    // Mouse click: pass toward the clicked point (or shoot if it is near the goal).
    if (input.pointer.clicked && this.controlled && this.controlled.hasBall) {
      const gx = this.controlled.teamDef.attackDir === 1 ? PITCH.right : PITCH.left;
      const nearGoal = Math.abs(input.pointer.clickX - gx) < 180 &&
        Math.abs(input.pointer.clickY - (PITCH.top + PITCH.bottom) / 2) < 130;
      if (nearGoal) this.shoot(this.controlled, 0.7);
      else this.pass(this.controlled, input.pointer.clickX, input.pointer.clickY);
    }

    // Human-controlled player follows the keys.
    const c = this.controlled;
    if (c) {
      if (c.hasBall) {
        // Dribbling: the ball stays glued ahead of the carrier.
        const tx = c.x + input.moveX * 26;
        const ty = c.y + input.moveY * 26;
        c.steer(c.x + input.moveX * 60, c.y + input.moveY * 60, dt, input.sprint);
        this.ball.x += (tx + c.teamDef.attackDir * 18 - this.ball.x) * Math.min(1, dt * 14);
        this.ball.y += (ty - this.ball.y) * Math.min(1, dt * 14);
        this.ball.vx = c.vx;
        this.ball.vy = c.vy;
      } else {
        c.steer(c.x + input.moveX * 60, c.y + input.moveY * 60, dt, input.sprint);
      }
      // Auto-switch when another home player is clearly closer to a loose ball.
      if (!c.hasBall && this.ball.speed < 60) {
        const nearest = this.home.nearestOutfield();
        if (nearest && nearest !== c && Math.hypot(nearest.x - this.ball.x, nearest.y - this.ball.y) <
          Math.hypot(c.x - this.ball.x, c.y - this.ball.y) - 70) {
          this.setControlled(nearest);
        }
      }
    }

    // AI: away team fully, home teammates around the controlled player.
    const decide = {
      possession: this.possession,
      shoot: (p, power) => this.shoot(p, power),
      pass: (p) => this.pass(p),
    };
    aiTick(this.away, this.home, this.ball, dt, decide);
    aiTick(this.home, this.away, this.ball, dt, decide);

    // Keep players out of the goal nets and inside the pitch.
    for (const p of [...this.home.players, ...this.away.players]) {
      p.x = Math.max(PITCH.left - 8, Math.min(PITCH.right + 8, p.x));
      p.y = Math.max(PITCH.top - 4, Math.min(PITCH.bottom + 4, p.y));
    }

    this.trapCheck();
    const conceded = this.ball.step(dt);
    if (conceded) this.onGoal(conceded);
    input.consumeEdges();
  }

  get winnerName() {
    if (this.home.score === this.away.score) return 'Draw';
    return this.home.score > this.away.score ? this.home.def.name : this.away.def.name;
  }

  get clockText() {
    const s = Math.max(0, Math.ceil(this.clock));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
}
