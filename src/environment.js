import * as THREE from 'three';

/**
 * Deterministic terrain height function used for both mesh generation
 * and airplane crash/collision detection.
 */
export function getTerrainHeight(x, z) {
  // Keep a clear central flight corridor around (0, 0) to (0, -200)
  const island1 = gaussianPeak(x, z, -180, -260, 110, 95);
  const island2 = gaussianPeak(x, z, 220, -380, 130, 110);
  const island3 = gaussianPeak(x, z, -260, -620, 145, 135);
  const island4 = gaussianPeak(x, z, 240, -760, 125, 105);
  const island5 = gaussianPeak(x, z, 0, -1050, 160, 130);
  const island6 = gaussianPeak(x, z, -340, -950, 120, 90);
  const island7 = gaussianPeak(x, z, 360, -120, 100, 80);

  const ridge =
    Math.sin(x * 0.018) * Math.cos(z * 0.018) * 14 +
    Math.sin(x * 0.045 + z * 0.03) * 6;

  const base = Math.max(island1, island2, island3, island4, island5, island6, island7);
  if (base < 2) {
    return -4; // Underwater seabed
  }
  return base + ridge * (base / 120);
}

function gaussianPeak(x, z, cx, cz, radius, height) {
  const dx = x - cx;
  const dz = z - cz;
  const distSq = dx * dx + dz * dz;
  return height * Math.exp(-distSq / (2 * radius * radius));
}

export function createEnvironment(scene) {
  // Sky & atmospheric fog
  scene.background = new THREE.Color(0x6ec6ff);
  scene.fog = new THREE.FogExp2(0x8fd3ff, 0.00075);

  // Sky gradient dome
  const skyGeo = new THREE.SphereGeometry(2400, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x1d6fe8) },
      bottomColor: { value: new THREE.Color(0xbbe6ff) },
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPosition;
      void main() {
        float h = normalize(vWorldPosition).y;
        float t = clamp(pow(max(h, 0.0), 0.55), 0.0, 1.0);
        gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  // Lighting: Hemisphere + Sunlight
  const hemiLight = new THREE.HemisphereLight(0xdff4ff, 0x2d5a3c, 0.9);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff5db, 1.8);
  sunLight.position.set(350, 480, 220);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 50;
  sunLight.shadow.camera.far = 1600;
  const d = 400;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  scene.add(sunLight);

  // Visible Sun Disc
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(42, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0xfff8d6, fog: false })
  );
  sunDisc.position.copy(sunLight.position).multiplyScalar(2.2);
  scene.add(sunDisc);

  // Ocean Surface
  const oceanGeo = new THREE.PlaneGeometry(4800, 4800, 48, 48);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.MeshStandardMaterial({
    color: 0x0b6fa4,
    roughness: 0.22,
    metalness: 0.15,
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.y = 0;
  ocean.receiveShadow = true;
  scene.add(ocean);

  // Terrain / Islands Mesh with vertex colors (sand -> grass -> rock -> snow)
  const terrainSize = 2600;
  const segments = 150;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, segments, segments);
  terrainGeo.rotateX(-Math.PI / 2);
  terrainGeo.translate(0, 0, -550);

  const pos = terrainGeo.attributes.position;
  const colors = [];
  const cSand = new THREE.Color(0xe6cf98);
  const cGrass = new THREE.Color(0x3a7d44);
  const cRock = new THREE.Color(0x6b7075);
  const cSnow = new THREE.Color(0xf4f7fb);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(x, z);
    pos.setY(i, y);

    let col = cSand;
    if (y > 88) {
      col = cSnow;
    } else if (y > 48) {
      col = cRock;
    } else if (y > 5.5) {
      col = cGrass;
    }
    colors.push(col.r, col.g, col.b);
  }

  terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.04,
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  terrain.castShadow = true;
  scene.add(terrain);

  // Drifting 3D Clouds
  const clouds = [];
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
    metalness: 0.0,
    transparent: true,
    opacity: 0.92,
  });

  for (let i = 0; i < 42; i++) {
    const cluster = new THREE.Group();
    const puffCount = 3 + (i % 4);
    for (let p = 0; p < puffCount; p++) {
      const radius = 10 + ((i * 7 + p * 5) % 12);
      const puff = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 10), cloudMat);
      puff.position.set(
        (p - puffCount / 2) * 14,
        ((p % 2) - 0.5) * 5,
        ((p * 3) % 7) - 3
      );
      puff.scale.set(1.3, 0.72, 1.0);
      cluster.add(puff);
    }

    cluster.position.set(
      (Math.random() - 0.5) * 1800,
      115 + Math.random() * 140,
      150 - Math.random() * 1650
    );
    cluster.userData.speed = 3 + Math.random() * 5;
    scene.add(cluster);
    clouds.push(cluster);
  }

  return {
    update(dt, time) {
      // Gentle cloud drift
      for (const cloud of clouds) {
        cloud.position.x += cloud.userData.speed * dt;
        if (cloud.position.x > 950) {
          cloud.position.x = -950;
        }
      }
      // Subtle ocean shimmer
      ocean.position.y = Math.sin(time * 1.4) * 0.15;
    },
  };
}
