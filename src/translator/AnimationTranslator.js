const AXES = {
  x: [1, 0, 0],
  y: [0, 1, 0],
  z: [0, 0, 1]
};

export default class AnimationTranslator {
  create(animations, targets) {
    const tracks = animations.map((animation) => {
      const target = targets.get(animation.target);
      if (!target) {
        throw new Error(`Cible d’animation introuvable : "${animation.target}".`);
      }
      if (!Number.isFinite(animation.period) || animation.period <= 0) {
        throw new Error(`La période d’animation de "${animation.target}" doit être positive.`);
      }
      const axis = AXES[animation.axis];
      if (!axis) {
        throw new Error(`Axe d’animation invalide "${animation.axis}" pour "${animation.target}".`);
      }
      const object = animation.type === 'rotation' ? target.mesh : animation.type === 'orbit' ? target.orbitPivot : null;
      if (!object) {
        throw new Error(`Type d’animation non pris en charge : "${animation.type}".`);
      }
      return { object, axis, radiansPerSecond: (Math.PI * 2) / animation.period };
    });

    return {
      update(deltaSeconds) {
        if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) {
          throw new Error('Le delta d’animation doit être un nombre positif ou nul.');
        }
        for (const track of tracks) {
          track.object.rotation.x += track.axis[0] * track.radiansPerSecond * deltaSeconds;
          track.object.rotation.y += track.axis[1] * track.radiansPerSecond * deltaSeconds;
          track.object.rotation.z += track.axis[2] * track.radiansPerSecond * deltaSeconds;
        }
      }
    };
  }
}
