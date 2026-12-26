import { describe, expect, it } from 'vitest'
import { pointOnSegment } from '../geometry/segment'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Porch, PorchCheekWalls, PorchSteps } from '../model/porch'
import {
  faceAt,
  flightOf,
  RUN_MM,
  sampleLines,
  SLOPE_STARTS_MM,
  SLOPED,
  topLines,
  walled,
} from './porch-cheek-walls-test-support'
import { porchDeck } from './porch-deck'
import { porchLevels } from './porch-levels'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from './porch-samples-test-support'

const RAISED_PIER_HEIGHT_MM = 750

function onRaisedPiers(changes: Partial<PorchSteps> = {}): Porch {
  const { supports } = samplePorch()
  if (!supports) throw new Error('expected supports')
  return walled(changes, { supports: { ...supports, pierHeight: RAISED_PIER_HEIGHT_MM } })
}

describe('the deck end of cheek walls behind raised piers', () => {
  it('reaches back over the outline to the edge of the solid deck', () => {
    const porch = onRaisedPiers()
    const flight = flightOf(porch)

    expect(topLines(flight)).toStrictEqual(
      sampleLines([
        [-10, -450],
        [0, -450],
        [SLOPE_STARTS_MM, -450],
        [RUN_MM, -812.5],
      ]),
    )
    const [from, to] = porchDeck(porch, porchLevels(porch, SAMPLE_PORCH_CONTEXT)).edge
    if (!from || !to) throw new Error('expected the south side of the solid deck')
    const deckEnds = flight.cheekWalls.flatMap(({ startFace, endFace }) => [
      startFace[0],
      endFace[0],
    ])
    expect(
      deckEnds.map((end) => end && pointOnSegment(end, from, to, LENGTH_TOLERANCE_MM)),
    ).toStrictEqual([true, true, true, true])
  })

  it('leaves the treads, slabs, bases, and wall footprints where they are', () => {
    const raised = flightOf(onRaisedPiers())
    const flush = flightOf(walled())

    expect(raised.treads).toStrictEqual(flush.treads)
    expect(raised.cheekWalls.map(({ footprint }) => footprint)).toStrictEqual(
      flush.cheekWalls.map(({ footprint }) => footprint),
    )
  })

  it.each<[string, PorchCheekWalls, [number, number][]]>([
    [
      'a sloped wall of no height',
      { ...SLOPED, height: 0 },
      [
        [-10, -450],
        [0, -450],
        [RUN_MM, -1012.5],
      ],
    ],
    [
      'a level wall',
      { ...SLOPED, top: 'level', height: 100 },
      [
        [-10, -537.5],
        [0, -537.5],
        [RUN_MM, -537.5],
      ],
    ],
  ])('carries the height at the outline back to the deck on %s', (_wall, cheekWalls, stations) => {
    const flight = flightOf(onRaisedPiers({ cheekWalls }))

    expect(topLines(flight)).toStrictEqual(sampleLines(stations))
  })

  it('stops the outer faces at the corners of the solid deck on a flight over a whole side', () => {
    const flight = flightOf(onRaisedPiers({ width: 6000 }))

    const lines = flight.cheekWalls.flatMap(({ startFace, endFace }) => [startFace, endFace])
    const at = (x: number, out: number) => faceAt(x, [[out, -450]])[0]
    expect(lines.map(([first]) => first)).toStrictEqual(
      [10, 200, 5800, 5990].map((x) => at(x, -10)),
    )
    expect(lines.map(([, second]) => second)).toStrictEqual(
      [0, 200, 5800, 6000].map((x) => at(x, 0)),
    )
  })
})
