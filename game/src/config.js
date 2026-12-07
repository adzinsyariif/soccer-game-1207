// Harbour Lights Cup — tuning and layout constants.
// One clear job: every number the rest of the game shares lives here,
// so a balance change is a one-line edit, never a hunt through the code.

export const PITCH = {
  // Canvas is 1280 x 760. The pitch sits inside the stands.
  width: 1280,
  height: 760,
  left: 96,
  top: 84,
  right: 1184,
  bottom: 676,
  goalDepth: 34,
  goalHalf: 62, // half-height of the goal mouth
  lineWidth: 3,
};

export const MATCH = {
  lengthSeconds: 120, // a two-minute match: short enough to finish, long enough to play
  goalPauseSeconds: 2.6, // celebration banner time before the next kickoff
  kickoffCountdownSeconds: 1.2,
};

export const BALL = {
  radius: 9,
  friction: 0.42, // per-second velocity decay factor (exponential)
  bounce: 0.62, // wall bounce restitution
  maxSpeed: 720,
  kickPower: 520, // a tap shoot
  chargedPower: 940, // a fully held shot
  passPower: 430,
  trapRadius: 26, // how close a player must be to trap a slow ball
};

export const PLAYER = {
  radius: 15,
  walkSpeed: 235,
  sprintSpeed: 330,
  accel: 1500,
  staminaMax: 100,
  sprintDrain: 26, // per second while sprinting
  staminaRegen: 15, // per second while not sprinting
  tiredSpeedFactor: 0.72, // below 20 stamina the player slows down
  kickCooldown: 0.35, // seconds between a player's touches
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Harbour Lights',
    short: 'HAR',
    shirt: '#d93838',
    shirtDark: '#a32424',
    shorts: '#ffffff',
    keeperShirt: '#f2c200',
    attackDir: 1, // attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'Gull Rock Rovers',
    short: 'GUL',
    shirt: '#0e7c7b',
    shirtDark: '#095e5d',
    shorts: '#eaf6f6',
    keeperShirt: '#7b4fd0',
    attackDir: -1, // attacks the left-hand goal
  },
};

// Starting formation per team: [x fraction across the pitch, y fraction down it]
// x is measured in the team's own attacking direction, so one table serves both.
export const FORMATION = [
  { role: 'keeper', x: 0.045, y: 0.5 },
  { role: 'defender', x: 0.26, y: 0.26 },
  { role: 'defender', x: 0.26, y: 0.74 },
  { role: 'midfield', x: 0.46, y: 0.5 },
  { role: 'forward', x: 0.66, y: 0.5 },
];

export const CROWD = {
  rowsTop: 3,
  rowsBottom: 3,
  dotGap: 13,
};
