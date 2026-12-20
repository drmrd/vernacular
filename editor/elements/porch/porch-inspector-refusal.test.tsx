import { describe, it, expect, afterEach } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DEFAULT_PORCH_SUPPORTS, checkedPorch, type Porch } from '../../../core'
import { FAULT_SENTENCE } from '../../plan/rejected-outcome-test-support'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import { enterLength, renderPorch, storedPorch } from './porch-inspector-test-support'

afterEach(cleanup)

const PIER_AND_BEAM_SENTENCE = 'Porch pier top is at or above the bottom of the porch beam'
const TALL_PLATE_HEIGHT_MM = 3600
const TALL_PIER_HEIGHT_MM = 2900
const SHALLOW_PORCH_DEPTH_MM = 400
const NEW_COLUMN_WIDTH_MM = 200

/** The sample porch whose plate only clears the pier because it is higher than the walls. */
function porchWithPlateAbovePier(): Porch {
  return samplePorch({
    plateHeight: TALL_PLATE_HEIGHT_MM,
    supports: { ...DEFAULT_PORCH_SUPPORTS, pierHeight: TALL_PIER_HEIGHT_MM },
  })
}

/** The sample porch made 6000 by 400 with no supports and no steps, which the rules accept. */
function shallowPorchWithoutSupports(): Porch {
  const sample = samplePorch()
  const shallow = samplePorch({
    outline: sample.outline.map((edge) =>
      edge.start.y > 0 ? { ...edge, start: { ...edge.start, y: SHALLOW_PORCH_DEPTH_MM } } : edge,
    ),
    steps: [],
  })
  delete shallow.supports
  checkedPorch(shallow)
  return shallow
}

/** The sentence the porch rules give for the shallow porch once the supports are turned on. */
function columnLineRuleSentence(): string {
  try {
    checkedPorch({ ...shallowPorchWithoutSupports(), supports: DEFAULT_PORCH_SUPPORTS })
  } catch (error) {
    if (error instanceof Error) return error.message
  }
  throw new Error('The porch rules accepted the supports on the shallow porch')
}

function supportsBox() {
  return within(screen.getByRole('group', { name: 'Supports' })).getByRole('checkbox', {
    name: 'Supports',
  })
}

function railingBox() {
  return within(screen.getByRole('group', { name: 'Railing' })).getByRole('checkbox', {
    name: 'Railing',
  })
}

async function pressUseWallHeight() {
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Use wall height' }))
}

describe('Porch inspector refused presses', () => {
  it('shows the rule\'s sentence in an alert when "Use wall height" is refused, and leaves the porch as it was', async () => {
    const { session } = renderPorch(porchWithPlateAbovePier())

    await pressUseWallHeight()

    expect(screen.getByRole('alert')).toHaveTextContent(PIER_AND_BEAM_SENTENCE)
    expect(storedPorch(session)).toStrictEqual(porchWithPlateAbovePier())
  })

  it("shows the rule's sentence in an alert when turning the supports on is refused, and leaves the porch as it was", async () => {
    const user = userEvent.setup()
    const { session } = renderPorch(shallowPorchWithoutSupports())

    await user.click(supportsBox())

    expect(screen.getByRole('alert')).toHaveTextContent(columnLineRuleSentence())
    expect(storedPorch(session)).toStrictEqual(shallowPorchWithoutSupports())
  })

  it('adds no undo step for a refused press', async () => {
    const { session } = renderPorch(porchWithPlateAbovePier())

    await pressUseWallHeight()

    expect(session.canUndo()).toBe(false)
  })

  it('shows no alert before a press is refused', () => {
    renderPorch(porchWithPlateAbovePier())

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('clears the alert after the next change the rules accept', async () => {
    const { session } = renderPorch(porchWithPlateAbovePier())
    await pressUseWallHeight()
    expect(screen.getByRole('alert')).toBeInTheDocument()

    await enterLength('Column width', NEW_COLUMN_WIDTH_MM)

    expect(storedPorch(session)?.supports?.columnWidth).toBe(NEW_COLUMN_WIDTH_MM)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('clears the alert after the next press the rules accept', async () => {
    const user = userEvent.setup()
    const { session } = renderPorch(porchWithPlateAbovePier())
    await pressUseWallHeight()
    expect(screen.getByRole('alert')).toBeInTheDocument()

    await user.click(railingBox())

    expect(storedPorch(session)?.railing).toBeUndefined()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('keeps the checkbox clear after a refused press', async () => {
    const user = userEvent.setup()
    renderPorch(shallowPorchWithoutSupports())

    await user.click(supportsBox())

    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(supportsBox()).not.toBeChecked()
  })

  it('shows the fault sentence in an alert when the commit of a press throws, and leaves the porch as it was', async () => {
    const { session } = renderPorch(porchWithPlateAbovePier(), undefined, () => {
      throw new Error('Command "set-porch-parameters" failed and was rolled back')
    })

    await pressUseWallHeight()

    expect(screen.getByRole('alert')).toHaveTextContent(FAULT_SENTENCE)
    expect(storedPorch(session)).toStrictEqual(porchWithPlateAbovePier())
  })
})
