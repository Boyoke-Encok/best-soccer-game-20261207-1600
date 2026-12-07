// Boot and the one loop: input is read every frame, the match advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is there.
// The game moves between four screens: title, play, paused and full time.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages that scene instead
// of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createMatch, PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE, startMatch, stepMatch } from './match.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_SHOOT_PRESS, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const match = createMatch(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
let currentScreen = SCREEN_TITLE;

/** The state the play-test harness reads: screen, score, clock and phase. */
window.__game = { match, get screen() { return currentScreen; } };

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, match);
  currentScreen = scene.screen;
  let painted = 0;
  function paint() {
    renderer.draw(match, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and goals.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    startMatch(match);
    screen = SCREEN_PLAY;
    audio.play('whistle');
    announce(`Kick off. ${match.teams[0].name} versus ${match.teams[1].name}.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    const margin = Math.abs(match.teams[0].score - match.teams[1].score);
    if (margin > best) {
      best = margin;
      saveBest(best);
    }
    audio.play('whistle');
    announce(`Full time. ${match.teams[0].short} ${match.teams[0].score}, ${match.teams[1].short} ${match.teams[1].score}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    // Space is the shoot key during play and the kick-off key on the title screens.
    if (actions & (ACTION_CONFIRM | ACTION_SHOOT_PRESS) && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      audio.unlock();
      audio.play('click');
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function drainEvents() {
    for (const event of match.events) {
      if (event === 'goal') {
        audio.play('goal');
        announce(`Goal! ${match.teams[match.lastScorer].name}. ${match.teams[0].score} ${match.teams[1].score}.`);
      } else if (event === 'whistle') audio.play('whistle');
      else if (event === 'kick' || event === 'block') audio.play('kick');
    }
    match.events.length = 0;
  }

  function step() {
    if (match.phase === PHASE_TITLE) {
      stepMatch(match, input, STEP);
      match.events.length = 0;
      return;
    }
    stepMatch(match, input, STEP);
    if (match.phase === PHASE_FULLTIME && screen === SCREEN_PLAY) endGame();
    drainEvents();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    currentScreen = screen;
    renderer.draw(match, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Kampung Kickoff. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
