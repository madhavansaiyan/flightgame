import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * Builds a realistic multi-part fixed-wing aeroplane facing -Z (forward).
 * Also exposes an optional `loadExternalGLB` helper if a user supplies a .glb file.
 */
export function createAirplane() {
  const root = new THREE.Group();
  const visual = new THREE.Group(); // Separated so banking/pitch animations are smooth
  root.add(visual);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.35,
    metalness: 0.25,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.35,
    metalness: 0.2,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.4,
    metalness: 0.7,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.1,
    metalness: 0.3,
    transparent: true,
    opacity: 0.72,
  });

  // 1. Main Fuselage (tapered cylinder along Z axis)
  const fuselageGeo = new THREE.CylinderGeometry(0.45, 0.22, 4.8, 16);
  fuselageGeo.rotateX(Math.PI / 2);
  const fuselage = new THREE.Mesh(fuselageGeo, bodyMat);
  fuselage.castShadow = true;
  visual.add(fuselage);

  // Racing stripe along fuselage
  const stripeGeo = new THREE.BoxGeometry(0.92, 0.12, 3.6);
  const stripe = new THREE.Mesh(stripeGeo, accentMat);
  stripe.position.set(0, 0.02, 0.15);
  visual.add(stripe);

  // 2. Engine Cowling & Nose Cone (front at -Z)
  const cowlGeo = new THREE.CylinderGeometry(0.36, 0.45, 0.75, 16);
  cowlGeo.rotateX(Math.PI / 2);
  const cowl = new THREE.Mesh(cowlGeo, darkMetalMat);
  cowl.position.set(0, 0, -2.75);
  cowl.castShadow = true;
  visual.add(cowl);

  const spinnerGeo = new THREE.ConeGeometry(0.24, 0.55, 16);
  spinnerGeo.rotateX(-Math.PI / 2);
  const spinner = new THREE.Mesh(spinnerGeo, accentMat);
  spinner.position.set(0, 0, -3.35);
  visual.add(spinner);

  // 3. Spinning 3-Blade Propeller
  const propellerGroup = new THREE.Group();
  propellerGroup.position.set(0, 0, -3.22);
  const bladeGeo = new THREE.BoxGeometry(0.14, 1.55, 0.04);
  for (let i = 0; i < 3; i++) {
    const bladePivot = new THREE.Group();
    bladePivot.rotation.z = (i * Math.PI * 2) / 3;
    const blade = new THREE.Mesh(bladeGeo, darkMetalMat);
    blade.position.y = 0.75;
    blade.rotation.y = 0.28; // realistic blade pitch
    bladePivot.add(blade);
    propellerGroup.add(bladePivot);
  }
  visual.add(propellerGroup);

  // 4. Cockpit Canopy
  const canopyGeo = new THREE.SphereGeometry(0.42, 16, 12);
  canopyGeo.scale(0.85, 0.78, 2.2);
  const canopy = new THREE.Mesh(canopyGeo, canopyMat);
  canopy.position.set(0, 0.42, -0.45);
  visual.add(canopy);

  // 5. Main Fixed Wings (left & right with slight dihedral)
  const wingGeo = new THREE.BoxGeometry(4.1, 0.1, 1.25);
  const leftWing = new THREE.Mesh(wingGeo, bodyMat);
  leftWing.position.set(-2.15, -0.05, -0.35);
  leftWing.rotation.z = -0.05;
  leftWing.rotation.y = 0.08;
  leftWing.castShadow = true;
  visual.add(leftWing);

  const rightWing = new THREE.Mesh(wingGeo, bodyMat);
  rightWing.position.set(2.15, -0.05, -0.35);
  rightWing.rotation.z = 0.05;
  rightWing.rotation.y = -0.08;
  rightWing.castShadow = true;
  visual.add(rightWing);

  // Wingtips (red) + navigation lights
  const tipGeo = new THREE.BoxGeometry(0.45, 0.11, 1.05);
  const leftTip = new THREE.Mesh(tipGeo, accentMat);
  leftTip.position.set(-4.35, 0.06, -0.18);
  leftTip.rotation.z = -0.05;
  visual.add(leftTip);

  const rightTip = new THREE.Mesh(tipGeo, accentMat);
  rightTip.position.set(4.35, 0.06, -0.18);
  rightTip.rotation.z = 0.05;
  visual.add(rightTip);

  // 6. Tail Assembly (Horizontal + Vertical Stabilizers)
  const hStabGeo = new THREE.BoxGeometry(2.6, 0.08, 0.65);
  const hStab = new THREE.Mesh(hStabGeo, bodyMat);
  hStab.position.set(0, 0.1, 2.25);
  hStab.castShadow = true;
  visual.add(hStab);

  const vStabGeo = new THREE.BoxGeometry(0.1, 1.05, 0.78);
  const vStab = new THREE.Mesh(vStabGeo, accentMat);
  vStab.position.set(0, 0.58, 2.22);
  vStab.rotation.x = -0.18;
  vStab.castShadow = true;
  visual.add(vStab);

  // 7. Afterburner / Boost Glow (visible when Space is held)
  const boostGlow = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 1.4, 12),
    new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.85,
    })
  );
  boostGlow.rotation.x = Math.PI / 2;
  boostGlow.position.set(0, -0.05, 3.05);
  boostGlow.visible = false;
  visual.add(boostGlow);

  return {
    root,
    visual,
    updateEffects(dt, speed, isBoosting) {
      // Spin propeller proportional to airspeed
      propellerGroup.rotation.z += (14 + speed * 0.45) * dt;
      boostGlow.visible = isBoosting;
      if (isBoosting) {
        boostGlow.scale.setScalar(0.85 + Math.random() * 0.35);
      }
    },
    /**
     * Optional helper: if you place a custom .glb airplane at ./models/airplane.glb,
     * call this to replace the procedural visual mesh with the imported .glb.
     */
    loadExternalGLB(url) {
      const loader = new GLTFLoader();
      loader.load(
        url,
        (gltf) => {
          visual.clear();
          visual.add(gltf.scene);
        },
        undefined,
        () => {
          // Keep procedural fixed-wing plane if no external file is present
        }
      );
    },
  };
}
