import * as THREE from 'three';
import { createEnvironment, getTerrainHeight } from './environment.js';
import { createAirplane } from './airplane.js';
import { createControls } from './controls.js';
import { createCheckpoints } from './checkpoints.js';
import { createAudio } from './audio.js';
import { createHUD } from './hud.js';

const TOTAL_TIME = 90; // seconds
const MIN_SPEED = 24;
const CRUISE_SPEED = 52;
const MAX_SPEED = 82;
const BOOST_SPEED = 115;

const container = document.getElementById('game-container');
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  62,
  window.innerWidth / window.innerHeight,
  0.5,
  3200
);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const environment = createEnvironment(scene);
const airplane = createAirplane();
scene.add(airplane.root);

// Optional: if you drop a custom .glb at ./models/airplane.glb, uncomment:
// airplane.loadExternalGLB('./models/airplane.glb');

const controls = createControls();
const checkpoints = createCheckpoints(scene);
const audio = createAudio();

let gameState = 'start'; // 'start' | 'playing' | 'won' | 'lost'
let timeLeft = TOTAL_TIME;
let targetSpeed = CRUISE_SPEED;
let currentSpeed = CRUISE_SPEED;
let yaw = 0;
let pitch = 0;
let bankAngle = 0;

function resetFlight() {
  airplane.root.position.set(0, 68, 10);
  yaw = 0;
  pitch = 0;
  bankAngle = 0;
  targetSpeed = CRUISE_SPEED;
  currentSpeed = CRUISE_SPEED;
  timeLeft = TOTAL_TIME;

  airplane.root.rotation.set(0, 0, 0);
  airplane.visual.rotation.set(0, 0, 0);
  checkpoints.reset();
  controls.resetMouse();

  camera.position.set(0, 74, 28);
  camera.lookAt(0, 68, -20);
}

const hud = createHUD({
  onStart() {
    audio.start();
    resetFlight();
    gameState = 'playing';
    hud.showPlaying();
  },
  onRestart() {
    audio.start();
    resetFlight();
    gameState = 'playing';
    hud.showPlaying();
  },
  onToggleMute() {
    return audio.toggleMute();
  },
});

resetFlight();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
const camOffset = new THREE.Vector3();
const lookTarget = new THREE.Vector3();

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  environment.update(dt, elapsed);

  if (gameState === 'start') {
    // Gentle showcase hover on start screen
    airplane.root.position.y = 68 + Math.sin(elapsed * 1.5) * 1.2;
    airplane.visual.rotation.z = Math.sin(elapsed * 0.9) * 0.08;
    airplane.updateEffects(dt, CRUISE_SPEED, false);
    camera.position.set(
      Math.sin(elapsed * 0.25) * 16,
      74,
      airplane.root.position.z + 18
    );
    camera.lookAt(airplane.root.position);
    renderer.render(scene, camera);
    return;
  }

  if (gameState === 'playing') {
    const input = controls.getState();

    // Throttle & Speed
    targetSpeed += input.throttle * 34 * dt;
    targetSpeed = THREE.MathUtils.clamp(targetSpeed, MIN_SPEED, MAX_SPEED);
    const desiredSpeed = input.boost ? BOOST_SPEED : targetSpeed;
    currentSpeed = THREE.MathUtils.lerp(currentSpeed, desiredSpeed, dt * 4.5);

    // Steering (Yaw) & Banking (Roll)
    const turnRate = 1.35;
    yaw += input.turn * turnRate * dt;
    const targetBank = input.turn * 0.62;
    bankAngle = THREE.MathUtils.lerp(bankAngle, targetBank, dt * 5.5);

    // Pitch (Climb / Dive)
    const pitchRate = 1.15;
    pitch += input.pitch * pitchRate * dt;
    pitch = THREE.MathUtils.clamp(pitch, -0.65, 0.65);
    if (input.pitch === 0) {
      // Gentle auto-leveling when no pitch key is pressed
      pitch = THREE.MathUtils.lerp(pitch, 0, dt * 1.2);
    }

    // Apply orientation & forward motion
    airplane.root.rotation.order = 'YXZ';
    airplane.root.rotation.y = yaw;
    airplane.root.rotation.x = pitch;
    airplane.visual.rotation.z = bankAngle;

    airplane.root.translateZ(-currentSpeed * dt);

    // Keep altitude within reasonable sky ceiling
    if (airplane.root.position.y > 320) {
      airplane.root.position.y = 320;
    }

    airplane.updateEffects(dt, currentSpeed, input.boost);
    audio.updateEngine(currentSpeed, input.boost, true);

    // Smooth third-person chase camera
    const camDist = input.boost ? 19.5 : 16.5;
    camOffset.set(0, 4.8, camDist).applyAxisAngle(new THREE.Vector3(1, 0, 0), pitch * 0.45);
    camOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    const desiredCamPos = airplane.root.position.clone().add(camOffset);
    camera.position.lerp(desiredCamPos, 1 - Math.exp(-7.5 * dt));

    lookTarget.set(0, 1.2, -18).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    lookTarget.add(airplane.root.position);
    camera.lookAt(lookTarget);

    // Dynamic FOV on boost
    const targetFov = input.boost ? 72 : 62;
    if (Math.abs(camera.fov - targetFov) > 0.1) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, dt * 6);
      camera.updateProjectionMatrix();
    }

    // Checkpoints
    checkpoints.update(elapsed, airplane.root.position, (completed, total) => {
      audio.playCheckpoint();
      if (completed >= total) {
        gameState = 'won';
        audio.updateEngine(0, false, false);
        audio.playWin();
        hud.showWin(timeLeft, total);
      }
    });

    // Timer
    timeLeft -= dt;
    if (timeLeft <= 0 && gameState === 'playing') {
      timeLeft = 0;
      gameState = 'lost';
      audio.updateEngine(0, false, false);
      hud.showLose("Time's Up!", 'The flight timer expired before you cleared all checkpoints.');
    }

    // Ocean & Terrain Collision
    const pos = airplane.root.position;
    const groundY = Math.max(0, getTerrainHeight(pos.x, pos.z));
    if (pos.y <= groundY + 1.6 && gameState === 'playing') {
      gameState = 'lost';
      audio.updateEngine(0, false, false);
      audio.playCrash();
      const reason =
        groundY > 1.5
          ? 'Your aircraft collided with a mountain peak.'
          : 'Your aircraft splashed down into the ocean.';
      hud.showLose('Crash Landing!', reason);
    }

    hud.update({
      speed: currentSpeed,
      maxSpeed: BOOST_SPEED,
      altitude: pos.y,
      timeLeft,
      completed: checkpoints.getCurrentIndex(),
      total: checkpoints.total,
      isBoosting: input.boost,
    });
  } else {
    // Won or Lost: keep propeller idling softly
    audio.updateEngine(0, false, false);
  }

  renderer.render(scene, camera);
}

animate();
