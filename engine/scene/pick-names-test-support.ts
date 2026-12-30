import type * as THREE from 'three'

import { pickScene, type ScenePick } from './pick-scene'

/** What a pick names, without the place of the hit, which differs between rays to one surface. */
export const namesOf = ({ element, surface }: ScenePick) => ({ element, surface })

export const pickedNames = (raycaster: THREE.Raycaster, root: THREE.Object3D) =>
  namesOf(pickScene(raycaster, root))
