import { describe, expect, it } from 'vitest'
import { BUILTIN_ELEMENT_KINDS } from '../../core'
import { houseFloor, houseProject, southBay } from '../../core/bay/bay-house-test-support'
import { deriveSceneGraph } from '../../core/scene/scene-graph'
import { planFitBounds } from './fit'

describe('framing a floor that has a bay', () => {
  it('gives a box that holds the walls and the front of the bay', () => {
    const graph = deriveSceneGraph(houseProject(houseFloor([southBay()])))

    const box = planFitBounds(graph, BUILTIN_ELEMENT_KINDS)

    // The front corners of the sample bay are (3400, -600) and (4600, -600), south of the wall at y = 0.
    expect(box).not.toBeNull()
    expect(box?.min.y).toBeLessThanOrEqual(-600)
    expect(box?.min.x).toBeLessThanOrEqual(0)
    expect(box?.max.x).toBeGreaterThanOrEqual(8000)
    expect(box?.max.y).toBeGreaterThanOrEqual(6000)
  })

  it('frames a floor whose only bay is set aside, without failing', () => {
    const graph = deriveSceneGraph(houseProject(houseFloor([southBay({ width: 7800 })])))

    expect(planFitBounds(graph, BUILTIN_ELEMENT_KINDS)).not.toBeNull()
  })
})
