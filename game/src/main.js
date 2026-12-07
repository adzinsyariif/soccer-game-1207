// Harbour Lights Cup — boot, frame loop, HUD wiring and screenshot states.
// One clear job: own the page lifecycle. The match, the renderer and the input
// do the work; this file starts them, draws every frame, and keeps the DOM
// scoreboard, clock, buttons and overlays in step with the match.
//
// Screenshot states (?shot=...): the maker takes real renders of the game in
// a chosen state — start (kickoff), play (mid-match), goal (celebration),
// end (full-time). ?selftest=1 runs a scripted check and reports in the DOM.

import { Match } from './match.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { MATCH } from './config.js';

const canvas = document.getElementById('pitch');
const sound = new SoundBank();
const match = new Match(sound);
const renderer = new Renderer(canvas);
const input = new Input(canvas);

const $ = (id) => document.getElementById(id);
const hud = {
  homeScore: $('home-score'),
  awayScore: $('away-score'),
  clock: $('clock'),
  state: $('match-state'),
  staminaFill: $('stamina-fill'),
  staminaLabel: $('stamina-label'),
  chargeFill: $('charge-fill'),
  overlay: $('overlay'),
  overlayTitle: $('overlay-title'),
  overlayText: $('overlay-text'),
  overlayButton: $('overlay-button'),
  overlaySecondary: $('overlay-secondary'),
  pauseButton: $('pause-button'),
  soundButton: $('sound-button'),
  restartButton: $('restart-button'),
};

let lastTime = performance.now();
let overlayMode = ''; // which overlay is showing, so buttons do the right thing

function fmtScore() {
  hud.homeScore.textContent = String(match.home.score);
  hud.awayScore.textContent = String(match.away.score);
  hud.clock.textContent = match.clockText;
  hud.state.textContent =
    match.phase === 'playing' ? 'Live' :
    match.phase === 'goal' ? 'GOAL!' :
    match.phase === 'fulltime' ? 'Full time' :
    match.phase === 'paused' ? 'Paused' : 'Kickoff';
  const c = match.controlled;
  if (c) {
    hud.staminaFill.style.width = `${c.stamina.toFixed(0)}%`;
    hud.staminaLabel.textContent = `Stamina #${c.number} — ${c.stamina.toFixed(0)}%`;
    hud.staminaFill.style.background = c.stamina < 20 ? '#ff5a4d' : c.stamina < 40 ? '#ffb13d' : '#7ee787';
  }
  hud.chargeFill.style.width = `${(match.charge * 100).toFixed(0)}%`;
}

function showOverlay(mode, title, text, button, secondary) {
  overlayMode = mode;
  // The kickoff panel docks at the bottom so the cover shot still shows the
  // whole pitch, both teams and the ball; other overlays stay centred.
  hud.overlay.classList.toggle('dock-bottom', mode === 'menu');
  hud.overlayTitle.textContent = title;
  hud.overlayText.textContent = text;
  hud.overlayButton.textContent = button;
  hud.overlayButton.style.display = button ? '' : 'none';
  hud.overlaySecondary.textContent = secondary || '';
  hud.overlaySecondary.style.display = secondary ? '' : 'none';
  hud.overlay.classList.remove('hidden');
}

function hideOverlay() {
  overlayMode = '';
  hud.overlay.classList.add('hidden');
}

function refreshOverlay() {
  if (match.phase === 'menu') {
    showOverlay(
      'menu',
      'Harbour Lights Cup',
      'Harbour Lights vs Gull Rock Rovers — 5-a-side, 2 minutes, first to the final whistle wins. Move with WASD or arrows, hold Shift to sprint, hold Space to charge a shot, X or click to pass, Tab to switch player.',
      'Kick off',
      'Tip: click near the goal to shoot, click anywhere else to pass that way.',
    );
  } else if (match.phase === 'paused') {
    showOverlay('paused', 'Paused', 'Take a breath. The clock is stopped.', 'Resume', 'R restarts the match.');
  } else if (match.phase === 'fulltime') {
    const line = match.home.score === match.away.score
      ? `It ends all square at ${match.home.score}–${match.away.score}.`
      : `${match.winnerName} win it ${match.home.score}–${match.away.score}.`;
    showOverlay(
      'fulltime',
      'Full time',
      `${line} Shots — Harbour Lights ${match.shots.home}, Gull Rock ${match.shots.away}. The crowd loved it.`,
      'Play again',
      'Press R any time to restart.',
    );
  } else {
    hideOverlay();
  }
}

function primaryAction() {
  sound.ensure();
  sound.click();
  if (overlayMode === 'menu' || overlayMode === 'fulltime') {
    match.startMatch();
    refreshOverlay();
  } else if (overlayMode === 'paused') {
    match.togglePause();
    refreshOverlay();
  }
}

hud.overlayButton.addEventListener('click', primaryAction);
hud.pauseButton.addEventListener('click', () => {
  sound.ensure();
  if (match.phase === 'playing' || match.phase === 'goal' || match.phase === 'paused') {
    match.togglePause();
    refreshOverlay();
  }
});
hud.restartButton.addEventListener('click', () => {
  sound.ensure();
  match.startMatch();
  refreshOverlay();
});
hud.soundButton.addEventListener('click', () => {
  sound.ensure();
  const muted = sound.toggleMute();
  hud.soundButton.textContent = muted ? 'Sound: off' : 'Sound: on';
});

input.onKeyAction = (action) => {
  if (action === 'confirm') primaryAction();
  if (action === 'pause' && (match.phase === 'playing' || match.phase === 'goal' || match.phase === 'paused')) {
    match.togglePause();
    refreshOverlay();
  }
  if (action === 'mute') {
    const muted = sound.toggleMute();
    hud.soundButton.textContent = muted ? 'Sound: off' : 'Sound: on';
  }
  if (action === 'restart') {
    match.startMatch();
    refreshOverlay();
  }
};

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const before = match.phase;
  match.update(dt, input);
  input.consumeEdges();
  if (match.phase !== before) refreshOverlay();
  renderer.draw(
    { home: match.home, away: match.away, ball: match.ball, phase: match.phase, dt,
      crowdExcitement: match.crowdExcitement, lastScorerName: match.lastScorerName },
    now / 1000,
  );
  fmtScore();
  requestAnimationFrame(frame);
}

// --- Screenshot states: deterministic scenes for the maker's screenshots. ---
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot === 'play') {
  match.startMatch();
  match.home.score = 1;
  match.clock = 84;
  // Mid-match: ball with the home forward near the away box, both teams spread.
  match.ball.x = 930;
  match.ball.y = 340;
  match.ball.vx = 180;
  const fwd = match.home.players.find((p) => p.role === 'forward');
  fwd.x = 912;
  fwd.y = 332;
  fwd.hasBall = true;
  match.possession = match.home;
  match.setControlled(fwd);
  hideOverlay();
} else if (shot === 'goal') {
  match.startMatch();
  match.home.score = 2;
  match.away.score = 1;
  match.clock = 47;
  match.phase = 'goal';
  match.goalTimer = 2.2;
  match.lastScorerName = 'Harbour Lights';
  match.lastGoalTeam = match.home;
  match.crowdExcitement = 1;
  match.ball.x = 1170;
  match.ball.y = 380;
  renderer.burstConfetti(1120, 360, ['#d93838', '#ffd94d', '#ffffff', '#0e7c7b']);
  refreshOverlay();
} else if (shot === 'end') {
  match.startMatch();
  match.home.score = 2;
  match.away.score = 1;
  match.shots = { home: 8, away: 5 };
  match.clock = 0;
  match.phase = 'fulltime';
  match.events.push('fulltime:2-1');
  refreshOverlay();
} else {
  refreshOverlay(); // menu / kickoff cover
}

// --- Self-test: scripted play that proves a goal can be scored and the match ends. ---
if (params.get('selftest') === '1') {
  runSelfTest();
}

function runSelfTest() {
  const results = [];
  const check = (name, ok) => results.push(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  try {
    match.startMatch();
    check('match starts in playing phase', match.phase === 'playing');
    check('clock counts down from 2:00', match.clock <= MATCH.lengthSeconds && match.clock > 0);
    // Drive the controlled forward at the goal and shoot.
    const fwd = match.home.players.find((p) => p.role === 'forward');
    match.setControlled(fwd);
    fwd.x = 980;
    fwd.y = 380;
    fwd.hasBall = true;
    match.ball.x = 998;
    match.ball.y = 380;
    match.ball.vx = 0;
    match.ball.vy = 0;
    const shotOk = match.shoot(fwd, 0.9);
    check('shot fires from the forward', shotOk === true);
    let goalSeen = false;
    for (let i = 0; i < 600; i++) {
      match.update(1 / 60, input);
      if (match.phase === 'goal') { goalSeen = true; break; }
    }
    check('shot reaches the goal and phase becomes goal', goalSeen);
    check('score updates to 1-0', match.home.score === 1);
    // Fast-forward through the celebration and the rest of the match.
    let guard = 0;
    while (match.phase !== 'fulltime' && guard++ < 20000) match.update(1 / 60, input);
    check('match reaches full time', match.phase === 'fulltime');
    check('full-time event logged', match.events.some((e) => e.startsWith('fulltime:')));
    check('clock reads 0:00 at full time', match.clockText === '0:00');
    // Restart works from the full-time screen.
    match.startMatch();
    check('restart resets score and clock', match.home.score === 0 && match.clock === MATCH.lengthSeconds);
  } catch (err) {
    results.push(`FAIL exception: ${err.message}`);
  }
  const el = document.createElement('div');
  el.id = 'selftest';
  el.textContent = results.join(' | ');
  document.body.appendChild(el);
  document.title = results.every((r) => r.startsWith('PASS')) ? 'SELFTEST PASS' : 'SELFTEST FAIL';
}

window.addEventListener('error', (e) => {
  const el = document.createElement('div');
  el.id = 'pageerror';
  el.textContent = `PAGEERROR ${e.message}`;
  document.body.appendChild(el);
});

refreshOverlay();
requestAnimationFrame(frame);
