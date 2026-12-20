import { describe, expect, it } from 'vitest'
import { deriveRoofGeometry } from '../index'
import { sortedCorners } from './two-plane-roof-corners-test-support'
import { DECK_CASES } from './two-plane-roof-deck-cases-test-support'
import { SIDES } from './two-plane-roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const DECK_TIER = 1
const GAMBREL_LOWER_SIDES = ['south', 'north']

/** The fields of a face, whichever way the face type models a deck. */
function fieldsOf(face: object): Record<string, unknown> {
  return { ...face }
}

function facesOfCase(name: string) {
  const found = DECK_CASES.find((deckCase) => deckCase.name === name)
  if (found === undefined) throw new Error(`no case ${name}`)
  return deriveRoofGeometry(found.roof, FLOOR).faces
}

describe('the deck face of a roof with a deck', () => {
  it.each(DECK_CASES)('is one face with the corners of the level strip on $name', (deckCase) => {
    const faces = deriveRoofGeometry(deckCase.roof, FLOOR).faces
    const decks = faces.filter((face) => fieldsOf(face).deck === true)

    expect(faces).toHaveLength(deckCase.lower.length + 1)
    expect(decks).toHaveLength(1)
    expect(sortedCorners(decks[0]?.corners ?? [])).toEqual(sortedCorners(deckCase.deck))
  })

  it.each(DECK_CASES)('is tier 1 and has no edge on $name', ({ name }) => {
    const [deck] = facesOfCase(name).filter((face) => fieldsOf(face).deck === true)

    expect(fieldsOf(deck ?? {})).toMatchObject({ roofId: expect.any(String), tier: DECK_TIER })
    expect(fieldsOf(deck ?? {}).edgeId).toBeUndefined()
  })
})

describe('the faces of a roof with a deck, in order', () => {
  it('are the four lower faces of the mansard in outline order, then the deck', () => {
    const faces = facesOfCase('the sample mansard')

    expect(faces.map((face) => fieldsOf(face).edgeId)).toStrictEqual([...SIDES, undefined])
    expect(faces.map((face) => fieldsOf(face).deck === true)).toStrictEqual([
      false,
      false,
      false,
      false,
      true,
    ])
  })

  it('are the two lower faces of the gambrel, then the deck strip', () => {
    const faces = facesOfCase('the gambrel')

    expect(faces.map((face) => fieldsOf(face).edgeId)).toStrictEqual([
      ...GAMBREL_LOWER_SIDES,
      undefined,
    ])
  })
})
