import * as THREE from 'three';
import { COUNT, randomStream } from './forms.js';
import {
  screenVertex,
  waterFragment,
  fishVertex,
  fishFragment,
  dustVertex,
  dustFragment,
  rippleVertex,
  rippleFragment,
  lensFragment,
} from './shaders.js';

function anchovy() {
  const positions = [],
    normals = [],
    shading = [],
    indices = [];
  const add = (p, n, tone) => {
    const id = shading.length;
    positions.push(...p);
    normals.push(...n);
    shading.push(tone);
    return id;
  };
  function fin(a, b, c, tone) {
    const v1 = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a));
    const v2 = new THREE.Vector3().fromArray(c).sub(new THREE.Vector3().fromArray(a));
    const n = v1.cross(v2).normalize().toArray();
    indices.push(add(a, n, tone), add(b, n, tone), add(c, n, tone));
  }
  const sections = [
    [-0.49, 0.026, 0.016],
    [-0.39, 0.049, 0.03],
    [-0.22, 0.089, 0.052],
    [0.0, 0.114, 0.069],
    [0.16, 0.112, 0.072],
    [0.3, 0.091, 0.062],
    [0.414, 0.061, 0.044],
    [0.487, 0.027, 0.021],
    [0.515, 0.006, 0.006],
  ];
  const sides = 10;
  sections.forEach(([x, h, w], i) => {
    const prev = sections[Math.max(0, i - 1)],
      next = sections[Math.min(sections.length - 1, i + 1)];
    const dh = (next[1] - prev[1]) / (next[0] - prev[0]),
      dw = (next[2] - prev[2]) / (next[0] - prev[0]);
    for (let j = 0; j < sides; j++) {
      const angle = (j * 2 * Math.PI) / sides,
        ca = Math.cos(angle),
        sa = Math.sin(angle);
      const n = new THREE.Vector3(-dh * w * ca * ca - dw * h * sa * sa, w * ca, h * sa)
        .normalize()
        .toArray();
      add([x, h * ca, w * sa], n, 0.97 - 0.39 * Math.max(0, ca) + 0.08 * Math.max(0, -ca));
    }
  });
  for (let i = 0; i < sections.length - 1; i++) {
    for (let j = 0; j < sides; j++) {
      const l = i * sides + j,
        r = i * sides + ((j + 1) % sides);
      indices.push(l, r, l + sides, l + sides, r, r + sides);
    }
  }
  fin([-0.46, 0.024, 0], [-0.78, 0.176, -0.004], [-0.634, -0.011, 0.008], 0.69);
  fin([-0.46, -0.024, 0], [-0.634, 0.014, 0.008], [-0.77, -0.153, -0.004], 0.76);
  fin([0.11, 0.106, 0], [-0.18, 0.184, 0.009], [-0.22, 0.083, 0], 0.53);
  fin([0.04, -0.103, 0], [-0.12, -0.151, 0.008], [-0.095, -0.092, 0], 0.71);
  for (const sign of [-1, 1])
    fin(
      [0.19, -0.008, 0.068 * sign],
      [-0.026, -0.109, 0.127 * sign],
      [-0.009, -0.025, 0.069 * sign],
      0.79,
    );
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('scaleTone', new THREE.Float32BufferAttribute(shading, 1));
  return geometry;
}

function makeDust(uniforms) {
  const rng = randomStream(1842),
    n = 1350,
    points = new Float32Array(n * 3),
    seeds = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    points.set([(rng() - 0.5) * 51, (rng() - 0.46) * 30, (rng() - 0.55) * 44], i * 3);
    seeds[i] = rng();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(points, 3));
  geo.setAttribute('speck', new THREE.BufferAttribute(seeds, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: dustVertex,
    fragmentShader: dustFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pointsObject = new THREE.Points(geo, mat);
  pointsObject.frustumCulled = false;
  return pointsObject;
}

export function makeOcean(canvas, school) {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: true,
    depth: true,
    powerPreference: 'high-performance',
  });
  if (!gl) throw new Error('WebGL 2 unavailable');
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: false });
  renderer.setClearColor(0x082a35);
  const scene = new THREE.Scene();
  const waterScene = new THREE.Scene();
  const skyCamera = new THREE.Camera();
  const time = { value: 0 },
    dpr = { value: 1 };
  const waterUniforms = { uTime: time, uAspect: { value: 1 }, uLook: { value: new THREE.Vector2() } };
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: waterUniforms,
      vertexShader: screenVertex,
      fragmentShader: waterFragment,
      depthTest: false,
      depthWrite: false,
    }),
  );
  water.frustumCulled = false;
  waterScene.add(water);
  const geom = anchovy();
  const shapeNames = ['Whale', 'Manta', 'Nettle'];
  for (let i = 0; i < 3; i++) {
    geom.setAttribute(
      'p' + shapeNames[i],
      new THREE.InstancedBufferAttribute(school.forms[i].position, 3),
    );
    geom.setAttribute(
      'n' + shapeNames[i],
      new THREE.InstancedBufferAttribute(school.forms[i].normalTone, 4),
    );
  }
  geom.setAttribute('traits', new THREE.InstancedBufferAttribute(school.traits, 4));
  geom.instanceCount = COUNT;
  const pulses = Array.from({ length: 3 }, () => new THREE.Vector4(0, 0, 0, -100));
  const fishUniforms = {
    uTime: time,
    uWeights: { value: new THREE.Vector3(1, 0, 0) },
    uSwim: { value: 0 },
    uImmersion: { value: 0 },
    uPulses: { value: pulses },
  };
  const fish = new THREE.Mesh(
    geom,
    new THREE.ShaderMaterial({
      uniforms: fishUniforms,
      vertexShader: fishVertex,
      fragmentShader: fishFragment,
      side: THREE.DoubleSide,
    }),
  );
  fish.frustumCulled = false;
  scene.add(fish);
  scene.add(makeDust({ uTime: time, uDpr: dpr }));
  const ringGeometry = new THREE.PlaneGeometry(2, 2);
  const rings = pulses.map(() => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uAge: { value: 0 } },
      vertexShader: rippleVertex,
      fragmentShader: rippleFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(ringGeometry, mat);
    mesh.visible = false;
    mesh.renderOrder = 2;
    scene.add(mesh);
    return mesh;
  });
  const focusTarget = new THREE.WebGLRenderTarget(1, 1, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });
  focusTarget.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
  const lensUniforms = {
    uBeauty: { value: focusTarget.texture },
    uDepth: { value: focusTarget.depthTexture },
    uTexel: { value: new THREE.Vector2(1, 1) },
    uClip: { value: new THREE.Vector2(0.1, 150) },
    uFocus: { value: 2.5 },
    uStrength: { value: 0 },
  };
  const lensScene = new THREE.Scene(),
    lensMaterial = new THREE.ShaderMaterial({
      uniforms: lensUniforms,
      vertexShader: screenVertex,
      fragmentShader: lensFragment,
      depthTest: false,
      depthWrite: false,
    });
  const lens = new THREE.Mesh(water.geometry, lensMaterial);
  lens.frustumCulled = false;
  lensScene.add(lens);
  renderer.autoClear = false;
  // One screen pass for the water, one instanced draw for the entire school.
  function render(view) {
    time.value = view.time;
    waterUniforms.uLook.value.set(view.yaw, view.pitch);
    fishUniforms.uWeights.value.fromArray(view.weights);
    fishUniforms.uSwim.value = view.swim;
    for (let i = 0; i < rings.length; i++) {
      const pulse = view.pulses[i],
        age = view.time - pulse.birth;
      pulses[i].set(pulse.point.x, pulse.point.y, pulse.point.z, pulse.birth);
      const ring = rings[i];
      ring.visible = age >= 0 && age < 2.75;
      if (ring.visible) {
        ring.position.copy(pulse.point);
        ring.quaternion.copy(view.camera.quaternion);
        ring.scale.setScalar(0.18 + age * 5.6);
        ring.material.uniforms.uAge.value = age;
      }
    }
    const close = view.immersion > 0.025;
    fishUniforms.uImmersion.value = view.immersion;
    renderer.setRenderTarget(close ? focusTarget : null);
    renderer.clear();
    renderer.render(waterScene, skyCamera);
    renderer.render(scene, view.camera);
    if (close) {
      lensUniforms.uFocus.value = Math.max(0.35, view.distance - 0.4);
      lensUniforms.uStrength.value = view.immersion * dpr.value;
      renderer.setRenderTarget(null);
      renderer.render(lensScene, skyCamera);
    }
  }
  return {
    render,
    resize(w, h, ratio) {
      dpr.value = ratio;
      waterUniforms.uAspect.value = w / h;
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      const width = Math.max(1, Math.floor(w * ratio)),
        height = Math.max(1, Math.floor(h * ratio));
      focusTarget.setSize(width, height);
      lensUniforms.uTexel.value.set(1 / width, 1 / height);
    },
    dispose() {
      water.geometry.dispose();
      water.material.dispose();
      focusTarget.dispose();
      lensMaterial.dispose();
      scene.traverse((obj) => {
        obj.geometry?.dispose();
        obj.material?.dispose();
      });
      renderer.dispose();
    },
  };
}

// Shared camera geometry also drives picking, thumbnails, and the Canvas fallback.
export function buildCamera() {
  return new THREE.PerspectiveCamera(36, 1, 0.1, 150);
}
export function positionCamera(view) {
  const { camera, yaw, pitch, distance, aimY } = view,
    cp = Math.cos(pitch);
  camera.position.set(
    Math.sin(yaw) * cp * distance,
    Math.sin(pitch) * distance,
    Math.cos(yaw) * cp * distance,
  );
  camera.position.add(view.focus);
  camera.lookAt(view.focus);
  camera.updateMatrixWorld();
  // An off-axis optical centre reserves space for the caption beneath the animal.
  camera.setViewOffset(
    view.width,
    view.height,
    view.shiftX,
    view.height * (0.5 - aimY) - view.shiftUp,
    view.width,
    view.height,
  );
}
// Fit the projected silhouette at its home angle. Flukes close to the lens
// and a rolled portrait composition both need perspective-aware margins.
export function frameFormation(form, spec, index, view, usableWidth, usableHeight, portrait) {
  const yaw = spec.yaw,
    pitch = spec.pitch + (index === 0 ? portrait * 0.065 : 0);
  const roll = index === 0 ? -0.035 - portrait * 0.89 : index === 1 ? -portrait * 0.12 : 0;
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch),
    cr = Math.cos(roll),
    sr = Math.sin(roll);
  const local = [],
    points = form.position;
  let near = 0;
  for (let i = 0; i < points.length; i += 21) {
    const x = points[i],
      y = points[i + 1],
      z = points[i + 2];
    const right = cy * x - sy * z,
      flat = sy * x + cy * z,
      up = cp * y - sp * flat,
      depth = cp * flat + sp * y;
    local.push(cr * right + sr * up, -sr * right + cr * up, depth);
    near = Math.max(near, depth);
  }
  const focal = (0.5 * view.height) / Math.tan((view.camera.fov * Math.PI) / 360);
  function bounds(distance) {
    let l = Infinity,
      r = -Infinity,
      b = Infinity,
      t = -Infinity;
    for (let i = 0; i < local.length; i += 3) {
      const k = focal / (distance - local[i + 2]),
        x = local[i] * k,
        y = local[i + 1] * k;
      l = Math.min(l, x);
      r = Math.max(r, x);
      b = Math.min(b, y);
      t = Math.max(t, y);
    }
    return { w: r - l, h: t - b, shiftX: (l + r) / 2, shiftUp: (t + b) / 2 };
  }
  let lo = near + 0.5,
    hi = 200;
  for (let i = 0; i < 17; i++) {
    const mid = (lo + hi) * 0.5,
      box = bounds(mid);
    if (box.w > usableWidth || box.h > usableHeight) lo = mid;
    else hi = mid;
  }
  return { distance: hi, roll, ...bounds(hi) };
}
export function pickSchool(uv, view, school) {
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera({ x: uv.x * 2 - 1, y: 1 - uv.y * 2 }, view.camera);
  const ray = raycaster.ray,
    p = new THREE.Vector3();
  const normal = view.camera.getWorldDirection(new THREE.Vector3());
  const plane = new THREE.Plane(normal, 0);
  const result = ray.intersectPlane(plane, new THREE.Vector3()) || new THREE.Vector3();
  // Pick a near-side swimmer under the pointer, including during a transformation.
  let nearest = Infinity;
  const radius = Math.max(0.27, view.distance * 0.026);
  for (let i = 0; i < COUNT; i += 9) {
    const k = i * 3;
    p.set(0, 0, 0);
    for (let j = 0; j < 3; j++) {
      const a = school.forms[j].position,
        w = view.weights[j];
      p.x += a[k] * w;
      p.y += a[k + 1] * w;
      p.z += a[k + 2] * w;
    }
    const d = ray.distanceSqToPoint(p);
    if (d > radius * radius) continue;
    const depth = p.distanceToSquared(ray.origin);
    if (depth < nearest) {
      nearest = depth;
      ray.closestPointToPoint(p, result);
    }
  }
  return result;
}
export { Vector3 } from 'three';
