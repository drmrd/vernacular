import * as THREE from 'three'

import { materialGroups, readIndex, readPositions } from './geometry-assertions'

function heightsDrawnIn(mesh: THREE.Mesh, hex: string): number[] {
  const materials = [mesh.material].flat() as unknown as { color: THREE.Color }[]
  const index = readIndex(mesh.geometry)
  const points = readPositions(mesh.geometry)
  return materialGroups(mesh.geometry)
    .filter(({ materialIndex }) => `#${materials[materialIndex]!.color.getHexString()}` === hex)
    .flatMap(({ start, count }) =>
      Array.from({ length: count }, (_, at) => points[index[start + at] ?? start + at]!.y),
    )
}

/**
 * The height, to the millimeter, of the highest corner of a surface group drawn in the color, or
 * none when nothing is. Heights are those of the geometry, so they are true for a story at
 * elevation zero.
 */
export function topOfColor(root: THREE.Object3D, hex: string): number | undefined {
  const heights: number[] = []
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) heights.push(...heightsDrawnIn(object, hex))
  })
  return heights.length === 0 ? undefined : Math.round(Math.max(...heights))
}
