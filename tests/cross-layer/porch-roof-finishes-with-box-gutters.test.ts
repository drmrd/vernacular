import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  colorFromHex,
  deriveSceneGraph,
  porchRoofFormChange,
  solidTreatment,
  surfaceKey,
  withoutStrayPorchGutters,
  type PeriodId,
  type Porch,
  type PorchRoofShape,
  type PorchSceneNode,
  type Project,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { PORCH_GUTTER, withPorchGutters } from '../../core/porch/porch-gutter-samples-test-support'
import { samplePorch } from '../../core/porch/porch-samples-test-support'
import { pickScene } from '../../engine'
import { sceneOnce } from '../../engine/testing'
import { worldAt } from '../../engine/scene/wall-winding-test-support'
import { GROUND_ID, houseWithPorch } from './porch-in-the-scene-test-support'
import { onFloor } from './roof-and-chimney-in-the-scene-test-support'

// The finish of one roof plane (ADR-0301) and the lining of a box gutter (ADR-0307) on one porch.

const PORCH_ID = 'porch-sample'
const WHOLE_ROOF = `porch-roof:${PORCH_ID}`
const LINING = `porch-gutter:${PORCH_ID}`
const ROOF_DECK = `porch-roof-deck:${PORCH_ID}`
const EYE_HEIGHT_MM = 6000
const SAGE = '#9aa583'
const CREAM = '#efe6cf'
const BRICK = '#8a4b3a'

const guttered = (): Porch =>
  withPorchGutters(samplePorch(), {
    south: PORCH_GUTTER,
    east: PORCH_GUTTER,
    west: PORCH_GUTTER,
  })

/** The guttered porch as a press on a roof form leaves it. */
function inForm(shape: PorchRoofShape, period: PeriodId = 'victorian'): Porch {
  const { outline, roof } = porchRoofFormChange(guttered(), shape, period)
  return { ...guttered(), outline: withoutStrayPorchGutters(outline), roof }
}

function withFlatTop(): Porch {
  const profile = { breaks: [{ height: 600, pitchAbove: 0 }] }
  return { ...guttered(), roof: { pitch: 3, overhang: 60, profile } }
}

function housePainted(porch: Porch, paint: Record<string, SurfaceTreatment>): Project {
  const house = onFloor(houseWithPorch(), GROUND_ID, (floor) => ({ ...floor, porches: [porch] }))
  return { ...house, paint }
}

/** The colors drawn on each surface of the roof, by its key, with the lining among them. */
function colorsOnTheRoof(project: Project): Record<string, string[]> {
  const { root } = sceneOnce(deriveSceneGraph(project), { paint: project.paint })
  const colors: Record<string, string[]> = {}
  root.traverse((object) => {
    const surface = object.userData.surface as SurfaceRef | undefined
    if (!(object instanceof THREE.Mesh) || surface === undefined) return
    const key = surfaceKey(surface)
    if (!/^porch-(roof|gutter)/.test(key)) return
    const { color } = object.material as THREE.MeshStandardMaterial
    colors[key] = [...new Set([...(colors[key] ?? []), `#${color.getHexString()}`])]
  })
  return colors
}

function planeKeysOf(project: Project): string[] {
  const [porch] = deriveSceneGraph(project).elements.porch as PorchSceneNode[]
  return [...new Set((porch?.roof?.planes ?? []).map(({ surface }) => surfaceKey(surface)))]
}

const inColor = (hex: string): SurfaceTreatment => solidTreatment(colorFromHex(hex), 'matte')

describe('the roof of a porch with box gutters, a finish, and a finish on one plane', () => {
  it.each<[string, Porch, string]>([
    ['a hip', inForm('hip'), `${WHOLE_ROOF}:south`],
    ['a gable', inForm('gable'), `${WHOLE_ROOF}:east`],
    ['a shed', inForm('shed'), `${WHOLE_ROOF}:south`],
    ['a mansard', inForm('mansard', 'modern'), `${WHOLE_ROOF}:south:upper-1`],
    ['a mansard with a flat top', withFlatTop(), ROOF_DECK],
  ])('draws the lining, that plane, and the other planes each in its own on %s', (...row) => {
    const [, porch, ownKey] = row
    const project = housePainted(porch, {
      [WHOLE_ROOF]: inColor(SAGE),
      [ownKey]: inColor(CREAM),
      [LINING]: inColor(BRICK),
    })
    const others = planeKeysOf(project).filter((key) => key !== ownKey)

    expect(colorsOnTheRoof(project)).toEqual({
      ...Object.fromEntries(others.map((key) => [key, [SAGE]])),
      [ownKey]: [CREAM],
      [LINING]: [BRICK],
    })
  })
})

describe('the box gutters of a porch while the roofs are hidden', () => {
  const graph = deriveSceneGraph(housePainted(guttered(), {}))
  const surfaceUnder = (showRoof: boolean, place: { x: number; y: number }) => {
    const { root } = sceneOnce(graph, { showRoof })
    root.updateMatrixWorld(true)
    const down = new THREE.Raycaster(worldAt(place, EYE_HEIGHT_MM), new THREE.Vector3(0, -1, 0))
    return pickScene(down, root).surface
  }

  it('cannot be clicked, and a click on the deck under the roof reaches it', () => {
    const [onTheTrough, onTheSlope] = [
      { x: 1000, y: -225 },
      { x: 3000, y: 1200 },
    ]

    expect(surfaceUnder(true, onTheTrough)?.kind).toBe('porch-gutter')
    expect(surfaceUnder(true, onTheSlope)?.kind).toBe('porch-roof')
    expect(surfaceUnder(false, onTheTrough) ?? undefined).toBeUndefined()
    expect(surfaceUnder(false, onTheSlope)?.kind).toBe('porch-floor')
  })
})
