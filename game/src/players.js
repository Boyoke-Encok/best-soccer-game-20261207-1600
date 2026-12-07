// The players: running, stamina, tackling, passing and shooting. The human drives one player
// (the nearest outfield player to the ball on the home team); every other player is driven by
// the team AI: press the carrier, hold a zone, make a run, or guard the goal.
import { BALL, GOAL, PITCH, PLAYER, STAMINA } from './config.js';
import { kickBall } from './ball.js';

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** The goal a team attacks: its centre, in canvas coordinates. */
export function attackGoal(team) {
  const x = team.attackX === 1 ? PITCH.x + PITCH.width : PITCH.x;
  return { x, y: PITCH.y + PITCH.height / 2 };
}

/** The goal a team defends. */
export function defendGoal(team) {
  const x = team.attackX === 1 ? PITCH.x : PITCH.x + PITCH.width;
  return { x, y: PITCH.y + PITCH.height / 2 };
}

/** Speed a player runs at, from their stamina and whether they sprint. */
export function runSpeed(player, sprinting) {
  let speed = PLAYER.speed;
  if (sprinting && player.stamina > 0) speed *= PLAYER.sprintMultiplier;
  if (player.stamina < STAMINA.tiredBelow) speed *= STAMINA.tiredMultiplier;
  return speed;
}

function movePlayer(player, dx, dy, dt, sprinting) {
  const len = Math.hypot(dx, dy);
  if (len < 0.001) {
    player.vx = 0;
    player.vy = 0;
    return;
  }
  const speed = runSpeed(player, sprinting);
  player.vx = (dx / len) * speed;
  player.vy = (dy / len) * speed;
  player.x = clamp(player.x + player.vx * dt, PITCH.x - 8, PITCH.x + PITCH.width + 8);
  player.y = clamp(player.y + player.vy * dt, PITCH.y - 8, PITCH.y + PITCH.height + 8);
  if (Math.abs(dx) > 0.01) player.facing = dx > 0 ? 1 : -1;
  player.sprinting = sprinting && player.stamina > 0;
  if (player.sprinting) player.stamina = Math.max(0, player.stamina - STAMINA.drainPerSecond * dt);
  else player.stamina = Math.min(STAMINA.max, player.stamina + STAMINA.regenPerSecond * dt);
}

/** The nearest player of a team to a point, optionally skipping goalkeepers. */
export function nearestPlayer(team, x, y, skipKeeper) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of team.players) {
    if (skipKeeper && player.role === 'GK') continue;
    const d = distance(player.x, player.y, x, y);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  return best;
}

/** The outfield player of the home team who should be human-controlled right now. */
export function chooseControlled(match) {
  return nearestPlayer(match.teams[0], match.ball.x, match.ball.y, true);
}

/**
 * Pass from `from` toward the aim point: pick the teammate whose direction from the passer
 * best matches the aim, lead them a little, and kick the ball to them.
 */
export function passBall(match, from, aimX, aimY) {
  const team = match.teams[from.team];
  let best = null;
  let bestScore = -Infinity;
  for (const mate of team.players) {
    if (mate === from) continue;
    const dx = mate.x - from.x;
    const dy = mate.y - from.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30) continue;
    const ax = aimX - from.x;
    const ay = aimY - from.y;
    const aimLen = Math.hypot(ax, ay) || 1;
    const alignment = (dx * ax + dy * ay) / (dist * aimLen);
    const score = alignment * 2 - dist / 900;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (!best) return false;
  const lead = 0.18;
  kickBall(
    match.ball,
    from.x,
    from.y,
    best.x + best.vx * lead,
    best.y + best.vy * lead,
    BALL.passSpeed,
    0,
    from.team,
  );
  from.kickCooldown = 0.7;
  match.carrier = null;
  return true;
}

/** Shoot from `from` at the goal they attack; power 0..1 sets speed, lift and spread. */
export function shootBall(match, from, power) {
  const goal = attackGoal(match.teams[from.team]);
  const mouthTop = PITCH.y + (PITCH.height - GOAL.mouth) / 2;
  const spread = (1 - power) * 46;
  const targetY = goal.y + (match.random() - 0.5) * 2 * spread;
  const aimY = clamp(targetY, mouthTop + 12, mouthTop + GOAL.mouth - 12);
  const speed = BALL.shotMinSpeed + (BALL.shotMaxSpeed - BALL.shotMinSpeed) * power;
  kickBall(match.ball, from.x, from.y, goal.x, aimY, speed, BALL.shotLift * power, from.team);
  from.kickCooldown = 0.7;
  match.carrier = null;
}

/** The carrier dribbles: the ball rides just ahead of them. */
function dribble(match, carrier) {
  const ball = match.ball;
  ball.x = carrier.x + carrier.facing * PLAYER.dribbleGap;
  ball.y = carrier.y;
  ball.vx = carrier.vx;
  ball.vy = carrier.vy;
  ball.z = 0;
  ball.vz = 0;
}

/**
 * One AI step for a single player. `hasBall` is true when their team owns the ball; `press`
 * is true when this player is one of the two nearest defenders to the carrier; `chase` is
 * true when this player is their team's nearest outfield player to a loose ball.
 */
function aiStep(match, player, dt, hasBall, press, isCarrier, chase) {
  const team = match.teams[player.team];
  const ball = match.ball;
  const goal = defendGoal(team);
  let tx;
  let ty;
  let sprint = false;

  if (player.role === 'GK') {
    // Guard the line: track the ball part-way (a keeper guesses, and guesses wrong), and
    // step out only when the ball comes close.
    const distToBall = distance(player.x, player.y, ball.x, ball.y);
    const goalY = PITCH.y + PITCH.height / 2;
    const mouthTop = PITCH.y + (PITCH.height - GOAL.mouth) / 2;
    const trackY = goalY + (ball.y - goalY) * 0.55;
    tx = goal.x + team.attackX * (distToBall < 200 ? 40 : 26);
    ty = clamp(trackY, mouthTop + 10, mouthTop + GOAL.mouth - 10);
  } else if (isCarrier) {
    // Carry toward the goal; cut inside when a defender is close.
    const target = attackGoal(team);
    tx = target.x;
    ty = target.y + (player.y - target.y) * 0.3;
    sprint = distance(player.x, player.y, target.x, target.y) > 200;
    const nearestFoe = nearestPlayer(match.teams[1 - player.team], player.x, player.y, false);
    if (nearestFoe && distance(nearestFoe.x, nearestFoe.y, player.x, player.y) < 70) {
      ty = player.y + (player.y < PITCH.y + PITCH.height / 2 ? 60 : -60);
    }
  } else if (hasBall) {
    // Teammate of the carrier: hold a shifted formation spot, the forward pushing up.
    const shift = player.role === 'FW' ? 0.55 : 0.35;
    tx = player.homeX + (ball.x - player.homeX) * shift;
    ty = player.homeY + (ball.y - player.homeY) * shift;
    if (player.role === 'FW') tx += team.attackX * 90;
  } else if (chase) {
    // A loose ball: the nearest outfield player of each team runs to win it.
    tx = ball.x;
    ty = ball.y;
    sprint = true;
  } else if (press && match.carrier) {
    // Press the carrier, aiming a step ahead of them.
    const carrier = match.carrier;
    tx = carrier.x + carrier.vx * 0.12;
    ty = carrier.y + carrier.vy * 0.12;
    sprint = true;
  } else {
    // Zone: between the ball and our own goal, near our formation spot.
    tx = (player.homeX + goal.x) / 2 + (ball.x - player.homeX) * 0.2;
    ty = (player.homeY + goal.y) / 2 + (ball.y - player.homeY) * 0.2;
  }
  movePlayer(player, tx - player.x, ty - player.y, dt, sprint);
}

/** A carrier AI decides to pass or shoot: pass when pressed, shoot when in range. */
function aiCarrierDecision(match, carrier) {
  const team = match.teams[carrier.team];
  const goal = attackGoal(team);
  const distToGoal = distance(carrier.x, carrier.y, goal.x, goal.y);
  const nearestFoe = nearestPlayer(match.teams[1 - carrier.team], carrier.x, carrier.y, false);
  const pressed = nearestFoe && distance(nearestFoe.x, nearestFoe.y, carrier.x, carrier.y) < 64;
  if (distToGoal < 260) {
    shootBall(match, carrier, clamp(1 - distToGoal / 420, 0.45, 1));
    return 'shoot';
  }
  if (pressed) {
    const mate = nearestPlayer(team, carrier.x + team.attackX * 120, carrier.y, false);
    if (mate && mate !== carrier) {
      passBall(match, carrier, mate.x, mate.y);
      return 'pass';
    }
  }
  return null;
}

/**
 * Step every player one frame. The human's team is driven by `driver` (keyboard/mouse, or an
 * autopilot with the same shape); the other team is driven by the AI. Returns the AI carrier's
 * act, if any, as { acted: 'pass' | 'shoot', team } — for the sound and the shot count.
 */
export function stepPlayers(match, dt, driver) {
  const ball = match.ball;
  const carrier = match.carrier;

  // A loose ball is taken by the nearest player who reaches it while it is low and slow
  // enough to control; a goalkeeper cannot smother a hard shot, so fast balls beat them.
  // A player who just kicked the ball cannot take it straight back.
  if (!carrier && ball.z < 26) {
    let taker = null;
    let bestDistance = Infinity;
    for (const team of match.teams) {
      for (const player of team.players) {
        const d = distance(player.x, player.y, ball.x, ball.y);
        const maxCatch = player.role === 'GK' ? 380 : 500;
        if (player.kickCooldown > 0) continue;
        if (d < PLAYER.controlRadius && d < bestDistance && Math.hypot(ball.vx, ball.vy) < maxCatch) {
          bestDistance = d;
          taker = player;
        }
      }
    }
    if (taker) {
      match.carrier = taker;
      ball.vx = 0;
      ball.vy = 0;
      if (taker.team === 0) match.controlled = taker;
    }
  }

  // Tackles: a defender touching the carrier wins the ball loose about half the time — a
  // mistimed tackle leaves the defender beaten, so one steal does not chain into another.
  if (match.carrier) {
    const carrierPlayer = match.carrier;
    for (const team of match.teams) {
      if (!match.carrier) break;
      if (team.index === carrierPlayer.team) continue;
      for (const player of team.players) {
        if (player.tackleCooldown > 0) continue;
        if (distance(player.x, player.y, carrierPlayer.x, carrierPlayer.y) < PLAYER.tackleRadius) {
          player.tackleCooldown = 1.2;
          if (match.random() < 0.55) {
            const angle = Math.atan2(carrierPlayer.y - player.y, carrierPlayer.x - player.x);
            ball.vx = Math.cos(angle) * 260;
            ball.vy = Math.sin(angle) * 260;
            ball.lastTouch = player.team;
            match.carrier = null;
            match.events.push('tackle');
          }
          break;
        }
      }
    }
  }

  // The human always drives the ball carrier on their team; otherwise the nearest outfield
  // player to the ball takes over, once they are clearly closer than the current one.
  if (match.carrier && match.carrier.team === 0) {
    match.controlled = match.carrier;
  } else if (!match.autopilot) {
    const nearest = nearestPlayer(match.teams[0], ball.x, ball.y, true);
    const current = match.controlled;
    if (nearest && current && nearest !== current) {
      const dNew = distance(nearest.x, nearest.y, ball.x, ball.y);
      const dCur = distance(current.x, current.y, ball.x, ball.y);
      if (dNew + 60 < dCur) match.controlled = nearest;
    } else if (nearest && !current) {
      match.controlled = nearest;
    }
  }

  for (const team of match.teams) {
    for (const player of team.players) {
      if (player.tackleCooldown > 0) player.tackleCooldown -= dt;
      if (player.kickCooldown > 0) player.kickCooldown -= dt;
    }
  }

  // Who presses: the two outfield defenders nearest the carrier. When the ball is loose,
  // each team's nearest outfield player chases it instead.
  let pressers = [];
  let chasers = [];
  if (match.carrier) {
    const defending = match.teams[1 - match.carrier.team];
    pressers = [...defending.players]
      .filter((p) => p.role !== 'GK')
      .sort((a, b) => distance(a.x, a.y, match.carrier.x, match.carrier.y) - distance(b.x, b.y, match.carrier.x, match.carrier.y))
      .slice(0, 2);
  } else {
    chasers = match.teams.map((team) => nearestPlayer(team, ball.x, ball.y, true));
  }

  let aiActed = null;
  for (const team of match.teams) {
    for (const player of team.players) {
      const isCarrier = match.carrier === player;
      const hasBall = match.carrier !== null && match.carrier.team === player.team;
      if (player.team === 0 && player === match.controlled && !match.autopilot) {
        // The human's player: steer with the keys, sprint with Shift.
        const steer = driver.steer();
        movePlayer(player, steer.x, steer.y, dt, driver.sprinting());
      } else {
        aiStep(match, player, dt, hasBall, pressers.includes(player), isCarrier, chasers.includes(player));
        if (isCarrier && (player.team === 1 || match.autopilot)) {
          const acted = aiCarrierDecision(match, player);
          if (acted) aiActed = { acted, team: player.team };
        }
      }
    }
  }

  // Blocks: a fast ball that runs into a player bounces off their body instead of being
  // trapped — a keeper or defender in the shot's path can save it, but only by being there.
  if (!match.carrier && Math.hypot(ball.vx, ball.vy) > 300 && ball.z < 30) {
    for (const team of match.teams) {
      for (const player of team.players) {
        const dx = ball.x - player.x;
        const dy = ball.y - player.y;
        const dist = Math.hypot(dx, dy);
        if (dist < PLAYER.radius + BALL.radius + 2 && dist > 0.01) {
          const nx = dx / dist;
          const ny = dy / dist;
          const into = ball.vx * nx + ball.vy * ny;
          if (into < 0) {
            ball.vx = (ball.vx - 2 * into * nx) * 0.5;
            ball.vy = (ball.vy - 2 * into * ny) * 0.5;
            ball.vz = 60;
            ball.lastTouch = player.team;
            match.events.push('block');
          }
        }
      }
    }
  }

  if (match.carrier) dribble(match, match.carrier);
  return aiActed;
}
