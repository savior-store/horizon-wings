// Horizon Wings - Configuration
export const STEP = 1 / 60;
export const MAX_FRAME = 0.25;

// Physics
export const GRAVITY = 9.81;
export const AIR_DENSITY = 1.225;

// Aircraft properties
export const AIRCRAFT = {
  mass: 1200,           // kg
  wingArea: 16.2,       // m^2
  aspectRatio: 6.0,
  maxThrust: 8000,      // N
  maxLiftCoeff: 1.6,
  zeroLiftDrag: 0.025,
  inducedDragFactor: 1.0,
  flapLiftIncrement: 0.5,
  flapDragIncrement: 0.08,
  gearDragIncrement: 0.03,
};

// Controls
export const CONTROL = {
  maxElevatorDeflection: 0.4,  // rad
  maxAileronDeflection: 0.35,  // rad
  maxRudderDeflection: 0.3,    // rad
  elevatorEffectiveness: 1.2,
  aileronEffectiveness: 1.0,
  rudderEffectiveness: 0.8,
};

// World
export const WORLD = {
  terrainScale: 8000,
  terrainHeight: 800,
  runwayLength: 2000,
  runwayWidth: 45,
  targetRingRadius: 100,
  skyColor: 0x87CEEB,
  groundColor: 0x3A5F2A,
  runwayColor: 0x555555,
  targetColor: 0xFF4444,
};

// Screens
export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_LANDED = 'landed';
export const SCREEN_CRASHED = 'crashed';

// Actions
export const ACTION_PAUSE = 'pause';
export const ACTION_CONFIRM = 'confirm';
export const ACTION_FLAPS = 'flaps';
export const ACTION_GEAR = 'gear';
export const ACTION_THROTTLE_UP = 'throttleUp';
export const ACTION_THROTTLE_DOWN = 'throttleDown';
export const ACTION_VIEW = 'view';