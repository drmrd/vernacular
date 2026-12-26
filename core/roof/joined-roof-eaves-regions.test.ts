import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { Point } from '../model/types'
import type { Roof } from '../model/roof'

import { joinedEavesOf } from './joined-roof-eaves-test-support'
import { oneStory, roofOfCorners } from './joined-roof-samples-test-support'

/** Each question for the regions that one body hides from another, by the two roofs and the height. */
const ASKED = vi.hoisted((): { questions: string[] } => ({ questions: [] }))

vi.mock('./shared-gable-line', async (importOriginal) => {
  const original = await importOriginal<typeof import('./shared-gable-line')>()
  return {
    ...original,
    regionsHiddenFrom: (...args: Parameters<typeof original.regionsHiddenFrom>) => {
      const [placed, plane, other] = args
      ASKED.questions.push(`${placed.body.roof.id} at ${plane.base} by ${other.body.roof.id}`)
      return original.regionsHiddenFrom(...args)
    },
  }
})

const HOUSE_WIDTH_MM = 6000
const HOUSE_DEPTH_MM = 9000
const STEP_BACK_MM = 600

/** A house with its gables to the west and the east. */
function gableHouse(id: string, { x, y }: Point): Roof {
  return roofOfCorners(id, [
    { point: { x, y }, kind: 'eave' },
    { point: { x: x + HOUSE_WIDTH_MM, y }, kind: 'gable' },
    { point: { x: x + HOUSE_WIDTH_MM, y: HOUSE_DEPTH_MM }, kind: 'eave' },
    { point: { x, y: HOUSE_DEPTH_MM }, kind: 'gable' },
  ])
}

const HOUSE = gableHouse('house', { x: 0, y: 0 })

beforeEach(() => {
  ASKED.questions = []
})

describe('joinedRoofEaves of a house in a row', () => {
  it('derives what the next house hides at one height once', () => {
    const next = gableHouse('next', { x: HOUSE_WIDTH_MM, y: STEP_BACK_MM })

    joinedEavesOf(oneStory([HOUSE, next]), HOUSE.id)

    expect(ASKED.questions).not.toHaveLength(0)
    expect(ASKED.questions).toEqual([...new Set(ASKED.questions)])
  })

  it('cuts only the soffits by a house that is clear of its fascias and its eave ends', () => {
    const farHouse = gableHouse('far', { x: 3 * HOUSE_WIDTH_MM, y: 0 })

    joinedEavesOf(oneStory([HOUSE, farHouse]), HOUSE.id)

    expect(ASKED.questions).toHaveLength(1)
  })
})
