import {
  AmbientLight,
  Color,
  GridHelper,
  PerspectiveCamera,
  PointLight,
  Scene,
  Timer,
  Vector3,
  WebGLRenderer
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import SysMLV2Loader from './SysMLV2Loader.js';
import './style.css';

const elements = {
  viewport: document.getElementById('viewport'),
  status: document.getElementById('status'),
  statusIndicator: document.getElementById('status-indicator'),
  reload: document.getElementById('reload'),
  partTree: document.getElementById('part-tree'),
  partCount: document.getElementById('part-count'),
  animationCount: document.getElementById('animation-count'),
  animationList: document.getElementById('animation-list'),
  resetCamera: document.getElementById('reset-camera'),
  toggleGrid: document.getElementById('toggle-grid')
};

for (const [name, element] of Object.entries(elements)) {
  if (!element) {
    throw new Error(`L’élément d’interface requis "${name}" est absent.`);
  }
}

const scene = new Scene();
scene.background = new Color('#0b111e');
scene.add(new AmbientLight(0xffffff, 1.2));

const keyLight = new PointLight(0xffffff, 125);
keyLight.position.set(-4, 10, 9);
scene.add(keyLight);

const fillLight = new PointLight(0x5c82ff, 30);
fillLight.position.set(9, -4, -7);
scene.add(fillLight);

const grid = new GridHelper(40, 40, 0x29414e, 0x1b2b3b);
grid.position.y = -0.03;
grid.visible = false;
grid.material.transparent = true;
grid.material.opacity = 0.38;
grid.material.depthWrite = false;
scene.add(grid);

const camera = new PerspectiveCamera(48, 1, 0.1, 1000);
const initialCameraPosition = new Vector3(0, 12, 24);
camera.position.copy(initialCameraPosition);

const renderer = new WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = 'srgb';
elements.viewport.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 5;
controls.maxDistance = 70;

const loader = new SysMLV2Loader();
const timer = new Timer();
timer.connect(document);
let activeScene = null;
let selectedPartButton = null;

function resize() {
  const { clientWidth: width, clientHeight: height } = elements.viewport;
  if (!width || !height) {
    return;
  }
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
}

function countParts(parts) {
  return parts.reduce((total, part) => total + 1 + countParts(part.children), 0);
}

function focusPart(path, button) {
  const object = activeScene?.getObjectByName(`${path}::frame`);
  if (!object) {
    return;
  }

  const target = object.getWorldPosition(new Vector3());
  const offset = camera.position.clone().sub(controls.target);
  if (offset.length() < 5) {
    offset.copy(initialCameraPosition);
  }
  controls.target.copy(target);
  camera.position.copy(target).add(offset);
  controls.update();

  selectedPartButton?.classList.remove('is-selected');
  selectedPartButton = button;
  selectedPartButton.classList.add('is-selected');
}

function appendPart(part, parent) {
  const item = document.createElement('li');
  item.className = 'tree-node';

  const button = document.createElement('button');
  button.className = 'part-item';
  button.type = 'button';
  button.dataset.target = part.path;
  button.title = `${part.name} : ${part.type}`;

  const icon = document.createElement('span');
  icon.className = `part-icon ${part.attributes.geometry ?? 'sphere'}`;
  icon.setAttribute('aria-hidden', 'true');

  const name = document.createElement('span');
  name.className = 'part-name';
  name.textContent = part.name;

  const type = document.createElement('span');
  type.className = 'part-type';
  type.textContent = part.type;

  button.append(icon, name, type);
  button.addEventListener('click', () => focusPart(part.path, button));
  item.appendChild(button);

  if (part.children.length > 0) {
    const children = document.createElement('ul');
    children.className = 'part-children';
    for (const child of part.children) {
      appendPart(child, children);
    }
    item.appendChild(children);
  }

  parent.appendChild(item);
}

function populateInspector(model) {
  elements.partTree.replaceChildren();
  for (const part of model.parts) {
    appendPart(part, elements.partTree);
  }
  elements.partCount.textContent = String(countParts(model.parts));
  elements.animationCount.textContent = String(model.animations.length);
  elements.animationList.replaceChildren();

  if (model.animations.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'tree-empty';
    empty.textContent = 'Aucune animation déclarée.';
    elements.animationList.appendChild(empty);
    return;
  }

  for (const animation of model.animations) {
    const item = document.createElement('li');
    item.className = 'animation-item';

    const glyph = document.createElement('span');
    glyph.className = 'animation-glyph';
    glyph.textContent = animation.type === 'orbit' ? '↻' : '⟳';
    glyph.setAttribute('aria-hidden', 'true');

    const description = document.createElement('span');
    const target = document.createElement('strong');
    target.textContent = animation.target;
    const type = document.createElement('small');
    type.textContent = animation.type === 'orbit' ? 'Orbital rotation' : 'Rotation propre';
    description.append(target, type);

    const period = document.createElement('span');
    period.className = 'animation-period';
    period.textContent = `${animation.period}s`;

    item.append(glyph, description, period);
    elements.animationList.appendChild(item);
  }
}

async function loadModel() {
  elements.reload.disabled = true;
  elements.status.textContent = 'Analyse du modèle SysML…';
  elements.statusIndicator.classList.remove('is-error');

  try {
    const loadedScene = await loader.loadAsync('/examples/solar-system.sysml');
    if (activeScene) {
      scene.remove(activeScene);
      activeScene.traverse((object) => {
        if (object.isMesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          for (const material of materials) {
            material.dispose();
          }
        }
      });
    }
    activeScene = loadedScene;
    scene.add(activeScene);
    selectedPartButton = null;
    populateInspector(loader.model);
    elements.status.textContent = 'Modèle chargé et animé';
  } catch (error) {
    elements.status.textContent = `Échec : ${error.message}`;
    elements.statusIndicator.classList.add('is-error');
    console.error(error);
  } finally {
    elements.reload.disabled = false;
  }
}

elements.reload.addEventListener('click', loadModel);
elements.resetCamera.addEventListener('click', () => {
  camera.position.copy(initialCameraPosition);
  controls.target.set(0, 0, 0);
  controls.update();
  selectedPartButton?.classList.remove('is-selected');
  selectedPartButton = null;
});
elements.toggleGrid.addEventListener('click', () => {
  grid.visible = !grid.visible;
  elements.toggleGrid.setAttribute('aria-pressed', String(grid.visible));
});
window.addEventListener('resize', resize);

resize();
await loadModel();

renderer.setAnimationLoop((time) => {
  timer.update(time);
  if (activeScene) {
    loader.update(timer.getDelta());
  }
  controls.update();
  renderer.render(scene, camera);
});
