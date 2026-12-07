// Every tuning number and colour in one place. The canvas is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.
export const CANVAS = { width: 1280, height: 720 };

/** The pitch rectangle, in canvas coordinates; the crowd stands fill the margin around it. */
export const PITCH = { x: 120, y: 100, width: 1040, height: 520 };
export const GOAL = { mouth: 150, depth: 30, crossbar: 48 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One real second of play is this many minutes on the match clock; a full match is 90 minutes. */
export const CLOCK_RATE = 0.6;
export const MATCH_SECONDS = 150;

/** Seconds the GOAL! celebration lasts before the conceding team kicks off again. */
export const CELEBRATION_SECONDS = 2.6;

export const PLAYER = {
  radius: 13,
  /** Base running speed, pixels per second. */
  speed: 168,
  sprintMultiplier: 1.38,
  /** Pixels the ball sits ahead of a dribbling player. */
  dribbleGap: 20,
  /** How close a player must be to take a loose ball. */
  controlRadius: 26,
  /** How close an opponent must get to win a tackle. */
  tackleRadius: 24,
};

export const BALL = {
  radius: 8,
  /** Velocity lost each second while rolling. */
  friction: 1.35,
  passSpeed: 540,
  shotMinSpeed: 620,
  shotMaxSpeed: 980,
  /** Upward speed a full-power shot gets; gravity pulls it back down. */
  shotLift: 150,
  gravity: 620,
  /** A shot only counts as a goal while the ball is below this height. */
  goalHeight: 46,
};

export const STAMINA = {
  max: 100,
  drainPerSecond: 32,
  regenPerSecond: 13,
  /** Below this, a player runs slower until they recover. */
  tiredBelow: 22,
  tiredMultiplier: 0.82,
};

export const TEAMS = [
  {
    id: 'home',
    name: 'Kampung Rovers',
    short: 'KAM',
    shirt: '#e23b3b',
    shorts: '#ffffff',
    trim: '#7d1010',
    attackX: 1, // attacks the right-hand goal
  },
  {
    id: 'away',
    name: 'Pantai Strikers',
    short: 'PAN',
    shirt: '#2f6fe0',
    shorts: '#101c33',
    trim: '#bcd6ff',
    attackX: -1, // attacks the left-hand goal
  },
];

/** Formation spots as fractions of the pitch, from each team's own goal outward. */
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.22, y: 0.28 },
  { role: 'DF', x: 0.22, y: 0.72 },
  { role: 'MF', x: 0.48, y: 0.5 },
  { role: 'FW', x: 0.68, y: 0.5 },
];

export const PALETTE = {
  backdrop: '#0d1f14',
  grassA: '#2f9e4f',
  grassB: '#2a8f47',
  line: '#f4f8f4',
  stand: '#16241b',
  crowdA: '#f2c94c',
  crowdB: '#e26d5a',
  crowdC: '#7fb3ff',
  crowdD: '#f4f8f4',
  panel: '#101d15',
  text: '#f4f8f4',
  muted: '#a8c2ae',
  gold: '#f2c94c',
  ball: '#ffffff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result (biggest win margin) is kept between visits (this browser only). */
export const BEST_KEY = 'kampung-kickoff.best';
