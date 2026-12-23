import { describe, expect, it } from 'vitest'
import type { Roof, RoofEdge, RoofEdgeKind } from '../../model/roof'
import type { Project } from '../../model/types'
import {
  gutteredHipRoof,
  HOUSE_GUTTER,
  roofWithGutterLeftOnGable,
  roofWithNoGutterOnGable,
} from '../../roof/roof-gutter-samples-test-support'
import {
  setRoofEdgeGutters,
  setRoofEdgeKinds,
  setRoofForm,
  setRoofOutline,
  setRoofParameters,
} from './roof-commands'
import {
  GROUND_FLOOR_ID,
  projectWithRoofs,
  refusalOf,
  roofDispatcher,
} from './roof-commands-test-support'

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

function outlineMovedEast({ outline }: Roof): RoofEdge[] {
  return outline.map((edge) => ({ ...edge, start: { ...edge.start, x: edge.start.x + 10 } }))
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

describe('a roof whose gable stores a gutter', () => {
  const LEFT_ID = 'gutter-left'
  const STEEPER = { ...PARAMETERS, pitch: 0.75 }

  function houseWithGutterLeftOnGable() {
    const project = projectWithRoofs([roofWithGutterLeftOnGable()])
    return { project, dispatcher: roofDispatcher(project) }
  }

  it('loses that gutter at the next pitch change, and one undo gives the stored roof back', () => {
    const { project, dispatcher } = houseWithGutterLeftOnGable()

    const outcome = dispatcher.dispatch(setRoofParameters(GROUND_FLOOR_ID, LEFT_ID, STEEPER))

    expect(outcome.status).toBe('applied')
    expect(groundRoof(project)).toStrictEqual(roofWithNoGutterOnGable({ pitch: 0.75 }))

    dispatcher.undo()

    expect(groundRoof(project)).toStrictEqual(roofWithGutterLeftOnGable())
  })

  it('loses that gutter when another edge changes its kind', () => {
    const { project, dispatcher } = houseWithGutterLeftOnGable()

    dispatcher.dispatch(setRoofEdgeKinds(GROUND_FLOOR_ID, LEFT_ID, { east: 'eave' }))

    expect(groundRoof(project)).toStrictEqual(roofWithNoGutterOnGable())
  })

  it('has no gutter on the gable that a command makes an eave', () => {
    const { project, dispatcher } = houseWithGutterLeftOnGable()

    dispatcher.dispatch(setRoofEdgeKinds(GROUND_FLOOR_ID, LEFT_ID, { west: 'eave' }))

    const west = groundRoof(project)?.outline.find((edge) => edge.id === 'west')
    expect(west?.kind).toBe('eave')
    expect(west).not.toHaveProperty('gutter')
  })

  it('loses that gutter when an eave loses its own', () => {
    const { project, dispatcher } = houseWithGutterLeftOnGable()

    dispatcher.dispatch(setRoofEdgeGutters(GROUND_FLOOR_ID, LEFT_ID, { south: null }))

    const guttered = groundRoof(project)?.outline.filter((edge) => 'gutter' in edge)
    expect(guttered?.map(({ id }) => id)).toEqual(['east', 'north'])
  })

  it('loses that gutter when the stored outline comes back with its corners moved', () => {
    const { project, dispatcher } = houseWithGutterLeftOnGable()
    const moved = outlineMovedEast(roofWithGutterLeftOnGable())

    const outcome = dispatcher.dispatch(setRoofOutline(GROUND_FLOOR_ID, LEFT_ID, moved))

    expect(outcome.status).toBe('applied')
    const clean = roofWithNoGutterOnGable()
    expect(groundRoof(project)).toStrictEqual({ ...clean, outline: outlineMovedEast(clean) })

    dispatcher.undo()

    expect(groundRoof(project)).toStrictEqual(roofWithGutterLeftOnGable())
  })

  it('does not count as another roof in its place when its own corners come back', () => {
    const { project, dispatcher } = houseWithGutterLeftOnGable()
    const { outline } = roofWithGutterLeftOnGable()

    const outcome = dispatcher.dispatch(setRoofOutline(GROUND_FLOOR_ID, LEFT_ID, outline))

    expect(outcome.status).toBe('applied')
    expect(groundRoof(project)).toStrictEqual(roofWithNoGutterOnGable())
  })

  it('takes no outline with a gutter on a gable that stores none', () => {
    const { project, dispatcher } = houseWithGutterLeftOnGable()
    const outline = roofWithGutterLeftOnGable().outline.map((edge) =>
      edge.id === 'east' ? { ...edge, kind: 'gable' as const } : edge,
    )

    const refusal = refusalOf(dispatcher, setRoofOutline(GROUND_FLOOR_ID, LEFT_ID, outline))

    expect(refusal.rule).toBe('roof/gutter-on-eave')
    expect(groundRoof(project)).toStrictEqual(roofWithGutterLeftOnGable())
  })

  it('still takes no gutter on that gable from a command', () => {
    const { project, dispatcher } = houseWithGutterLeftOnGable()
    const command = setRoofEdgeGutters(GROUND_FLOOR_ID, LEFT_ID, { west: HOUSE_GUTTER })

    expect(refusalOf(dispatcher, command).rule).toBe('roof/gutter-on-eave')
    expect(groundRoof(project)).toStrictEqual(roofWithGutterLeftOnGable())
  })
})
