import * as THREE from "../vendor/three.module.min.js";
import { seededRandom } from "./passes.js";
import { THEMES } from "./themes.js";

function createBeveledBlock(w, h, d, bevel) {
  const b = Math.min(bevel, w * 0.25, d * 0.25, h * 0.25);
  const hw = w / 2 - b;
  const hd = d / 2 - b;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hd);
  shape.lineTo(hw, -hd);
  shape.lineTo(hw, hd);
  shape.lineTo(-hw, hd);
  shape.closePath();

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, h - b * 2),
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2,
    curveSegments: 1,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, b, 0);
  geometry.computeVertexNormals();
  return geometry;
}

const FOG_CHUNK = `
  vec2 cellCoord = vWorldPos.xz + uMazeSize * 0.5;
  float distToPlayer = length(vWorldPos.xz - uPlayerXZ);
  float distToExit = length(vWorldPos.xz - uExitXZ);
  float fogOn = step(0.01, uFogRadius);
  vec2 seenUv = clamp(cellCoord / max(uMazeSize, vec2(1.0)), 0.0, 1.0);
  float seenVal = texture2D(uSeenMap, seenUv).r;
  float near = 1.0 - smoothstep(max(uFogRadius - 1.2, 0.0), uFogRadius + 0.45, distToPlayer);
  float exitBeacon = (1.0 - smoothstep(0.1, 1.25, distToExit)) * 0.52;
  float flicker = 0.94 + 0.06 * sin(uTime * 5.7) * sin(uTime * 3.1 + 1.2);
  float lanternReach = (1.0 - smoothstep(0.0, max(uFogRadius * 1.08, 0.01), distToPlayer)) * flicker;
  float visibility = mix(1.0, max(max(near, seenVal * 0.30), max(0.035, exitBeacon)), fogOn);
`;

function createWallMaterial(noise, shared) {
  const material = new THREE.MeshStandardMaterial({
    metalness: 0.05,
    envMapIntensity: 0.42,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, {
      uNoise: { value: noise.texture },
    });
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec4 wPos = vec4(transformed, 1.0);
        vec3 wNorm = objectNormal;
        #ifdef USE_INSTANCING
          wPos = instanceMatrix * wPos;
          wNorm = mat3(instanceMatrix) * wNorm;
        #endif
        wPos = modelMatrix * wPos;
        vWorldPos = wPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * wNorm);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform sampler2D uNoise;
        uniform vec3 uWallLight;
        uniform vec3 uWallDark;
        uniform vec3 uWallAccent;
        uniform vec3 uMortar;
        uniform vec3 uMoss;
        uniform float uMossAmount;
        uniform vec3 uCapTint;
        uniform vec3 uWallGlow;
        uniform vec2 uWallRough;
        uniform vec2 uPlayerXZ;
        uniform vec2 uExitXZ;
        uniform float uFogRadius;
        uniform vec2 uMazeSize;
        uniform sampler2D uSeenMap;
        uniform float uTime;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec3 wn = normalize(vWorldNormal);
        float isTop = smoothstep(0.55, 0.9, wn.y);
        float isSideX = abs(wn.x);
        float isSideZ = abs(wn.z);

        vec4 nX = texture2D(uNoise, vWorldPos.zy * 0.72);
        vec4 nY = texture2D(uNoise, vWorldPos.xz * 0.85 + 0.31);
        vec4 nZ = texture2D(uNoise, vWorldPos.xy * 0.72 + 0.67);
        vec4 broad = texture2D(uNoise, vWorldPos.xz * 0.24 + vWorldPos.y * 0.18);

        float grain = nX.r * isSideX + nY.r * abs(wn.y) + nZ.r * isSideZ;
        float blotch = nX.a * isSideX + nY.a * abs(wn.y) + nZ.a * isSideZ;

        vec2 brickUv = isSideX > isSideZ
          ? vec2(vWorldPos.z * 2.4, vWorldPos.y * 5.2)
          : vec2(vWorldPos.x * 2.4, vWorldPos.y * 5.2);
        float rowIdx = floor(brickUv.y);
        brickUv.x += mod(rowIdx, 2.0) * 0.5;
        vec2 bf = fract(brickUv);
        float mortarEdgeX = smoothstep(0.0, 0.085, bf.x) * (1.0 - smoothstep(0.915, 1.0, bf.x));
        float mortarEdgeY = smoothstep(0.0, 0.1, bf.y) * (1.0 - smoothstep(0.9, 1.0, bf.y));
        float brickMask = mix(mortarEdgeX * mortarEdgeY, 1.0, isTop);

        float capJoint = 1.0;
        vec2 capGrid = fract(vWorldPos.xz * 2.0 + 0.01);
        capJoint = smoothstep(0.0, 0.065, capGrid.x) * (1.0 - smoothstep(0.935, 1.0, capGrid.x));
        capJoint *= smoothstep(0.0, 0.065, capGrid.y) * (1.0 - smoothstep(0.935, 1.0, capGrid.y));
        float capStone = mix(0.86, 1.0, capJoint);

        float stoneShade = smoothstep(0.18, 0.85, grain * 0.55 + broad.a * 0.5);
        float tileVar = fract(sin(dot(floor(brickUv), vec2(12.9898, 78.233))) * 43758.5453);
        vec3 stone = mix(uWallDark, uWallLight, clamp(stoneShade * 0.72 + tileVar * 0.28, 0.0, 1.0));
        stone = mix(stone, uWallAccent, smoothstep(0.5, 0.72, blotch) * 0.55);

        float mossMask = smoothstep(0.46, 0.74, broad.a + (1.0 - vWorldPos.y * 1.45) * 0.32 + isTop * 0.16);
        stone = mix(stone, uMoss, mossMask * uMossAmount);
        stone = mix(stone, uCapTint * (0.78 + 0.24 * grain), isTop * 0.42);

        vec3 baseCol = mix(uMortar, stone, brickMask) * mix(1.0, capStone, isTop);
        float baseAO = mix(0.54, 1.0, smoothstep(0.0, 0.18, vWorldPos.y));
        float rimTop = smoothstep(0.4, 0.51, vWorldPos.y) * (1.0 - isTop) * 0.08;
        diffuseColor.rgb = (baseCol + rimTop) * baseAO * diffuseColor.rgb;`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(uWallRough.x, uWallRough.y, smoothstep(0.28, 0.82, grain));
        roughnessFactor = mix(0.97, roughnessFactor, brickMask);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        vec3 wBump = vec3(0.0, nX.g - 0.5, nX.b - 0.5) * isSideX
          + vec3(nY.g - 0.5, 0.0, nY.b - 0.5) * abs(wn.y)
          + vec3(nZ.g - 0.5, nZ.b - 0.5, 0.0) * isSideZ;
        normal = normalize(mat3(viewMatrix) * normalize(wn - wBump * 0.52));`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        ${FOG_CHUNK}
        float vein = 1.0 - smoothstep(0.0, 0.036, abs(broad.r - 0.43 + (blotch - 0.5) * 0.12));
        float pulse = 0.82 + 0.18 * sin(uTime * 1.9 + vWorldPos.x * 0.7);
        totalEmissiveRadiance += uWallGlow * vein * vein * (0.45 + 0.65 * blotch) * pulse * mix(0.18, 1.0, visibility);
        vec3 lanternWarm = vec3(0.54, 0.29, 0.09) * lanternReach * fogOn * (0.42 + 0.52 * isTop);
        totalEmissiveRadiance += diffuseColor.rgb * lanternWarm * 0.58;
        diffuseColor.rgb *= visibility;`,
      );
  };
  return material;
}

function createFloorMaterial(noise, shared) {
  const material = new THREE.MeshStandardMaterial({
    metalness: 0.06,
    envMapIntensity: 0.36,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, {
      uNoise: { value: noise.texture },
    });
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vWorldPos;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec4 wPos = modelMatrix * vec4(transformed, 1.0);
        vWorldPos = wPos.xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform sampler2D uNoise;
        uniform vec3 uFloorLight;
        uniform vec3 uFloorDark;
        uniform vec3 uFloorGrout;
        uniform vec2 uFloorRough;
        uniform vec2 uPlayerXZ;
        uniform vec2 uExitXZ;
        uniform float uFogRadius;
        uniform vec2 uMazeSize;
        uniform sampler2D uSeenMap;
        uniform float uTime;
        varying vec3 vWorldPos;`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec2 halfSize = uMazeSize * 0.5;
        vec2 insideVec = step(abs(vWorldPos.xz), halfSize + 0.08);
        float inside = insideVec.x * insideVec.y;
        float borderDist = max(abs(vWorldPos.x) - halfSize.x, abs(vWorldPos.z) - halfSize.y);
        float apronFade = 1.0 - smoothstep(0.0, 7.5, max(borderDist, 0.0));

        vec2 tileUv = (vWorldPos.xz + halfSize) * 2.0;
        vec2 tileId = floor(tileUv);
        vec2 tf = fract(tileUv);
        float tileRand = fract(sin(dot(tileId, vec2(127.1, 311.7))) * 43758.5453);
        float groutX = smoothstep(0.0, 0.048, tf.x) * (1.0 - smoothstep(0.952, 1.0, tf.x));
        float groutY = smoothstep(0.0, 0.048, tf.y) * (1.0 - smoothstep(0.952, 1.0, tf.y));
        float tileMask = groutX * groutY;

        vec4 fine = texture2D(uNoise, vWorldPos.xz * 0.88 + tileRand * 0.25);
        vec4 broad = texture2D(uNoise, vWorldPos.xz * 0.21 + 0.41);
        float shade = clamp(fine.r * 0.52 + broad.a * 0.28 + tileRand * 0.24, 0.0, 1.0);
        vec3 slab = mix(uFloorDark, uFloorLight, shade);

        vec2 cellF = fract(vWorldPos.xz + halfSize);
        float edgeDist = min(min(cellF.x, 1.0 - cellF.x), min(cellF.y, 1.0 - cellF.y));
        float subtleBevel = smoothstep(0.0, 0.14, edgeDist);
        slab *= mix(0.86, 1.03, subtleBevel);

        vec3 tileColor = mix(uFloorGrout, slab, tileMask);
        float apronSoft = 1.0 - smoothstep(0.0, 4.2, max(borderDist, 0.0));
        vec3 outerColor = mix(uFloorGrout, uFloorDark * 0.32, tileMask * 0.35) * (0.14 + 0.58 * apronSoft);
        diffuseColor.rgb = mix(outerColor, tileColor, inside);`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(uFloorRough.x, uFloorRough.y, smoothstep(0.28, 0.82, fine.r));
        roughnessFactor = mix(0.96, roughnessFactor, tileMask);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        vec3 fBump = vec3(fine.g - 0.5, 0.0, fine.b - 0.5) * 0.55;
        vec2 edgeSlope = (vec2(1.0) - smoothstep(0.0, 0.09, tf)) * -1.0 + smoothstep(0.91, 1.0, tf);
        fBump.xz += edgeSlope * 0.25;
        normal = normalize(mat3(viewMatrix) * normalize(vec3(0.0, 1.0, 0.0) - fBump));`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        ${FOG_CHUNK}
        float outerDim = mix(0.18, 1.0, inside);
        vec3 lanternWarm = vec3(0.62, 0.34, 0.10) * lanternReach * fogOn * inside;
        totalEmissiveRadiance += diffuseColor.rgb * lanternWarm * 0.75;
        diffuseColor.rgb *= mix(outerDim, visibility * inside, fogOn);`,
      );
  };
  return material;
}

export function createMaze(scene, noise) {
  const group = new THREE.Group();
  scene.add(group);

  const placeholderSeen = new THREE.DataTexture(
    new Uint8Array([255]),
    1,
    1,
    THREE.RedFormat,
    THREE.UnsignedByteType,
  );
  placeholderSeen.needsUpdate = true;

  const shared = {
    uWallLight: { value: new THREE.Color() },
    uWallDark: { value: new THREE.Color() },
    uWallAccent: { value: new THREE.Color() },
    uMortar: { value: new THREE.Color() },
    uMoss: { value: new THREE.Color() },
    uMossAmount: { value: 0.3 },
    uCapTint: { value: new THREE.Color() },
    uWallGlow: { value: new THREE.Vector3() },
    uWallRough: { value: new THREE.Vector2(0.9, 0.6) },
    uFloorLight: { value: new THREE.Color() },
    uFloorDark: { value: new THREE.Color() },
    uFloorGrout: { value: new THREE.Color() },
    uFloorRough: { value: new THREE.Vector2(0.85, 0.55) },
    uPlayerXZ: { value: new THREE.Vector2() },
    uExitXZ: { value: new THREE.Vector2() },
    uFogRadius: { value: 0 },
    uMazeSize: { value: new THREE.Vector2(7, 6) },
    uSeenMap: { value: placeholderSeen },
    uTime: { value: 0 },
  };

  const wallMaterial = createWallMaterial(noise, shared);
  const floorMaterial = createFloorMaterial(noise, shared);

  const pillarGeo = createBeveledBlock(0.25, 0.58, 0.25, 0.032);
  const wallHGeo = createBeveledBlock(0.8, 0.5, 0.2, 0.028);
  const wallVGeo = createBeveledBlock(0.2, 0.5, 0.8, 0.028);

  const floorGeo = new THREE.PlaneGeometry(60, 60);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMesh = new THREE.Mesh(floorGeo, floorMaterial);
  floorMesh.receiveShadow = true;
  floorMesh.position.y = 0;
  group.add(floorMesh);

  let pillarMesh = null;
  let wallHMesh = null;
  let wallVMesh = null;
  let seenTexture = placeholderSeen;
  let seenData = new Uint8Array(1);
  let curCols = 1;
  let curRows = 1;

  function applyTheme(themeIndex) {
    const t = THEMES[themeIndex % THEMES.length];
    shared.uWallLight.value.setHex(t.wall.light);
    shared.uWallDark.value.setHex(t.wall.dark);
    shared.uWallAccent.value.setHex(t.wall.accent);
    shared.uMortar.value.setHex(t.wall.mortar);
    shared.uMoss.value.setHex(t.wall.moss);
    shared.uMossAmount.value = t.wall.mossAmount;
    shared.uCapTint.value.setHex(t.wall.capTint);
    shared.uWallGlow.value.fromArray(t.wall.glow);
    shared.uWallRough.value.fromArray(t.wall.roughness);
    shared.uFloorLight.value.setHex(t.floor.light);
    shared.uFloorDark.value.setHex(t.floor.dark);
    shared.uFloorGrout.value.setHex(t.floor.grout);
    shared.uFloorRough.value.fromArray(t.floor.roughness);
  }

  function clearWalls() {
    for (const mesh of [pillarMesh, wallHMesh, wallVMesh]) {
      if (!mesh) continue;
      group.remove(mesh);
      mesh.dispose();
    }
    pillarMesh = null;
    wallHMesh = null;
    wallVMesh = null;
  }

  function rebuildSeenTexture(cols, rows) {
    if (seenTexture && seenTexture !== placeholderSeen) seenTexture.dispose();
    seenData = new Uint8Array(cols * rows);
    seenTexture = new THREE.DataTexture(
      seenData,
      cols,
      rows,
      THREE.RedFormat,
      THREE.UnsignedByteType,
    );
    seenTexture.minFilter = THREE.LinearFilter;
    seenTexture.magFilter = THREE.LinearFilter;
    seenTexture.wrapS = THREE.ClampToEdgeWrapping;
    seenTexture.wrapT = THREE.ClampToEdgeWrapping;
    seenTexture.flipY = false;
    seenTexture.needsUpdate = true;
    shared.uSeenMap.value = seenTexture;
  }

  return {
    rebuild(cols, rows, open, themeIndex, exit) {
      curCols = cols;
      curRows = rows;
      applyTheme(themeIndex);
      clearWalls();
      rebuildSeenTexture(cols, rows);
      shared.uMazeSize.value.set(cols, rows);
      shared.uExitXZ.value.set(
        exit.x + 0.5 - cols / 2,
        exit.y + 0.5 - rows / 2,
      );

      const hWalls = [];
      const vWalls = [];
      const pillars = new Set();
      const markPillar = (vx, vy) => pillars.add(vy * (cols + 1) + vx);

      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const o = open[y * cols + x];
          if (!(o & 1)) {
            hWalls.push([x, y]);
            markPillar(x, y);
            markPillar(x + 1, y);
          }
          if (!(o & 8)) {
            vWalls.push([x, y]);
            markPillar(x, y);
            markPillar(x, y + 1);
          }
          if (x === cols - 1 && !(o & 2)) {
            vWalls.push([x + 1, y]);
            markPillar(x + 1, y);
            markPillar(x + 1, y + 1);
          }
          if (y === rows - 1 && !(o & 4)) {
            hWalls.push([x, y + 1]);
            markPillar(x, y + 1);
            markPillar(x + 1, y + 1);
          }
        }
      }

      const rand = seededRandom(cols * 997 + rows * 37 + themeIndex * 13);
      const dummy = new THREE.Object3D();
      const tint = new THREE.Color();

      const buildInstanced = (geo, items, place) => {
        if (!items.length) return null;
        const mesh = new THREE.InstancedMesh(geo, wallMaterial, items.length);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.setColorAt(0, tint.setRGB(1, 1, 1));
        items.forEach((item, i) => {
          place(item, dummy, rand);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
          const v = 0.88 + rand() * 0.2;
          tint.setRGB(
            v,
            v * (0.98 + rand() * 0.04),
            v * (0.96 + rand() * 0.06),
          );
          mesh.setColorAt(i, tint);
        });
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor.needsUpdate = true;
        group.add(mesh);
        return mesh;
      };

      const pillarList = Array.from(pillars, (key) => [
        key % (cols + 1),
        Math.floor(key / (cols + 1)),
      ]);

      pillarMesh = buildInstanced(pillarGeo, pillarList, ([vx, vy], obj, r) => {
        obj.position.set(vx - cols / 2, 0, vy - rows / 2);
        obj.scale.set(1, 0.96 + r() * 0.09, 1);
      });
      wallHMesh = buildInstanced(wallHGeo, hWalls, ([x, y], obj, r) => {
        obj.position.set(x + 0.5 - cols / 2, 0, y - rows / 2);
        obj.scale.set(1, 0.96 + r() * 0.07, 1);
      });
      wallVMesh = buildInstanced(wallVGeo, vWalls, ([x, y], obj, r) => {
        obj.position.set(x - cols / 2, 0, y + 0.5 - rows / 2);
        obj.scale.set(1, 0.96 + r() * 0.07, 1);
      });
    },
    updateFog(playerWx, playerWz, seen, fog, time, reduced) {
      shared.uPlayerXZ.value.set(playerWx, playerWz);
      shared.uFogRadius.value = fog;
      shared.uTime.value = reduced ? 0 : time;
      if (fog > 0 && seen && seen.length === curCols * curRows) {
        let changed = false;
        for (let i = 0; i < seen.length; i++) {
          const val = seen[i] ? 255 : 0;
          if (seenData[i] !== val) {
            seenData[i] = val;
            changed = true;
          }
        }
        if (changed) seenTexture.needsUpdate = true;
      }
    },
    rebake() {
      seenTexture.needsUpdate = true;
    },
  };
}
