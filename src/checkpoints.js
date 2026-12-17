import * as THREE from 'three';

const ROUTE_POINTS = [
  [0, 68, -110],
  [-45, 76, -230],
  [-85, 84, -360],
  [-20, 92, -490],
  [75, 86, -610],
  [120, 78, -740],
  [55, 95, -870],
  [-40, 108, -990],
  [-115, 90, -1120],
  [0, 82, -1260],
];

export function createCheckpoints(scene) {
  const rings = [];
  const ringRadius = 15;
  const ringGeo = new THREE.TorusGeometry(ringRadius, 1.25, 16, 40);

  const activeMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });

  const upcomingMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.75,
  });

  const completedMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x16a34a,
    emissiveIntensity: 0.25,
    transparent: true,
    opacity: 0.3,
  });

  ROUTE_POINTS.forEach((pt, idx) => {
    const mesh = new THREE.Mesh(ringGeo, idx === 0 ? activeMat : upcomingMat);
    mesh.position.set(pt[0], pt[1], pt[2]);

    // Orient ring roughly toward the next checkpoint
    if (idx < ROUTE_POINTS.length - 1) {
      const next = ROUTE_POINTS[idx + 1];
      mesh.lookAt(next[0], next[1], next[2]);
    }

    scene.add(mesh);
    rings.push({
      mesh,
      position: new THREE.Vector3(pt[0], pt[1], pt[2]),
      completed: false,
    });
  });

  let currentIndex = 0;

  function refreshMaterials() {
    rings.forEach((ring, idx) => {
      if (ring.completed) {
        ring.mesh.material = completedMat;
      } else if (idx === currentIndex) {
        ring.mesh.material = activeMat;
      } else {
        ring.mesh.material = upcomingMat;
      }
    });
  }

  return {
    total: rings.length,
    getCurrentIndex() {
      return currentIndex;
    },
    getCurrentTarget() {
      return rings[currentIndex] ? rings[currentIndex].position : null;
    },
    reset() {
      currentIndex = 0;
      rings.forEach((ring) => {
        ring.completed = false;
        ring.mesh.scale.setScalar(1);
      });
      refreshMaterials();
    },
    update(time, planePos, onCheckpointCleared) {
      const active = rings[currentIndex];
      if (!active) return;

      // Gentle pulse on the next active checkpoint
      const pulse = 1 + Math.sin(time * 4.5) * 0.06;
      active.mesh.scale.setScalar(pulse);

      // Check pass-through distance
      if (planePos.distanceTo(active.position) <= ringRadius + 2.5) {
        active.completed = true;
        active.mesh.scale.setScalar(1);
        currentIndex += 1;
        refreshMaterials();
        onCheckpointCleared(currentIndex, rings.length);
      }
    },
  };
}
