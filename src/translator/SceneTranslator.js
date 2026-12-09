import { BoxGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry } from 'three';

function createGeometry(attributes) {
  const geometry = attributes.geometry ?? 'sphere';
  if (geometry === 'sphere') {
    const radius = attributes.radius ?? 1;
    if (typeof radius !== 'number' || radius <= 0) {
      throw new Error('La convention geometry="sphere" exige un radius strictement positif.');
    }
    return new SphereGeometry(radius, 32, 24);
  }
  if (geometry === 'box') {
    const width = attributes.width ?? 1;
    const height = attributes.height ?? 1;
    const depth = attributes.depth ?? 1;
    if ([width, height, depth].some((value) => typeof value !== 'number' || value <= 0)) {
      throw new Error('La convention geometry="box" exige width, height et depth strictement positifs.');
    }
    return new BoxGeometry(width, height, depth);
  }
  throw new Error(`Géométrie inconnue "${geometry}". Les valeurs prises en charge sont "sphere" et "box".`);
}

function positionValue(attributes, name) {
  const value = attributes[name] ?? 0;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`L’attribut ${name} doit être un nombre fini.`);
  }
  return value;
}

export default class SceneTranslator {
  translate(model) {
    const root = new Group();
    root.name = 'SysML Scene';
    const targets = new Map();

    const addPart = (part, parent) => {
      const orbitPivot = new Group();
      orbitPivot.name = `${part.path}::orbit`;
      parent.add(orbitPivot);

      const bodyFrame = new Group();
      bodyFrame.name = `${part.path}::frame`;
      const orbitRadius = positionValue(part.attributes, 'orbitRadius');
      if (orbitRadius < 0) {
        throw new Error(`L’attribut orbitRadius de "${part.path}" doit être positif ou nul.`);
      }
      bodyFrame.position.set(
        part.attributes.orbitRadius !== undefined ? orbitRadius : positionValue(part.attributes, 'positionX'),
        positionValue(part.attributes, 'positionY'),
        positionValue(part.attributes, 'positionZ')
      );
      orbitPivot.add(bodyFrame);

      let animationTarget = bodyFrame;
      if (part.attributes.geometry !== 'group') {
        const mesh = new Mesh(createGeometry(part.attributes), new MeshStandardMaterial({ color: part.attributes.color ?? '#d8e6ff' }));
        mesh.name = part.path;
        bodyFrame.add(mesh);
        animationTarget = mesh;
      }
      targets.set(part.path, { orbitPivot, mesh: animationTarget });

      for (const child of part.children) {
        addPart(child, bodyFrame);
      }
    };

    for (const part of model.parts) {
      addPart(part, root);
    }
    return { scene: root, targets };
  }
}
