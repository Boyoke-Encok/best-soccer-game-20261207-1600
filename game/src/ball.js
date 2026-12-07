// The ball: a point with a velocity and a height above the ground. It rolls with friction,
// bounces off the pitch walls (arcade rules: the ball stays in play), and rises on a shot
// before gravity pulls it back down. A goal is the ball crossing a goal line inside the mouth
// while it is below the crossbar.
import { BALL, GOAL, PITCH } from './config.js';

export function createBall() {
  return { x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, lastTouch: -1 };
}

/** Place the ball at the centre spot, still, for a kickoff. */
export function placeAtCentre(ball) {
  ball.x = PITCH.x + PITCH.width / 2;
  ball.y = PITCH.y + PITCH.height / 2;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
}

/**
 * Advance the ball one step. Returns 'home' or 'away' when it crosses that team's goal line
 * inside the mouth (a goal for the other team), or null when play goes on.
 */
export function stepBall(ball, dt, teams) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const drag = Math.max(0, 1 - BALL.friction * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.abs(ball.vx) < 4) ball.vx = 0;
  if (Math.abs(ball.vy) < 4) ball.vy = 0;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= BALL.gravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }

  const mouthTop = PITCH.y + (PITCH.height - GOAL.mouth) / 2;
  const mouthBottom = mouthTop + GOAL.mouth;
  const inMouth = ball.y > mouthTop && ball.y < mouthBottom;

  // Goal lines: inside the mouth and under the bar the ball goes in; anywhere else it bounces.
  if (ball.x < PITCH.x) {
    if (inMouth && ball.z < BALL.goalHeight) return 'away';
    ball.x = PITCH.x;
    ball.vx = Math.abs(ball.vx) * 0.55;
  } else if (ball.x > PITCH.x + PITCH.width) {
    if (inMouth && ball.z < BALL.goalHeight) return 'home';
    ball.x = PITCH.x + PITCH.width;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  if (ball.y < PITCH.y) {
    ball.y = PITCH.y;
    ball.vy = Math.abs(ball.vy) * 0.55;
  } else if (ball.y > PITCH.y + PITCH.height) {
    ball.y = PITCH.y + PITCH.height;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  return null;
}

/** Kick the ball from (x, y) toward (tx, ty) at the given speed, optionally with lift. */
export function kickBall(ball, x, y, tx, ty, speed, lift, team) {
  const dx = tx - x;
  const dy = ty - y;
  const len = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.vz = lift;
  ball.z = Math.max(ball.z, 0);
  ball.lastTouch = team;
}
