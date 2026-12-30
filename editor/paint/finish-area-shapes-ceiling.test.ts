import { describe, expect, it } from 'vitest'
import { EAST, WALLS } from '../plan/finish-areas-section-fixtures-test-support'
import { startingShapes } from './finish-area-shapes'

const CEILING_SHAPES = ['Border', 'Divide the ceiling', 'Panel']
const WRAP = 'Wrap onto the ceiling'
const WHOLE = { from: { from: 'start', mm: 0 }, to: { from: 'end', mm: 0 } }

type On = Parameters<typeof startingShapes>[0]

const labelsOf = (on: On): string[] => startingShapes(on).map(({ label }) => label)

function shapeLabeled(on: On, label: string) {
  const shape = startingShapes(on).find((one) => one.label === label)
  if (shape === undefined) throw new Error(`no shape labeled ${label} on ${on}`)
  return shape
}

describe('the shapes of an area of a ceiling', () => {
  it('are a border, a division, and a panel', () => {
    expect(labelsOf('room-ceiling')).toEqual(CEILING_SHAPES)
  })

  it.each(CEILING_SHAPES)('describe "%s"', (label) => {
    const { description } = shapeLabeled('room-ceiling', label)

    expect(description).toEqual(expect.stringMatching(/\S/))
  })

  it('make a border a strip 450 deep along every wall', () => {
    const border = shapeLabeled('room-ceiling', 'Border')

    expect(border.parts({ faces: [] })).toEqual([
      { kind: 'ceiling-band', run: { kind: 'all' }, depthMm: 450 },
    ])
  })
})

describe(`the shape "${WRAP}"`, () => {
  it('is offered for the walls of a room, before "Custom shape"', () => {
    expect(labelsOf('room-walls').slice(-3)).toEqual([
      'Wrap around the corners',
      WRAP,
      'Custom shape',
    ])
    expect(shapeLabeled('room-walls', WRAP).description).toEqual(expect.stringMatching(/\S/))
  })

  it('takes the whole of the wall it starts on and 600 of ceiling along it', () => {
    const shape = shapeLabeled('room-walls', WRAP)

    const [wall, ceiling, ...others] = shape.parts({ face: EAST, faces: WALLS })

    if (wall?.kind !== 'band' || wall.run.kind !== 'faces') throw new Error('no band on a wall')
    const spans = wall.run.spans.map((span) => ({ ...WHOLE, ...span }))
    expect(spans).toEqual([{ ...EAST, ...WHOLE }])
    expect(wall.bottom).toEqual({ from: 'bottom', mm: 0 })
    expect(wall.top).toEqual({ from: 'top', mm: 0 })
    expect(ceiling).toEqual({ kind: 'ceiling-band', run: wall.run, depthMm: 600 })
    expect(others).toEqual([])
  })
})
