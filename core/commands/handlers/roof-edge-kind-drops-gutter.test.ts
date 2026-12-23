import { describe, expect, it } from 'vitest'
import type { Roof, RoofEdge, RoofEdgeKind } from '../../model/roof'
import type { Project } from '../../model/types'
import { gutteredHipRoof } from '../../roof/roof-gutter-samples-test-support'
import { setRoofEdgeKinds, setRoofForm } from './roof-commands'
import { GROUND_FLOOR_ID, projectWithRoofs, roofDispatcher } from './roof-commands-test-support'

const ROOF_ID = 'gutter-hip'
const GABLE_ENDS: Record<string, RoofEdgeKind> = { east: 'gable', west: 'gable' }
const PARAMETERS = { pitch: 0.5, overhang: 400, rakeOverhang: 400, plateHeight: 3000 }

function withoutGutterOn(edge: RoofEdge): RoofEdge {
  const bare = { ...edge }
  delete bare.gutter
  return bare
}

/** The guttered hip with each named edge given its new kind and no gutter. */
function guttersDropped(kinds: Record<string, RoofEdgeKind>): Roof {
  const roof = gutteredHipRoof()
  const outline = roof.outline.map((edge) => {
    const kind = kinds[edge.id]
    return kind === undefined ? edge : { ...withoutGutterOn(edge), kind }
  })
  return { ...roof, outline }
}

/** A house whose roof has a box gutter on every eave. */
function gutteredHouse() {
  const project = projectWithRoofs([gutteredHipRoof()])
  return { project, dispatcher: roofDispatcher(project) }
}

function groundRoof(project: Project): Roof | undefined {
  return project.floors[0]?.roofs?.[0]
}

const setKinds = (kinds: Record<string, RoofEdgeKind>) =>
  setRoofEdgeKinds(GROUND_FLOOR_ID, ROOF_ID, kinds)

describe('a roof edge that stops being an eave', () => {
  it.each(['gable', 'abutting'] as const)('loses its gutter when it becomes %s', (kind) => {
    const { project, dispatcher } = gutteredHouse()

    dispatcher.dispatch(setKinds({ east: kind }))

    expect(groundRoof(project)).toStrictEqual(guttersDropped({ east: kind }))
  })

  it('loses its gutter when a new roof form turns it into a gable', () => {
    const { project, dispatcher } = gutteredHouse()
    const form = { kinds: GABLE_ENDS, parameters: PARAMETERS }

    dispatcher.dispatch(setRoofForm(GROUND_FLOOR_ID, ROOF_ID, form))

    expect(groundRoof(project)).toStrictEqual(guttersDropped(GABLE_ENDS))
  })

  it('gets its kind and its gutter back with one undo', () => {
    const { project, dispatcher } = gutteredHouse()
    dispatcher.dispatch(setKinds({ east: 'gable' }))
    expect(groundRoof(project)).toStrictEqual(guttersDropped({ east: 'gable' }))

    dispatcher.undo()

    expect(groundRoof(project)).toStrictEqual(gutteredHipRoof())
  })

  it('has no gutter when a later command makes it an eave again', () => {
    const { project, dispatcher } = gutteredHouse()
    dispatcher.dispatch(setKinds({ east: 'gable' }))

    dispatcher.dispatch(setKinds({ east: 'eave' }))

    expect(groundRoof(project)).toStrictEqual(guttersDropped({ east: 'eave' }))
  })
})

describe('a roof edge that is set to eave again', () => {
  it('keeps its gutter', () => {
    const { project, dispatcher } = gutteredHouse()

    dispatcher.dispatch(setKinds({ east: 'eave' }))

    expect(groundRoof(project)).toStrictEqual(gutteredHipRoof())
  })
})
