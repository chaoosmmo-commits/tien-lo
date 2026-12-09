import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const statusPill = document.getElementById('status-pill') as HTMLElement;
const renderImg = document.getElementById('render-img') as HTMLImageElement;
const glCanvas = document.getElementById('gl-stage') as HTMLCanvasElement;

let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;
let controls: OrbitControls | null = null;
let dioramaRoot: THREE.Object3D | null = null;
let pixelMode = false;
let autoRotate = false;
let threeInitialized = false;

const groupMap: Record<string, THREE.Object3D[]> = {
  terrain: [],
  props: [],
  hero: [],
  ring: [],
};

function classifyNode(obj: THREE.Object3D): string | null {
  const n = obj.name || '';
  if (n.startsWith('UI_SelectionRing')) return 'ring';
  if (n.startsWith('Character_Mortal') || n.startsWith('Char_') || n.startsWith('Imported_Mortal')) return 'hero';
  if (
    n.startsWith('Bamboo_') ||
    n.startsWith('Fence_') ||
    n.startsWith('Signpost_') ||
    n.startsWith('Sign_Text') ||
    n.startsWith('Lantern_') ||
    n.startsWith('Wooden_Crate')
  ) {
    return 'props';
  }
  if (
    n.startsWith('Diorama_Soil') ||
    n.startsWith('Road_Flagstone') ||
    n.startsWith('Cutaway_Stone') ||
    n.startsWith('Moss_Boulder') ||
    n.startsWith('Grass_Tufts') ||
    n.startsWith('Wildflowers_')
  ) {
    return 'terrain';
  }
  return null;
}

function initThree(): void {
  if (threeInitialized) return;
  threeInitialized = true;

  renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, alpha: false });
  renderer.setClearColor(0xefe9dc, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xefe9dc);

  camera = new THREE.PerspectiveCamera(26, 16 / 9, 0.1, 80);
  camera.position.set(6.5, 5.2, 6.5);

  controls = new OrbitControls(camera, glCanvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.target.set(0, 0.72, 0);
  controls.update();

  // Warm daylight Sun + Cool Sky Hemisphere + Warm Lantern Point Light
  const hemi = new THREE.HemisphereLight(0xd6e6ff, 0x7c6244, 0.95);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff4e0, 2.3);
  sun.position.set(5, 7, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -3.2;
  sun.shadow.camera.right = 3.2;
  sun.shadow.camera.top = 3.2;
  sun.shadow.camera.bottom = -3.2;
  sun.shadow.bias = -0.0008;
  scene.add(sun);

  const lantern = new THREE.PointLight(0xffb84d, 3.2, 4.0);
  lantern.position.set(1.14, 0.76, -1.00);
  scene.add(lantern);

const MAT_PALETTE: Record<string, { color: number; rough: number; metal?: number; emissive?: number; emInt?: number; opacity?: number }> = {
  M_Flagstone: { color: 0x9e9789, rough: 0.82 },
  M_Moss_Rock: { color: 0x7c8675, rough: 0.85 },
  M_Grass_Top: { color: 0x729244, rough: 0.86 },
  M_Wood_Weathered: { color: 0x825c3c, rough: 0.82 },
  M_Wood_Dark: { color: 0x3b2a1e, rough: 0.72 },
  M_Hemp_Rope: { color: 0xb59666, rough: 0.88 },
  M_Bamboo_Stalk: { color: 0x6f9446, rough: 0.60 },
  M_Bamboo_Leaf: { color: 0x5c893b, rough: 0.68 },
  M_Flower_White: { color: 0xf7f2e4, rough: 0.72 },
  M_Flower_Yellow: { color: 0xf0be44, rough: 0.70 },
  M_Flower_Pink: { color: 0xd98096, rough: 0.70 },
  M_Lantern_Paper: { color: 0xffe28f, rough: 0.5, emissive: 0xffc857, emInt: 1.8 },
  M_Sign_Text: { color: 0x26180f, rough: 0.85 },
  M_UI_Ring_Bright: { color: 0xffffff, rough: 0.4, emissive: 0xffffff, emInt: 1.1, opacity: 0.72 },
  M_UI_Ring_Soft: { color: 0xfff8e8, rough: 0.4, emissive: 0xfff8e8, emInt: 0.8, opacity: 0.36 },
  M_Char_Skin: { color: 0xda9f7e, rough: 0.62 },
  M_Char_Lips: { color: 0xb36e5e, rough: 0.55 },
  M_Char_Hair: { color: 0x231b18, rough: 0.48 },
  M_Char_EyeWhite: { color: 0xf2ece2, rough: 0.30 },
  M_Char_EyeIris: { color: 0x1c1410, rough: 0.18 },
  M_Char_IndigoRobe: { color: 0x446282, rough: 0.85 },
  M_Char_BrownApron: { color: 0x76563d, rough: 0.85 },
  M_Char_IvoryCloth: { color: 0xcfc2ab, rough: 0.84 },
  M_Char_PatchTan: { color: 0x94795c, rough: 0.88 },
  M_Char_Trousers: { color: 0x39363d, rough: 0.86 },
  M_Char_LegWrap: { color: 0xa4967f, rough: 0.86 },
  M_Char_StrawWoven: { color: 0xba9a5e, rough: 0.84 },
  M_Char_Gourd: { color: 0xb87b2d, rough: 0.36 },
  M_Char_BronzeCoin: { color: 0xb38a46, rough: 0.38, metal: 0.78 },
  M_Char_Pouch: { color: 0xb0a085, rough: 0.86 },
  M_Char_LeatherGrip: { color: 0x5c3e28, rough: 0.70 },
  M_Char_SwordMetal: { color: 0x9c8e74, rough: 0.38, metal: 0.78 },
};

function paintUnifiedTerrain(mesh: THREE.Mesh): void {
  const geom = mesh.geometry;
  const pos = geom.attributes.position;
  const nrm = geom.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const cDirt = new THREE.Color(0xc5a375);
  const cGrass = new THREE.Color(0x739345);
  const cEarth = new THREE.Color(0x694830);
  const cEarthDark = new THREE.Color(0x4a3120);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    // glTF converts Blender Z-up -> Three.js Y-up: (x, y_up, z_gl = -y_bl)
    const x = pos.getX(i);
    const yUp = pos.getY(i);
    const zGl = pos.getZ(i);
    const yBl = -zGl;
    const ny = nrm ? nrm.getY(i) : 1;
    const warp = 0.22 * Math.sin(x * 2.8 + yBl * 2.3) + 0.10 * Math.cos(x * 5.2 - yBl * 4.4);
    const roadD = Math.abs(yBl + 0.14 * x) + warp;
    const grassFac = THREE.MathUtils.clamp((roadD - 0.62) / 0.26, 0, 1);

    if (ny > 0.45 || yUp > -0.05) {
      tmp.copy(cDirt).lerp(cGrass, grassFac);
    } else {
      const strata = 0.5 + 0.5 * Math.sin(yUp * 26.0 + x * 2.2);
      tmp.copy(cEarthDark).lerp(cEarth, strata);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  mesh.material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.0,
  });
}

function applyStylizedMaterials(root: THREE.Object3D): void {
  root.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const m = child as THREE.Mesh;
    m.castShadow = !m.name.startsWith('UI_SelectionRing');
    m.receiveShadow = true;
    const matName = Array.isArray(m.material) ? m.material[0]?.name || '' : m.material?.name || '';
    if (matName.startsWith('M_Diorama_Terrain_Unified') || m.name.startsWith('Diorama_Soil')) {
      paintUnifiedTerrain(m);
      return;
    }
    const baseKey = matName.split('.')[0];
    const spec = MAT_PALETTE[baseKey];
    if (spec) {
      m.material = new THREE.MeshStandardMaterial({
        color: spec.color,
        roughness: spec.rough,
        metalness: spec.metal ?? 0.0,
        emissive: spec.emissive ? new THREE.Color(spec.emissive) : new THREE.Color(0x000000),
        emissiveIntensity: spec.emInt ?? 0.0,
        transparent: spec.opacity !== undefined,
        opacity: spec.opacity ?? 1.0,
        depthWrite: spec.opacity === undefined,
        side: spec.opacity !== undefined ? THREE.DoubleSide : THREE.FrontSide,
      });
    }
  });
}

  const loader = new GLTFLoader();
  statusPill.textContent = 'Đang nạp 3D GLB từ Blender 4.0...';
  loader.load(
    './diorama-tanthu/tan_thu_diorama.glb',
    (gltf) => {
      dioramaRoot = gltf.scene;
      applyStylizedMaterials(dioramaRoot);
      dioramaRoot.traverse((child) => {
        const cat = classifyNode(child);
        if (cat) groupMap[cat].push(child);
      });
      scene!.add(dioramaRoot);
      statusPill.textContent = 'Blender 4.0 Cycles + 3D GLB Sẵn Sàng';
    },
    undefined,
    (err) => {
      statusPill.textContent = `Lỗi nạp GLB: ${String(err)}`;
    },
  );

  const animate = () => {
    requestAnimationFrame(animate);
    if (!renderer || !scene || !camera || !controls) return;
    const rect = glCanvas.parentElement!.getBoundingClientRect();
    if (rect.width > 10 && rect.height > 10) {
      const targetW = pixelMode ? Math.max(180, Math.round(rect.width / 3.5)) : Math.round(rect.width * Math.min(window.devicePixelRatio, 2));
      const targetH = pixelMode ? Math.max(120, Math.round(rect.height / 3.5)) : Math.round(rect.height * Math.min(window.devicePixelRatio, 2));
      if (glCanvas.width !== targetW || glCanvas.height !== targetH) {
        renderer.setSize(targetW, targetH, false);
        camera.aspect = rect.width / rect.height;
        camera.updateProjectionMatrix();
      }
      if (autoRotate && dioramaRoot) {
        dioramaRoot.rotation.y += 0.008;
      }
      controls.update();
      renderer.render(scene, camera);
    }
  };
  requestAnimationFrame(animate);
}

function setCameraPreset(preset: string): void {
  switchTab('live3d');
  if (!camera || !controls) return;
  if (preset === 'iso') {
    camera.position.set(6.4, 5.1, 6.4);
    controls.target.set(0, 0.72, 0);
  } else if (preset === 'closeup') {
    camera.position.set(2.4, 1.85, 2.3);
    controls.target.set(0, 1.25, 0);
  } else if (preset === 'back') {
    camera.position.set(-4.2, 2.7, 3.4);
    controls.target.set(0, 0.95, 0);
  } else if (preset === 'side') {
    camera.position.set(0.0, 1.25, 5.4);
    controls.target.set(0, 0.88, 0);
  }
  controls.update();
}

function switchTab(tab: string): void {
  document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.tab === tab);
  });
  document.querySelectorAll<HTMLElement>('.panel-view').forEach((v) => {
    v.classList.toggle('active', v.id === `view-${tab}`);
  });
  if (tab === 'live3d') {
    initThree();
  }
}

function wireUI(): void {
  document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((b) => {
    b.addEventListener('click', () => switchTab(b.dataset.tab || 'render'));
  });

  document.querySelectorAll<HTMLButtonElement>('.thumb').forEach((b) => {
    b.addEventListener('click', () => {
      const src = b.dataset.src;
      if (src) renderImg.src = src;
      document.querySelectorAll('.thumb').forEach((t) => t.classList.toggle('active', t === b));
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-cam]').forEach((b) => {
    b.addEventListener('click', () => {
      document.querySelectorAll('[data-cam]').forEach((x) => x.classList.toggle('active', x === b));
      setCameraPreset(b.dataset.cam || 'iso');
    });
  });

  document.getElementById('btn-pixel-mode')?.addEventListener('click', (e) => {
    switchTab('live3d');
    pixelMode = !pixelMode;
    glCanvas.classList.toggle('pixelated', pixelMode);
    (e.currentTarget as HTMLButtonElement).classList.toggle('active', pixelMode);
  });

  document.getElementById('btn-autorot')?.addEventListener('click', (e) => {
    switchTab('live3d');
    autoRotate = !autoRotate;
    (e.currentTarget as HTMLButtonElement).classList.toggle('active', autoRotate);
  });

  document.querySelectorAll<HTMLButtonElement>('[data-col]').forEach((b) => {
    b.addEventListener('click', () => {
      switchTab('live3d');
      const key = b.dataset.col || '';
      const active = !b.classList.contains('active');
      b.classList.toggle('active', active);
      for (const obj of groupMap[key] || []) {
        obj.visible = active;
      }
    });
  });

  statusPill.textContent = 'Blender 4.0 Cycles (AgX + Freestyle) · Sẵn Sàng';
}

declare global {
  interface Window {
    __dioramaDemo?: {
      switchTab: (tab: string) => void;
      setCamera: (preset: string) => void;
      setPixel: (on: boolean) => void;
    };
  }
}

wireUI();
window.__dioramaDemo = {
  switchTab,
  setCamera: setCameraPreset,
  setPixel(on: boolean) {
    switchTab('live3d');
    pixelMode = on;
    glCanvas.classList.toggle('pixelated', pixelMode);
  },
};
