import { act } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ROOF_KIND_ID, type RoofGutter } from '../../../core'
import { installFakeClock } from '../../plan/live-field-test-support'
import {
  expectRefusal,
  press,
  sceneNodesFor,
  sceneNodesOf,
  textField,
  typeAndPause,
} from '../live-inspector-test-support'
import { TERNE_GUTTER, roofWithGutters, storedGutters } from './roof-gutter-inspector-test-support'
import { projectWithRoof, renderRoofInspector } from './roof-inspector-two-plane-test-support'

installFakeClock()

/** Two sides with one gutter size, so that the shared fields and the fields by side both show. */
const STORED_GUTTERS = { south: TERNE_GUTTER, north: TERNE_GUTTER }
const STORED_ROOF = roofWithGutters(STORED_GUTTERS)
const ROOF_REF = { kind: ROOF_KIND_ID, id: STORED_ROOF.id }

function onBothSides(change: Partial<RoofGutter>): Record<string, RoofGutter> {
  const gutter = { ...TERNE_GUTTER, ...change }
  return { south: gutter, north: gutter }
}

function onTheNorthSide(change: Partial<RoofGutter>): Record<string, RoofGutter> {
  return { ...STORED_GUTTERS, north: { ...TERNE_GUTTER, ...change } }
}

interface LiveField {
  label: string
  text: string
  changed: Record<string, RoofGutter>
  next: string
}

const LIVE_FIELDS: LiveField[] = [
  { label: 'Gutter width', text: '0.25', changed: onBothSides({ width: 250 }), next: '0.3' },
  { label: 'Gutter depth', text: '0.15', changed: onBothSides({ depth: 150 }), next: '0.1' },
  {
    label: 'North side gutter width',
    text: '0.25',
    changed: onTheNorthSide({ width: 250 }),
    next: '0.3',
  },
  {
    label: 'North side gutter depth',
    text: '0.15',
    changed: onTheNorthSide({ depth: 150 }),
    next: '0.1',
  },
]

/** The inspector of the stored roof, whose field has applied one value and has its edit open. */
async function roofWithOneValueApplied({ label, text, changed }: LiveField) {
  const { session } = renderRoofInspector(STORED_ROOF)
  const shown = () => storedGutters(session.getProject())
  const committed = () => storedGutters(session.getCommittedProject())
  const input = textField(label)
  const storedText = input.value
  await typeAndPause(input, text)
  expect(shown()).toStrictEqual(changed)
  return { session, shown, committed, input, storedText }
}

describe('the measure fields of the box gutters while they are typed', () => {
  it.each(LIVE_FIELDS)(
    'show the typed $label in the plan and the scene after the pause, before it is committed',
    async (field) => {
      const { session, committed } = await roofWithOneValueApplied(field)

      const typed = projectWithRoof(roofWithGutters(field.changed))
      expect(sceneNodesFor(typed, ROOF_REF)).not.toStrictEqual(
        sceneNodesFor(projectWithRoof(STORED_ROOF), ROOF_REF),
      )
      expect(sceneNodesOf(session, ROOF_REF)).toStrictEqual(sceneNodesFor(typed, ROOF_REF))
      expect(committed()).toStrictEqual(STORED_GUTTERS)
    },
  )

  it.each(LIVE_FIELDS)(
    'record the values typed into $label as one undo step at Enter',
    async (field) => {
      const { session, input, shown, committed } = await roofWithOneValueApplied(field)
      await typeAndPause(input, field.next)

      await press('{Enter}')

      expect(committed()).toStrictEqual(shown())
      expect(committed()).not.toStrictEqual(field.changed)
      act(() => session.undo())
      expect(committed()).toStrictEqual(STORED_GUTTERS)
      expect(session.canUndo()).toBe(false)
    },
  )

  it.each(LIVE_FIELDS)('leave no step when Escape takes $label back', async (field) => {
    const { session, input, storedText, shown, committed } = await roofWithOneValueApplied(field)

    await press('{Escape}')

    expect(shown()).toStrictEqual(STORED_GUTTERS)
    expect(committed()).toStrictEqual(STORED_GUTTERS)
    expect(session.canUndo()).toBe(false)
    expect(input).toHaveValue(storedText)
  })

  it.each([
    {
      field: LIVE_FIELDS[0]!,
      refused: '0.61',
      sentence: 'Gutter width must be above 0 and at most 600 mm',
    },
    {
      field: LIVE_FIELDS[3]!,
      refused: '0.2',
      sentence: 'Gutter depth must be above 0 and below the 200 mm depth of the eave',
    },
  ])(
    'keep the edit and the last accepted value when $refused is refused in $field.label',
    async ({ field, refused, sentence }) => {
      const { session, input, shown, committed } = await roofWithOneValueApplied(field)

      await typeAndPause(input, refused)

      expectRefusal(input, sentence, 'status')
      expect(shown()).toStrictEqual(field.changed)
      expect(committed()).toStrictEqual(STORED_GUTTERS)
      await press('{Escape}')
      expect(shown()).toStrictEqual(STORED_GUTTERS)
      expect(session.canUndo()).toBe(false)
    },
  )
})
