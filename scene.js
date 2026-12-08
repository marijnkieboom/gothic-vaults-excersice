import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { A, B, SPRING, SILL, archHeight, dimensions, halfSpans, naveLayout, ribPaths, sampleArch, sampleWeb } from './geometry.js';
import { profiles } from './presentation.js';

export function setupScene({ viewport, viewButtons, websInput, masonryInput }, initialParams, initialBayCount) {
  let params = initialParams;
  let bayCount = initialBayCount;
  let geometryDirty = true;
  let layoutDirty = true;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
  catch {
    viewport.innerHTML = '<p class="fallback">WebGL is unavailable. You can still explore the profiles and sliders in the elevation study.</p>';
    for (const input of [...viewButtons, websInput, masonryInput]) input.disabled = true;
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.domElement.setAttribute('aria-label', '3D model of a Gothic vault bay');
  viewport.append(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, 1, .1, 180);
  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.minDistance = 3;
  orbit.maxDistance = 96;
  orbit.maxPolarAngle = Math.PI - .001;
  const presets = {
    inside: [[13.5, 5, 19], [0, 6.5, 0]],
    end: [[0, 8.5, 22.5], [0, 6.8, 0]],
    side: [[23, 8.5, 0], [-1, 7.1, 0]],
    above: [[12, 22, 14], [0, 7, 0]],
    below: [[0, .65, -.02], [0, 8, 0]],
  };
  let activePreset;
  let wideLens = false;
  function updateLens() {
    const vertical = Math.tan(THREE.MathUtils.degToRad((wideLens ? 62 : 44) / 2));
    const horizontal = wideLens ? .6 : .38;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.max(vertical, horizontal / camera.aspect)));
    camera.updateProjectionMatrix();
  }
  function setView(name) {
    const [pos, target] = presets[name];
    activePreset = name;
    wideLens = name === 'below';
    updateLens();
    camera.position.fromArray(pos);
    orbit.target.fromArray(target);
    if (name !== 'below') {
      camera.position.sub(orbit.target).multiplyScalar(1 + (bayCount - 1) * .17).add(orbit.target);
      if (name === 'end') camera.position.z = Math.max(camera.position.z, bayCount * B + 9);
    }
    orbit.update();
    for (const button of viewButtons) button.setAttribute('aria-pressed', button.dataset.view === name);
    schedule();
  }
  for (const button of viewButtons) button.addEventListener('click', () => setView(button.dataset.view));
  orbit.addEventListener('start', () => {
    if (!activePreset) return;
    activePreset = null;
    for (const button of viewButtons) button.setAttribute('aria-pressed', 'false');
  });
  orbit.addEventListener('change', () => schedule());
  scene.add(new THREE.HemisphereLight('#e4f3ff', '#826851', 2.15));
  const sun = new THREE.DirectionalLight('#fff1db', 2.35);
  sun.position.set(3, 16, 8);
  scene.add(sun);
  const grid = new THREE.GridHelper(24, 24, '#536268', '#334147');
  grid.material.transparent = true;
  grid.material.opacity = .48;
  scene.add(grid);

  const ribs = new THREE.Group(), webs = new THREE.Group(), masonry = new THREE.Group();
  const bayRibs = new THREE.Group(), bayWebs = new THREE.Group(), bayMasonry = new THREE.Group();
  const frameRibs = new THREE.Group(), frameMasonry = new THREE.Group();
  scene.add(ribs, webs, masonry);
  const meshMat = (color, extras = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, ...extras });
  const ribMats = Object.fromEntries(profiles.map(({ key, color }) => [key, meshMat(color, { emissive: color, emissiveIntensity: .28 })]));
  const stone = meshMat('#80766b'), trim = meshMat('#9c8f80');
  const webMats = ['#9d8a77', '#887d78', '#9d8a77', '#887d78'].map(color => meshMat(color, { side: THREE.DoubleSide }));
  const glazing = new THREE.MeshBasicMaterial({ color: '#84bdb9', transparent: true, opacity: .18, side: THREE.DoubleSide, depthWrite: false });

  function mesh(group, geometry, material, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    group.add(m);
    return m;
  }
  function tube(group, points, radius, material) {
    const vertices = points.map(p => new THREE.Vector3(...p));
    const curve = new THREE.CatmullRomCurve3(vertices);
    return mesh(group, new THREE.TubeGeometry(curve, vertices.length * 2, radius, 8), material);
  }
  const ribRadius = { transverse: .12, diagonal: .115, clerestory: .095 };
  function rib(group, { key, points }) {
    const radius = ribRadius[key];
    const crown = (points.length - 1) / 2;
    // Build two halves to keep the pointed crown instead of smoothing across it.
    tube(group, points.slice(0, crown + 1), radius, ribMats[key]);
    tube(group, points.slice(crown), radius, ribMats[key]);
    mesh(group, new THREE.SphereGeometry(radius, 12, 8), ribMats[key], ...points[crown]);
  }
  function panelGeometry(edge) {
    const { vertices, indices } = sampleWeb(edge, params);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }
  function buildClerestory() {
    // Glaze one full wall bay up to the very same outline as the formeret.
    const { h, y, lead } = dimensions('clerestory', params);
    const half = halfSpans.clerestory;
    const glass = new THREE.Shape();
    glass.moveTo(-half, SILL);
    for (const [u, v] of sampleArch('clerestory', params)) glass.lineTo(u, y + v);
    glass.lineTo(half, SILL);
    glass.closePath();
    mesh(bayMasonry, new THREE.ShapeGeometry(glass), glazing, -A, 0, 0).rotation.y = -Math.PI / 2;
    mesh(bayMasonry, new THREE.BoxGeometry(.4, .14, half * 2), trim, -A, SILL, 0);
    for (const z of [-half / 2, 0, half / 2]) {
      const top = y + archHeight(half, h, z, lead) - .03;
      mesh(bayMasonry, new THREE.BoxGeometry(.09, top - SILL, .07), trim, -A, (top + SILL) / 2, z);
    }
  }
  function rebuildTemplates() {
    for (const group of [bayRibs, bayWebs, bayMasonry, frameRibs, frameMasonry]) {
      for (const child of group.children) child.geometry.dispose();
      group.clear();
    }
    const paths = ribPaths(params);
    paths.frame.forEach(path => rib(frameRibs, path));
    paths.bay.forEach(path => rib(bayRibs, path));
    mesh(bayRibs, new THREE.SphereGeometry(.22, 20, 12), ribMats.diagonal, 0, SPRING + params.diagonal, 0);
    webMats.forEach((mat, edge) => mesh(bayWebs, panelGeometry(edge), mat));
    for (const x of [-A, A]) {
      for (const { key } of profiles) {
        const { y, lead } = dimensions(key, params);
        const radius = ribRadius[key];
        if (lead) mesh(frameRibs, new THREE.CylinderGeometry(radius, radius, lead, 8), ribMats[key], x, y + lead / 2);
      }
      mesh(frameMasonry, new THREE.CylinderGeometry(.34, .43, SPRING, 10), stone, x, SPRING / 2);
      mesh(frameMasonry, new THREE.CylinderGeometry(.54, .42, .3, 10), trim, x, SPRING - .15);
      mesh(frameMasonry, new THREE.BoxGeometry(1.05, .2, 1.05), trim, x, .1);
    }
    mesh(frameMasonry, new THREE.BoxGeometry(.16, SPRING - SILL, .13), trim, -A, (SPRING + SILL) / 2);
    buildClerestory();
  }

  function rebuildLayout() {
    for (const group of [ribs, webs, masonry]) group.clear();
    const { centers, frames } = naveLayout(bayCount);
    function place(template, group, z) {
      // Object clones share the template's geometries and materials.
      const copy = template.clone();
      copy.position.z = z;
      group.add(copy);
    }
    for (const z of centers) {
      place(bayRibs, ribs, z);
      place(bayWebs, webs, z);
      place(bayMasonry, masonry, z);
    }
    for (const z of frames) {
      place(frameRibs, ribs, z);
      place(frameMasonry, masonry, z);
    }
    grid.scale.z = Math.max(1, (2 * bayCount * B + 10) / 24);
  }
  for (const input of [websInput, masonryInput]) input.addEventListener('change', schedule);
  let pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      if (geometryDirty) { rebuildTemplates(); geometryDirty = false; layoutDirty = true; }
      if (layoutDirty) { rebuildLayout(); layoutDirty = false; }
      webs.visible = websInput.checked;
      masonry.visible = masonryInput.checked;
      renderer.render(scene, camera);
    });
  }
  setView('inside');
  new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = viewport;
    if (!width || !height) return;
    camera.aspect = width / height;
    updateLens();
    renderer.setSize(width, height, false);
    schedule();
  }).observe(viewport);

  return {
    updateGeometry(nextParams) {
      params = nextParams;
      geometryDirty = true;
      schedule();
    },
    setBayCount(count) {
      if (bayCount === count) return;
      bayCount = count;
      layoutDirty = true;
      if (activePreset) setView(activePreset);
      schedule();
    },
  };
}
