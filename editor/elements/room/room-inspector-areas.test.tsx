import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import {
  builtinInteriorWallCoverings,
  finishRegionRef,
  getEntry,
  treatmentForPattern,
  type PatternFinish,
} from '../../../core'
import {
  regionKey,
  roomScope,
  storedRegion,
  wainscotParts,
} from '../../../core/commands/testing/finish-region-fixture'
import { twoRoomProject } from '../../../core/commands/testing/room-finish-fixtures'
import { DISTINCT_COLORS } from '../../paint/cladding-values-fixtures-test-support'
import { installFakeClock } from '../../plan/live-field-test-support'
import { ALL_ROOMS, PALETTE_COLOR } from '../../plan/room-finish-section-fixtures-test-support'
import { button } from '../../plan/room-finish-section-test-support'
import { textField, typeAndPause } from '../live-inspector-test-support'
import {
  addArea,
  areaRow,
  areaRowIfAny,
  chooseRadio,
  click,
  onlyRegion,
  regionsOf,
  renderOnAreas,
} from './room-inspector-areas-test-support'
import { renderWithRoomSelected } from './room-inspector-walls-test-support'

installFakeClock()

const EMPTY_LINE = /^An area is a part of the walls or the ceiling with its own finish/
const UNFINISHED_LINE = 'Choose a color or a covering for this area.'
const STRIPED = getEntry(builtinInteriorWallCoverings, 'striped-wallpaper')!

function appliesTo(): (string | null)[] {
  const options = within(screen.getByRole('group', { name: 'Applies to' })).getAllByRole('button')
  return options.map((option) => option.textContent)
}

async function renderWithWainscot() {
  const rendered = await renderOnAreas()
  await addArea('Wainscot')
  const region = onlyRegion(rendered.current())
  return { ...rendered, region, key: regionKey(region.id) }
}

describe('"Applies to" of a selected room', () => {
  it('offers "An area" last for the walls', async () => {
    renderWithRoomSelected(twoRoomProject())

    await click(button('Walls'))

    expect(appliesTo()).toEqual(['This room', ALL_ROOMS, 'An area'])
  })

  it('does not offer it for the floor', () => {
    renderWithRoomSelected(twoRoomProject())

    expect(appliesTo()).toEqual(['This room', ALL_ROOMS])
  })
})

describe('"An area" of a room', () => {
  it('says what an area is while the room has none', async () => {
    await renderOnAreas()

    expect(screen.getByText(EMPTY_LINE)).toBeInTheDocument()
    expect(button('Add an area')).toBeInTheDocument()
  })

  it('does not list an area whose room record binds to no room', async () => {
    const orphan = storedRegion('orphan', roomScope('removed-room'))

    await renderOnAreas({ ...twoRoomProject(), finishRegions: [orphan] })

    expect(screen.getByText(EMPTY_LINE)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Remove / })).not.toBeInTheDocument()
  })

  it('adds a wainscot, with the record of the room, in one undo step', async () => {
    const { current, session, region } = await renderWithWainscot()

    const recordId = current().roomRecords?.[0]?.id ?? ''
    expect(region.scope).toEqual(roomScope(recordId))
    expect(region.parts).toEqual(wainscotParts())
    session.undo()
    expect(regionsOf(session.getProject())).toEqual([])
    expect(session.getProject().roomRecords ?? []).toEqual([])
  })

  it('chooses the new row, which says it has no finish yet', async () => {
    await renderWithWainscot()

    expect(areaRow('Wainscot')).toHaveAttribute('aria-pressed', 'true')
    expect(areaRow('Wainscot')).toHaveFocus()
    expect(screen.getByText(/no finish yet/i)).toBeInTheDocument()
    expect(screen.getByText(UNFINISHED_LINE)).toBeInTheDocument()
  })

  it('makes the chosen area the surface that takes a color', async () => {
    const { current, surfaceSelection, region, key } = await renderWithWainscot()
    expect(surfaceSelection.getActiveSurface()).toEqual(finishRegionRef(region))

    await click(button(PALETTE_COLOR.name))

    expect(Object.keys(current().paint ?? {})).toEqual([key])
    expect(current().paint?.[key]).toMatchObject({ kind: 'solid', color: PALETTE_COLOR.color })
    expect(screen.queryByText(UNFINISHED_LINE)).not.toBeInTheDocument()
  })

  it.each(['An area', 'Walls'])(
    'keeps the chosen area on a press of "%s", which is pressed already',
    async (option) => {
      const { surfaceSelection, region } = await renderWithWainscot()

      await click(button(option))

      expect(surfaceSelection.getActiveSurface()).toEqual(finishRegionRef(region))
      expect(areaRowIfAny('Wainscot')).toHaveAttribute('aria-pressed', 'true')
    },
  )

  it('offers the interior coverings for the chosen area', async () => {
    await renderWithWainscot()

    const coverings = within(screen.getByRole('group', { name: 'Wall covering' }))

    for (const { name } of Object.values(builtinInteriorWallCoverings.entries)) {
      expect(coverings.getByRole('radio', { name })).toBeInTheDocument()
    }
    expect(coverings.queryByRole('radio', { name: 'Clapboard' })).not.toBeInTheDocument()
  })

  it('writes the color and the size of a covering to the entry of the area', async () => {
    const { current, key } = await renderWithWainscot()
    await chooseRadio('Wall covering', STRIPED.name)
    const second = DISTINCT_COLORS[2]!
    const colors = within(screen.getByRole('group', { name: 'Pattern color' }))

    await click(colors.getByRole('button', { name: second.name }))
    await typeAndPause(textField('Repeat'), '200')

    const covering = treatmentForPattern(STRIPED) as PatternFinish
    const changed = [covering.colors[0], second.color]
    expect(current().paint).toEqual({ [key]: { ...covering, colors: changed, scale: 200 } })
    expect(areaRowIfAny('Wainscot')).toBeInTheDocument()
  })
})
