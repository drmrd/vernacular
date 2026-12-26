import { describe, expect, it } from 'vitest'
import type { Porch } from '../../model/porch'
import type { Project } from '../../model/types'
import { porchParametersOf } from '../../porch/porch-parameters'
import { sampleFlight, samplePorch } from '../../porch/porch-samples-test-support'
import { setPorchParameters } from './porch-commands'
import {
  GROUND_FLOOR_ID,
  groundPorches,
  porchDispatcher,
  projectWithPorches,
} from './porch-commands-test-support'

const STEPS_POSITION_MM = 3000
const NEW_DECK_DROP_MM = 300

/** A named porch with extensions and a masonry flight, so an edit can show what else stays. */
function namedPorch(overrides: Partial<Porch> = {}): Porch {
  return samplePorch({
    name: 'Front porch',
    steps: [{ ...sampleFlight('front-steps', 'south', STEPS_POSITION_MM), material: 'masonry' }],
    extensions: { houseNote: 'kept' },
    ...overrides,
  })
}

function storedPorch(project: Project): Porch | undefined {
  return groundPorches(project)?.[0]
}

/** A project holding the porch, with a way to send it new parameters and to undo. */
function editing(porch: Porch) {
  const project = projectWithPorches({ ground: [porch] })
  const dispatcher = porchDispatcher(project)
  return {
    project,
    dispatcher,
    setDeckMaterial(deckMaterial: string | undefined): void {
      const parameters = porchParametersOf(porch)
      delete parameters.deckMaterial
      dispatcher.dispatch(
        setPorchParameters(GROUND_FLOOR_ID, porch.id, {
          ...parameters,
          ...(deckMaterial === undefined ? {} : { deckMaterial }),
        }),
      )
    },
  }
}

describe('setPorchParameters and the deck material', () => {
  it('stores the deck material and keeps the name, outline, steps, and extensions', () => {
    const porch = namedPorch()
    const { project, setDeckMaterial } = editing(porch)

    setDeckMaterial('masonry')

    expect(storedPorch(project)).toStrictEqual({ ...porch, deckMaterial: 'masonry' })
  })

  it('leaves no deck material key when the parameters leave it out', () => {
    const { project, setDeckMaterial } = editing(namedPorch({ deckMaterial: 'masonry' }))

    setDeckMaterial(undefined)

    expect(storedPorch(project)).toStrictEqual(namedPorch())
  })

  it('brings back a porch with no deck material with one undo of a set', () => {
    const porch = namedPorch()
    const { project, dispatcher, setDeckMaterial } = editing(porch)
    setDeckMaterial('masonry')
    expect(storedPorch(project)?.deckMaterial).toBe('masonry')

    dispatcher.undo()

    expect(storedPorch(project)).toStrictEqual(porch)
  })

  it('brings back the deck material with one undo of a clear', () => {
    const porch = namedPorch({ deckMaterial: 'masonry' })
    const { project, dispatcher, setDeckMaterial } = editing(porch)
    setDeckMaterial(undefined)
    expect(storedPorch(project)).not.toHaveProperty('deckMaterial')

    dispatcher.undo()

    expect(storedPorch(project)).toStrictEqual(porch)
  })

  it('stores a material id it does not know as given', () => {
    const { project, setDeckMaterial } = editing(namedPorch())

    setDeckMaterial('invented-material')

    expect(storedPorch(project)?.deckMaterial).toBe('invented-material')
  })

  it('keeps the deck material through an edit of another stored parameter', () => {
    const porch = namedPorch({ deckMaterial: 'masonry' })
    const { project, dispatcher } = editing(porch)

    dispatcher.dispatch(
      setPorchParameters(GROUND_FLOOR_ID, porch.id, {
        ...porchParametersOf(porch),
        deckDrop: NEW_DECK_DROP_MM,
      }),
    )

    expect(storedPorch(project)).toStrictEqual({ ...porch, deckDrop: NEW_DECK_DROP_MM })
  })
})
