import * as THREE from "../vendor/three.module.min.js";

const DIR_YAW = {
  down: 0,
  right: Math.PI / 2,
  up: Math.PI,
  left: -Math.PI / 2,
};

function shortestAngleDiff(from, to) {
  let d = to - from;
  d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
  return d;
}

function canvasTexture(width, height, draw, color = true) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d"), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function makeGlowSpriteTexture() {
  return canvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.25, "rgba(255,255,255,0.65)");
    g.addColorStop(0.6, "rgba(255,255,255,0.16)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

function makeGlintTexture() {
  return canvasTexture(128, 128, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, w * 0.25);
    core.addColorStop(0, "rgba(255,255,255,1)");
    core.addColorStop(0.4, "rgba(255,255,255,0.5)");
    core.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = core;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    for (const angle of [0, Math.PI / 2]) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, -w * 0.48);
      ctx.quadraticCurveTo(w * 0.04, -w * 0.04, w * 0.08, 0);
      ctx.quadraticCurveTo(w * 0.04, w * 0.04, 0, w * 0.48);
      ctx.quadraticCurveTo(-w * 0.04, w * 0.04, -w * 0.08, 0);
      ctx.quadraticCurveTo(-w * 0.04, -w * 0.04, 0, -w * 0.48);
      ctx.fill();
      ctx.restore();
    }
  });
}

function makeElytraTexture() {
  return canvasTexture(256, 256, (ctx, w, h) => {
    const g = ctx.createRadialGradient(
      w * 0.5,
      h * 0.42,
      w * 0.08,
      w * 0.5,
      h * 0.5,
      w * 0.6,
    );
    g.addColorStop(0, "#ff3b3b");
    g.addColorStop(0.55, "#d61e26");
    g.addColorStop(1, "#6e0a14");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#161116";
    ctx.fillRect(w * 0.482, 0, w * 0.036, h);

    ctx.strokeStyle = "rgba(255, 190, 180, 0.25)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * 0.47, 0);
    ctx.lineTo(w * 0.47, h);
    ctx.stroke();

    const spots = [
      [0.29, 0.34, 0.075],
      [0.71, 0.34, 0.075],
      [0.23, 0.58, 0.068],
      [0.77, 0.58, 0.068],
      [0.37, 0.72, 0.056],
      [0.63, 0.72, 0.056],
    ];
    for (const [sx, sy, sr] of spots) {
      ctx.fillStyle = "#141016";
      ctx.beginPath();
      ctx.ellipse(sx * w, sy * h, sr * w, sr * h * 1.12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 130, 120, 0.22)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  });
}

function makeFabricTexture() {
  return canvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = "#f2b838";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
    ctx.fillStyle = "rgba(120,70,10,0.08)";
    for (let x = 0; x < w; x += 4) ctx.fillRect(x, 0, 1, h);
  });
}

export function createExplorer(scene) {
  const root = new THREE.Group();
  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  const tunicTex = makeFabricTexture();
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf7cfa6,
    roughness: 0.62,
    metalness: 0.02,
  });
  const tunicMat = new THREE.MeshStandardMaterial({
    map: tunicTex,
    roughness: 0.72,
    metalness: 0.04,
  });
  const scarfMat = new THREE.MeshStandardMaterial({
    color: 0xe2453c,
    roughness: 0.65,
    metalness: 0.02,
  });
  const hatMat = new THREE.MeshStandardMaterial({
    color: 0x8f5f36,
    roughness: 0.78,
    metalness: 0.03,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x5d3921,
    roughness: 0.56,
    metalness: 0.1,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x3b2416,
    roughness: 0.52,
    metalness: 0.12,
  });
  const rollMat = new THREE.MeshStandardMaterial({
    color: 0x3b9d96,
    roughness: 0.74,
    metalness: 0.04,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe5b249,
    roughness: 0.25,
    metalness: 0.9,
    envMapIntensity: 1.6,
  });
  const eyeMat = new THREE.MeshPhysicalMaterial({
    color: 0x161224,
    roughness: 0.06,
    clearcoat: 1,
    envMapIntensity: 2.2,
  });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const cheekMat = new THREE.MeshBasicMaterial({
    color: 0xf5928a,
    transparent: true,
    opacity: 0.55,
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(4.8, 2.5, 0.72),
  });
  const lampLensMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(3.2, 2.4, 1.0),
  });

  const cast = (mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  const torso = cast(
    new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.14, 8, 16), tunicMat),
  );
  torso.position.set(0, 0.25, 0);
  bodyTilt.add(torso);

  const belt = cast(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.152, 0.152, 0.042, 16),
      leatherMat,
    ),
  );
  belt.position.set(0, 0.19, 0);
  bodyTilt.add(belt);

  const buckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.052, 0.03),
    brassMat,
  );
  buckle.position.set(0, 0.19, 0.148);
  bodyTilt.add(buckle);

  const strap = new THREE.Mesh(
    new THREE.TorusGeometry(0.148, 0.018, 6, 18),
    leatherMat,
  );
  strap.position.set(0, 0.27, 0);
  strap.rotation.set(0.3, 0.2, 0.65);
  bodyTilt.add(strap);

  const scarf = cast(
    new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.036, 8, 18), scarfMat),
  );
  scarf.rotation.x = Math.PI / 2;
  scarf.position.set(0, 0.365, 0.005);
  bodyTilt.add(scarf);

  const scarfTail = cast(
    new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.025), scarfMat),
  );
  scarfTail.position.set(-0.075, 0.31, 0.125);
  scarfTail.rotation.set(-0.35, 0.2, 0.25);
  bodyTilt.add(scarfTail);

  const packGroup = new THREE.Group();
  packGroup.position.set(0, 0.27, -0.175);
  const packBody = cast(
    new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.11), leatherMat),
  );
  packGroup.add(packBody);
  const packFlap = cast(
    new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.06, 0.12), hatMat),
  );
  packFlap.position.set(0, 0.09, 0);
  packGroup.add(packFlap);
  const bedroll = cast(
    new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.25, 12), rollMat),
  );
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 0.15, -0.01);
  packGroup.add(bedroll);
  bodyTilt.add(packGroup);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.48, 0.01);
  headPivot.rotation.x = -0.22;
  const head = cast(
    new THREE.Mesh(new THREE.SphereGeometry(0.155, 22, 18), skinMat),
  );
  headPivot.add(head);

  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), eyeMat);
    eye.position.set(s * 0.056, 0.015, 0.14);
    eye.scale.set(0.95, 1.12, 0.6);
    headPivot.add(eye);
    const glint = new THREE.Mesh(
      new THREE.SphereGeometry(0.01, 8, 8),
      catchlightMat,
    );
    glint.position.set(s * 0.047, 0.028, 0.156);
    headPivot.add(glint);
    const cheek = new THREE.Mesh(
      new THREE.SphereGeometry(0.026, 10, 8),
      cheekMat,
    );
    cheek.scale.set(1.2, 0.7, 0.4);
    cheek.position.set(s * 0.092, -0.022, 0.12);
    headPivot.add(cheek);
  }

  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.042, 0.009, 6, 14, Math.PI),
    bootMat,
  );
  smile.position.set(0, -0.026, 0.138);
  smile.rotation.z = Math.PI;
  headPivot.add(smile);

  const ouchMouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.024, 0.008, 6, 14),
    bootMat,
  );
  ouchMouth.position.set(0, -0.042, 0.142);
  ouchMouth.visible = false;
  headPivot.add(ouchMouth);

  const hatGroup = new THREE.Group();
  hatGroup.position.set(0, 0.072, -0.025);
  hatGroup.rotation.x = -0.26;
  const hatProfile = [
    new THREE.Vector2(0.001, 0.165),
    new THREE.Vector2(0.092, 0.158),
    new THREE.Vector2(0.142, 0.112),
    new THREE.Vector2(0.158, 0.025),
    new THREE.Vector2(0.222, 0.014),
    new THREE.Vector2(0.23, 0.0),
    new THREE.Vector2(0.214, -0.01),
    new THREE.Vector2(0.142, 0.004),
  ];
  const hatMesh = cast(
    new THREE.Mesh(new THREE.LatheGeometry(hatProfile, 24), hatMat),
  );
  hatGroup.add(hatMesh);
  const hatBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.162, 0.166, 0.032, 24),
    leatherMat,
  );
  hatBand.position.y = 0.038;
  hatGroup.add(hatBand);
  const headlampRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.038, 0.03, 14),
    brassMat,
  );
  headlampRing.rotation.x = Math.PI / 2;
  headlampRing.position.set(0, 0.056, 0.168);
  hatGroup.add(headlampRing);
  const headlampLens = new THREE.Mesh(
    new THREE.CircleGeometry(0.027, 14),
    lampLensMat,
  );
  headlampLens.position.set(0, 0.056, 0.184);
  hatGroup.add(headlampLens);
  headPivot.add(hatGroup);
  bodyTilt.add(headPivot);

  const bootGeo = new THREE.CapsuleGeometry(0.058, 0.048, 6, 12);
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.075, 0.12, 0);
  const leftBoot = cast(new THREE.Mesh(bootGeo, bootMat));
  leftBoot.rotation.x = Math.PI / 2;
  leftBoot.position.set(0, -0.05, 0.02);
  leftLeg.add(leftBoot);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.075, 0.12, 0);
  const rightBoot = cast(new THREE.Mesh(bootGeo, bootMat));
  rightBoot.rotation.x = Math.PI / 2;
  rightBoot.position.set(0, -0.05, 0.02);
  rightLeg.add(rightBoot);
  bodyTilt.add(leftLeg, rightLeg);

  const armGeo = new THREE.CapsuleGeometry(0.04, 0.1, 6, 10);
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.17, 0.32, 0);
  const leftArmMesh = cast(new THREE.Mesh(armGeo, tunicMat));
  leftArmMesh.position.y = -0.06;
  const leftHand = new THREE.Mesh(
    new THREE.SphereGeometry(0.042, 10, 8),
    skinMat,
  );
  leftHand.position.y = -0.125;
  leftArm.add(leftArmMesh, leftHand);
  bodyTilt.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.18, 0.32, 0.03);
  const rightArmMesh = cast(new THREE.Mesh(armGeo, tunicMat));
  rightArmMesh.rotation.x = -0.75;
  rightArmMesh.position.set(0, -0.045, 0.055);
  const rightHand = new THREE.Mesh(
    new THREE.SphereGeometry(0.042, 10, 8),
    skinMat,
  );
  rightHand.position.set(0, -0.07, 0.115);
  rightArm.add(rightArmMesh, rightHand);

  const lantern = new THREE.Group();
  lantern.position.set(0.02, -0.12, 0.14);
  const lanternBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.065, 0.028, 12),
    brassMat,
  );
  lanternBase.position.y = -0.055;
  const lanternCap = new THREE.Mesh(
    new THREE.ConeGeometry(0.072, 0.05, 12),
    brassMat,
  );
  lanternCap.position.y = 0.06;
  const lanternGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.046, 0.046, 0.095, 10),
    flameMat,
  );
  lantern.add(lanternBase, lanternCap, lanternGlass);
  const lanternHandle = new THREE.Mesh(
    new THREE.TorusGeometry(0.042, 0.008, 6, 12, Math.PI),
    brassMat,
  );
  lanternHandle.position.y = 0.07;
  lantern.add(lanternHandle);
  rightArm.add(lantern);
  bodyTilt.add(rightArm);

  const haloTex = makeGlowSpriteTexture();
  const haloMat = new THREE.SpriteMaterial({
    map: haloTex,
    color: new THREE.Color(2.4, 1.35, 0.45),
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const lanternHalo = new THREE.Sprite(haloMat);
  lanternHalo.position.set(0, 0.34, 0.18);
  lanternHalo.scale.set(0.75, 0.75, 1);
  root.add(lanternHalo);

  const chevronGroup = new THREE.Group();
  const chevronShape = new THREE.Shape();
  chevronShape.moveTo(-0.12, -0.1);
  chevronShape.lineTo(0.02, 0);
  chevronShape.lineTo(-0.12, 0.1);
  chevronShape.lineTo(-0.07, 0.1);
  chevronShape.lineTo(0.08, 0);
  chevronShape.lineTo(-0.07, -0.1);
  chevronShape.closePath();
  const chevronGeo = new THREE.ExtrudeGeometry(chevronShape, {
    depth: 0.035,
    bevelEnabled: false,
  });
  chevronGeo.rotateX(-Math.PI / 2);
  chevronGeo.rotateY(-Math.PI / 2);
  const chevronMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.6, 2.0, 0.65),
  });
  const chevronMesh = new THREE.Mesh(chevronGeo, chevronMat);
  chevronMesh.position.set(0, 0.07, 0.56);
  chevronGroup.add(chevronMesh);
  chevronGroup.visible = false;
  scene.add(chevronGroup);

  scene.add(root);

  let yaw = DIR_YAW.right;
  let walkPhase = 0;

  return {
    group: root,
    getLanternWorld(out) {
      lantern.getWorldPosition(out);
      return out;
    },
    update(player, cols, rows, ouch, fog, time, dt, reduced) {
      const wx = player.fx + 0.5 - cols / 2;
      const wz = player.fy + 0.5 - rows / 2;
      root.position.set(wx, 0, wz);

      const targetYaw = DIR_YAW[player.face] ?? 0;
      const diff = shortestAngleDiff(yaw, targetYaw);
      yaw += dt > 0 ? diff * (1 - Math.exp(-dt * 18)) : diff;
      root.rotation.y = yaw;

      const moving = Boolean(player.dir);
      if (moving && !reduced) walkPhase += dt * 16;
      const swing = moving && !reduced ? Math.sin(walkPhase) : 0;
      const bounce =
        moving && !reduced ? Math.abs(Math.sin(walkPhase)) * 0.045 : 0;
      const idleBob = !moving && !reduced ? Math.sin(time * 3.2) * 0.015 : 0;

      bodyTilt.position.y = bounce + idleBob;
      bodyTilt.rotation.x = moving ? 0.14 : 0;
      bodyTilt.rotation.z = moving
        ? Math.max(-0.18, Math.min(0.18, -diff * 0.35))
        : 0;

      leftLeg.rotation.x = swing * 0.65;
      rightLeg.rotation.x = -swing * 0.65;
      leftArm.rotation.x = -swing * 0.5;
      rightArm.rotation.x = swing * 0.15;

      smile.visible = ouch <= 0;
      ouchMouth.visible = ouch > 0;
      const blink = player.inv > 0 && Math.floor(time * 12) % 2 === 0;
      bodyTilt.visible = !blink;

      const flicker = reduced
        ? 1
        : 0.92 + 0.08 * Math.sin(time * 7.3) * Math.sin(time * 3.9 + 0.7);
      const onFog = fog > 0;
      flameMat.color.setRGB(
        (onFog ? 5.2 : 3.4) * flicker,
        (onFog ? 2.7 : 1.8) * flicker,
        (onFog ? 0.72 : 0.55) * flicker,
      );
      haloMat.opacity = onFog ? 0.42 * flicker : 0.2;
      lanternHalo.scale.setScalar((onFog ? 0.78 : 0.46) * flicker);
      lanternHalo.position.set(0.18, 0.28, 0.19);
      root.scale.setScalar(1.08);

      if (player.nextDir && player.nextDir !== player.dir) {
        chevronGroup.visible = true;
        chevronGroup.position.set(wx, 0, wz);
        chevronGroup.rotation.y = DIR_YAW[player.nextDir] ?? 0;
        const pulse = reduced ? 1 : 0.94 + Math.sin(time * 10) * 0.1;
        chevronMesh.scale.setScalar(pulse);
      } else {
        chevronGroup.visible = false;
      }
    },
    rebake() {
      tunicTex.needsUpdate = true;
      haloTex.needsUpdate = true;
    },
  };
}

function buildBrilliantGem() {
  const rCrown = 0.15;
  const rGirdle = 0.23;
  const yTable = 0.2;
  const yGirdle = 0.04;
  const yCulet = -0.22;
  const sides = 8;
  const positions = [];
  const tri = (a, b, c) => positions.push(...a, ...b, ...c);
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2;
    const a1 = ((i + 1) / sides) * Math.PI * 2;
    const t0 = [Math.cos(a0) * rCrown, yTable, Math.sin(a0) * rCrown];
    const t1 = [Math.cos(a1) * rCrown, yTable, Math.sin(a1) * rCrown];
    const g0 = [Math.cos(a0) * rGirdle, yGirdle, Math.sin(a0) * rGirdle];
    const g1 = [Math.cos(a1) * rGirdle, yGirdle, Math.sin(a1) * rGirdle];
    tri([0, yTable, 0], t1, t0);
    tri(t0, t1, g1);
    tri(t0, g1, g0);
    tri(g0, g1, [0, yCulet, 0]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildEmeraldCutGem() {
  const geo = new THREE.OctahedronGeometry(0.24, 0);
  geo.scale(0.82, 1.18, 0.82);
  const nonIdx = geo.toNonIndexed();
  nonIdx.computeVertexNormals();
  return nonIdx;
}

function buildCrystalGem() {
  const sides = 6;
  const positions = [];
  const tri = (a, b, c) => positions.push(...a, ...b, ...c);
  const r = 0.19;
  const yTop = 0.27;
  const yMid = 0.08;
  const yBot = -0.08;
  const yTip = -0.27;
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2;
    const a1 = ((i + 1) / sides) * Math.PI * 2;
    const u0 = [Math.cos(a0) * r, yMid, Math.sin(a0) * r];
    const u1 = [Math.cos(a1) * r, yMid, Math.sin(a1) * r];
    const d0 = [Math.cos(a0) * r * 0.9, yBot, Math.sin(a0) * r * 0.9];
    const d1 = [Math.cos(a1) * r * 0.9, yBot, Math.sin(a1) * r * 0.9];
    tri([0, yTop, 0], u1, u0);
    tri(u0, u1, d1);
    tri(u0, d1, d0);
    tri(d0, d1, [0, yTip, 0]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

const GEM_VERTEX = `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const GEM_FRAGMENT = `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  uniform vec3 uColor;
  uniform vec3 uSunDir;
  uniform float uTime;
  uniform vec2 uPlayerXZ;
  uniform float uFogRadius;

  vec3 studioBounce(vec3 d) {
    vec3 sky = mix(vec3(0.08, 0.1, 0.18), vec3(0.9, 0.95, 1.0), smoothstep(-0.3, 0.9, d.y));
    float key = pow(max(dot(d, uSunDir), 0.0), 14.0) * 3.8;
    float fill = pow(max(dot(d, normalize(vec3(0.7, 0.5, -0.5))), 0.0), 8.0) * 1.6;
    float rim = pow(max(dot(d, normalize(vec3(-0.3, 0.25, 0.9))), 0.0), 12.0) * 1.4;
    return sky * 0.55 + vec3(1.0, 0.96, 0.88) * key + vec3(0.6, 0.82, 1.0) * fill + vec3(1.0, 0.9, 1.0) * rim;
  }

  void main() {
    vec3 n = normalize(vWorldNormal);
    vec3 v = normalize(cameraPosition - vWorldPos);
    float ndv = clamp(dot(n, v), 0.0, 1.0);
    float fresnel = 0.06 + 0.94 * pow(max(1.0 - ndv, 0.0), 3.2);

    vec3 refl = studioBounce(reflect(-v, n));

    vec3 refrR = refract(-v, n, 1.0 / 1.56);
    vec3 refrG = refract(-v, n, 1.0 / 1.64);
    vec3 refrB = refract(-v, n, 1.0 / 1.73);
    float facetsR = 0.5 + 0.5 * sin(atan(refrR.z, refrR.x) * 8.0 + refrR.y * 9.0 + uTime * 0.9);
    float facetsG = 0.5 + 0.5 * sin(atan(refrG.z, refrG.x) * 8.0 + refrG.y * 9.0 + uTime * 0.9);
    float facetsB = 0.5 + 0.5 * sin(atan(refrB.z, refrB.x) * 8.0 + refrB.y * 9.0 + uTime * 0.9);
    vec3 dispersion = vec3(facetsR, facetsG, facetsB);
    vec3 deepJewel = uColor * uColor * 0.72;
    vec3 innerFire = mix(deepJewel, uColor * 1.45 + dispersion * 0.32, dispersion * 0.75 + 0.12);

    float backR = studioBounce(reflect(refrR, -n)).r;
    float backG = studioBounce(reflect(refrG, -n)).g;
    float backB = studioBounce(reflect(refrB, -n)).b;
    innerFire += vec3(backR, backG, backB) * uColor * 0.52;

    float coreFacet = pow(max(dot(n, normalize(vec3(-0.25, 0.9, 0.35))), 0.0), 1.6);
    vec3 body = mix(deepJewel * 0.7, innerFire, 0.78) + uColor * coreFacet * 0.32;

    vec3 h = normalize(uSunDir + v);
    float spec = pow(max(dot(n, h), 0.0), 110.0) * 3.8;
    float twinkle = 0.7 + 0.3 * sin(uTime * 5.2 + vWorldPos.x * 7.0 + vWorldPos.z * 5.0);
    vec3 h2 = normalize(normalize(vec3(0.55, 0.75, 0.35)) + v);
    float spec2 = pow(max(dot(n, h2), 0.0), 86.0) * 2.5 * twinkle;

    vec3 color = mix(body, refl * 0.65 + uColor * 0.55, fresnel * 0.55);
    color += vec3(1.0, 0.98, 0.95) * (spec + spec2);
    color += uColor * fresnel * 0.45;

    float fogOn = step(0.01, uFogRadius);
    float d = length(vWorldPos.xz - uPlayerXZ);
    float vis = mix(1.0, 1.0 - smoothstep(max(uFogRadius - 1.1, 0.0), uFogRadius + 0.35, d), fogOn);
    gl_FragColor = vec4(color * vis, 1.0);
  }
`;

export function createGems(scene, sunDir) {
  const geometries = [
    buildBrilliantGem(),
    buildEmeraldCutGem(),
    buildCrystalGem(),
  ];
  const poolTex = makeGlowSpriteTexture();
  const glintTex = makeGlintTexture();
  const poolGeo = new THREE.PlaneGeometry(0.68, 0.68);
  poolGeo.rotateX(-Math.PI / 2);

  const items = [];

  function makeSlot(i) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: GEM_VERTEX,
      fragmentShader: GEM_FRAGMENT,
      uniforms: {
        uColor: { value: new THREE.Color(0xffffff) },
        uSunDir: { value: sunDir.clone() },
        uTime: { value: 0 },
        uPlayerXZ: { value: new THREE.Vector2() },
        uFogRadius: { value: 0 },
      },
    });
    const mesh = new THREE.Mesh(geometries[i % geometries.length], mat);
    mesh.castShadow = true;
    const poolMat = new THREE.MeshBasicMaterial({
      map: poolTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pool = new THREE.Mesh(poolGeo, poolMat);
    pool.position.y = 0.016;
    const glintMat = new THREE.SpriteMaterial({
      map: glintTex,
      color: new THREE.Color(3.2, 3.2, 3.4),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const glint = new THREE.Sprite(glintMat);
    glint.scale.setScalar(0.28);

    const group = new THREE.Group();
    group.add(mesh, pool, glint);
    group.visible = false;
    scene.add(group);
    return { group, mesh, mat, poolMat, glint, glintMat, seed: i * 1.73 };
  }

  for (let i = 0; i < 14; i++) items.push(makeSlot(i));

  return {
    update(gems, cols, rows, playerWx, playerWz, fog, time, reduced) {
      for (let i = 0; i < items.length; i++) {
        const slot = items[i];
        const g = gems[i];
        if (!g) {
          slot.group.visible = false;
          continue;
        }
        const wx = g.x + 0.5 - cols / 2;
        const wz = g.y + 0.5 - rows / 2;
        const d = Math.hypot(wx - playerWx, wz - playerWz);
        const vis =
          fog > 0
            ? 1 -
              THREE.MathUtils.smoothstep(d, Math.max(fog - 1.1, 0), fog + 0.35)
            : 1;
        slot.group.visible = vis > 0.03;
        if (!slot.group.visible) continue;

        slot.group.position.set(wx, 0, wz);
        const bob = reduced ? 0 : Math.sin(time * 3.1 + slot.seed) * 0.045;
        slot.mesh.position.y = 0.34 + bob;
        slot.mesh.rotation.y = reduced ? slot.seed : time * 1.45 + slot.seed;
        slot.mesh.rotation.z = reduced
          ? 0.14
          : Math.sin(time * 1.7 + slot.seed) * 0.14;
        slot.mesh.scale.setScalar(1.04);

        slot.mat.uniforms.uColor.value.set(g.color);
        slot.mat.uniforms.uTime.value = reduced ? 0 : time;
        slot.mat.uniforms.uPlayerXZ.value.set(playerWx, playerWz);
        slot.mat.uniforms.uFogRadius.value = fog;

        slot.poolMat.color.set(g.color);
        slot.poolMat.opacity =
          (0.34 + 0.14 * (reduced ? 0.5 : Math.sin(time * 3.1 + slot.seed))) *
          vis;

        const flash = reduced
          ? 0.25
          : Math.pow(Math.max(Math.sin(time * 3.4 + slot.seed * 3.1), 0), 16);
        slot.glint.position.set(0.09, 0.45 + bob, 0.12);
        slot.glint.scale.setScalar(0.16 + flash * 0.32);
        slot.glintMat.opacity = flash * 0.95 * vis;
      }
    },
    rebake() {
      poolTex.needsUpdate = true;
      glintTex.needsUpdate = true;
    },
  };
}

export function createBeetles(scene) {
  const elytraTex = makeElytraTexture();
  const shellMat = new THREE.MeshPhysicalMaterial({
    map: elytraTex,
    roughness: 0.14,
    metalness: 0.22,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.9,
  });
  const carapaceMat = new THREE.MeshPhysicalMaterial({
    color: 0x1b171f,
    roughness: 0.2,
    metalness: 0.65,
    clearcoat: 0.9,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.7,
  });
  const legMat = new THREE.MeshStandardMaterial({
    color: 0x3b1519,
    roughness: 0.35,
    metalness: 0.55,
  });
  const eyeMat = new THREE.MeshPhysicalMaterial({
    color: 0xffb824,
    emissive: 0x6b3a00,
    emissiveIntensity: 0.45,
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1,
    envMapIntensity: 2.2,
  });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x120d14 });

  const shellGeo = new THREE.SphereGeometry(
    0.19,
    22,
    16,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.55,
  );
  shellGeo.scale(0.95, 0.85, 1.18);
  const headGeo = new THREE.SphereGeometry(0.11, 16, 12);
  headGeo.scale(1.0, 0.72, 0.9);
  const upperLegGeo = new THREE.CapsuleGeometry(0.015, 0.1, 4, 8);
  const lowerLegGeo = new THREE.CapsuleGeometry(0.011, 0.11, 4, 8);
  const antennaGeo = new THREE.CapsuleGeometry(0.008, 0.09, 4, 6);

  function makeBeetle() {
    const root = new THREE.Group();
    const rig = new THREE.Group();
    root.add(rig);

    const belly = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.14, 0.06, 16),
      carapaceMat,
    );
    belly.scale.set(0.96, 1, 1.18);
    belly.position.set(0, 0.085, 0);
    rig.add(belly);

    const shell = new THREE.Mesh(shellGeo, shellMat);
    shell.castShadow = true;
    shell.receiveShadow = true;
    shell.position.set(0, 0.09, -0.02);
    rig.add(shell);

    const pronotum = new THREE.Mesh(headGeo, carapaceMat);
    pronotum.castShadow = true;
    pronotum.position.set(0, 0.115, 0.19);
    rig.add(pronotum);

    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.028, 10, 8),
        eyeMat,
      );
      eye.position.set(s * 0.062, 0.14, 0.255);
      rig.add(eye);
      const pupil = new THREE.Mesh(
        new THREE.SphereGeometry(0.012, 8, 6),
        pupilMat,
      );
      pupil.position.set(s * 0.064, 0.142, 0.278);
      rig.add(pupil);
      const ant = new THREE.Mesh(antennaGeo, carapaceMat);
      ant.position.set(s * 0.055, 0.14, 0.31);
      ant.rotation.set(1.15, 0, s * -0.45);
      rig.add(ant);
    }

    const legs = [];
    for (const side of [-1, 1]) {
      for (const row of [-1, 0, 1]) {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.14, 0.1, row * 0.11);
        const upper = new THREE.Mesh(upperLegGeo, legMat);
        upper.rotation.z = side * -1.05;
        upper.position.set(side * 0.058, 0.02, 0);
        const lower = new THREE.Mesh(lowerLegGeo, legMat);
        lower.rotation.z = side * -0.3;
        lower.position.set(side * 0.115, -0.035, 0);
        pivot.add(upper, lower);
        rig.add(pivot);
        legs.push({
          pivot,
          side,
          row,
          phase: (side > 0 ? 0 : Math.PI) + row * 1.15,
        });
      }
    }

    root.visible = false;
    scene.add(root);
    return { root, rig, legs, yaw: 0 };
  }

  const pool = Array.from({ length: 8 }, makeBeetle);

  return {
    update(beetles, cols, rows, playerWx, playerWz, fog, time, dt, reduced) {
      for (let i = 0; i < pool.length; i++) {
        const slot = pool[i];
        const b = beetles[i];
        if (!b) {
          slot.root.visible = false;
          continue;
        }
        const wx = b.fx + 0.5 - cols / 2;
        const wz = b.fy + 0.5 - rows / 2;
        const d = Math.hypot(wx - playerWx, wz - playerWz);
        slot.root.visible = fog <= 0 || d <= fog + 0.4;
        if (!slot.root.visible) continue;

        slot.root.position.set(wx, 0, wz);
        const targetYaw = DIR_YAW[b.dir] ?? 0;
        const diff = shortestAngleDiff(slot.yaw, targetYaw);
        slot.yaw += dt > 0 ? diff * (1 - Math.exp(-dt * 12)) : diff;
        slot.root.rotation.y = slot.yaw;

        const w = reduced ? 0 : time * 18;
        slot.rig.rotation.z = reduced ? 0 : Math.sin(w * 0.5) * 0.055;
        for (const leg of slot.legs) {
          const swing = reduced ? 0 : Math.sin(w + leg.phase);
          leg.pivot.rotation.y = swing * 0.34;
          leg.pivot.rotation.z =
            leg.side * Math.max(0, Math.cos(w + leg.phase)) * 0.22;
        }
      }
    },
    rebake() {
      elytraTex.needsUpdate = true;
    },
  };
}

const PORTAL_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const PORTAL_FRAGMENT = `
  varying vec2 vUv;
  uniform float uTime;
  uniform float uOpen;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float a = atan(p.y, p.x);
    float spiral = sin(a * 3.0 - r * 11.0 - uTime * 3.6) * 0.5 + 0.5;
    float spiral2 = sin(a * 5.0 + r * 8.0 - uTime * 2.2) * 0.5 + 0.5;
    float rt = (r - 0.8) * 7.5;
    float ring = exp(-rt * rt);
    float core = exp(-r * r * 5.2);
    float edge = 1.0 - smoothstep(0.84, 1.0, r);

    vec3 openCol = mix(vec3(0.02, 0.18, 0.14), vec3(0.08, 0.92, 0.52), spiral * 0.72 + spiral2 * 0.28);
    openCol = mix(openCol, vec3(1.5, 1.4, 0.45), core * 0.85);
    openCol += vec3(0.2, 1.85, 0.85) * ring * 0.9;

    vec3 lockCol = mix(vec3(0.08, 0.07, 0.1), vec3(0.22, 0.18, 0.16), smoothstep(0.0, 0.75, r));
    lockCol += vec3(0.85, 0.58, 0.2) * ring * 0.45;

    vec3 col = mix(lockCol, openCol, uOpen);
    float alpha = mix(0.92, 0.96, uOpen) * edge;
    gl_FragColor = vec4(col, alpha);
  }
`;

const BEAM_VERTEX = `
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vUv = uv;
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-view.xyz);
    gl_Position = projectionMatrix * view;
  }
`;

const BEAM_FRAGMENT = `
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vV;
  uniform float uTime;
  void main() {
    float vertical = smoothstep(0.0, 0.18, vUv.y) * (1.0 - smoothstep(0.25, 1.0, vUv.y));
    float side = pow(max(abs(dot(normalize(vN), normalize(vV))), 0.0), 1.8);
    float shimmer = 0.75 + 0.25 * sin(vUv.x * 18.84 + uTime * 2.5);
    vec3 col = mix(vec3(0.15, 1.55, 0.8), vec3(0.8, 1.45, 0.6), vUv.y);
    gl_FragColor = vec4(col * vertical * side * shimmer * 0.36, 1.0);
  }
`;

export function createExit(scene) {
  const root = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x3b3544,
    roughness: 0.76,
    metalness: 0.12,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0xd4a042,
    roughness: 0.28,
    metalness: 0.88,
    envMapIntensity: 1.5,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x221f26,
    roughness: 0.38,
    metalness: 0.8,
  });

  const dais = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.46, 0.06, 28),
    stoneMat,
  );
  dais.position.y = 0.03;
  dais.receiveShadow = true;
  dais.castShadow = true;
  root.add(dais);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.39, 0.028, 10, 28),
    bronzeMat,
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.062;
  root.add(rim);

  const pillarGeo = new THREE.BoxGeometry(0.1, 0.38, 0.1);
  const capGeo = new THREE.BoxGeometry(0.14, 0.045, 0.14);
  const orbGeo = new THREE.OctahedronGeometry(0.068, 0);
  const crystalMats = [];
  for (const s of [-1, 1]) {
    const pillar = new THREE.Mesh(pillarGeo, stoneMat);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    pillar.position.set(s * 0.34, 0.19, -0.34);
    const cap = new THREE.Mesh(capGeo, bronzeMat);
    cap.position.set(s * 0.34, 0.39, -0.34);
    root.add(pillar, cap);
    const cMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.55, 0.48, 0.38),
    });
    crystalMats.push(cMat);
    const orb = new THREE.Mesh(orbGeo, cMat);
    orb.position.set(s * 0.34, 0.49, -0.34);
    root.add(orb);
  }

  const portalUniforms = {
    uTime: { value: 0 },
    uOpen: { value: 0 },
  };
  const portalMat = new THREE.ShaderMaterial({
    vertexShader: PORTAL_VERTEX,
    fragmentShader: PORTAL_FRAGMENT,
    uniforms: portalUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const portalDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76, 0.76),
    portalMat,
  );
  portalDisc.rotation.x = -Math.PI / 2;
  portalDisc.position.y = 0.072;
  root.add(portalDisc);

  const beamUniforms = { uTime: { value: 0 } };
  const beamMat = new THREE.ShaderMaterial({
    vertexShader: BEAM_VERTEX,
    fragmentShader: BEAM_FRAGMENT,
    uniforms: beamUniforms,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.39, 1.05, 24, 1, true),
    beamMat,
  );
  beam.position.y = 0.59;
  beam.visible = false;
  root.add(beam);

  const lockGroup = new THREE.Group();
  lockGroup.position.set(0, 0.21, 0.04);
  lockGroup.rotation.x = -0.58;
  const lockBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.22, 0.1),
    bronzeMat,
  );
  lockBody.castShadow = true;
  const shackle = new THREE.Mesh(
    new THREE.TorusGeometry(0.088, 0.028, 8, 16, Math.PI),
    darkIronMat,
  );
  shackle.position.y = 0.105;
  const keyhole = new THREE.Mesh(
    new THREE.CircleGeometry(0.032, 10),
    darkIronMat,
  );
  keyhole.position.set(0, 0.01, 0.052);
  lockGroup.add(lockBody, shackle, keyhole);
  root.add(lockGroup);

  const beaconTex = makeGlowSpriteTexture();
  const beaconMat = new THREE.SpriteMaterial({
    map: beaconTex,
    color: new THREE.Color(1.0, 0.78, 0.32),
    transparent: true,
    opacity: 0.4,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
  const beacon = new THREE.Sprite(beaconMat);
  beacon.position.y = 0.34;
  beacon.scale.setScalar(0.85);
  beacon.renderOrder = 20;
  root.add(beacon);

  scene.add(root);

  let openMix = 0;

  return {
    group: root,
    update(exit, cols, rows, isOpen, fog, time, dt, reduced) {
      const wx = exit.x + 0.5 - cols / 2;
      const wz = exit.y + 0.5 - rows / 2;
      root.position.set(wx, 0, wz);

      openMix +=
        dt > 0
          ? ((isOpen ? 1 : 0) - openMix) * (1 - Math.exp(-dt * 5))
          : isOpen
            ? 1
            : 0;
      portalUniforms.uTime.value = reduced ? 0 : time;
      portalUniforms.uOpen.value = openMix;

      lockGroup.visible = !isOpen;
      if (!isOpen) {
        lockGroup.position.y =
          0.22 + (reduced ? 0 : Math.sin(time * 2.5) * 0.02);
        lockGroup.rotation.y = reduced ? 0 : Math.sin(time * 1.4) * 0.22;
      }

      beam.visible = isOpen;
      if (isOpen) {
        beamUniforms.uTime.value = reduced ? 0 : time;
      }

      for (const cMat of crystalMats) {
        if (isOpen) {
          cMat.color.setRGB(0.35, 2.4, 1.15);
        } else {
          cMat.color.setRGB(0.75, 0.58, 0.3);
        }
      }

      const pulse = reduced ? 1 : 0.85 + 0.18 * Math.sin(time * 4.2);
      if (isOpen) {
        beaconMat.color.setRGB(0.25, 1.85, 0.9);
        beaconMat.opacity = (fog > 0 ? 0.36 : 0.16) * pulse;
        beacon.scale.setScalar((fog > 0 ? 1.1 : 0.8) * pulse);
      } else {
        beaconMat.color.setRGB(1.1, 0.78, 0.3);
        beaconMat.opacity = fog > 0 ? 0.18 : 0.06;
        beacon.scale.setScalar(fog > 0 ? 0.72 : 0.42);
      }
    },
    rebake() {
      beaconTex.needsUpdate = true;
    },
  };
}
