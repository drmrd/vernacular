import { describe, it, expect, afterEach } from 'vitest'
import { act, screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { RoofGutter } from '../../../core'
import { typeInto } from '../field-entry-test-support'
import {
  TERNE_GUTTER,
  gutterGroup,
  onEverySide,
  roofWithGutters,
  storedGutters,
} from './roof-gutter-inspector-test-support'
import { renderRoofInspector } from './roof-inspector-two-plane-test-support'

afterEach(cleanup)

const WIDTH = 'Gutter width'
const DEPTH = 'Gutter depth'
const DIFFER = 'The gutters differ by side. Edit each one under "By side".'
const WIDTH_RULE = 'Gutter width must be above 0 and at most 600 mm'
const DEPTH_RULE = 'Gutter depth must be above 0 and below the 200 mm depth of the eave'
const TWO_EAVES = { south: TERNE_GUTTER, east: TERNE_GUTTER }

const widthField = () => within(gutterGroup()).getByLabelText(WIDTH)
const depthField = () => within(gutterGroup()).getByLabelText(DEPTH)

describe('Roof inspector "Gutter width" and "Gutter depth"', () => {
  it.each([
    { label: 'every eave', gutters: onEverySide(TERNE_GUTTER) },
    { label: 'some of the eaves', gutters: TWO_EAVES },
  ])('show the size of the gutters on $label', ({ gutters }) => {
    renderRoofInspector(roofWithGutters(gutters))

    expect(widthField()).toHaveValue('0.2')
    expect(depthField()).toHaveValue('0.125')
  })

  it('show the size in the units of the project', () => {
    renderRoofInspector(roofWithGutters(TWO_EAVES), { units: 'imperial' })

    expect(widthField()).toHaveValue('0.656')
    expect(depthField()).toHaveValue('0.41')
  })

  it('go away with the last gutter of the roof', async () => {
    renderRoofInspector(roofWithGutters(onEverySide(TERNE_GUTTER)))
    expect(widthField()).toBeInTheDocument()

    await userEvent
      .setup()
      .click(screen.getByRole('checkbox', { name: 'Box gutters on all eaves' }))

    expect(screen.queryByLabelText(WIDTH)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(DEPTH)).not.toBeInTheDocument()
    expect(screen.queryByText(DIFFER)).not.toBeInTheDocument()
  })
})

describe('Roof inspector edits of the size of every gutter', () => {
  it.each([
    { label: WIDTH, text: '0.25', change: { width: 250 } },
    { label: DEPTH, text: '0.15', change: { depth: 150 } },
  ])(
    'sets $label on every edge with a gutter, and on no other, in one undo step',
    async ({ label, text, change }) => {
      const { session } = renderRoofInspector(roofWithGutters(TWO_EAVES))
      const changed: RoofGutter = { ...TERNE_GUTTER, ...change }
      const before = storedGutters(session.getProject())

      await typeInto(label, text)

      expect(storedGutters(session.getProject())).toStrictEqual({
        south: changed,
        east: changed,
      })
      expect(screen.getByLabelText(label)).toHaveValue(text)
      act(() => session.undo())
      expect(storedGutters(session.getProject())).toStrictEqual(before)
      expect(session.canUndo()).toBe(false)
    },
  )

  it.each([
    { label: WIDTH, text: '0', sentence: WIDTH_RULE },
    { label: WIDTH, text: '0.61', sentence: WIDTH_RULE },
    { label: DEPTH, text: '0', sentence: DEPTH_RULE },
    { label: DEPTH, text: '0.2', sentence: DEPTH_RULE },
  ])(
    'keep $text in $label, mark it invalid, and say why, and leave the roof as it was',
    async ({ label, text, sentence }) => {
      const { session } = renderRoofInspector(roofWithGutters(onEverySide(TERNE_GUTTER)))

      await typeInto(label, text)

      expect(screen.getByLabelText(label)).toHaveValue(text)
      expect(screen.getByLabelText(label)).toHaveAttribute('aria-invalid', 'true')
      expect(screen.getByText(sentence)).toBeInTheDocument()
      expect(storedGutters(session.getProject())).toStrictEqual(onEverySide(TERNE_GUTTER))
      expect(session.canUndo()).toBe(false)
    },
  )
})

describe('Roof inspector gutters that differ by side', () => {
  it.each([
    { label: 'width', other: { width: 150 } },
    { label: 'depth', other: { depth: 100 } },
    { label: 'liner', other: { liner: 'copper' as const } },
  ])('are not edited together when two differ in $label', ({ other }) => {
    renderRoofInspector(
      roofWithGutters({ south: TERNE_GUTTER, north: { ...TERNE_GUTTER, ...other } }),
    )

    expect(within(gutterGroup()).getByText(DIFFER)).toBeInTheDocument()
    expect(screen.queryByLabelText(WIDTH)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(DEPTH)).not.toBeInTheDocument()
  })
})
