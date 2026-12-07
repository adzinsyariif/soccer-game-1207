// Harbour Lights Cup — the ball: movement, friction, bounces and goals.
// One clear job: pure ball physics with no team or player knowledge.
// The pitch walls bounce the ball everywhere except inside a goal mouth,
// where the ball flies into the net and reports a goal.

import { PITCH, BALL } from './config.js';

export class Ball {
  constructor() {
    this.reset();
  }

  reset(x, y) {
    this.x = x ?? (PITCH.left + PITCH.right) / 2;
    this.y = y ?? (PITCH.top + PITCH.bottom) / 2;
    this.vx = 0;
    this.vy = 0;
    this.spin = 0; // visual roll, radians
    this.height = 0; // a charged shot rises: 0 = on the grass, 1 = high
    this.heightVel = 0;
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  kick(angle, power, lift = 0) {
    this.vx = Math.cos(angle) * power;
    this.vy = Math.sin(angle) * power;
    const s = this.speed;
    if (s > BALL.maxSpeed) {
      this.vx = (this.vx / s) * BALL.maxSpeed;
      this.vy = (this.vy / s) * BALL.maxSpeed;
    }
    this.heightVel = lift;
  }

  /**
   * Step the ball one frame. Returns 'home' | 'away' | null:
   * which team's goal the ball just entered (the scorer is the other team).
   */
  step(dt) {
    // Friction: exponential decay so the ball rolls to a stop naturally.
    const decay = Math.exp(-BALL.friction * dt);
    this.vx *= decay;
    this.vy *= decay;
    if (this.speed < 4) {
      this.vx = 0;
      this.vy = 0;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.spin += this.speed * dt * 0.02;

    // A rising shot arcs and comes back down.
    if (this.height > 0 || this.heightVel !== 0) {
      this.height += this.heightVel * dt;
      this.heightVel -= 3.2 * dt;
      if (this.height <= 0) {
        this.height = 0;
        this.heightVel = 0;
      }
    }

    const inMouth =
      Math.abs(this.y - (PITCH.top + PITCH.bottom) / 2) < PITCH.goalHalf - BALL.radius;

    // A ball inside the mouth flies into the net instead of bouncing off the
    // line: it only counts once it is clearly over the line, and the net
    // catches it at the back. Outside the mouth the wall bounces it back.
    // Returns the team whose goal was scored in: home defends the left goal
    // (away scores there), away defends the right goal (home scores there).
    if (this.x - BALL.radius < PITCH.left) {
      if (inMouth) {
        if (this.x < PITCH.left - 6) return 'home';
        if (this.x - BALL.radius < PITCH.left - PITCH.goalDepth) {
          this.x = PITCH.left - PITCH.goalDepth + BALL.radius;
          this.vx = Math.abs(this.vx) * BALL.bounce;
        }
      } else {
        this.x = PITCH.left + BALL.radius;
        this.vx = Math.abs(this.vx) * BALL.bounce;
      }
    }
    if (this.x + BALL.radius > PITCH.right) {
      if (inMouth) {
        if (this.x > PITCH.right + 6) return 'away';
        if (this.x + BALL.radius > PITCH.right + PITCH.goalDepth) {
          this.x = PITCH.right + PITCH.goalDepth - BALL.radius;
          this.vx = -Math.abs(this.vx) * BALL.bounce;
        }
      } else {
        this.x = PITCH.right - BALL.radius;
        this.vx = -Math.abs(this.vx) * BALL.bounce;
      }
    }
    if (this.y - BALL.radius < PITCH.top) {
      this.y = PITCH.top + BALL.radius;
      this.vy = Math.abs(this.vy) * BALL.bounce;
    }
    if (this.y + BALL.radius > PITCH.bottom) {
      this.y = PITCH.bottom - BALL.radius;
      this.vy = -Math.abs(this.vy) * BALL.bounce;
    }
    return null;
  }
}
