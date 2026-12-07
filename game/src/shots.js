// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real rules
// forward from a fresh match for a fixed number of steps, steered by an autopilot that drives
// the home team the way a player would — chase the ball, pass when pressed, shoot in range —
// so the frame is what a real game looks like and the same seed always gives the same frame.
import { ACTION_PASS, ACTION_SHOOT_PRESS, ACTION_SHOOT_RELEASE } from './input.js';
import { MATCH_SECONDS, STEP } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE, startMatch, stepMatch } from './match.js';
import { attackGoal, nearestPlayer, passBall, shootBall } from './players.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 52;
const GOAL_LIMIT_SECONDS = 150;
const SAMPLE = STEP;

/** A driver with the same shape as the keyboard input, steered by the autopilot. */
function createAutopilotDriver(match) {
  let actions = 0;
  let pointer = null;
  let charging = false;
  let chargeTime = 0;

  function decide() {
    const controlled = match.controlled;
    if (!controlled || match.phase !== PHASE_PLAY) return { x: 0, y: 0 };
    const ball = match.ball;
    const carrier = match.carrier;
    if (carrier && carrier.team === 0) {
      if (carrier === controlled) {
        // With the ball: run at the goal, pass when pressed, shoot in range.
        const goal = attackGoal(match.teams[0]);
        const distToGoal = Math.hypot(goal.x - carrier.x, goal.y - carrier.y);
        const nearestFoe = nearestPlayer(match.teams[1], carrier.x, carrier.y, false);
        const pressed = nearestFoe && Math.hypot(nearestFoe.x - carrier.x, nearestFoe.y - carrier.y) < 64;
        if (distToGoal < 300) {
          if (!charging) {
            actions |= ACTION_SHOOT_PRESS;
            charging = true;
            chargeTime = 0;
          } else if (chargeTime > 0.45) {
            actions |= ACTION_SHOOT_RELEASE;
            charging = false;
          }
          return { x: 0, y: 0 };
        }
        if (pressed) {
          const mate = nearestPlayer(match.teams[0], carrier.x + 160, carrier.y, false);
          if (mate && mate !== carrier) {
            pointer = { x: mate.x, y: mate.y };
            actions |= ACTION_PASS;
          }
        }
        const dx = goal.x - carrier.x;
        const dy = goal.y - carrier.y;
        const len = Math.hypot(dx, dy) || 1;
        return { x: dx / len, y: dy / len };
      }
      // A teammate has it: push up into space.
      const dx = ball.x + 120 - controlled.x;
      const dy = ball.y - controlled.y;
      const len = Math.hypot(dx, dy) || 1;
      return len > 12 ? { x: dx / len, y: dy / len } : { x: 0, y: 0 };
    }
    // Chasing a loose ball.
    const dx = ball.x - controlled.x;
    const dy = ball.y - controlled.y;
    const len = Math.hypot(dx, dy) || 1;
    return len > 8 ? { x: dx / len, y: dy / len } : { x: 0, y: 0 };
  }

  return {
    steer() {
      const dir = decide();
      if (charging) chargeTime += SAMPLE;
      return dir;
    },
    sprinting() {
      return true;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    pointer() {
      return pointer;
    },
    takePointerClick() {
      return false;
    },
  };
}

/** Step the match forward with the autopilot until `stop` says so, or the limit is hit. */
function playForward(match, seconds, stop) {
  const driver = createAutopilotDriver(match);
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepMatch(match, driver, STEP);
    if (stop && stop(match)) return true;
  }
  return false;
}

/**
 * Set `match` to the named scene (start, play, goal or end; any other name is start) and
 * return the screen to draw over it and the best margin to show.
 */
export function stageShot(name, match) {
  match.autopilot = true;
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) stepMatch(match, createAutopilotDriver(match), STEP);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  startMatch(match);
  if (name === 'play') {
    playForward(match, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'goal') {
    let scored = playForward(match, GOAL_LIMIT_SECONDS, (m) => m.phase === PHASE_GOAL);
    if (!scored) {
      // No goal in open play: restart and set up a clean strike, a few tries if the
      // keeper gets to one. Each try is a real shot under the real rules.
      for (let attempt = 0; attempt < 5 && !scored; attempt += 1) {
        startMatch(match);
        const striker = match.teams[0].players[4];
        striker.x = 860;
        striker.y = 320 + attempt * 20;
        match.ball.x = striker.x + 22;
        match.ball.y = striker.y;
        match.carrier = striker;
        shootBall(match, striker, 0.9);
        match.shots[0] += 1;
        scored = playForward(match, 3, (m) => m.phase === PHASE_GOAL);
      }
    }
    // Freeze half a second into the celebration, confetti in the air.
    const driver = createAutopilotDriver(match);
    for (let i = 0; i < 0.5 / STEP; i += 1) stepMatch(match, driver, STEP);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // end: play the whole match to the whistle.
  playForward(match, MATCH_SECONDS + 5, (m) => m.phase === PHASE_FULLTIME);
  const margin = Math.abs(match.teams[0].score - match.teams[1].score);
  return { screen: SCREEN_OVER, best: margin };
}
