# SysML v2 → Three.js Loader

Prototype d’un Loader Three.js qui parse un modèle textuel SysML v2, extrait les usages de parts et les traduit en graphe de scène et animations. Le projet se trouve dans le dossier `SysMLv2-ThreeJS-Loader/`.

## Structure du projet

```text
SysMLv2-ThreeJS-Loader/
├── index.html
├── package.json
├── src/
│   ├── main.js
│   ├── SysMLV2Loader.js
│   ├── parser/
│   │   ├── SysMLParser.js
│   │   └── ModelExtractor.js
│   └── translator/
│       ├── SceneTranslator.js
│       └── AnimationTranslator.js
├── examples/
│   └── solar-system.sysml
└── README.md
```

Le prototype conserve également `.gitignore`, `package-lock.json`, `src/style.css`, les grammaires sources dans `src/parser/grammar/` et les tests dans `test/`. Les fichiers JavaScript générés du parser sont ignorés par Git et recréés à l’installation.

## État du prototype

Le workspace était vide au démarrage. Il contient maintenant un premier prototype fonctionnel destiné à tester une scène solaire. L’analyse grammaticale s’appuie sur les grammaires ANTLR4 SysML v2 et KerML dérivées de la grammaire textuelle OMG KEBNF dans [Systems-Modeling/SysML-v2-Release](https://github.com/Systems-Modeling/SysML-v2-Release). Les grammaires ANTLR utilisées sont publiées par [daltskin/sysml-v2-grammar](https://github.com/daltskin/sysml-v2-grammar) sous licence MIT; le texte de la licence et les fichiers sources sont conservés dans `src/parser/grammar/`.

Le parseur généré reconnaît la grammaire SysML v2, mais l’extracteur ne donne une interprétation de scène qu’à un sous-ensemble : définitions de parts, usages typés imbriqués, attributs à valeurs littérales et connexions conservées sous forme textuelle. Ce prototype ne valide pas toute la conformité sémantique du standard.

## Installation et lancement

```sh
npm install
npm run dev
```

Ouvrir l’URL affichée par Vite. L’interface comprend l’explorateur de parts, le panneau d’informations et d’animations, une grille activable, le recentrage caméra et le rechargement du modèle. La caméra s’oriente par glisser-déposer et zoome à la molette.

`npm install` génère automatiquement le parser JavaScript ANTLR depuis les grammaires versionnées localement. Pour le regénérer manuellement :

```sh
npm run generate:parser
```

Les fichiers générés sont des sources JavaScript ANTLR utilisant le runtime `antlr4` version 4.13.2. Ils se trouvent dans `src/parser/generated/` après installation et ne sont pas versionnés.

## Architecture

- `src/SysMLV2Loader.js` étend `THREE.Loader` et orchestre parse, extraction, traduction et mise à jour des animations.
- `src/parser/SysMLParser.js` appelle l’analyseur issu de la grammaire et expose un AST générique avec diagnostics de syntaxe localisés.
- `src/parser/ModelExtractor.js` transforme l’AST en définitions, hiérarchie de parts, propriétés et animations indépendantes de Three.js.
- `src/translator/SceneTranslator.js` convertit les parts en `Group` et `Mesh`.
- `src/translator/AnimationTranslator.js` applique rotation et orbite de manière indépendante du nombre d’images par seconde.

## Conventions de prototype (non standard SysML)

Les mots-clés `package`, `part`, `part def`, `attribute` et leur syntaxe sont analysés selon la grammaire SysML v2. Les propriétés ci-dessous sont une convention de modélisation de ce projet, et **ne sont pas des mots-clés ni un métamodèle d’animation officiel SysML v2** :

| Attribut | Signification dans le prototype |
| --- | --- |
| `geometry` | `"sphere"`, `"box"` ou `"group"`; valeur par défaut `"sphere"` |
| `radius` | rayon d’une sphère, strictement positif |
| `width`, `height`, `depth` | dimensions positives d’une boîte |
| `color` | couleur reconnue par Three.js |
| `positionX`, `positionY`, `positionZ` | décalage initial local |
| `orbitRadius` | distance locale du centre de l’orbite |
| `orbitPeriod` | durée d’un tour complet, en secondes |
| `orbitAxis` | axe de l’orbite (`"x"`, `"y"` ou `"z"`, défaut `"y"`) |
| `rotationPeriod` | durée d’une rotation complète, en secondes |
| `rotationAxis` | axe de rotation (`"x"`, `"y"` ou `"z"`, défaut `"y"`) |

Une orbite crée un pivot parent et place l’objet à `orbitRadius` sur l’axe X local. Les usages de parts imbriqués forment la hiérarchie des transformations. L’animation est continue et répétée; aucune syntaxe d’animation supplémentaire ni mot-clé SysML imaginaire n’est introduit.

Les attributs géométriques de ce prototype sont volontairement une convention d’application minimale, pas une réimplémentation annoncée du métamodèle de géométrie SysML. L’utilisation directe des bibliothèques de géométrie normalisées SysML v2 et de leurs unités reste à étudier avant d’élargir le format.

## Vérification et limites

```sh
npm test
npm run build
```

Les tests vérifient le parsing de l’exemple avec la grammaire générée, l’extraction de parts imbriquées et de propriétés, les erreurs de syntaxe et de références, ainsi que la génération Three.js et le temps d’animation. La compilation de production ne valide pas le rendu WebGL dans tous les navigateurs.

Limites actuelles : seules les valeurs littérales simples sont extraites; les calculs, unités et références sémantiques ne sont pas évalués; les connexions sont préservées mais ne pilotent pas la scène; les usages contenus dans les définitions de parts ne sont pas encore instanciés automatiquement; seuls les volumes sphère et boîte sont traduits; rechargement signifie relecture du fichier d’exemple, pas surveillance à chaud des modifications locales. La grammaire complète génère actuellement un bundle JavaScript volumineux (environ 288 kB gzip).

## Références techniques

- [OMG SysML v2.0](https://www.omg.org/spec/SysML/2.0) — spécification formelle et grammaire textuelle.
- [SysML-v2-Release](https://github.com/Systems-Modeling/SysML-v2-Release) — KEBNF et exemples publiés par l’équipe Systems Modeling.
- [sysml-v2-grammar](https://github.com/daltskin/sysml-v2-grammar) — conversion ANTLR4 de la grammaire OMG; licence MIT.
- [Three.js Loader](https://threejs.org/docs/#api/en/loaders/Loader) — interface de chargement utilisée comme modèle.
