function findAll(node, type, results = []) {
  if (node.type === type) {
    results.push(node);
  }
  for (const child of node.children) {
    findAll(child, type, results);
  }
  return results;
}

function findFirst(node, type) {
  if (node.type === type) {
    return node;
  }
  for (const child of node.children) {
    const result = findFirst(child, type);
    if (result) {
      return result;
    }
  }
  return null;
}

function findDirectDescendants(node, type, results = []) {
  for (const child of node.children) {
    if (child.type === type) {
      results.push(child);
    } else if (child.type !== 'partUsage') {
      findDirectDescendants(child, type, results);
    }
  }
  return results;
}

function nameFromDeclaration(node, declarationType) {
  const declaration = findFirst(node, declarationType);
  const identification = declaration && findFirst(declaration, 'identification');
  const name = identification && findFirst(identification, 'name');
  return name?.text ?? null;
}

function partTypeFromUsage(node) {
  const declaration = findFirst(node, 'usageDeclaration');
  const specialization = declaration && findFirst(declaration, 'featureSpecializationPart');
  const qualifiedName = specialization && findFirst(specialization, 'qualifiedName');
  return qualifiedName?.text ?? null;
}

function attributeValue(node) {
  const valuePart = findFirst(node, 'valuePart');
  if (!valuePart) {
    return undefined;
  }

  for (const type of ['literalInteger', 'literalReal', 'literalBoolean', 'literalString']) {
    const literal = findFirst(valuePart, type);
    if (!literal) {
      continue;
    }
    if (type === 'literalInteger' || type === 'literalReal') {
      const value = Number(literal.text);
      if (!Number.isFinite(value)) {
        throw new Error(`Valeur numérique invalide pour l’attribut ${node.text}.`);
      }
      return value;
    }
    if (type === 'literalBoolean') {
      return literal.text === 'true';
    }
    try {
      return JSON.parse(literal.text);
    } catch (error) {
      throw new Error(`Chaîne SysML invalide dans l’attribut ${node.text}.`, { cause: error });
    }
  }

  return undefined;
}

function attributesForUsage(node) {
  const attributes = {};
  for (const attributeNode of findDirectDescendants(node, 'attributeUsage')) {
    const name = nameFromDeclaration(attributeNode, 'usageDeclaration');
    if (!name) {
      continue;
    }
    const value = attributeValue(attributeNode);
    if (value !== undefined) {
      attributes[name] = value;
    }
  }
  return attributes;
}

function makeAnimations(part) {
  const animations = [];
  const orbitPeriod = part.attributes.orbitPeriod;
  if (orbitPeriod !== undefined) {
    const orbitRadius = part.attributes.orbitRadius;
    if (typeof orbitPeriod !== 'number' || orbitPeriod <= 0) {
      throw new Error(`orbitPeriod de "${part.path}" doit être un nombre positif exprimé en secondes.`);
    }
    if (typeof orbitRadius !== 'number' || orbitRadius < 0) {
      throw new Error(`orbitRadius de "${part.path}" doit être un nombre positif ou nul.`);
    }
    animations.push({ type: 'orbit', target: part.path, period: orbitPeriod, radius: orbitRadius, axis: part.attributes.orbitAxis ?? 'y' });
  }

  const rotationPeriod = part.attributes.rotationPeriod;
  if (rotationPeriod !== undefined) {
    if (typeof rotationPeriod !== 'number' || rotationPeriod <= 0) {
      throw new Error(`rotationPeriod de "${part.path}" doit être un nombre positif exprimé en secondes.`);
    }
    animations.push({ type: 'rotation', target: part.path, period: rotationPeriod, axis: part.attributes.rotationAxis ?? 'y' });
  }
  return animations;
}

export default class ModelExtractor {
  extract(ast) {
    const definitionKinds = [
      ['partDefinition', 'part'],
      ['itemDefinition', 'item'],
      ['attributeDefinition', 'attribute'],
      ['connectionDefinition', 'connection'],
      ['enumerationDefinition', 'enum']
    ];
    const definitions = [];
    const definitionNames = new Set();
    for (const [rule, kind] of definitionKinds) {
      for (const definitionNode of findAll(ast, rule)) {
        const name = nameFromDeclaration(definitionNode, 'definitionDeclaration');
        if (!name) {
          continue;
        }
        if (kind === 'part' && definitionNames.has(name)) {
          throw new Error(`La définition de part "${name}" est déclarée plusieurs fois.`);
        }
        if (kind === 'part') {
          definitionNames.add(name);
        }
        definitions.push({ name, kind });
      }
    }

    const parts = [];
    const instancePaths = new Set();
    const buildUsage = (usageNode, parentPath) => {
      const name = nameFromDeclaration(usageNode, 'usageDeclaration');
      if (!name) {
        throw new Error(`Une utilisation de part sans nom n’est pas prise en charge : ${usageNode.text}`);
      }
      const path = parentPath ? `${parentPath}.${name}` : name;
      if (instancePaths.has(path)) {
        throw new Error(`L’utilisation "${path}" est déclarée plusieurs fois.`);
      }
      instancePaths.add(path);
      const type = partTypeFromUsage(usageNode);
      if (!type) {
        throw new Error(`La part "${path}" doit référencer une définition de part avec ":" .`);
      }
      if (!definitionNames.has(type)) {
        throw new Error(`La part "${path}" référence la définition inconnue "${type}".`);
      }

      const part = { name, path, type, attributes: attributesForUsage(usageNode), children: [] };
      for (const childUsage of findDirectDescendants(usageNode, 'partUsage')) {
        part.children.push(buildUsage(childUsage, path));
      }
      return part;
    };

    const collectTopLevelUsages = (node, insidePartDefinition = false) => {
      if (node.type === 'partDefinition') {
        for (const child of node.children) {
          collectTopLevelUsages(child, true);
        }
        return;
      }
      if (node.type === 'partUsage') {
        if (!insidePartDefinition) {
          parts.push(buildUsage(node, ''));
        }
        return;
      }
      for (const child of node.children) {
        collectTopLevelUsages(child, insidePartDefinition);
      }
    };
    collectTopLevelUsages(ast);

    const animations = [];
    const addPartAnimations = (part) => {
      animations.push(...makeAnimations(part));
      for (const child of part.children) {
        addPartAnimations(child);
      }
    };
    for (const part of parts) {
      addPartAnimations(part);
    }

    return {
      definitions,
      imports: findAll(ast, 'importRule').map((node) => node.text),
      connections: findAll(ast, 'connectionUsage').map((node) => node.text),
      parts,
      animations
    };
  }
}
