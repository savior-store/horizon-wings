// Horizon Wings - Renderer
import * as THREE from 'three';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER, SCREEN_LANDED, SCREEN_CRASHED } from './config.js';

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  
  // Cameras
  const chaseCamera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 50000);
  chaseCamera.position.set(-30, 15, 0);
  
  const cockpitCamera = new THREE.PerspectiveCamera(85, window.innerWidth / window.innerHeight, 0.05, 50000);
  cockpitCamera.position.set(4.5, 1.8, 0);
  
  let activeCamera = chaseCamera;
  let viewMode = 0;
  
  // Post-processing (simple)
  let composer = null;
  let renderPass = null;
  let fxaaPass = null;
  
  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setSize(width, height);
    chaseCamera.aspect = width / height;
    chaseCamera.updateProjectionMatrix();
    cockpitCamera.aspect = width / height;
    cockpitCamera.updateProjectionMatrix();
    // if (composer) composer.setSize(width, height);
  }
  
  window.addEventListener('resize', resize);
  
  function setViewMode(mode) {
    viewMode = mode;
    activeCamera = mode === 0 ? chaseCamera : cockpitCamera;
  }
  
  function getViewMode() {
    return viewMode;
  }
  
  function updateCameras(aircraft, state, dt) {
    if (!aircraft) return;
    
    if (viewMode === 0) {
      // Chase camera - smooth follow
      const targetPos = new THREE.Vector3();
      const offset = new THREE.Vector3(-30, 15, 0).applyQuaternion(aircraft.quaternion);
      targetPos.copy(aircraft.position).add(offset);
      
      // Smooth camera movement
      chaseCamera.position.lerp(targetPos, 0.08);
      
      // Look at aircraft with slight lead
      const lookTarget = aircraft.position.clone().add(
        new THREE.Vector3(10, 0, 0).applyQuaternion(aircraft.quaternion)
      );
      chaseCamera.lookAt(lookTarget);
      
      // Tilt with aircraft roll
      const roll = aircraft.rotation.z;
      chaseCamera.rotation.z = THREE.MathUtils.lerp(chaseCamera.rotation.z, roll * 0.3, 0.1);
    } else {
      // Cockpit camera - fixed to aircraft
      const cockpitPos = new THREE.Vector3(4.5, 1.8, 0).applyQuaternion(aircraft.quaternion);
      cockpitCamera.position.copy(aircraft.position).add(cockpitPos);
      cockpitCamera.quaternion.copy(aircraft.quaternion);
    }
  }
  
  function updateHUD(state) {
    // Update HUD elements
    const altitudeEl = document.getElementById('altitude-value');
    const speedEl = document.getElementById('speed-value');
    const headingEl = document.getElementById('heading-value');
    const throttleEl = document.getElementById('throttle-value');
    const compassEl = document.getElementById('compass-value');
    const flapsEl = document.getElementById('flaps-value');
    const gearEl = document.getElementById('gear-value');
    
    if (altitudeEl) altitudeEl.textContent = Math.round(state.altitude * 3.28084).toLocaleString();
    if (speedEl) speedEl.textContent = Math.round(state.speed);
    if (headingEl) headingEl.textContent = state.heading.toString().padStart(3, '0');
    if (throttleEl) throttleEl.textContent = Math.round(state.throttle * 100);
    if (compassEl) compassEl.textContent = degreesToCompass(state.heading);
    if (flapsEl) flapsEl.textContent = state.flaps ? 'DOWN' : 'UP';
    if (gearEl) gearEl.textContent = state.gearExtended ? 'DOWN' : 'UP';
    
    // Update artificial horizon
    updateArtificialHorizon(state.euler.x, state.euler.z);
  }
  
  function degreesToCompass(deg) {
    const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
    const idx = Math.round(deg / 22.5) % 16;
    return dirs[idx];
  }
  
  function updateArtificialHorizon(pitch, roll) {
    const canvas = document.getElementById('horizon-canvas');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const radius = Math.min(w, h) / 2 - 5;
    
    ctx.save();
    ctx.clearRect(0, 0, w, h);
    ctx.translate(cx, cy);
    ctx.rotate(roll);
    
    // Sky
    const skyGrad = ctx.createLinearGradient(0, -radius, 0, radius);
    skyGrad.addColorStop(0, '#1a4a7a');
    skyGrad.addColorStop(1, '#4a8fc7');
    ctx.fillStyle = skyGrad;
    ctx.beginPath();
    ctx.arc(0, -pitch * radius * 0.5, radius, 0, Math.PI * 2);
    ctx.fill();
    
    // Ground
    const groundGrad = ctx.createLinearGradient(0, -radius, 0, radius);
    groundGrad.addColorStop(0, '#2a4a2a');
    groundGrad.addColorStop(1, '#1a3a1a');
    ctx.fillStyle = groundGrad;
    ctx.beginPath();
    ctx.arc(0, -pitch * radius * 0.5, radius, Math.PI, 0, true);
    ctx.fill();
    
    // Horizon line
    ctx.strokeStyle = '#88ccff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-radius, -pitch * radius * 0.5);
    ctx.lineTo(radius, -pitch * radius * 0.5);
    ctx.stroke();
    
    // Pitch ladder
    ctx.strokeStyle = '#88ccff';
    ctx.lineWidth = 1;
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#88ccff';
    
    for (let angle = -60; angle <= 60; angle += 10) {
      if (angle === 0) continue;
      const y = (angle - pitch * THREE.MathUtils.radToDeg) * radius / 90;
      if (Math.abs(y) > radius) continue;
      
      const len = angle % 30 === 0 ? radius * 0.6 : radius * 0.3;
      ctx.beginPath();
      ctx.moveTo(-len / 2, y);
      ctx.lineTo(len / 2, y);
      ctx.stroke();
      
      if (angle % 30 === 0) {
        ctx.fillText(Math.abs(angle).toString(), -len / 2 - 15, y + 3);
        ctx.fillText(Math.abs(angle).toString(), len / 2 + 15, y + 3);
      }
    }
    
    // Roll indicator
    ctx.strokeStyle = '#ff4444';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.9, -Math.PI / 2, -Math.PI / 2 + roll);
    ctx.stroke();
    
    // Center mark (aircraft symbol)
    ctx.strokeStyle = '#ffff00';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(-5, 0);
    ctx.moveTo(5, 0);
    ctx.lineTo(10, 0);
    ctx.moveTo(0, -10);
    ctx.lineTo(0, -5);
    ctx.moveTo(0, 5);
    ctx.lineTo(0, 10);
    ctx.stroke();
    
    // Wings
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.lineTo(20, 0);
    ctx.stroke();
    
    ctx.restore();
  }
  
  function draw(state, screen, best) {
    // Update cameras
    // Note: aircraft and targetRing would be passed from world
    // This is a simplified draw - full implementation would access scene objects
    
    // Update HUD
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      updateHUD(state);
    }
    
    // Render scene (placeholder - actual scene rendering would be here)
    // renderer.render(scene, activeCamera);
    
    // For now, we just update HUD and return
    // The actual Three.js scene rendering would be integrated with world.js
  }
  
  // Full render with scene
  let scene = null;
  let aircraft = null;
  let targetRing = null;
  
  function setScene(s, a, t) {
    scene = s;
    aircraft = a;
    targetRing = t;
  }
  
  function render(state, screen, best) {
    if (!scene || !aircraft) return;
    
    updateCameras(aircraft, state, 1/60);
    updateHUD(state);
    
    renderer.render(scene, activeCamera);
  }
  
  function destroy() {
    window.removeEventListener('resize', resize);
    renderer.dispose();
  }
  
  return {
    draw: render,
    setScene,
    setViewMode,
    getViewMode,
    resize,
    destroy,
    renderer,
    chaseCamera,
    cockpitCamera,
  };
}