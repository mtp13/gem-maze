import * as THREE from "../vendor/three.module.min.js";
import { createEffects } from "./effects.js";
import { createMaze } from "./maze.js";
import {
  createBeetles,
  createExit,
  createExplorer,
  createGems,
} from "./models.js";
import { createNoise } from "./passes.js";
import { createPost } from "./post.js";
import { THEMES, themeIndexForLevel } from "./themes.js";

const FIELD_OF_VIEW = 30;
const TILT_RAD = THREE.MathUtils.degToRad(24);
const SUN_DIR = new THREE.Vector3(-0.55, 0.88, 0.42).normalize();
const MIN_QUALITY = 0.5;

function bakeEnvironment(renderer, scene) {
  const studio = new THREE.Scene();
  const panel = (color, x, y, z, size) => {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(size, 20, 14),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(...color) }),
    );
    mesh.position.set(x, y, z);
    studio.add(mesh);
  };
  studio.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(50, 28, 16),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.08, 0.085, 0.12),
        side: THREE.BackSide,
      }),
    ),
  );
  panel([22, 19, 15], -16, 26, 12, 6);
  panel([2.8, 3.3, 4.4], 22, 14, -14, 10);
  panel([2.2, 1.5, 2.8], 4, 22, 18, 9);
  panel([1.2, 1.0, 0.9], -18, 6, -16, 8);
  const generator = new THREE.PMREMGenerator(renderer);
  if (scene.environment) scene.environment.dispose();
  scene.environment = generator.fromScene(studio, 0.03).texture;
  generator.dispose();
  for (const { geometry, material } of studio.children) {
    geometry.dispose();
    material.dispose();
  }
}

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.autoClear = false;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 0.5, 160);
  const noise = createNoise();
  const post = createPost();

  let cssWidth = 800;
  let cssHeight = 600;
  let dpr = 1;
  let quality = 1;
  let cols = 7;
  let rows = 6;
  let themeIndex = 0;
  let time = 0;

  const speed = {
    skip: 3,
    frames: [],
    total: 0,
    before: 0,
    quality: 1,
    settled: false,
  };

  noise.bake(renderer);
  bakeEnvironment(renderer, scene);
  scene.environmentIntensity = 0.65;

  const sun = new THREE.DirectionalLight(0xfff0d4, 3.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 2.5;
  const rim = new THREE.DirectionalLight(0x7eb6ff, 0.72);
  rim.position.set(10, 8, -12);
  const hemi = new THREE.HemisphereLight(0xffecd0, 0x423026, 0.65);
  const lanternLight = new THREE.PointLight(0xffb454, 0, 8.5, 1.5);
  const exitLight = new THREE.PointLight(0x38e08a, 0, 5.5, 1.7);
  scene.add(sun, sun.target, rim, hemi, lanternLight, exitLight);

  const maze = createMaze(scene, noise);
  const explorer = createExplorer(scene);
  const gems = createGems(scene, SUN_DIR);
  const beetles = createBeetles(scene);
  const exitPortal = createExit(scene);

  const projVec = new THREE.Vector3();
  function project(wx, wy, wz) {
    projVec.set(wx, wy, wz).project(camera);
    if (projVec.z < -1 || projVec.z > 1) return null;
    return {
      x: (projVec.x * 0.5 + 0.5) * cssWidth,
      y: (-projVec.y * 0.5 + 0.5) * cssHeight,
    };
  }

  const effects = createEffects(scene, post, project);

  const camBase = new THREE.Vector3();
  const camTarget = new THREE.Vector3();
  const lookDir = new THREE.Vector3(
    0,
    -Math.cos(TILT_RAD),
    -Math.sin(TILT_RAD),
  );
  const camRight = new THREE.Vector3(1, 0, 0);
  const camUp = new THREE.Vector3().crossVectors(camRight, lookDir).normalize();

  function frameCamera() {
    const aspect = Math.max(0.4, cssWidth / Math.max(1, cssHeight));
    camera.aspect = aspect;
    const hw = cols / 2 + 0.28;
    const hd = rows / 2 + 0.28;
    const hh = 0.62;
    const tanV = Math.tan(THREE.MathUtils.degToRad(FIELD_OF_VIEW / 2)) * 0.89;
    const tanH = tanV * aspect;

    const back = new THREE.Vector3().copy(lookDir).negate();
    let bestDist = 4;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const sx of [-hw, hw]) {
      for (const sy of [0, hh]) {
        for (const sz of [-hd, hd]) {
          const dotR = sx * camRight.x;
          const dotU = sy * camUp.y + sz * camUp.z;
          const dotB = sy * back.y + sz * back.z;
          bestDist = Math.max(
            bestDist,
            Math.abs(dotR) / tanH + dotB,
            Math.abs(dotU) / tanV + dotB,
          );
          minY = Math.min(minY, dotU);
          maxY = Math.max(maxY, dotU);
        }
      }
    }

    const centerU = (minY + maxY) * 0.5;
    camTarget.set(0, camUp.y * centerU * 0.4, camUp.z * centerU * 0.4);
    camBase.copy(camTarget).addScaledVector(back, bestDist);
    camera.position.copy(camBase);
    camera.lookAt(camTarget);
    camera.updateProjectionMatrix();

    const span = Math.max(cols, rows) * 0.72 + 2.2;
    sun.position.copy(SUN_DIR).multiplyScalar(span * 1.9);
    sun.target.position.set(0, 0, 0);
    sun.shadow.camera.left = -span;
    sun.shadow.camera.right = span;
    sun.shadow.camera.top = span;
    sun.shadow.camera.bottom = -span;
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = span * 5;
    sun.shadow.camera.updateProjectionMatrix();
  }

  function applySize() {
    const pixels = dpr * quality;
    renderer.setPixelRatio(pixels);
    renderer.setSize(cssWidth, cssHeight, false);
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const samples = quality < 0.7 ? 0 : 4;
    post.resize(size.x, size.y, cssWidth, cssHeight, samples);
    const shadowSize = quality < 0.7 ? 1024 : 2048;
    if (sun.shadow.mapSize.x !== shadowSize) {
      sun.shadow.mapSize.set(shadowSize, shadowSize);
      if (sun.shadow.map) {
        sun.shadow.map.dispose();
        sun.shadow.map = null;
      }
    }
    frameCamera();
  }

  function setQuality(value) {
    quality = value;
    speed.skip = 3;
    speed.frames = [];
    speed.total = 0;
    applySize();
  }

  function watchSpeed(frameSeconds) {
    if (speed.settled) return;
    if (speed.skip > 0) {
      speed.skip -= 1;
      return;
    }
    speed.frames.push(frameSeconds);
    speed.total += Math.min(0.25, frameSeconds);
    if (speed.total < 1) return;
    speed.frames.sort((a, b) => a - b);
    const typical = speed.frames[speed.frames.length >> 1];
    speed.frames = [];
    speed.total = 0;
    if (speed.before && typical > speed.before * 0.92) {
      speed.settled = true;
      setQuality(speed.quality);
      return;
    }
    speed.before = 0;
    if (typical > 0.021 && quality > MIN_QUALITY) {
      speed.before = typical;
      speed.quality = quality;
      const step = THREE.MathUtils.clamp(Math.sqrt(0.016 / typical), 0.5, 0.85);
      setQuality(Math.max(MIN_QUALITY, quality * step));
    }
  }

  function applyTheme(index) {
    themeIndex = index;
    const t = THEMES[themeIndex % THEMES.length];
    scene.background = new THREE.Color(t.bg);
    sun.color.setHex(t.sun.color);
    sun.intensity = t.sun.intensity;
    rim.color.setHex(t.rim.color);
    rim.intensity = t.rim.intensity;
    hemi.color.setHex(t.hemi.sky);
    hemi.groundColor.setHex(t.hemi.ground);
    hemi.intensity = t.hemi.intensity;
  }

  canvas.addEventListener("webglcontextrestored", () => {
    noise.bake(renderer);
    bakeEnvironment(renderer, scene);
    maze.rebake();
    explorer.rebake();
    gems.rebake();
    beetles.rebake();
    exitPortal.rebake();
  });

  applyTheme(0);
  renderer.compile(scene, camera);

  const lanternPos = new THREE.Vector3();
  const cellToWorld = (gx, gy) => [gx + 0.5 - cols / 2, gy + 0.5 - rows / 2];

  return {
    resize(width, height, pixelRatio) {
      cssWidth = Math.max(1, width);
      cssHeight = Math.max(1, height);
      dpr = pixelRatio;
      applySize();
    },
    setLevel(info) {
      cols = info.cols;
      rows = info.rows;
      const idx = themeIndexForLevel(info.level);
      applyTheme(idx);
      maze.rebuild(cols, rows, info.open, idx, info.exit);
      effects.setEnvironment(cols, rows, THEMES[idx].ambientMote);
      frameCamera();
    },
    collectGem(gx, gy, color, reduced) {
      const [wx, wz] = cellToWorld(gx, gy);
      effects.collectGem(wx, wz, color, reduced);
    },
    unlockExit(gx, gy, reduced) {
      const [wx, wz] = cellToWorld(gx, gy);
      effects.unlockExit(wx, wz, reduced);
    },
    bump(gx, gy, reduced) {
      const [wx, wz] = cellToWorld(gx, gy);
      effects.bump(wx, wz, reduced);
    },
    celebrate(gx, gy, reduced) {
      const [wx, wz] = cellToWorld(gx, gy);
      effects.celebrate(wx, wz, reduced);
    },
    project,
    render(view, frameSeconds, dt, reduced) {
      watchSpeed(frameSeconds);
      time += dt;

      const p = view.player;
      if (p) {
        const [pwx, pwz] = cellToWorld(p.fx, p.fy);
        explorer.group.visible = true;
        explorer.update(p, cols, rows, view.ouch, view.fog, time, dt, reduced);
        maze.updateFog(pwx, pwz, view.seen, view.fog, time, reduced);
        gems.update(view.gems, cols, rows, pwx, pwz, view.fog, time, reduced);
        beetles.update(
          view.beetles,
          cols,
          rows,
          pwx,
          pwz,
          view.fog,
          time,
          dt,
          reduced,
        );
        const exitOpen = view.gems.length === 0;
        exitPortal.update(
          view.exit,
          cols,
          rows,
          exitOpen,
          view.fog,
          time,
          dt,
          reduced,
        );

        explorer.getLanternWorld(lanternPos);
        lanternLight.position.set(lanternPos.x, 0.95, lanternPos.z);
        const flicker = reduced
          ? 1
          : 0.94 + 0.06 * Math.sin(time * 6.3) * Math.sin(time * 2.9 + 0.8);
        lanternLight.intensity = (view.fog > 0 ? 8.5 : 1.4) * flicker;
        lanternLight.distance = view.fog > 0 ? view.fog * 2.25 : 4.0;

        const [ewx, ewz] = cellToWorld(view.exit.x, view.exit.y);
        exitLight.position.set(ewx, 0.65, ewz);
        exitLight.intensity = exitOpen
          ? reduced
            ? 3.2
            : 3.2 + Math.sin(time * 4.5) * 0.9
          : 0.45;
        exitLight.color.setHex(exitOpen ? 0x38e08a : 0xd4a348);
      } else {
        explorer.group.visible = false;
        lanternLight.intensity = 0;
        exitLight.intensity = 0;
      }

      effects.update(dt, time, reduced);

      const shake = reduced ? 0 : view.shake * 0.24;
      camera.position.set(
        camBase.x + (Math.random() - 0.5) * shake,
        camBase.y + (Math.random() - 0.5) * shake * 0.5,
        camBase.z + (Math.random() - 0.5) * shake,
      );
      camera.lookAt(camTarget);

      renderer.setRenderTarget(post.target);
      renderer.clear();
      renderer.render(scene, camera);
      post.render(renderer, time, dt);
    },
  };
}
