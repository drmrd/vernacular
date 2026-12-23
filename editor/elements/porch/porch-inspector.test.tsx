import { describe, it, expect, afterEach } from 'vitest'
import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  DEFAULT_PORCH_SUPPORTS,
  checkedPorch,
  createFloor,
  formatArea,
  porchArea,
  porchParametersOf,
  preferencesForUnits,
} from '../../../core'
import { SAMPLE_PLATE_HEIGHT_MM, samplePorch } from '../../../core/porch/porch-samples-test-support'
import { rejectedOutcome } from '../../plan/rejected-outcome-test-support'
import { renderElementInspector } from '../element-editor-test-support'
import { porchEditor } from './porch-editor'
import {
  FLOOR_WALL_HEIGHT_MM,
  PORCH_FLOOR_ID,
  PORCH_REF,
  enterLength,
  metersText,
  projectWithPorches,
  renderPorch,
  renderPorchWithProject,
  samplePorchWithoutPlateHeight,
  storedPorch,
} from './porch-inspector-test-support'

afterEach(cleanup)

/** The sentence the porch rules give for a plate height of zero. */
function plateHeightRuleSentence(): string {
  try {
    checkedPorch({ ...samplePorch(), plateHeight: 0 })
  } catch (error) {
    if (error instanceof Error) return error.message
  }
  throw new Error('The porch rules accepted a plate height of zero')
}

const SAMPLE_DECK_DROP_MM = samplePorch().deckDrop
const NEW_DECK_DROP_MM = 600
const SECOND_DECK_DROP_MM = 750
const NEW_PLATE_HEIGHT_MM = 2800
const TALL_PIER_HEIGHT_MM = 2000
const LOW_PLATE_HEIGHT_MM = 1700
const PIER_AND_BEAM_SENTENCE = 'Porch pier top is at or above the bottom of the porch beam'

function wallTieButton(name: 'Column' | 'Ledger') {
  return within(screen.getByRole('group', { name: 'Wall tie' })).getByRole('button', { name })
}

describe('Porch inspector deck fields', () => {
  it('shows the deck drop, the plate height, and the wall tie of the porch', () => {
    renderPorch(samplePorch())

    expect(screen.getByLabelText('Deck drop')).toHaveValue(metersText(SAMPLE_DECK_DROP_MM))
    expect(screen.getByLabelText('Plate height')).toHaveValue(metersText(SAMPLE_PLATE_HEIGHT_MM))
    expect(wallTieButton('Column')).toBeInTheDocument()
    expect(wallTieButton('Ledger')).toBeInTheDocument()
  })

  it('dispatches the stored parameters with the deck drop only changed', async () => {
    const { session } = renderPorch(samplePorch())

    await enterLength('Deck drop', NEW_DECK_DROP_MM)

    const stored = storedPorch(session)
    expect(stored && porchParametersOf(stored)).toStrictEqual(
      porchParametersOf({ ...samplePorch(), deckDrop: NEW_DECK_DROP_MM }),
    )
  })

  it('undoes a deck drop commit in one step', async () => {
    const { session } = renderPorch(samplePorch())

    await enterLength('Deck drop', NEW_DECK_DROP_MM)
    act(() => session.undo())

    expect(storedPorch(session)?.deckDrop).toBe(SAMPLE_DECK_DROP_MM)
    expect(session.canUndo()).toBe(false)
  })

  it('undoes two deck drop commits in a row in two steps, the first giving back the first commit', async () => {
    const { session } = renderPorch(samplePorch())

    await enterLength('Deck drop', NEW_DECK_DROP_MM)
    await enterLength('Deck drop', SECOND_DECK_DROP_MM)
    expect(storedPorch(session)?.deckDrop).toBe(SECOND_DECK_DROP_MM)
    act(() => session.undo())
    expect(storedPorch(session)?.deckDrop).toBe(NEW_DECK_DROP_MM)
    act(() => session.undo())

    expect(storedPorch(session)?.deckDrop).toBe(SAMPLE_DECK_DROP_MM)
    expect(session.canUndo()).toBe(false)
  })
})

describe('Porch inspector plate height', () => {
  it('shows the wall height of the floor in "Plate height" for a porch with no stored plate height', () => {
    renderPorch(samplePorchWithoutPlateHeight())

    expect(screen.getByLabelText('Plate height')).toHaveValue(metersText(FLOOR_WALL_HEIGHT_MM))
  })

  it('dispatches the stored parameters with the plate height when a height is committed', async () => {
    const { session } = renderPorch(samplePorch())

    await enterLength('Plate height', NEW_PLATE_HEIGHT_MM)

    const stored = storedPorch(session)
    expect(stored && porchParametersOf(stored)).toStrictEqual(
      porchParametersOf({ ...samplePorch(), plateHeight: NEW_PLATE_HEIGHT_MM }),
    )
  })

  it('dispatches the parameters with no plate height key when "Use wall height" is pressed', async () => {
    const user = userEvent.setup()
    const { session } = renderPorch(samplePorch())

    await user.click(screen.getByRole('button', { name: 'Use wall height' }))

    const stored = storedPorch(session)
    expect(stored).toBeDefined()
    expect(stored && 'plateHeight' in stored).toBe(false)
    expect(stored?.deckDrop).toBe(SAMPLE_DECK_DROP_MM)
    expect(stored?.supports).toStrictEqual(samplePorch().supports)
    expect(stored?.roof).toStrictEqual(samplePorch().roof)
  })

  it('marks "Plate height" invalid, shows the rule\'s sentence, and leaves the porch as it was for a plate height the rule refuses', async () => {
    const porch = samplePorch({
      supports: { ...DEFAULT_PORCH_SUPPORTS, pierHeight: TALL_PIER_HEIGHT_MM },
    })
    const { session } = renderPorch(porch)

    await enterLength('Plate height', LOW_PLATE_HEIGHT_MM)

    expect(screen.getByText(PIER_AND_BEAM_SENTENCE)).toBeInTheDocument()
    expect(screen.getByLabelText('Plate height')).toHaveAttribute('aria-invalid', 'true')
    expect(storedPorch(session)?.plateHeight).toBe(SAMPLE_PLATE_HEIGHT_MM)
    expect(session.canUndo()).toBe(false)
  })
})

describe('Porch inspector typed value the rules refuse', () => {
  it('marks "Plate height" invalid and shows the sentence of the rule that refused the typed height', async () => {
    const { session } = renderPorch(samplePorch())

    await enterLength('Plate height', 0)

    expect(screen.getByText(plateHeightRuleSentence())).toBeInTheDocument()
    expect(screen.getByLabelText('Plate height')).toHaveAttribute('aria-invalid', 'true')
    expect(storedPorch(session)).toStrictEqual(samplePorch())
    expect(session.canUndo()).toBe(false)
  })
})

describe('Porch inspector given a dispatch that returns a rejected outcome', () => {
  const REFUSAL_SENTENCE = 'The porch roof must be steeper than the eave.'
  const refusing = () =>
    rejectedOutcome({ rule: 'roof/pitch-range', message: REFUSAL_SENTENCE, detail: null })

  it('shows the sentence of the rejection that a press returned, in an alert', async () => {
    const user = userEvent.setup()
    renderPorch(samplePorch(), undefined, refusing)

    await user.click(screen.getByRole('button', { name: 'Use wall height' }))

    expect(screen.getByRole('alert')).toHaveTextContent(REFUSAL_SENTENCE)
  })
})

describe('Porch inspector wall tie', () => {
  it('presses "Column" for a porch that stores no wall tie', () => {
    renderPorch(samplePorch())

    expect(wallTieButton('Column')).toHaveAttribute('aria-pressed', 'true')
    expect(wallTieButton('Ledger')).toHaveAttribute('aria-pressed', 'false')
  })

  it('stores the ledger tie when "Ledger" is pressed, in one undo step', async () => {
    const user = userEvent.setup()
    const { session } = renderPorch(samplePorch())

    await user.click(wallTieButton('Ledger'))

    expect(storedPorch(session)?.wallTie).toBe('ledger')
    expect(wallTieButton('Ledger')).toHaveAttribute('aria-pressed', 'true')
    act(() => session.undo())
    expect(storedPorch(session)?.wallTie).toBeUndefined()
    expect(session.canUndo()).toBe(false)
  })

  it('dispatches nothing when the pressed wall tie is chosen again', async () => {
    const user = userEvent.setup()
    const withLedger = renderPorch(samplePorch({ wallTie: 'ledger' }))
    await user.click(wallTieButton('Ledger'))
    expect(withLedger.session.canUndo()).toBe(false)
    cleanup()

    const withNone = renderPorch(samplePorch())
    await user.click(wallTieButton('Column'))

    expect(withNone.session.canUndo()).toBe(false)
    expect(storedPorch(withNone.session)?.wallTie).toBeUndefined()
  })
})

describe('Porch inspector area and selection', () => {
  it('shows the area in the area unit of the project', () => {
    const porch = samplePorch()
    const areaIn = (units: 'metric' | 'imperial') =>
      `Area: ${formatArea(porchArea(porch), preferencesForUnits(units))}`

    renderPorch(porch, { units: 'metric' })
    expect(screen.getByText(areaIn('metric'))).toBeInTheDocument()
    cleanup()
    renderPorch(porch, { units: 'imperial' })

    expect(screen.getByText(areaIn('imperial'))).toBeInTheDocument()
    expect(areaIn('imperial')).not.toBe(areaIn('metric'))
  })

  it('shows nothing when the scene holds no node for the porch', () => {
    renderElementInspector(porchEditor, {
      project: projectWithPorches([]),
      element: PORCH_REF,
      activeFloorId: PORCH_FLOOR_ID,
    })

    expect(screen.queryByLabelText('Deck drop')).not.toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('shows the porch of another floor when the active floor holds none', () => {
    const project = projectWithPorches([samplePorch()])
    project.floors.push(createFloor('Upper', { id: 'upper' }))

    renderElementInspector(porchEditor, {
      project,
      element: PORCH_REF,
      activeFloorId: 'upper',
    })

    expect(screen.getByLabelText('Deck drop')).toHaveValue(metersText(SAMPLE_DECK_DROP_MM))
  })
})

describe('Porch inspector given a project that disagrees with the scene', () => {
  it('shows nothing when the floor of the node holds no porch with the id', () => {
    renderPorchWithProject(projectWithPorches([]))

    expect(screen.queryByLabelText('Deck drop')).not.toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('shows nothing when the floor of the node is gone', () => {
    const project = projectWithPorches([samplePorch()])
    project.floors = project.floors.filter((floor) => floor.id !== PORCH_FLOOR_ID)

    renderPorchWithProject(project)

    expect(screen.queryByLabelText('Deck drop')).not.toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
