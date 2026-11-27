// Horizon Wings - Input handling
import { ACTION_PAUSE, ACTION_CONFIRM, ACTION_FLAPS, ACTION_GEAR, ACTION_THROTTLE_UP, ACTION_THROTTLE_DOWN, ACTION_VIEW } from './config.js';

const KEY_MAP = {
  Escape: ACTION_PAUSE,
  ' ': ACTION_CONFIRM,
  Enter: ACTION_CONFIRM,
  KeyF: ACTION_FLAPS,
  KeyG: ACTION_GEAR,
  KeyW: ACTION_THROTTLE_UP,
  KeyS: ACTION_THROTTLE_DOWN,
  KeyV: ACTION_VIEW,
};

const ACTION_BITS = {
  [ACTION_PAUSE]: 0,
  [ACTION_CONFIRM]: 1,
  [ACTION_FLAPS]: 2,
  [ACTION_GEAR]: 3,
  [ACTION_THROTTLE_UP]: 4,
  [ACTION_THROTTLE_DOWN]: 5,
  [ACTION_VIEW]: 6,
};

const MOUSE_SENSITIVITY = 0.002;

export function createInput(canvas) {
  const state = {
    actions: 0,
    keys: new Set(),
    mouse: { x: 0, y: 0, locked: false },
    viewMode: 0, // 0 = chase, 1 = cockpit
    throttle: 0.3,
  };

  function onKeyDown(e) {
    const action = KEY_MAP[e.code];
    if (action) {
      e.preventDefault();
      state.actions |= 1 << ACTION_BITS[action];
    }
    state.keys.add(e.code);
  }

  function onKeyUp(e) {
    const action = KEY_MAP[e.code];
    if (action) {
      e.preventDefault();
      state.actions &= ~(1 << ACTION_BITS[action]);
    }
    state.keys.delete(e.code);
  }

  function onMouseMove(e) {
    if (state.mouse.locked) {
      state.mouse.x += e.movementX * MOUSE_SENSITIVITY;
      state.mouse.y += e.movementY * MOUSE_SENSITIVITY;
      state.mouse.x = Math.max(-1, Math.min(1, state.mouse.x));
      state.mouse.y = Math.max(-1, Math.min(1, state.mouse.y));
    }
  }

  function onMouseDown(e) {
    if (e.button === 0) {
      canvas.requestPointerLock();
    }
  }

  function onPointerLockChange() {
    state.mouse.locked = document.pointerLockElement === canvas;
    if (!state.mouse.locked) {
      state.mouse.x = 0;
      state.mouse.y = 0;
    }
  }

  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  document.addEventListener('pointerlockchange', onPointerLockChange);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  function takeActions() {
    const actions = state.actions;
    state.actions = 0;
    return actions;
  }

  function direction() {
    let pitch = 0, roll = 0, yaw = 0;
    
    if (state.mouse.locked) {
      pitch = -state.mouse.y;
      roll = -state.mouse.x;
    } else {
      if (state.keys.has('ArrowUp')) pitch = -1;
      if (state.keys.has('ArrowDown')) pitch = 1;
      if (state.keys.has('ArrowLeft') || state.keys.has('KeyQ')) roll = -1;
      if (state.keys.has('ArrowRight') || state.keys.has('KeyE')) roll = 1;
      if (state.keys.has('KeyA')) yaw = -1;
      if (state.keys.has('KeyD')) yaw = 1;
    }
    
    let throttleChange = 0;
    if (state.keys.has('KeyW')) throttleChange = 1;
    if (state.keys.has('KeyS')) throttleChange = -1;
    
    return { pitch, roll, yaw, throttleChange };
  }

  function isActionPressed(action) {
    const bit = ACTION_BITS[action];
    return bit !== undefined && (state.actions & (1 << bit)) !== 0;
  }

  function getViewMode() {
    return state.viewMode;
  }

  function toggleViewMode() {
    state.viewMode = 1 - state.viewMode;
  }

  function setThrottle(value) {
    state.throttle = Math.max(0, Math.min(1, value));
  }

  function getThrottle() {
    return state.throttle;
  }

  function destroy() {
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mousedown', onMouseDown);
    document.removeEventListener('pointerlockchange', onPointerLockChange);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  }

  return {
    takeActions,
    direction,
    isActionPressed,
    getViewMode,
    toggleViewMode,
    setThrottle,
    getThrottle,
    destroy,
  };
}