import { describe, it, expect, afterEach } from 'vitest'
import { act, screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  assignSurfaceTreatment,
  edgeKindsForForm,
  roofFormsFor,
  roofPresetFor,
  surfaceKey,
  twoPlaneRoofPresetFor,
  type Roof,
  type RoofForm,
  type SurfaceRef,
} from '../../../core'
import { GABLE_KINDS, SHED_KINDS, sampleRoof } from '../../../core/roof/roof-samples-test-support'
import {
  gambrelDeckRoof,
  gambrelRoof,
  mansardDeckRoof,
  mansardRoof,
} from '../../../core/roof/two-plane-roof-samples-test-support'
import { SHINGLES, SLATE } from './roof-finish-section-two-plane-test-support'
import {
  formGroup,
  formLabels,
  pressedForms,
  renderRoofInspector,
  storedRoof,
} from './roof-inspector-two-plane-test-support'

afterEach(cleanup)

const PERIOD = 'edwardian'
const MANSARD_PRESET = twoPlaneRoofPresetFor(PERIOD, 'mansard')
const GAMBREL_PRESET = twoPlaneRoofPresetFor(PERIOD, 'gambrel')
const PLAIN_PITCH = roofPresetFor(PERIOD).pitch
const OWN_OVERHANG_MM = 550
const OWN_RAKE_OVERHANG_MM = 250
const OWN_PLATE_HEIGHT_MM = 3100
const SHAPE_BUTTON_OF_FORM: Record<RoofForm, string> = { hip: 'Hip', gable: 'Gable', shed: 'Shed' }

function kindsOf(roof: Roof | undefined): (string | undefined)[] {
  return (roof?.outline ?? []).map((edge) => edge.kind)
}

function kindsForForm(roof: Roof, form: RoofForm): (string | undefined)[] {
  const kinds = edgeKindsForForm(roof.outline, form)
  return roof.outline.map((edge) => kinds[edge.id] ?? edge.kind)
}

async function choose(name: string) {
  const user = userEvent.setup()
  await user.click(within(formGroup()).getByRole('button', { name }))
}

function lowerPlane(roof: Roof): SurfaceRef {
  return { kind: 'roof-plane', roofId: roof.id, edgeId: 'south' }
}

describe('Roof inspector Form picker offers Mansard and Gambrel', () => {
  it('offers Mansard after Hip and Gambrel after Gable', () => {
    renderRoofInspector(sampleRoof())

    expect(formLabels()).toEqual(['Hip', 'Mansard', 'Gable', 'Gambrel', 'Shed'])
  })

  it('offers Mansard but not Gambrel for an outline that can take hip but not gable', () => {
    const roof = sampleRoof({ south: 'abutting', west: 'abutting' })
    expect(roofFormsFor(roof.outline)).toEqual(['hip', 'shed'])

    renderRoofInspector(roof)

    expect(formLabels()).toEqual(['Hip', 'Mansard', 'Shed'])
  })

  it.each([
    ['a mansard', mansardRoof(), 'Mansard'],
    ['a mansard with a deck', mansardDeckRoof(), 'Mansard'],
    ['a gambrel', gambrelRoof(), 'Gambrel'],
    ['a gambrel with a deck', gambrelDeckRoof(), 'Gambrel'],
  ])('presses only the button of the shape for %s', (_name, roof, label) => {
    renderRoofInspector(roof)

    expect(pressedForms()).toEqual([label])
    expect(screen.queryByText('Mixed')).not.toBeInTheDocument()
  })

  it('presses no button and says "Mixed" for a profile on a shed roof', () => {
    renderRoofInspector(sampleRoof(SHED_KINDS, { profile: MANSARD_PRESET.profile }))

    expect(pressedForms()).toEqual([])
    expect(screen.getByText('Mixed')).toBeInTheDocument()
  })
})

describe('Roof inspector click on Mansard or Gambrel', () => {
  it.each(['victorian', 'edwardian', 'interwar', 'postwar'])(
    'sets the hip kinds with the mansard pitch and profile of the %s period in one undo step',
    async (period) => {
      const roof = sampleRoof(GABLE_KINDS)
      const preset = twoPlaneRoofPresetFor(period, 'mansard')
      const { session } = renderRoofInspector(roof, { period })

      await choose('Mansard')

      const stored = storedRoof(session.getProject())
      expect(kindsOf(stored)).toEqual(kindsForForm(roof, 'hip'))
      expect(stored?.pitch).toBe(preset.pitch)
      expect(stored?.profile).toEqual(preset.profile)
      expect(pressedForms()).toEqual(['Mansard'])
      act(() => session.undo())
      expect(storedRoof(session.getProject())).toEqual(roof)
      expect(session.canUndo()).toBe(false)
    },
  )

  it.each(['victorian', 'colonial'])(
    'sets the gable kinds with the gambrel pitch and profile of the %s period in one undo step',
    async (period) => {
      const roof = sampleRoof()
      const preset = twoPlaneRoofPresetFor(period, 'gambrel')
      const { session } = renderRoofInspector(roof, { period })

      await choose('Gambrel')

      const stored = storedRoof(session.getProject())
      expect(kindsOf(stored)).toEqual(kindsForForm(roof, 'gable'))
      expect(stored?.pitch).toBe(preset.pitch)
      expect(stored?.profile).toEqual(preset.profile)
      expect(pressedForms()).toEqual(['Gambrel'])
      act(() => session.undo())
      expect(storedRoof(session.getProject())).toEqual(roof)
      expect(session.canUndo()).toBe(false)
    },
  )

  it('turns a gambrel into a mansard with the hip kinds and the mansard preset', async () => {
    const roof = gambrelRoof()
    const { session } = renderRoofInspector(roof, { period: PERIOD })

    await choose('Mansard')

    const stored = storedRoof(session.getProject())
    expect(kindsOf(stored)).toEqual(kindsForForm(roof, 'hip'))
    expect(stored?.pitch).toBe(MANSARD_PRESET.pitch)
    expect(stored?.profile).toEqual(MANSARD_PRESET.profile)
  })

  it('turns a mansard into a gambrel with the gable kinds and the gambrel preset', async () => {
    const roof = mansardRoof()
    const { session } = renderRoofInspector(roof, { period: PERIOD })

    await choose('Gambrel')

    const stored = storedRoof(session.getProject())
    expect(kindsOf(stored)).toEqual(kindsForForm(roof, 'gable'))
    expect(stored?.pitch).toBe(GAMBREL_PRESET.pitch)
    expect(stored?.profile).toEqual(GAMBREL_PRESET.profile)
  })

  it.each([
    { name: 'Mansard', roof: mansardRoof() },
    { name: 'Gambrel', roof: gambrelRoof() },
    { name: 'Mansard', roof: mansardDeckRoof() },
  ])('dispatches nothing when $name is chosen again', async ({ name, roof }) => {
    const { session } = renderRoofInspector(roof, { period: PERIOD })

    await choose(name)

    expect(session.canUndo()).toBe(false)
    expect(storedRoof(session.getProject())).toEqual(roof)
  })
})

describe('Roof inspector click on a plain form of a two-plane roof', () => {
  it.each([
    { shape: 'mansard', roof: mansardRoof(), form: 'hip' },
    { shape: 'mansard', roof: mansardRoof(), form: 'gable' },
    { shape: 'mansard with a deck', roof: mansardDeckRoof(), form: 'shed' },
    { shape: 'gambrel', roof: gambrelRoof(), form: 'hip' },
    { shape: 'gambrel', roof: gambrelRoof(), form: 'gable' },
    { shape: 'gambrel with a deck', roof: gambrelDeckRoof(), form: 'shed' },
  ] as const)(
    'takes the profile off a $shape and gives it the plain pitch of the period for $form, in one undo step',
    async ({ roof, form }) => {
      const { session } = renderRoofInspector(roof, { period: PERIOD })

      await choose(SHAPE_BUTTON_OF_FORM[form])

      const stored = storedRoof(session.getProject())
      expect(kindsOf(stored)).toEqual(kindsForForm(roof, form))
      expect(stored?.pitch).toBe(PLAIN_PITCH)
      expect(stored).not.toHaveProperty('profile')
      expect(pressedForms()).toEqual([SHAPE_BUTTON_OF_FORM[form]])
      act(() => session.undo())
      expect(storedRoof(session.getProject())).toEqual(roof)
      expect(session.canUndo()).toBe(false)
    },
  )
})

describe('Roof inspector change of form keeps what the user set', () => {
  const OWN: Partial<Roof> = {
    overhang: OWN_OVERHANG_MM,
    rakeOverhang: OWN_RAKE_OVERHANG_MM,
    plateHeight: OWN_PLATE_HEIGHT_MM,
  }

  function expectOwnValues(roof: Roof | undefined) {
    expect(roof?.overhang).toBe(OWN_OVERHANG_MM)
    expect(roof?.rakeOverhang).toBe(OWN_RAKE_OVERHANG_MM)
    expect(roof?.plateHeight).toBe(OWN_PLATE_HEIGHT_MM)
  }

  it('keeps the overhangs and the plate height through Mansard and back to Hip', async () => {
    const { session } = renderRoofInspector(sampleRoof({}, OWN), { period: PERIOD })

    await choose('Mansard')
    expectOwnValues(storedRoof(session.getProject()))
    await choose('Hip')

    expectOwnValues(storedRoof(session.getProject()))
  })

  it('keeps the overhangs and the plate height through Gambrel', async () => {
    const { session } = renderRoofInspector(sampleRoof(GABLE_KINDS, OWN), { period: PERIOD })

    await choose('Gambrel')

    expectOwnValues(storedRoof(session.getProject()))
  })

  it('keeps a roof with no stored plate height without one', async () => {
    const roof = sampleRoof()
    delete roof.plateHeight
    const { session } = renderRoofInspector(roof, { period: PERIOD })

    await choose('Mansard')

    expect(storedRoof(session.getProject())).not.toHaveProperty('plateHeight')
  })

  it('keeps the finishes of the whole roof and of a lower plane through Mansard and back to Hip', async () => {
    const roof = sampleRoof()
    const { session } = renderRoofInspector(roof, { period: PERIOD })
    const whole: SurfaceRef = { kind: 'roof-plane', roofId: roof.id }
    act(() => session.dispatch(assignSurfaceTreatment(whole, SHINGLES)))
    act(() => session.dispatch(assignSurfaceTreatment(lowerPlane(roof), SLATE)))

    await choose('Mansard')
    await choose('Hip')

    const paint = session.getProject().paint
    expect(paint?.[surfaceKey(whole)]).toEqual(SHINGLES)
    expect(paint?.[surfaceKey(lowerPlane(roof))]).toEqual(SLATE)
  })
})
