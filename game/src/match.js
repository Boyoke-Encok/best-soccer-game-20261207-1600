// The match: its phases, its clock, its goals. A match runs title -> play -> (goal ->
// kickoff) -> full time, and the clock counts 90 match minutes over MATCH_SECONDS of play.
// The match owns the ball, the teams, the carrier and the crowd's excitement; the renderer
// reads all of it, and the loop steps it in fixed slices.
import { CELEBRATION_SECONDS, CLOCK_RATE, MATCH_SECONDS, PITCH, STEP } from './config.js';
import { createBall, placeAtCentre, stepBall } from './ball.js';
import { createTeams, resetPositions } from './teams.js';
import { attackGoal, chooseControlled, passBall, shootBall, stepPlayers } from './players.js';
import { ACTION_PASS, ACTION_SHOOT_PRESS, ACTION_SHOOT_RELEASE } from './input.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

/** A fresh match, kicked off at the centre spot, from a seeded random generator. */
export function createMatch(random) {
  const match = {
    random,
    teams: createTeams(),
    ball: createBall(),
    carrier: null,
    controlled: null,
    phase: PHASE_TITLE,
    /** Seconds of play so far (the clock shows this as 0-90 match minutes). */
    time: 0,
    /** Seconds left in a goal celebration; 0 outside one. */
    celebration: 0,
    /** Which team scored the last goal, or -1. */
    lastScorer: -1,
    /** 0..1: how wild the crowd is right now; a goal spikes it. */
    excitement: 0.25,
    /** One-shot event names the loop reads each step, for sounds and announcements. */
    events: [],
    /** True while an autopilot, not the human, drives the home team (screenshot scenes). */
    autopilot: false,
    /** How long the shoot key has been held, for a charged shot. */
    shootCharge: 0,
    charging: false,
    /** Shots on goal by each team, for the full-time screen. */
    shots: [0, 0],
  };
  kickoff(match, 0);
  return match;
}

/** Reset for a kickoff: positions back, ball at the centre, the kicking team in possession. */
export function kickoff(match, kickingTeam) {
  resetPositions(match.teams);
  placeAtCentre(match.ball);
  const kicker = match.teams[kickingTeam].players[4];
  kicker.x = PITCH.x + PITCH.width / 2 - match.teams[kickingTeam].attackX * 24;
  kicker.y = PITCH.y + PITCH.height / 2;
  match.ball.x = kicker.x + match.teams[kickingTeam].attackX * 22;
  match.ball.y = kicker.y;
  match.carrier = kicker;
  match.controlled = chooseControlled(match);
  match.celebration = 0;
}

/** Start the match from the title screen. */
export function startMatch(match) {
  match.teams[0].score = 0;
  match.teams[1].score = 0;
  match.shots = [0, 0];
  match.time = 0;
  match.lastScorer = -1;
  match.excitement = 0.25;
  kickoff(match, 0);
  match.phase = PHASE_PLAY;
  match.events.push('whistle');
}

/** The match clock as "MM:SS" of the 90 minutes. */
export function clockText(match) {
  const minutes = Math.min(90, Math.floor(match.time * CLOCK_RATE));
  const seconds = Math.floor((match.time * CLOCK_RATE - minutes) * 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/** Handle the human's one-shot actions during play: pass, and a charged shot. */
function handleActions(match, driver, dt) {
  const actions = driver.takeActions();
  if (actions & ACTION_PASS && match.carrier && match.carrier.team === 0) {
    const pointer = driver.pointer();
    if (pointer) passBall(match, match.carrier, pointer.x, pointer.y);
    else {
      const steer = driver.steer();
      const goal = attackGoal(match.teams[0]);
      const aimX = match.carrier.x + (steer.x !== 0 ? steer.x * 220 : goal.x > match.carrier.x ? 220 : -220);
      passBall(match, match.carrier, aimX, match.carrier.y + steer.y * 220);
    }
    match.events.push('kick');
  }
  if (actions & ACTION_SHOOT_PRESS && match.carrier && match.carrier.team === 0) {
    match.charging = true;
    match.shootCharge = 0;
  }
  if (match.charging) {
    match.shootCharge = Math.min(1, match.shootCharge + dt * 1.4);
    if (actions & ACTION_SHOOT_RELEASE && match.carrier && match.carrier.team === 0) {
      shootBall(match, match.carrier, 0.35 + match.shootCharge * 0.65);
      match.shots[0] += 1;
      match.events.push('kick');
      match.charging = false;
    }
  }
  // A mouse click passes toward the click; a click with no carrier does nothing.
  if (driver.takePointerClick() && match.carrier && match.carrier.team === 0) {
    const pointer = driver.pointer();
    if (pointer) {
      passBall(match, match.carrier, pointer.x, pointer.y);
      match.events.push('kick');
    }
  }
}

/** Step the match one fixed slice. Returns nothing; events accumulate on match.events. */
export function stepMatch(match, driver, dt) {
  if (match.phase === PHASE_TITLE) {
    // Attract mode: the teams idle on their spots while the title shows.
    stepPlayers(match, dt, driver);
    match.carrier = match.teams[0].players[4];
    match.ball.x = match.carrier.x + 22;
    match.ball.y = match.carrier.y;
    return;
  }
  if (match.phase === PHASE_FULLTIME) return;
  if (match.phase === PHASE_GOAL) {
    match.celebration -= dt;
    match.excitement = Math.max(0.6, match.excitement - dt * 0.1);
    if (match.celebration <= 0) {
      kickoff(match, 1 - match.lastScorer);
      match.phase = PHASE_PLAY;
    }
    return;
  }

  match.time += dt;
  match.excitement = Math.max(0.25, match.excitement - dt * 0.05);
  handleActions(match, driver, dt);
  const aiActed = stepPlayers(match, dt, driver);
  if (aiActed && aiActed.acted === 'shoot') {
    match.shots[aiActed.team] += 1;
    match.events.push('kick');
  } else if (aiActed && aiActed.acted === 'pass') match.events.push('kick');

  const goal = stepBall(match.ball, dt, match.teams);
  if (goal !== null) {
    const scoring = goal === 'home' ? 0 : 1;
    match.teams[scoring].score += 1;
    match.lastScorer = scoring;
    match.phase = PHASE_GOAL;
    match.celebration = CELEBRATION_SECONDS;
    match.excitement = 1;
    match.events.push('goal');
    return;
  }
  if (match.time >= MATCH_SECONDS) {
    match.phase = PHASE_FULLTIME;
    match.events.push('whistle');
  }
}

export { STEP };
