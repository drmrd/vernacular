// Reads the selection outline off the scene the live view draws. The scene is read
// structurally, so the bridge stays off three.

interface DrawnObject {
  type: string
  geometry?: { attributes: { position: { count: number } } }
  matrixWorld: { elements: number[] }
  updateWorldMatrix(updateParents: boolean, updateChildren: boolean): void
}

/** The persistent scene that the canvas draws. */
export interface DrawnScene {
  updateMatrixWorld(): void
  traverseVisible(callback: (object: DrawnObject) => void): void
}

/** One entry of an outline: how many points its line has, and how high its source stands. */
export interface OutlineLine {
  points: number
  elevation: number
}

const WORLD_Y = 13

/** The line segments drawn in `scene`, in an order that does not depend on how they were added. */
export function outlineLines(scene: DrawnScene): OutlineLine[] {
  const lines: OutlineLine[] = []
  scene.updateMatrixWorld()
  scene.traverseVisible((object) => {
    if (object.type !== 'LineSegments') return
    object.updateWorldMatrix(true, false)
    lines.push({
      points: object.geometry!.attributes.position.count,
      elevation: object.matrixWorld.elements[WORLD_Y]!,
    })
  })
  return lines.sort((a, b) => a.elevation - b.elevation || a.points - b.points)
}
