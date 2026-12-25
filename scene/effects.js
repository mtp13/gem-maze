import * as THREE from "../vendor/three.module.min.js";

const CAPACITY = 320;
const SHARDS = 60;
const AMBIENT_COUNT = 36;
const KIND = { glow: 0, spark: 1, ring: 2 };

const SPRITE_VERTEX = `
  attribute vec3 iPosition;
  attribute vec4 iShape;
  attribute vec4 iColor;
  attribute vec3 iInfo;
  varying vec2 vUv;
  varying vec4 vColor;
  varying vec3 vInfo;
  void main() {
    vUv = uv;
    vColor = iColor;
    vInfo = iInfo;
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec2 p = position.xy * iShape.xy;
    float c = cos(iShape.z);
    float s = sin(iShape.z);
    vec2 rot = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
    vec3 world = iPosition + right * rot.x + up * rot.y;
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }
`;

const SPRITE_FRAGMENT = `
  varying vec2 vUv;
  varying vec4 vColor;
  varying vec3 vInfo;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float kind = vInfo.x;
    vec3 color = vec3(0.0);
    if (kind < 0.5) {
      float g = exp(-r * r * 5.2) * (1.0 - smoothstep(0.6, 1.0, r));
      color = vColor.rgb * g * vColor.a;
    } else if (kind < 1.5) {
      float body = exp(-p.y * p.y * 8.0) * (1.0 - smoothstep(0.15, 1.0, abs(p.y)));
      float taper = smoothstep(-1.0, 0.7, p.x) * (1.0 - smoothstep(0.75, 1.0, p.x));
      color = vColor.rgb * body * taper * vColor.a;
    } else {
      float rt = (r - 0.72) * 8.0;
      float ring = exp(-rt * rt) * (1.0 - smoothstep(0.85, 1.0, r));
      color = vColor.rgb * ring * vColor.a;
    }
    gl_FragColor = vec4(color, 0.0);
  }
`;

const range = (a, b) => a + Math.random() * (b - a);

export function createEffects(scene, post, projectFn) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0],
      3,
    ),
  );
  geometry.setAttribute(
    "uv",
    new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2),
  );
  geometry.setIndex([0, 1, 2, 0, 2, 3]);

  const attr = (name, size) => {
    const buf = new THREE.InstancedBufferAttribute(
      new Float32Array(CAPACITY * size),
      size,
    );
    buf.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, buf);
    return buf;
  };
  const iPosition = attr("iPosition", 3);
  const iShape = attr("iShape", 4);
  const iColor = attr("iColor", 4);
  const iInfo = attr("iInfo", 3);

  const sprites = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      vertexShader: SPRITE_VERTEX,
      fragmentShader: SPRITE_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  sprites.frustumCulled = false;
  sprites.renderOrder = 15;
  scene.add(sprites);

  const shardGeo = new THREE.OctahedronGeometry(0.055, 0);
  const shardMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const shardMesh = new THREE.InstancedMesh(shardGeo, shardMat, SHARDS);
  shardMesh.frustumCulled = false;
  shardMesh.count = 0;
  shardMesh.setColorAt(0, new THREE.Color(1, 1, 1));
  scene.add(shardMesh);

  const flashLights = [0, 1].map(() => {
    const light = new THREE.PointLight(0xffffff, 0, 4.8, 1.8);
    scene.add(light);
    return { light, age: 1, duration: 1, power: 0 };
  });
  let nextLight = 0;

  const ambient = Array.from({ length: AMBIENT_COUNT }, () => ({
    x: range(-0.5, 0.5),
    z: range(-0.5, 0.5),
    y: range(0.2, 1.15),
    speed: range(0.3, 0.7),
    phase: range(0, Math.PI * 2),
    size: range(0.055, 0.11),
  }));
  let ambientColor = [1, 0.86, 0.56];
  let mazeW = 7;
  let mazeH = 6;

  let particles = [];
  let shards = [];
  const mat = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const tmpColor = new THREE.Color();

  function emit(opts) {
    if (particles.length >= CAPACITY - AMBIENT_COUNT) return;
    particles.push({
      kind: KIND.glow,
      vx: 0,
      vy: 0,
      vz: 0,
      gravity: 0,
      drag: 1.5,
      age: 0,
      life: 0.5,
      size: 0.15,
      grow: 0,
      angle: 0,
      color: [1, 1, 1],
      alpha: 1,
      ...opts,
    });
  }

  function flash(wx, wy, wz, rgb, power, duration) {
    const slot = flashLights[nextLight];
    nextLight = (nextLight + 1) % flashLights.length;
    slot.light.position.set(wx, wy, wz);
    slot.light.color.setRGB(...rgb);
    Object.assign(slot, { age: 0, duration, power });
  }

  function toRgbArray(hex) {
    tmpColor.set(hex);
    return [tmpColor.r, tmpColor.g, tmpColor.b];
  }

  return {
    setEnvironment(cols, rows, moteRgb) {
      mazeW = cols;
      mazeH = rows;
      ambientColor = moteRgb;
    },
    collectGem(wx, wz, hexColor, reduced) {
      const rgb = toRgbArray(hexColor);
      const bright = rgb.map((c) => 0.4 + c * 2.8);
      const share = reduced ? 0.35 : 1;
      flash(wx, 0.48, wz, rgb, reduced ? 2.5 : 8.5, 0.42);
      emit({
        x: wx,
        y: 0.36,
        z: wz,
        life: 0.28,
        size: 0.45,
        grow: 1.2,
        color: bright,
      });
      if (!reduced) {
        emit({
          kind: KIND.ring,
          x: wx,
          y: 0.32,
          z: wz,
          life: 0.42,
          size: 0.25,
          grow: 1.7,
          color: bright,
        });
      }
      const sparkCount = Math.round(18 * share);
      for (let i = 0; i < sparkCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = range(1.0, 2.8);
        emit({
          kind: KIND.spark,
          x: wx,
          y: 0.35,
          z: wz,
          vx: Math.cos(a) * sp,
          vy: range(0.8, 2.6),
          vz: Math.sin(a) * sp,
          gravity: 5.5,
          drag: 1.8,
          life: range(0.32, 0.65),
          size: range(0.06, 0.11),
          color: i % 3 === 0 ? [3.2, 3.0, 2.6] : bright,
        });
      }
      const shardCount = Math.round(8 * share);
      for (let i = 0; i < shardCount && shards.length < SHARDS; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = range(0.8, 2.2);
        shards.push({
          x: wx,
          y: 0.35,
          z: wz,
          vx: Math.cos(a) * sp,
          vy: range(1.4, 3.1),
          vz: Math.sin(a) * sp,
          axis: new THREE.Vector3(
            Math.random() - 0.5,
            Math.random() - 0.5,
            Math.random() - 0.5,
          ).normalize(),
          angle: Math.random() * 6,
          spin: range(-10, 10),
          age: 0,
          life: range(0.55, 0.95),
          color: bright,
        });
      }
    },
    unlockExit(wx, wz, reduced) {
      flash(wx, 0.7, wz, [0.35, 1.0, 0.55], reduced ? 4 : 11, 0.75);
      emit({
        x: wx,
        y: 0.38,
        z: wz,
        life: 0.55,
        size: 0.7,
        grow: 2.1,
        color: [0.5, 3.2, 1.4],
      });
      if (!reduced) {
        const pt = projectFn(wx, 0.25, wz);
        if (pt) post.shockwave(pt.x, pt.y, 170, 9, 0.65);
      }
      const n = reduced ? 8 : 26;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = range(0.4, 1.8);
        emit({
          kind: KIND.spark,
          x: wx + Math.cos(a) * 0.22,
          y: 0.12,
          z: wz + Math.sin(a) * 0.22,
          vx: Math.cos(a) * sp * 0.5,
          vy: range(1.8, 3.8),
          vz: Math.sin(a) * sp * 0.5,
          gravity: 1.5,
          drag: 1.2,
          life: range(0.55, 1.05),
          size: range(0.07, 0.12),
          color: i % 2 === 0 ? [0.4, 3.6, 1.5] : [3.2, 2.8, 0.9],
        });
      }
    },
    bump(wx, wz, reduced) {
      flash(wx, 0.55, wz, [1.0, 0.28, 0.18], reduced ? 2 : 9, 0.45);
      if (!reduced) {
        const pt = projectFn(wx, 0.35, wz);
        if (pt) post.shockwave(pt.x, pt.y, 110, 7, 0.45);
      }
      const n = reduced ? 5 : 16;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = range(1.1, 2.8);
        emit({
          kind: KIND.spark,
          x: wx,
          y: 0.38,
          z: wz,
          vx: Math.cos(a) * sp,
          vy: range(0.8, 2.2),
          vz: Math.sin(a) * sp,
          gravity: 5,
          drag: 2,
          life: range(0.28, 0.52),
          size: range(0.06, 0.11),
          color: i % 2 === 0 ? [4.2, 1.0, 0.45] : [3.6, 2.6, 0.7],
        });
      }
    },
    celebrate(wx, wz, reduced) {
      const palette = [
        [3.6, 1.2, 2.4],
        [1.1, 2.4, 3.8],
        [0.8, 3.4, 1.7],
        [3.8, 3.1, 0.8],
      ];
      flash(wx, 0.8, wz, [1, 0.9, 0.55], reduced ? 3 : 10, 0.8);
      const n = reduced ? 10 : 34;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = range(0.8, 2.6);
        emit({
          kind: KIND.spark,
          x: wx,
          y: 0.25,
          z: wz,
          vx: Math.cos(a) * sp,
          vy: range(2.4, 4.4),
          vz: Math.sin(a) * sp,
          gravity: 4.5,
          drag: 1.0,
          life: range(0.65, 1.2),
          size: range(0.08, 0.13),
          color: palette[i % palette.length],
        });
      }
    },
    update(dt, time, reduced) {
      let count = 0;
      const next = [];
      for (const p of particles) {
        p.age += dt / p.life;
        if (p.age >= 1) continue;
        next.push(p);
        const slow = Math.exp(-p.drag * dt);
        p.vx *= slow;
        p.vz *= slow;
        p.vy -= p.gravity * dt;
        p.x += p.vx * dt;
        p.y = Math.max(0.03, p.y + p.vy * dt);
        p.z += p.vz * dt;
        p.size += p.grow * dt * (1 - p.age);
        const fade = (1 - p.age) ** 1.5;
        const isSpark = p.kind === KIND.spark;
        const speed = Math.hypot(p.vx, p.vz);
        iPosition.setXYZ(count, p.x, p.y, p.z);
        iShape.setXYZW(
          count,
          isSpark ? p.size * 2.1 + speed * 0.08 : p.size,
          p.size,
          isSpark ? Math.atan2(p.vy, p.vx + 0.001) : p.angle,
          0,
        );
        iColor.setXYZW(count, ...p.color, p.alpha * fade);
        iInfo.setXYZ(count, p.kind, p.age, 0);
        count += 1;
      }
      particles = next;

      if (!reduced) {
        for (const m of ambient) {
          const ax = m.x * mazeW + Math.sin(time * m.speed + m.phase) * 0.45;
          const az =
            m.z * mazeH + Math.cos(time * m.speed * 0.8 + m.phase) * 0.45;
          const ay = m.y + Math.sin(time * 0.9 + m.phase) * 0.14;
          const glow =
            0.25 + 0.35 * (0.5 + 0.5 * Math.sin(time * 2.4 + m.phase * 2));
          if (count < CAPACITY) {
            iPosition.setXYZ(count, ax, ay, az);
            iShape.setXYZW(count, m.size, m.size, 0, 0);
            iColor.setXYZW(
              count,
              ambientColor[0] * 1.6,
              ambientColor[1] * 1.6,
              ambientColor[2] * 1.6,
              glow,
            );
            iInfo.setXYZ(count, KIND.glow, 0, 0);
            count += 1;
          }
        }
      }

      geometry.instanceCount = count;
      for (const b of [iPosition, iShape, iColor, iInfo]) b.needsUpdate = true;

      shards = shards.filter((s) => (s.age += dt / s.life) < 1);
      shards.forEach((s, i) => {
        s.vy -= 7.2 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        if (s.y < 0.04) {
          s.y = 0.04;
          s.vy = Math.abs(s.vy) * 0.42;
        }
        s.angle += s.spin * dt;
        const shrink = Math.min(1, (1 - s.age) * 3);
        mat.compose(
          pos.set(s.x, s.y, s.z),
          quat.setFromAxisAngle(s.axis, s.angle),
          scl.setScalar(shrink),
        );
        shardMesh.setMatrixAt(i, mat);
        shardMesh.setColorAt(i, tmpColor.setRGB(...s.color));
      });
      shardMesh.count = shards.length;
      shardMesh.instanceMatrix.needsUpdate = true;
      if (shardMesh.instanceColor) shardMesh.instanceColor.needsUpdate = true;

      for (const slot of flashLights) {
        slot.age = Math.min(1, slot.age + dt / slot.duration);
        slot.light.intensity = slot.power * (1 - slot.age) ** 2;
      }
    },
  };
}
