import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createStair, type DispatchOutcome } from '../../core'
import { AngleField } from './angle-field'
import { DEG_TO_RAD } from './angles'
import { renderInspector as renderFurnitureInspector } from './furniture-inspector-test-support'
import { fieldOwner, renderOwnedField } from './live-field-test-support'
import { APPLIED_OUTCOME, FAULT_SENTENCE, rejectedOutcome } from './rejected-outcome-test-support'
import { StairInspector } from './stair-inspector'

afterEach(cleanup)

const STORED_DEGREES = 30
const STEEPEST_DEGREES = 60
const REFUSAL_SENTENCE = 'The side must stand at 60 degrees or less'
const REFUSAL = rejectedOutcome({
  rule: 'bay/side-angle',
  message: REFUSAL_SENTENCE,
  detail: null,
})

/** A field of 30 degrees, applied on Enter and blur, whose owner refuses more than 60 degrees. */
function renderRefusingField(
  answer = (rotation: number): DispatchOutcome =>
    rotation > STEEPEST_DEGREES * DEG_TO_RAD ? REFUSAL : APPLIED_OUTCOME,
) {
  const owner = fieldOwner<number>(STORED_DEGREES * DEG_TO_RAD, answer)
  renderOwnedField(owner, (rotation) => (
    <AngleField inputId="side-angle" rotation={rotation} onCommit={owner.send} />
  ))
  return { ...owner, input: screen.getByLabelText<HTMLInputElement>('Angle (deg)') }
}

async function type(input: HTMLElement, keys: string): Promise<void> {
  const user = userEvent.setup()
  await user.clear(input)
  await user.type(input, keys)
}

function expectRefused(input: HTMLElement, sentence = REFUSAL_SENTENCE): void {
  expect(input).toHaveAccessibleDescription(sentence)
  expect(input).toHaveAttribute('aria-invalid', 'true')
  expect(screen.getByRole('alert')).toHaveTextContent(sentence)
}

function expectNotRefused(input: HTMLElement): void {
  expect(input).not.toHaveAccessibleDescription()
  expect(input).not.toHaveAttribute('aria-invalid', 'true')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
}

describe('an angle field whose angle a rule refuses', () => {
  it.each([
    { gesture: 'Enter', key: '{Enter}' },
    { gesture: 'a blur', key: '{Tab}' },
  ])('says why under the field on $gesture and keeps the text as typed', async ({ key }) => {
    const { input, current } = renderRefusingField()

    await type(input, '75.125')
    await userEvent.setup().keyboard(key)

    expectRefused(input)
    expect(input).toHaveValue('75.125')
    expect(current()).toBe(STORED_DEGREES * DEG_TO_RAD)
  })

  it('sends a refused angle once for an Enter and the blur after it', async () => {
    const { input, send } = renderRefusingField()

    await type(input, '75{Enter}{Tab}')

    expect(send).toHaveBeenCalledTimes(1)
    expectRefused(input)
  })

  it('keeps the sentence while the next angle is typed, until one is accepted', async () => {
    const { input, current } = renderRefusingField()
    await type(input, '75{Enter}')

    await type(input, '45')
    expectRefused(input)
    await userEvent.setup().keyboard('{Enter}')

    expectNotRefused(input)
    expect(current()).toBe(45 * DEG_TO_RAD)
  })

  it('takes the sentence back when the angle that it shows is typed again', async () => {
    const { input, send } = renderRefusingField()
    await type(input, '75{Enter}')
    expectRefused(input)

    await type(input, `${STORED_DEGREES}{Enter}`)

    expectNotRefused(input)
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('takes the sentence and the text back when the angle changes elsewhere', async () => {
    const { input, changeElsewhere } = renderRefusingField()
    await type(input, '75{Enter}')
    expectRefused(input)

    changeElsewhere(50 * DEG_TO_RAD)

    expectNotRefused(input)
    expect(input).toHaveValue('50')
  })

  it('tries a refused angle again on Enter, because another field can have made room for it', async () => {
    const answer = vi.fn<(rotation: number) => DispatchOutcome>(() => APPLIED_OUTCOME)
    answer.mockReturnValueOnce(REFUSAL)
    const { input, current } = renderRefusingField(answer)
    await type(input, '75{Enter}')
    expectRefused(input)

    await userEvent.setup().keyboard('{Enter}')

    expectNotRefused(input)
    expect(current()).toBe(75 * DEG_TO_RAD)
  })

  it('says that the entry was not saved when the command fails for no rule', async () => {
    const { input } = renderRefusingField(() => {
      throw new Error('Bay not found')
    })

    await type(input, '45{Enter}')

    expectRefused(input, FAULT_SENTENCE)
  })
})

describe('the angle field of an inspector whose command is refused', () => {
  const stair = createStair({
    id: 's1',
    rotation: 0,
    connection: { fromFloorId: 'ground', toFloorId: 'upper' },
  })

  it.each([
    {
      inspector: 'stair',
      show: () => void render(<StairInspector stair={stair} dispatch={() => REFUSAL} />),
    },
    { inspector: 'furniture', show: () => void renderFurnitureInspector(() => REFUSAL) },
  ])('says why at the field of the $inspector inspector', async ({ show }) => {
    show()
    const input = screen.getByLabelText('Angle (deg)')

    await type(input, '45{Enter}')

    expectRefused(input)
  })
})
