import assert from 'node:assert/strict';
import test from 'node:test';
import SysMLV2Loader from '../src/SysMLV2Loader.js';

const source = `\npackage AnimationTest {\n  part def Body;\n  part testBody : Body {\n    attribute geometry = "sphere";\n    attribute radius = 2.0;\n    attribute orbitRadius = 5.0;\n    attribute orbitPeriod = 10.0;\n    attribute rotationPeriod = 5.0;\n  }\n}`;

test('translates parts to Three.js meshes and advances animation by delta time', () => {
  const loader = new SysMLV2Loader();
  const scene = loader.parse(source);
  const bodyMesh = scene.getObjectByName('testBody');
  const orbitPivot = scene.getObjectByName('testBody::orbit');
  assert.ok(bodyMesh?.isMesh);
  assert.equal(bodyMesh.geometry.parameters.radius, 2);
  assert.equal(orbitPivot.position.y, 0);
  loader.update(2.5);
  assert.ok(Math.abs(bodyMesh.rotation.y - Math.PI) < 1e-10);
  assert.ok(Math.abs(orbitPivot.rotation.y - (Math.PI / 2)) < 1e-10);
});

test('rejects unsupported geometry instead of silently substituting it', () => {
  const loader = new SysMLV2Loader();
  assert.throws(() => loader.parse('package Bad { part def Body; part object : Body { attribute geometry = "pyramid"; } }'),
    /Géométrie inconnue "pyramid"/);
});
