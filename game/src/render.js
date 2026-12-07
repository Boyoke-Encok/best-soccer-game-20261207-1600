// The renderer: one canvas, painted from the match state. The pitch is drawn with mowing
// stripes and marked areas, the crowd bounces with the match's excitement, and the scoreboard,
// the stamina bar and the title, goal and full-time panels are drawn on top. All animation is
// driven by the match clock, so the same match time always paints the same frame.
import { BALL, CANVAS, CELEBRATION_SECONDS, FONT, GOAL, PALETTE, PITCH, PLAYER } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_TITLE, clockText } from './match.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CROWD_COUNT = 260;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = CANVAS.width;
  canvas.height = CANVAS.height;

  // The crowd: fixed seats with a colour and a bounce phase, so the stands look the same
  // every time the same match time is painted.
  const crowdRandom = createRandom(20261207);
  const crowdColours = [PALETTE.crowdA, PALETTE.crowdB, PALETTE.crowdC, PALETTE.crowdD];
  const crowd = [];
  for (let i = 0; i < CROWD_COUNT; i += 1) {
    const side = i % 4;
    let x;
    let y;
    if (side === 0) {
      x = 16 + crowdRandom() * (CANVAS.width - 32);
      y = 10 + crowdRandom() * 76;
    } else if (side === 1) {
      x = 16 + crowdRandom() * (CANVAS.width - 32);
      y = CANVAS.height - 86 + crowdRandom() * 76;
    } else if (side === 2) {
      x = 12 + crowdRandom() * 92;
      y = 100 + crowdRandom() * (CANVAS.height - 200);
    } else {
      x = CANVAS.width - 104 + crowdRandom() * 92;
      y = 100 + crowdRandom() * (CANVAS.height - 200);
    }
    crowd.push({ x, y, colour: crowdColours[Math.floor(crowdRandom() * crowdColours.length)], phase: crowdRandom() * Math.PI * 2 });
  }

  // Confetti pieces thrown when a goal goes in; each has a birth time on the match clock.
  let confetti = [];
  let lastGoalSeen = -1;

  function drawCrowd(match) {
    const bounce = 1 + match.excitement * 7;
    for (const person of crowd) {
      const lift = Math.abs(Math.sin(match.time * 5 + person.phase)) * bounce * match.excitement;
      ctx.fillStyle = person.colour;
      ctx.beginPath();
      ctx.arc(person.x, person.y - lift, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPitch() {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    // Mowing stripes.
    for (let i = 0; i < 8; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH.x + (i * PITCH.width) / 8, PITCH.y, PITCH.width / 8 + 1, PITCH.height);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, goal areas and arcs, both ends.
    for (const side of [0, 1]) {
      const left = side === 0;
      const boxW = 150;
      const boxH = 300;
      const areaW = 62;
      const areaH = 180;
      const bx = left ? PITCH.x : PITCH.x + PITCH.width - boxW;
      const by = PITCH.y + (PITCH.height - boxH) / 2;
      const ax = left ? PITCH.x : PITCH.x + PITCH.width - areaW;
      const ay = PITCH.y + (PITCH.height - areaH) / 2;
      ctx.strokeRect(bx, by, boxW, boxH);
      ctx.strokeRect(ax, ay, areaW, areaH);
      const spotX = left ? PITCH.x + 104 : PITCH.x + PITCH.width - 104;
      ctx.beginPath();
      ctx.arc(spotX, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      const arcStart = left ? -Math.PI / 3 : Math.PI - Math.PI / 3;
      const arcEnd = left ? Math.PI / 3 : Math.PI + Math.PI / 3;
      ctx.arc(spotX, PITCH.y + PITCH.height / 2, 58, arcStart, arcEnd);
      ctx.stroke();
      // Corner arcs.
      for (const cy of [PITCH.y, PITCH.y + PITCH.height]) {
        ctx.beginPath();
        ctx.arc(left ? PITCH.x : PITCH.x + PITCH.width, cy, 14, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function drawGoals() {
    const mouthTop = PITCH.y + (PITCH.height - GOAL.mouth) / 2;
    for (const side of [0, 1]) {
      const left = side === 0;
      const netX = left ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
      const postX = left ? PITCH.x : PITCH.x + PITCH.width;
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(Math.min(netX, postX), mouthTop, GOAL.depth, GOAL.mouth);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i += 1) {
        const y = mouthTop + (i * GOAL.mouth) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.min(netX, postX), y);
        ctx.lineTo(Math.max(netX, postX), y);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(postX - 3, mouthTop - 3, 6, 8);
      ctx.fillRect(postX - 3, mouthTop + GOAL.mouth - 5, 6, 8);
      ctx.fillStyle = PALETTE.line;
      ctx.fillRect(postX - 2, mouthTop, 4, GOAL.mouth);
    }
  }

  function drawPlayer(match, player) {
    const team = match.teams[player.team];
    const isControlled = match.controlled === player && match.phase !== PHASE_TITLE;
    // Shadow and the gold ring that marks the player you drive.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(player.x + 2, player.y + 9, PLAYER.radius, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (isControlled) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER.radius + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.moveTo(player.x, player.y - PLAYER.radius - 16);
      ctx.lineTo(player.x - 6, player.y - PLAYER.radius - 7);
      ctx.lineTo(player.x + 6, player.y - PLAYER.radius - 7);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.stroke();
    // Facing tick: the direction the player runs in.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(player.x + player.facing * (PLAYER.radius + 4), player.y);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), player.x, player.y + 0.5);
    // A tired player shows a small puff above their head.
    if (player.stamina < 22) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = `bold 11px ${FONT}`;
      ctx.fillText('…', player.x, player.y - PLAYER.radius - 8);
    }
  }

  function drawBall(match) {
    const ball = match.ball;
    const speed = Math.hypot(ball.vx, ball.vy);
    // Motion trail so the ball reads at speed.
    if (speed > 320) {
      for (let i = 1; i <= 3; i += 1) {
        const f = i / 4;
        ctx.fillStyle = `rgba(255,255,255,${0.22 - f * 0.05})`;
        ctx.beginPath();
        ctx.arc(ball.x - (ball.vx / speed) * i * 14, ball.y - ball.z - (ball.vy / speed) * i * 14, BALL.radius - i, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Shadow stays on the ground; the ball rises above it.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 6, BALL.radius, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = ball.y - ball.z;
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, by, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1c2733';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ball.x, by, BALL.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#1c2733';
    ctx.beginPath();
    ctx.arc(ball.x, by, 2.5, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2 + ball.x * 0.01;
      ctx.beginPath();
      ctx.arc(ball.x + Math.cos(a) * 5.5, by + Math.sin(a) * 5.5, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawConfetti(match) {
    if (match.lastScorer >= 0 && match.phase === PHASE_GOAL) {
      if (lastGoalSeen !== match.time) {
        // First frame of this celebration: throw fresh confetti from the scored goal.
        lastGoalSeen = match.time;
        confetti = [];
        const goalX = match.lastScorer === 0 ? PITCH.x + PITCH.width : PITCH.x;
        const rand = createRandom(77 + Math.floor(match.time * 60));
        const colours = ['#f2c94c', '#e23b3b', '#2f6fe0', '#ffffff', '#7ee787'];
        for (let i = 0; i < 90; i += 1) {
          confetti.push({
            x: goalX + (rand() - 0.5) * 120,
            y: PITCH.y + PITCH.height / 2 + (rand() - 0.5) * 140,
            vx: (rand() - 0.5) * 260,
            vy: -60 - rand() * 180,
            colour: colours[Math.floor(rand() * colours.length)],
            size: 3 + rand() * 4,
          });
        }
      }
      const age = CELEBRATION_SECONDS - match.celebration;
      for (const piece of confetti) {
        const px = piece.x + piece.vx * age;
        const py = piece.y + piece.vy * age + 240 * age * age;
        ctx.fillStyle = piece.colour;
        ctx.fillRect(px, py, piece.size, piece.size * 0.6);
      }
    }
  }

  function drawScoreboard(match, screen) {
    const home = match.teams[0];
    const away = match.teams[1];
    const w = 420;
    const h = 52;
    const x = (CANVAS.width - w) / 2;
    const y = 14;
    ctx.fillStyle = 'rgba(10,18,13,0.88)';
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, w, h, 10);
    ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.fillStyle = home.shirt;
    ctx.fillRect(x + 14, y + 14, 22, 22);
    ctx.fillStyle = away.shirt;
    ctx.fillRect(x + w - 36, y + 14, 22, 22);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 22px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${home.short}  ${home.score} – ${away.score}  ${away.short}`, CANVAS.width / 2, y + 20);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 15px ${FONT}`;
    const label = screen === SCREEN_OVER || match.phase === PHASE_FULLTIME ? 'FULL TIME' : clockText(match);
    ctx.fillText(label, CANVAS.width / 2, y + 42);
  }

  function drawStamina(match) {
    if (match.phase === PHASE_TITLE || !match.controlled) return;
    const player = match.controlled;
    const x = 24;
    const y = CANVAS.height - 40;
    ctx.fillStyle = 'rgba(10,18,13,0.8)';
    roundRect(ctx, x - 8, y - 8, 250, 32, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('STAMINA', x, y + 8);
    ctx.fillStyle = '#233026';
    roundRect(ctx, x + 76, y, 158, 12, 6);
    ctx.fill();
    ctx.fillStyle = player.stamina < 22 ? '#e26d5a' : '#7ee787';
    const w = Math.max(0, (158 * player.stamina) / 100);
    if (w > 0) {
      roundRect(ctx, x + 76, y, w, 12, 6);
      ctx.fill();
    }
    if (match.charging) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `bold 12px ${FONT}`;
      ctx.fillText(`SHOT ${Math.round(match.shootCharge * 100)}%`, x + 76, y + 24);
    }
  }

  function drawHint() {
    ctx.fillStyle = 'rgba(10,18,13,0.75)';
    roundRect(ctx, CANVAS.width / 2 - 330, CANVAS.height - 34, 660, 26, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Move: WASD / Arrows   •   Pass: X or Click   •   Shoot: hold SPACE   •   Sprint: SHIFT   •   Pause: P', CANVAS.width / 2, CANVAS.height - 21);
  }

  function drawTitle(match) {
    ctx.fillStyle = 'rgba(8,16,11,0.72)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 64px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.fillText('KAMPUNG KICKOFF', CANVAS.width / 2, 190);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText(`${match.teams[0].name}  vs  ${match.teams[1].name}`, CANVAS.width / 2, 250);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `19px ${FONT}`;
    ctx.fillText('Five-a-side football under the floodlights. Outplay the Press, pick your pass,', CANVAS.width / 2, 300);
    ctx.fillText('and bend one past the keeper before the clock hits 90:00.', CANVAS.width / 2, 328);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText('Press SPACE or click to kick off', CANVAS.width / 2, 400);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('WASD / Arrows move  •  X or Click passes  •  Hold SPACE to shoot  •  SHIFT sprints (watch stamina)', CANVAS.width / 2, 446);
    ctx.fillText('First to the final whistle wins. A draw goes to the team with more shots.', CANVAS.width / 2, 472);
  }

  function drawGoalBanner(match) {
    const scorer = match.teams[match.lastScorer];
    ctx.fillStyle = 'rgba(8,16,11,0.55)';
    ctx.fillRect(0, 250, CANVAS.width, 130);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 84px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.fillText('GOAL!', CANVAS.width / 2, 300);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText(`${scorer.name} — ${match.teams[0].score} : ${match.teams[1].score}`, CANVAS.width / 2, 356);
  }

  function drawFullTime(match, best) {
    ctx.fillStyle = 'rgba(8,16,11,0.78)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    const home = match.teams[0];
    const away = match.teams[1];
    const winner = home.score === away.score ? null : home.score > away.score ? home : away;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 56px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.fillText('FULL TIME', CANVAS.width / 2, 210);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillText(`${home.short}  ${home.score} – ${away.score}  ${away.short}`, CANVAS.width / 2, 282);
    ctx.font = `22px ${FONT}`;
    let result;
    if (winner) result = `${winner.name} take the match!`;
    else if (match.shots[0] === match.shots[1]) result = 'A draw — honours even.';
    else {
      const shotWinner = match.shots[0] > match.shots[1] ? home : away;
      result = `A draw — ${shotWinner.name} edge it on shots, ${match.shots[0]} to ${match.shots[1]}.`;
    }
    ctx.fillText(result, CANVAS.width / 2, 332);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `17px ${FONT}`;
    ctx.fillText(`Shots: ${home.short} ${match.shots[0]}  •  ${away.short} ${match.shots[1]}`, CANVAS.width / 2, 372);
    if (best > 0) {
      ctx.fillText(`Best winning margin here: ${best}`, CANVAS.width / 2, 402);
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText('Press SPACE or click to play again', CANVAS.width / 2, 458);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8,16,11,0.6)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 44px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED', CANVAS.width / 2, CANVAS.height / 2 - 10);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `18px ${FONT}`;
    ctx.fillText('Press P to carry on', CANVAS.width / 2, CANVAS.height / 2 + 34);
  }

  function draw(match, screen, best) {
    ctx.clearRect(0, 0, CANVAS.width, CANVAS.height);
    drawPitch();
    drawGoals();
    drawCrowd(match);
    for (const team of match.teams) {
      for (const player of team.players) drawPlayer(match, player);
    }
    drawBall(match);
    drawConfetti(match);
    drawScoreboard(match, screen);
    drawStamina(match);
    if (screen === SCREEN_TITLE) drawTitle(match);
    else if (screen === SCREEN_PLAY) drawHint();
    if (match.phase === PHASE_GOAL) drawGoalBanner(match);
    if (screen === SCREEN_OVER) drawFullTime(match, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
  }

  return { draw };
}
