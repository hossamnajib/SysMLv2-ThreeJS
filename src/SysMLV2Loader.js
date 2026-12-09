import { FileLoader, Loader } from 'three';
import SysMLParser from './parser/SysMLParser.js';
import ModelExtractor from './parser/ModelExtractor.js';
import SceneTranslator from './translator/SceneTranslator.js';
import AnimationTranslator from './translator/AnimationTranslator.js';

export default class SysMLV2Loader extends Loader {
  constructor(manager) {
    super(manager);
    this.parser = new SysMLParser();
    this.extractor = new ModelExtractor();
    this.sceneTranslator = new SceneTranslator();
    this.animationTranslator = new AnimationTranslator();
    this.animationController = null;
    this.model = null;
  }

  load(url, onLoad, onProgress, onError) {
    const loader = new FileLoader(this.manager);
    loader.setPath(this.path);
    loader.setResponseType('text');
    loader.setRequestHeader(this.requestHeader);
    loader.setWithCredentials(this.withCredentials);
    loader.load(url, (source) => {
      try {
        onLoad(this.parse(source));
      } catch (error) {
        this.manager.itemError(url);
        if (onError) {
          onError(error);
        } else {
          queueMicrotask(() => {
            throw error;
          });
        }
      }
    }, onProgress, onError);
  }

  parse(source) {
    const ast = this.parser.parse(source);
    const model = this.extractor.extract(ast);
    const { scene, targets } = this.sceneTranslator.translate(model);
    this.animationController = this.animationTranslator.create(model.animations, targets);
    this.model = model;
    return scene;
  }

  update(deltaSeconds) {
    if (!this.animationController) {
      throw new Error('Aucun modèle n’a été chargé : appelez parse() ou load() avant update().');
    }
    this.animationController.update(deltaSeconds);
  }
}
