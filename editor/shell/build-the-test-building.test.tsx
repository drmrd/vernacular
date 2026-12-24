import { beforeAll, describe, expect, it, vi } from 'vitest'
import { everyRoofProject } from '../../bridge/react/every-roof-harness-fixtures'
import { BUILTIN_ELEMENT_KINDS, deriveSceneGraph, type Point, type Project } from '../../core'
import { planHitTest } from '../plan/plan-hit-test'
import { openTheEditorOnANewProject } from './test-building-editor-test-support'
import { floorsInNormalForm, projectInNormalForm } from './test-building-normal-form-test-support'
import { buildTheTestBuilding } from './test-building-steps-test-support'

const BUILD_LIMIT_MS = 240_000
const COVERED_ROOF_CENTER: Point = { x: 5000, y: 5000 }
const HIT_TOLERANCE_MM = 50
const FLOOR_PARTS = ['walls', 'bays', 'openings', 'roofs', 'porches', 'rest']
// The default 2438 mm ceiling and the 250 mm floor structure on it. The editor has no control for
// an elevation, and the upper floor of the harness building stands higher.
const ADDED_FLOOR_ELEVATION_MM = 2688

/** The scene harness building with its upper floor where Add floor puts one. */
function harnessAsTheEditorStacksIt(): Project {
  const harness = everyRoofProject()
  const floors = harness.floors.map((floor) =>
    floor.elevation > 0 ? { ...floor, elevation: ADDED_FLOOR_ELEVATION_MM } : floor,
  )
  return { ...harness, floors }
}

describe('a person with the tools of the editor builds the whole test building', () => {
  const harness = harnessAsTheEditorStacksIt()
  let built: Readonly<Project>
  let refusals: readonly string[]

  beforeAll(async () => {
    // jsdom has no canvas context and writes an error each time the plan asks for one.
    const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const editor = openTheEditorOnANewProject()
    await buildTheTestBuilding()
    built = editor.project()
    refusals = editor.refusals()
    context.mockRestore()
  }, BUILD_LIMIT_MS)

  it('is refused no press, choice, or entry', () => {
    expect(refusals).toEqual([])
  })

  it('makes as many floors as the scene harness building has', () => {
    expect(built.floors).toHaveLength(harness.floors.length)
  })

  it.each(FLOOR_PARTS)('makes the %s of both floors of the scene harness building', (part) => {
    expect(floorsInNormalForm(built).map((floor) => floor[part])).toStrictEqual(
      floorsInNormalForm(harness).map((floor) => floor[part]),
    )
  })

  it('sets the units, the ground level, the chimney stacks, and the room purposes of that building', () => {
    expect(projectInNormalForm(built)).toStrictEqual(projectInNormalForm(harness))
  })

  it('answers a click over the roof that the main roof covers from the plan without throwing', () => {
    const graph = deriveSceneGraph(built, BUILTIN_ELEMENT_KINDS)
    const selectables = { graph, kinds: BUILTIN_ELEMENT_KINDS, hiddenNodeIds: new Set<string>() }

    expect(() => planHitTest(selectables, COVERED_ROOF_CENTER, HIT_TOLERANCE_MM)).not.toThrow()
  })
})
