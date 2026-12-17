import { describe, it, expect } from 'vitest'
import { decodeDocument, type Project, type SurfaceRef } from '../../core'
import { versionFixtureBytes } from '../../tests/fixtures/projects/versions'
import { PhysicalMaterialProvider } from './physical-material-provider'

// Floors saved by the released version 19 hold a plank pattern at scale 150. That scale has
// always meant 150 mm planks, so the floor must still draw two courses of 150 mm in one repeat.

const SAVED_PLANK_SCALE = 150
const COURSES_IN_ONE_REPEAT = 2

function savedProject(): Project {
  const result = decodeDocument(versionFixtureBytes(19))
  if (!result.ok) throw new Error(`the version 19 fixture did not load: ${result.failure.kind}`)
  return result.value.project
}

function plankFloorOf(project: Project): Extract<SurfaceRef, { kind: 'floor' }> {
  const [key] = Object.entries(project.paint ?? {}).find(
    ([, treatment]) => treatment.kind === 'pattern' && treatment.patternId === 'plank',
  ) ?? [undefined]
  if (key === undefined) throw new Error('the version 19 fixture has no plank floor')
  return { kind: 'floor', floorId: key.replace(/^floor:/, '') }
}

describe('a plank floor saved by an earlier version', () => {
  it('draws courses 150 millimeters wide', () => {
    const project = savedProject()
    const floor = plankFloorOf(project)

    const placement = new PhysicalMaterialProvider({ paint: project.paint ?? {} }).placement(
      'top',
      floor,
    )

    expect(project.paint?.[`floor:${floor.floorId}`]).toMatchObject({ scale: SAVED_PLANK_SCALE })
    expect(placement?.tileSize.height).toBe(SAVED_PLANK_SCALE * COURSES_IN_ONE_REPEAT)
  })
})
