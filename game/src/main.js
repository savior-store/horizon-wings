// Horizon Wings - Main entry point
import { STEP, MAX_FRAME, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER, SCREEN_LANDED, SCREEN_CRASHED } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, EVENT_OVER, EVENT_LANDED, EVENT_CRASHED, EVENT_THROUGH_RING } from './world.js';
import { ACTION_PAUSE, ACTION_CONFIRM, ACTION_FLAPS, ACTION_GEAR, ACTION_VIEW, createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');

const random = createRandom(seed);
const world = createWorld(random);
const renderer = createRenderer(canvas);

// Connect renderer to world scene
const scene = world.getScene();
const aircraft = world.getAircraft();
const targetRing = world.getTargetRing();
renderer.setScene(scene, aircraft, targetRing);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem('horizon-wings-best') ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem('horizon-wings-best', String(value));
  } catch {
    // Storage can be off (private windows)
  }
}

function runShot(name) {
  const sceneData = stageShot(name, world);
  let painted = 0;
  function paint() {
    const state = world.getState();
    renderer.draw(state, sceneData.screen, sceneData.best);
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
  
  function announce(message) {
    status.textContent = message;
  }
  
  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Horizon Wings. Fly through the canyon, pass the ring, land on the runway. Click to lock mouse, WASD for throttle, arrows/mouse to fly, F flaps, G gear, V view, Esc pause.');
  }
  
  function endGame(crashed = false) {
    screen = crashed ? SCREEN_CRASHED : SCREEN_OVER;
    const state = world.getState();
    if (state.score > best) {
      best = state.score;
      saveBest(best);
    }
    announce(crashed ? `Crashed! Score ${state.score}. Best ${best}.` : `Game over. Score ${state.score}. Best ${best}.`);
  }
  
  function handleActions() {
    const actions = input.takeActions();
    const state = world.getState();
    
    if (actions & (1 << 1) && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_CRASHED || screen === SCREEN_LANDED)) {
      startGame();
    } else if (actions & (1 << 0) && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused. Press Esc to resume.');
    } else if (actions & ((1 << 0) | (1 << 1)) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    } else if (actions & (1 << 6) && screen === SCREEN_PLAY) {
      input.toggleViewMode();
      announce(input.getViewMode() === 0 ? 'Chase view' : 'Cockpit view');
    } else if (actions & (1 << 2) && screen === SCREEN_PLAY) {
      const s = world.getState();
      announce(s.flaps ? 'Flaps UP' : 'Flaps DOWN');
    } else if (actions & (1 << 3) && screen === SCREEN_PLAY) {
      const s = world.getState();
      announce(s.gear ? 'Gear UP' : 'Gear DOWN');
    }
  }
  
  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { pitch: 0, roll: 0, yaw: 0, throttleChange: 0, actions: 0 });
      return;
    }
    
    const dir = input.direction();
    const actions = input.takeActions();
    const inputData = { ...dir, actions };
    
    const events = world.step(STEP, inputData);
    
    if (events & EVENT_CRASHED) {
      endGame(true);
    } else if (events & EVENT_LANDED) {
      screen = SCREEN_LANDED;
      const state = world.getState();
      if (state.score > best) {
        best = state.score;
        saveBest(best);
      }
      announce(`Landed! Score ${state.score}. Best ${best}.`);
    } else if (events & EVENT_THROUGH_RING) {
      announce('Ring passed! +500 points');
    } else if (events & EVENT_HIT) {
      const state = world.getState();
      announce(state.lives > 0 ? `Hit! ${state.lives} lives left.` : 'Hit! No lives left.');
    }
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
    
    const state = world.getState();
    renderer.draw(state, screen, best);
  }
  
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  
  announce('Horizon Wings. Fly through the canyon, pass the ring, land on the runway. Click to lock mouse, WASD for throttle, arrows/mouse to fly, F flaps, G gear, V view, Esc pause.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();