import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import SysMLParser, { SysMLSyntaxError } from '../src/parser/SysMLParser.js';
import ModelExtractor from '../src/parser/ModelExtractor.js';

const source = await readFile(new URL('../examples/solar-system.sysml', import.meta.url), 'utf8');

test('parses the SysML v2 example with the generated grammar', () => {
  const ast = new SysMLParser().parse(source);
  assert.equal(ast.type, 'rootNamespace');
  assert.ok(ast.children.length > 0);
});

test('parses imports, documentation, enums, item, attribute, and connection definitions', () => {
  const grammarSample = `\npackage SyntaxCoverage {\n  public import ScalarValues::*;\n  doc /* grammar coverage */;\n  enum def Status { ready; }\n  attribute def Scalar;\n  item def Payload;\n  connection def Link;\n  part def Node;\n}`;
  const ast = new SysMLParser().parse(grammarSample);
  const ruleTypes = new Set();
  const collectTypes = (node) => {
    ruleTypes.add(node.type);
    for (const child of node.children) collectTypes(child);
  };
  collectTypes(ast);
  for (const rule of ['importRule', 'documentation', 'enumerationDefinition', 'attributeDefinition', 'itemDefinition', 'connectionDefinition']) {
    assert.ok(ruleTypes.has(rule), `Expected syntax tree to include ${rule}`);
  }
});

test('extracts typed parts, hierarchy, attributes, and animation declarations', () => {
  const ast = new SysMLParser().parse(source);
  const model = new ModelExtractor().extract(ast);
  const solarSystem = model.parts[0];
  assert.equal(solarSystem.type, 'SolarSystemModel');
  assert.deepEqual(solarSystem.children.map((part) => part.name), ['sun', 'earth']);
  assert.equal(solarSystem.children[1].children[0].name, 'moon');
  assert.equal(solarSystem.children[1].attributes.color, '#2D6CDF');
  assert.deepEqual(model.animations.map(({ type, target, period }) => ({ type, target, period })), [
    { type: 'orbit', target: 'solarSystem.earth', period: 24 },
    { type: 'rotation', target: 'solarSystem.earth', period: 5 },
    { type: 'orbit', target: 'solarSystem.earth.moon', period: 4 },
    { type: 'rotation', target: 'solarSystem.earth.moon', period: 3 }
  ]);
});

test('reports malformed SysML with source locations', () => {
  assert.throws(() => new SysMLParser().parse('package Broken { part item : ; }'),
    (error) => error instanceof SysMLSyntaxError && /Ligne 1, colonne/.test(error.message));
});

test('rejects part usages that reference an undefined part definition', () => {
  const invalidModel = 'package Broken { part object : MissingType; }';
  const ast = new SysMLParser().parse(invalidModel);
  assert.throws(() => new ModelExtractor().extract(ast), /définition inconnue "MissingType"/);
});
