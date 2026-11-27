// Horizon Wings - World simulation and flight physics
import * as THREE from 'three';
import {
  STEP, GRAVITY, AIR_DENSITY,
  AIRCRAFT, CONTROL, WORLD,
  SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER, SCREEN_LANDED, SCREEN_CRASHED
} from './config.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_LANDED = 4;
export const EVENT_CRASHED = 8;
export const EVENT_THROUGH_RING = 16;

function createTerrain() {
  const geometry = new THREE.PlaneGeometry(WORLD.terrainScale * 2, WORLD.terrainScale * 2, 256, 256);
  const positions = geometry.attributes.position;
  const vertices = positions.array;
  
  // Generate terrain with canyon
  for (let i = 0; i < vertices.length; i += 3) {
    const x = vertices[i];
    const z = vertices[i + 1];
    
    // Base terrain noise
    let height = 0;
    height += Math.sin(x * 0.001) * Math.cos(z * 0.001) * 100;
    height += Math.sin(x * 0.005 + 1.5) * Math.cos(z * 0.005 - 0.7) * 50;
    height += Math.sin(x * 0.02) * Math.cos(z * 0.02) * 15;
    height += (Math.random() - 0.5) * 5;
    
    // Canyon running along X axis
    const canyonCenter = 0;
    const canyonWidth = 800;
    const distFromCanyon = Math.abs(z - canyonCenter);
    if (distFromCanyon < canyonWidth) {
      const canyonDepth = (1 - distFromCanyon / canyonWidth) * 300;
      height -= canyonDepth;
      // Canyon walls
      if (distFromCanyon > canyonWidth * 0.7) {
        height += (distFromCanyon - canyonWidth * 0.7) / (canyonWidth * 0.3) * 200;
      }
    }
    
    // Runway area (flat)
    const runwayX = -WORLD.terrainScale + WORLD.runwayLength / 2;
    const runwayZ = 0;
    const distToRunway = Math.sqrt((x - runwayX) ** 2 + (z - runwayZ) ** 2);
    if (distToRunway < WORLD.runwayLength / 2 + 200) {
      const flatness = 1 - Math.min(1, distToRunway / (WORLD.runwayLength / 2 + 200));
      height = height * (1 - flatness * 0.9);
    }
    
    vertices[i + 2] = height;
  }
  
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  
  const material = new THREE.MeshStandardMaterial({
    color: WORLD.groundColor,
    roughness: 0.9,
    metalness: 0.1,
    flatShading: true,
  });
  
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  mesh.userData.isTerrain = true;
  
  return mesh;
}

function createRunway() {
  const geometry = new THREE.PlaneGeometry(WORLD.runwayWidth, WORLD.runwayLength);
  const material = new THREE.MeshStandardMaterial({
    color: WORLD.runwayColor,
    roughness: 0.8,
    metalness: 0.0,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(-WORLD.terrainScale + WORLD.runwayLength / 2, 1, 0);
  mesh.receiveShadow = true;
  mesh.userData.isRunway = true;
  
  // Runway markings
  const markingGeometry = new THREE.PlaneGeometry(WORLD.runwayWidth * 0.15, WORLD.runwayLength * 0.8);
  const markingMaterial = new THREE.MeshBasicMaterial({ color: 0xFFFFFF, side: THREE.DoubleSide });
  const markings = new THREE.Mesh(markingGeometry, markingMaterial);
  markings.rotation.x = -Math.PI / 2;
  markings.position.y = 1.1;
  mesh.add(markings);
  
  // Threshold markings
  for (let i = 0; i < 2; i++) {
    const thresholdGeometry = new THREE.PlaneGeometry(WORLD.runwayWidth * 0.8, 3);
    const thresholdMaterial = new THREE.MeshBasicMaterial({ color: 0xFFFFFF, side: THREE.DoubleSide });
    const threshold = new THREE.Mesh(thresholdGeometry, thresholdMaterial);
    threshold.rotation.x = -Math.PI / 2;
    threshold.position.set(0, 1.1, (i === 0 ? -1 : 1) * WORLD.runwayLength * 0.4);
    mesh.add(threshold);
  }
  
  return mesh;
}

function createTargetRing() {
  const geometry = new THREE.RingGeometry(WORLD.targetRingRadius * 0.8, WORLD.targetRingRadius, 32);
  const material = new THREE.MeshBasicMaterial({
    color: WORLD.targetColor,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.7,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(-WORLD.terrainScale * 0.5, 500, 0);
  mesh.userData.isTargetRing = true;
  
  // Add glow effect
  const glowGeometry = new THREE.RingGeometry(WORLD.targetRingRadius * 0.95, WORLD.targetRingRadius * 1.05, 32);
  const glowMaterial = new THREE.MeshBasicMaterial({
    color: WORLD.targetColor,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.3,
  });
  const glow = new THREE.Mesh(glowGeometry, glowMaterial);
  glow.rotation.x = -Math.PI / 2;
  glow.position.set(-WORLD.terrainScale * 0.5, 500.1, 0);
  mesh.add(glow);
  
  // Animate glow
  mesh.userData.glow = glow;
  mesh.userData.glowPhase = 0;
  
  return mesh;
}

function createAircraft() {
  const group = new THREE.Group();
  
  // Fuselage
  const fuselageGeometry = new THREE.CylinderGeometry(0.5, 1.2, 12, 16);
  const fuselageMaterial = new THREE.MeshStandardMaterial({
    color: 0xC0C0C0,
    roughness: 0.3,
    metalness: 0.7,
  });
  const fuselage = new THREE.Mesh(fuselageGeometry, fuselageMaterial);
  fuselage.rotation.z = Math.PI / 2;
  fuselage.castShadow = true;
  group.add(fuselage);
  
  // Cockpit
  const cockpitGeometry = new THREE.SphereGeometry(1.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const cockpitMaterial = new THREE.MeshStandardMaterial({
    color: 0x4488FF,
    roughness: 0.1,
    metalness: 0.9,
    transparent: true,
    opacity: 0.6,
  });
  const cockpit = new THREE.Mesh(cockpitGeometry, cockpitMaterial);
  cockpit.rotation.z = Math.PI / 2;
  cockpit.position.set(4, 1, 0);
  cockpit.castShadow = true;
  group.add(cockpit);
  
  // Wings
  const wingGeometry = new THREE.BoxGeometry(WORLD.aircraft.wingArea / 2, 0.3, 4);
  const wingMaterial = new THREE.MeshStandardMaterial({
    color: 0xA0A0A0,
    roughness: 0.4,
    metalness: 0.6,
  });
  const wings = new THREE.Mesh(wingGeometry, wingMaterial);
  wings.position.set(-1, -0.2, 0);
  wings.castShadow = true;
  group.add(wings);
  
  // Vertical stabilizer
  const vStabGeometry = new THREE.BoxGeometry(0.2, 2.5, 1.5);
  const vStab = new THREE.Mesh(vStabGeometry, wingMaterial);
  vStab.position.set(-7, 1.5, 0);
  vStab.castShadow = true;
  group.add(vStab);
  
  // Horizontal stabilizers
  const hStabGeometry = new THREE.BoxGeometry(2, 0.2, 1);
  const hStabLeft = new THREE.Mesh(hStabGeometry, wingMaterial);
  hStabLeft.position.set(-7, -0.2, -1.5);
  hStabLeft.castShadow = true;
  group.add(hStabLeft);
  
  const hStabRight = new THREE.Mesh(hStabGeometry, wingMaterial);
  hStabRight.position.set(-7, -0.2, 1.5);
  hStabRight.castShadow = true;
  group.add(hStabRight);
  
  // Engine
  const engineGeometry = new THREE.CylinderGeometry(0.8, 0.8, 2, 16);
  const engineMaterial = new THREE.MeshStandardMaterial({
    color: 0x333333,
    roughness: 0.2,
    metalness: 0.8,
  });
  const engine = new THREE.Mesh(engineGeometry, engineMaterial);
  engine.rotation.z = Math.PI / 2;
  engine.position.set(-7, 0, 0);
  engine.castShadow = true;
  group.add(engine);
  
  // Landing gear
  const gearMaterial = new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.5, metalness: 0.5 });
  const wheelGeometry = new THREE.CylinderGeometry(0.4, 0.4, 0.3, 12);
  wheelGeometry.rotateZ(Math.PI / 2);
  
  // Nose gear
  const noseGear = new THREE.Group();
  const noseStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.5, 8), gearMaterial);
  noseStrut.position.set(3.5, -1.5, 0);
  noseStrut.castShadow = true;
  noseGear.add(noseStrut);
  const noseWheel = new THREE.Mesh(wheelGeometry, gearMaterial);
  noseWheel.position.set(3.5, -2.3, 0);
  noseWheel.castShadow = true;
  noseGear.add(noseWheel);
  noseGear.userData.isNoseGear = true;
  group.add(noseGear);
  
  // Main gear
  for (let side of [-1, 1]) {
    const mainGear = new THREE.Group();
    const mainStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.2, 8), gearMaterial);
    mainStrut.position.set(-1, -1.2, side * 1.8);
    mainStrut.castShadow = true;
    mainGear.add(mainStrut);
    const mainWheel = new THREE.Mesh(wheelGeometry, gearMaterial);
    mainWheel.position.set(-1, -2.0, side * 1.8);
    mainWheel.castShadow = true;
    mainGear.add(mainWheel);
    mainGear.userData.isMainGear = true;
    mainGear.userData.side = side;
    group.add(mainGear);
  }
  
  group.userData.noseGear = noseGear;
  group.userData.mainGearLeft = group.children.find(c => c.userData.isMainGear && c.userData.side === -1);
  group.userData.mainGearRight = group.children.find(c => c.userData.isMainGear && c.userData.side === 1);
  group.userData.gearExtended = true;
  
  return group;
}

export function createWorld(random) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(WORLD.skyColor);
  scene.fog = new THREE.Fog(WORLD.skyColor, 1000, WORLD.terrainScale);
  
  // Lighting
  const sunLight = new THREE.DirectionalLight(0xFFFFFF, 1.2);
  sunLight.position.set(1000, 2000, 500);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 100;
  sunLight.shadow.camera.far = 5000;
  sunLight.shadow.camera.left = -2000;
  sunLight.shadow.camera.right = 2000;
  sunLight.shadow.camera.top = 2000;
  sunLight.shadow.camera.bottom = -2000;
  scene.add(sunLight);
  
  const ambientLight = new THREE.AmbientLight(0x88AAFF, 0.4);
  scene.add(ambientLight);
  
  // Hemisphere light for sky/ground color
  const hemiLight = new THREE.HemisphereLight(0x87CEEB, 0x3A5F2A, 0.6);
  scene.add(hemiLight);
  
  // Terrain
  const terrain = createTerrain();
  scene.add(terrain);
  
  // Runway
  const runway = createRunway();
  scene.add(runway);
  
  // Target ring
  const targetRing = createTargetRing();
  scene.add(targetRing);
  
  // Aircraft
  const aircraft = createAircraft();
  aircraft.position.set(-WORLD.terrainScale + WORLD.runwayLength / 2, 50, 0);
  scene.add(aircraft);
  
  // State
  const state = {
    position: new THREE.Vector3(aircraft.position.x, aircraft.position.y, aircraft.position.z),
    velocity: new THREE.Vector3(0, 0, 0),
    quaternion: new THREE.Quaternion(),
    euler: new THREE.Euler(0, 0, 0, 'YXZ'),
    angularVelocity: new THREE.Vector3(0, 0, 0),
    throttle: 0.3,
    flaps: 0,
    gear: true,
    speed: 0,
    altitude: 0,
    heading: 0,
    verticalSpeed: 0,
    score: 0,
    lives: 3,
    fuel: 1000,
    time: 0,
    throughRing: false,
    landed: false,
    crashed: false,
    onGround: true,
    gearExtended: true,
  };
  
  aircraft.getWorldQuaternion(state.quaternion);
  state.euler.setFromQuaternion(state.quaternion, 'YXZ');
  
  function getTerrainHeight(x, z) {
    // Sample terrain height at position
    const terrainGeometry = terrain.geometry;
    const positions = terrainGeometry.attributes.position.array;
    const size = Math.sqrt(positions.length / 3);
    const scale = WORLD.terrainScale * 2 / (size - 1);
    
    const gx = Math.floor((x + WORLD.terrainScale) / scale);
    const gz = Math.floor((z + WORLD.terrainScale) / scale);
    
    if (gx >= 0 && gx < size - 1 && gz >= 0 && gz < size - 1) {
      const i00 = (gz * size + gx) * 3 + 2;
      const i10 = (gz * size + gx + 1) * 3 + 2;
      const i01 = ((gz + 1) * size + gx) * 3 + 2;
      const i11 = ((gz + 1) * size + gx + 1) * 3 + 2;
      
      const fx = (x + WORLD.terrainScale) / scale - gx;
      const fz = (z + WORLD.terrainScale) / scale - gz;
      
      const h00 = positions[i00];
      const h10 = positions[i10];
      const h01 = positions[i01];
      const h11 = positions[i11];
      
      const h0 = h00 * (1 - fx) + h10 * fx;
      const h1 = h01 * (1 - fx) + h11 * fx;
      return h0 * (1 - fz) + h1 * fz;
    }
    return 0;
  }
  
  function reset() {
    state.position.set(-WORLD.terrainScale + WORLD.runwayLength / 2, 50, 0);
    state.velocity.set(0, 0, 0);
    state.quaternion.set(0, 0, 0, 1);
    state.euler.set(0, 0, 0);
    state.angularVelocity.set(0, 0, 0);
    state.throttle = 0.3;
    state.flaps = 0;
    state.gear = true;
    state.speed = 0;
    state.altitude = 50;
    state.heading = 0;
    state.verticalSpeed = 0;
    state.score = 0;
    state.lives = 3;
    state.fuel = 1000;
    state.time = 0;
    state.throughRing = false;
    state.landed = false;
    state.crashed = false;
    state.onGround = true;
    state.gearExtended = true;
    
    aircraft.position.copy(state.position);
    aircraft.quaternion.copy(state.quaternion);
    targetRing.position.set(-WORLD.terrainScale * 0.5, 500, 0);
    targetRing.userData.glowPhase = 0;
    targetRing.visible = true;
  }
  
  function updatePhysics(dt, input) {
    if (state.crashed || state.landed) return;
    
    state.time += dt;
    state.fuel -= dt * state.throttle * 0.5;
    
    // Update throttle
    state.throttle = Math.max(0, Math.min(1, state.throttle + input.throttleChange * dt * 0.5));
    
    // Update flaps
    if (input.actions !== undefined && (input.actions & (1 << 2))) {
      state.flaps = state.flaps === 0 ? 1 : 0;
    }
    
    // Update gear
    if (input.actions !== undefined && (input.actions & (1 << 3))) {
      state.gear = !state.gear;
      state.gearExtended = state.gear;
    }
    
    // Get aircraft orientation
    const forward = new THREE.Vector3(1, 0, 0).applyQuaternion(state.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(state.quaternion);
    const right = new THREE.Vector3(0, 0, 1).applyQuaternion(state.quaternion);
    
    // Airspeed
    const airspeed = state.velocity.length();
    state.speed = airspeed * 1.94384; // m/s to knots
    
    // Dynamic pressure
    const q = 0.5 * AIR_DENSITY * airspeed * airspeed;
    
    // Forces
    const forces = new THREE.Vector3(0, 0, 0);
    
    // Thrust
    const thrustForce = forward.clone().multiplyScalar(AIRCRAFT.maxThrust * state.throttle);
    forces.add(thrustForce);
    
    // Lift
    const angleOfAttack = Math.atan2(-state.velocity.dot(up), Math.max(0.1, state.velocity.dot(forward)));
    const liftCoeff = AIRCRAFT.maxLiftCoeff * Math.sin(2 * angleOfAttack) + state.flaps * AIRCRAFT.flapLiftIncrement;
    const liftForce = up.clone().multiplyScalar(q * AIRCRAFT.wingArea * liftCoeff);
    forces.add(liftForce);
    
    // Drag
    const dragCoeff = AIRCRAFT.zeroLiftDrag + 
      (liftCoeff * liftCoeff) / (Math.PI * AIRCRAFT.aspectRatio) * AIRCRAFT.inducedDragFactor +
      state.flaps * AIRCRAFT.flapDragIncrement +
      (state.gear ? AIRCRAFT.gearDragIncrement : 0);
    const dragForce = state.velocity.clone().normalize().multiplyScalar(-q * AIRCRAFT.wingArea * dragCoeff);
    forces.add(dragForce);
    
    // Gravity
    forces.y -= AIRCRAFT.mass * GRAVITY;
    
    // Control moments
    const moments = new THREE.Vector3(0, 0, 0);
    const controlAuthority = Math.min(1, airspeed / 30);
    
    // Pitch
    moments.x += input.pitch * CONTROL.maxElevatorDeflection * CONTROL.elevatorEffectiveness * q * AIRCRAFT.wingArea * 2 * controlAuthority;
    // Roll
    moments.z += input.roll * CONTROL.maxAileronDeflection * CONTROL.aileronEffectiveness * q * AIRCRAFT.wingArea * 4 * controlAuthority;
    // Yaw
    moments.y += input.yaw * CONTROL.maxRudderDeflection * CONTROL.rudderEffectiveness * q * AIRCRAFT.wingArea * 1.5 * controlAuthority;
    
    // Damping
    moments.x -= state.angularVelocity.x * 500;
    moments.y -= state.angularVelocity.y * 300;
    moments.z -= state.angularVelocity.z * 500;
    
    // Inertia tensor (simplified)
    const Ixx = AIRCRAFT.mass * 10;
    const Iyy = AIRCRAFT.mass * 100;
    const Izz = AIRCRAFT.mass * 100;
    
    // Angular acceleration
    const alpha = new THREE.Vector3(
      moments.x / Ixx,
      moments.y / Iyy,
      moments.z / Izz
    );
    
    state.angularVelocity.addScaledVector(alpha, dt);
    
    // Update orientation
    const deltaAngle = state.angularVelocity.clone().multiplyScalar(dt);
    const deltaQuat = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(deltaAngle.x, deltaAngle.y, deltaAngle.z, 'XYZ')
    );
    state.quaternion.multiply(deltaQuat).normalize();
    state.euler.setFromQuaternion(state.quaternion, 'YXZ');
    
    // Update position
    const accel = forces.clone().divideScalar(AIRCRAFT.mass);
    state.velocity.addScaledVector(accel, dt);
    state.position.addScaledVector(state.velocity, dt);
    
    // Ground collision
    const terrainHeight = getTerrainHeight(state.position.x, state.position.z);
    const gearHeight = state.gearExtended ? 2.5 : 0.5;
    const minHeight = terrainHeight + gearHeight;
    
    if (state.position.y < minHeight) {
      state.position.y = minHeight;
      
      const impactSpeed = state.velocity.length();
      const verticalImpact = Math.abs(state.velocity.y);
      
      if (verticalImpact > 5 || impactSpeed > 80) {
        // Crash
        state.crashed = true;
        state.velocity.set(0, 0, 0);
        state.angularVelocity.set(0, 0, 0);
        return EVENT_CRASHED;
      } else {
        // Touchdown
        state.velocity.y = 0;
        state.onGround = true;
        
        // Check if on runway
        const runwayX = -WORLD.terrainScale + WORLD.runwayLength / 2;
        const distToRunwayCenter = Math.sqrt(
          (state.position.x - runwayX) ** 2 + state.position.z ** 2
        );
        
        if (distToRunwayCenter < WORLD.runwayLength / 2 && Math.abs(state.position.z) < WORLD.runwayWidth / 2) {
          if (verticalImpact < 2 && Math.abs(state.euler.x) < 0.1 && Math.abs(state.euler.z) < 0.1) {
            // Good landing
            state.landed = true;
            state.score += 1000;
            return EVENT_LANDED;
          }
        }
        
        // Bounce
        state.velocity.y = -verticalImpact * 0.3;
      }
    } else {
      state.onGround = false;
    }
    
    // Update altitude
    state.altitude = state.position.y - terrainHeight;
    state.verticalSpeed = state.velocity.y;
    state.heading = THREE.MathUtils.radToDeg(state.euler.y);
    if (state.heading < 0) state.heading += 360;
    
    // Update aircraft mesh
    aircraft.position.copy(state.position);
    aircraft.quaternion.copy(state.quaternion);
    
    // Animate control surfaces
    // (Simplified - would animate elevator, ailerons, rudder)
    
    // Animate gear
    const targetGearExtension = state.gearExtended ? 1 : 0;
    const gearSpeed = 2;
    // (Would animate gear extension/retraction)
    
    // Animate target ring
    if (targetRing.visible) {
      targetRing.userData.glowPhase += dt * 2;
      targetRing.userData.glow.material.opacity = 0.3 + Math.sin(targetRing.userData.glowPhase) * 0.2;
      targetRing.rotation.z += dt * 0.2;
    }
    
    // Check target ring
    if (!state.throughRing && targetRing.visible) {
      const distToRing = state.position.distanceTo(targetRing.position);
      if (distToRing < WORLD.targetRingRadius * 1.5) {
        state.throughRing = true;
        state.score += 500;
        targetRing.visible = false;
        return EVENT_THROUGH_RING;
      }
    }
    
    // Check fuel
    if (state.fuel <= 0) {
      state.crashed = true;
      return EVENT_CRASHED;
    }
    
    return 0;
  }
  
  function step(dt, input) {
    return updatePhysics(dt, input);
  }
  
  function getState() {
    return { ...state };
  }
  
  function getScene() {
    return scene;
  }
  
  function getAircraft() {
    return aircraft;
  }
  
  function getTargetRing() {
    return targetRing;
  }
  
  function getRunway() {
    return runway;
  }
  
  return {
    step,
    reset,
    getState,
    getScene,
    getAircraft,
    getTargetRing,
    getRunway,
  };
}