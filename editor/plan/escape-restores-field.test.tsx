import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi, type Mock } from 'vitest'
import {
  DEFAULT_METRIC_PREFERENCES,
  roomTarget,
  SITE_LOCATION_MESSAGE,
  type Site,
} from '../../core'
import { COORDINATE_HINT } from '../metadata/coordinate-entry'
import { SiteEditor } from '../metadata/site-editor'
import { AngleField } from './angle-field'
import { DEG_TO_RAD } from './angles'
import { renderLiveLengthField, STORED_TEXT } from './length-field-live-test-support'
import { LengthField } from './length-field'
import {
  elapse,
  fieldOwner,
  installFakeClock,
  renderOwnedField,
  typingUser,
} from './live-field-test-support'
import { NameField } from './name-field'
import { APPLIED_OUTCOME, rejectedOutcome } from './rejected-outcome-test-support'
import { RoomSubPurposeEditor } from './room-sub-purpose-editor'
import { LIVE_ENTRY_PAUSE_MS } from './use-live-entry'

installFakeClock()

const STORED_MM = 900
const REFUSED_MM = 50
const WIDTH_SENTENCE = 'Width must be at least 100 mm.'
const ANGLE_HINT = 'Enter an angle in degrees, such as 45'
const STORED_SITE: Site = {
  latLong: { latitude: 42.36, longitude: -71.06 },
  timezone: 'Etc/UTC',
}
const CHANGED_SITE: Site = {
  latLong: { latitude: 10, longitude: 20 },
  timezone: 'Etc/GMT+1',
}

interface Mounted {
  input: HTMLInputElement
  sent: Mock
  stored: string
  typed: string
  /** Another write to the stored value, after which the field should show `changed`. */
  changeStored: () => void
  changed: string
}

function textbox(name: string): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>('textbox', { name })
}

function mountLength(): Mounted {
  const owner = fieldOwner<number>(STORED_MM, (mm) =>
    mm === REFUSED_MM
      ? rejectedOutcome({
          rule: 'chimney/footprint-measure',
          message: WIDTH_SENTENCE,
          detail: null,
        })
      : APPLIED_OUTCOME,
  )
  renderOwnedField(owner, (valueMm) => (
    <LengthField
      inputId="opening-width-o1"
      label="Width"
      valueMm={valueMm}
      preferences={DEFAULT_METRIC_PREFERENCES}
      onCommitMm={owner.send}
    />
  ))
  const changeStored = () => owner.changeElsewhere(1500)
  const texts = { stored: '0.9', typed: '1.2', changed: '1.5' }
  return { input: textbox('Width'), sent: owner.send, changeStored, ...texts }
}

function mountAngle(): Mounted {
  const owner = fieldOwner<number>(90 * DEG_TO_RAD)
  renderOwnedField(owner, (rotation) => (
    <AngleField inputId="stair-angle-s1" rotation={rotation} onCommit={owner.send} />
  ))
  const changeStored = () => owner.changeElsewhere(30 * DEG_TO_RAD)
  const texts = { stored: '90', typed: '45', changed: '30' }
  return { input: textbox('Angle (deg)'), sent: owner.send, changeStored, ...texts }
}

function mountName(): Mounted {
  const owner = fieldOwner('Parlor')
  renderOwnedField(owner, (name) => <NameField inputId="name" name={name} onCommit={owner.send} />)
  const changeStored = () => owner.changeElsewhere('Library')
  const texts = { stored: 'Parlor', typed: 'Study', changed: 'Library' }
  return { input: textbox('Name'), sent: owner.send, changeStored, ...texts }
}

function mountSubPurpose(): Mounted {
  const target = roomTarget({ id: 'room:record:pantry', recordId: 'pantry' })
  const dispatch = vi.fn()
  const view = (subPurpose: string) => (
    <RoomSubPurposeEditor target={target} subPurpose={subPurpose} dispatch={dispatch} />
  )
  const { rerender } = render(view('Silver pantry'))
  const changeStored = () => rerender(view('Dry store'))
  const texts = { stored: 'Silver pantry', typed: 'Cold pantry', changed: 'Dry store' }
  return { input: textbox('Sub-purpose'), sent: dispatch, changeStored, ...texts }
}

function mountSite(label: string, texts: Pick<Mounted, 'stored' | 'typed' | 'changed'>): Mounted {
  const dispatch = vi.fn()
  const view = (site: Site) => <SiteEditor units="metric" site={site} dispatch={dispatch} />
  const { rerender } = render(view(STORED_SITE))
  const changeStored = () => rerender(view(CHANGED_SITE))
  return { input: textbox(label), sent: dispatch, changeStored, ...texts }
}

const LATITUDE = () => mountSite('Latitude', { stored: '42.36', typed: '41', changed: '10' })
const LONGITUDE = () => mountSite('Longitude', { stored: '-71.06', typed: '-87.6', changed: '20' })
const TIMEZONE = () =>
  mountSite('Timezone', { stored: 'Etc/UTC', typed: 'Etc/GMT+5', changed: 'Etc/GMT+1' })

const FIELDS = [
  { field: 'a length field', mount: mountLength },
  { field: 'an angle field', mount: mountAngle },
  { field: 'a name field', mount: mountName },
  { field: 'the sub-purpose of a room', mount: mountSubPurpose },
  { field: 'the latitude of the site', mount: LATITUDE },
  { field: 'the longitude of the site', mount: LONGITUDE },
  { field: 'the timezone of the site', mount: TIMEZONE },
]

const REFUSALS = [
  { field: 'a length field', mount: mountLength, refused: '0.05', sentence: WIDTH_SENTENCE },
  { field: 'an angle field', mount: mountAngle, refused: 'abc', sentence: ANGLE_HINT },
  {
    field: 'the latitude of the site',
    mount: LATITUDE,
    refused: '95',
    sentence: SITE_LOCATION_MESSAGE,
  },
  { field: 'the longitude of the site', mount: LONGITUDE, refused: '-', sentence: COORDINATE_HINT },
]

async function retype(input: HTMLInputElement, text: string) {
  const user = typingUser()
  await user.clear(input)
  await user.type(input, text)
  return user
}

describe.each(FIELDS)('Escape in $field', ({ mount }) => {
  it('shows the stored value, keeps focus, and leaves nothing to send', async () => {
    const { input, sent, stored, typed, changeStored, changed } = mount()
    const user = await retype(input, typed)

    await user.keyboard('{Escape}')
    expect(input).toHaveValue(stored)
    expect(input).toHaveFocus()
    await user.tab()

    expect(sent).not.toHaveBeenCalled()
    changeStored()
    expect(input).toHaveValue(changed)
  })

  it('keeps the typed text over another write, and shows that write at Escape', async () => {
    const { input, sent, typed, changeStored, changed } = mount()
    const user = await retype(input, typed)

    changeStored()
    expect(input).toHaveValue(typed)
    await user.keyboard('{Escape}')
    expect(input).toHaveValue(changed)
    await user.tab()

    expect(sent).not.toHaveBeenCalled()
  })

  it('changes nothing inside a text composition', async () => {
    const { input, sent, typed } = mount()
    await retype(input, typed)

    fireEvent.keyDown(input, { key: 'Escape', isComposing: true })

    expect(input).toHaveValue(typed)
    expect(sent).not.toHaveBeenCalled()
  })

  it('sends nothing and changes nothing with no edit', async () => {
    const { input, sent, stored } = mount()
    const user = typingUser()

    await user.click(input)
    await user.keyboard('{Escape}')
    expect(input).toHaveValue(stored)
    expect(input).toHaveFocus()
    await user.tab()

    expect(sent).not.toHaveBeenCalled()
  })
})

describe.each(REFUSALS)('Escape after a refused Enter in $field', ({ mount, ...refusal }) => {
  it('takes the sentence and the mark away and shows the stored value', async () => {
    const { input, sent, stored } = mount()
    const user = await retype(input, refusal.refused)
    await user.keyboard('{Enter}')
    expect(screen.getByText(refusal.sentence)).toBeInTheDocument()
    const sentAtEnter = sent.mock.calls.length

    await user.keyboard('{Escape}')

    expect(input).toHaveValue(stored)
    expect(screen.queryByText(refusal.sentence)).toBeNull()
    expect(input).not.toHaveAttribute('aria-invalid')
    expect(input).toHaveFocus()
    await user.tab()
    expect(sent).toHaveBeenCalledTimes(sentAtEnter)
  })
})

describe('Escape after another unit is picked over a typed length', () => {
  it('shows the stored value in the new unit and sends nothing', async () => {
    const { input, sent } = mountLength()
    const user = await retype(input, '1.2')
    const units = screen.getByRole('group', { name: 'Width unit' })
    await user.click(within(units).getByRole('button', { name: 'cm' }))

    await user.keyboard('{Escape}')
    expect(input).toHaveValue('90')
    await user.tab()

    expect(sent).not.toHaveBeenCalled()
  })
})

describe('Escape in a live field', () => {
  it('still discards the edit of a length', async () => {
    const field = renderLiveLengthField()
    await field.retype('1.2')
    elapse(LIVE_ENTRY_PAUSE_MS)

    await field.user.keyboard('{Escape}')

    expect(field.liveEdit.cancel).toHaveBeenCalledTimes(1)
    expect(field.input).toHaveValue(STORED_TEXT)
  })

  it('still discards the edit of an angle', async () => {
    const owner = fieldOwner<number>(90 * DEG_TO_RAD)
    renderOwnedField(owner, (rotation) => (
      <AngleField
        inputId="stair-angle-s1"
        rotation={rotation}
        onCommit={owner.send}
        liveEdit={owner.liveEdit}
      />
    ))
    const input = textbox('Angle (deg)')
    const user = await retype(input, '45')
    elapse(LIVE_ENTRY_PAUSE_MS)

    await user.keyboard('{Escape}')

    expect(owner.liveEdit.cancel).toHaveBeenCalledTimes(1)
    expect(input).toHaveValue('90')
  })
})
