// Horizon Wings - Screenshot staging
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER, SCREEN_LANDED, SCREEN_CRASHED } from './config.js';

export function stageShot(name, world) {
  const state = world.getState();
  let screen = SCREEN_PLAY;
  let best = 0;
  
  switch (name) {
    case 'start':
      world.reset();
      screen = SCREEN_TITLE;
      break;
    case 'play':
      world.reset();
      // Advance a bit to show gameplay
      for (let i = 0; i < 120; i++) {
        world.step(1/60, { pitch: 0, roll: 0, yaw: 0, throttleChange: 0 });
      }
      screen = SCREEN_PLAY;
      break;
    case 'end':
    case 'landed':
      world.reset();
      // Simulate a landing
      const s = world.getState();
      s.position.set(-7000, 10, 0);
      s.velocity.set(50, -1, 0);
      s.throttle = 0.2;
      s.flaps = 1;
      s.gear = true;
      s.gearExtended = true;
      s.landed = true;
      screen = SCREEN_LANDED;
      break;
    case 'crashed':
      world.reset();
      const sc = world.getState();
      sc.crashed = true;
      screen = SCREEN_CRASHED;
      break;
    case 'ring':
      world.reset();
      // Simulate passing through ring
      const sr = world.getState();
      sr.position.set(-4000, 500, 0);
      sr.velocity.set(80, 0, 0);
      sr.throttle = 0.7;
      sr.throughRing = true;
      screen = SCREEN_PLAY;
      break;
  }
  
  return { screen, best };
}