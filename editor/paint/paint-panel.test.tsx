import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  assignSurfaceTreatment,
  builtinPalettes,
  colorFromHex,
  roomSurfaceRef,
  solidTreatment,
  surfaceKey,
  tiledImageTreatment,
  type PaintableSurface,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { PaintPanel } from './paint-panel'
import { GRASS, newPaintDispatcher, withInstalledTextures } from './texture-picker-test-support'

const WALL_REF: SurfaceRef = { kind: 'wall-face', wallId: 'wall-1', side: 'left' }
const FLOOR_REF: SurfaceRef = { kind: 'floor', floorId: 'floor-1' }

const SURFACES: readonly PaintableSurface[] = [
  { ref: WALL_REF, label: 'Wall 1 (side A)', group: 'wall' },
  { ref: FLOOR_REF, label: 'Floor', group: 'floor-ceiling' },
]

const PAINT_COLOR = colorFromHex('#6f7d63')

const noTreatment = (): SurfaceTreatment | undefined => undefined

function renderPanel(overrides: Partial<Parameters<typeof PaintPanel>[0]> = {}) {
  const props = {
    surfaces: SURFACES,
    activeSurface: null,
    treatmentFor: noTreatment,
    recent: [],
    onSelectSurface: vi.fn(),
    dispatch: vi.fn(),
    ...overrides,
  }
  render(<PaintPanel {...props} />)
  return props
}

function projectWithWallTreatment(treatment: SurfaceTreatment) {
  const { project, dispatcher } = newPaintDispatcher()
  dispatcher.dispatch(assignSurfaceTreatment(WALL_REF, treatment))
  return { project, dispatcher }
}

afterEach(cleanup)

describe('PaintPanel', () => {
  it('renders a button for each surface, addressable by its label', () => {
    renderPanel()

    expect(screen.getByRole('button', { name: 'Wall 1 (side A)' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Floor' })).toBeTruthy()
  })

  it('renders the section headings at level 2 so they nest under the app title', () => {
    renderPanel()

    expect(screen.getByRole('heading', { level: 2, name: 'Walls' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 2, name: 'Floor & ceiling' })).toBeTruthy()
  })

  it('reports the clicked surface ref to onSelectSurface', async () => {
    const user = userEvent.setup()
    const { onSelectSurface } = renderPanel()

    await user.click(screen.getByRole('button', { name: 'Floor' }))

    expect(onSelectSurface).toHaveBeenCalledTimes(1)
    expect(onSelectSurface).toHaveBeenCalledWith(FLOOR_REF)
  })

  it('marks only the active surface button as pressed', () => {
    renderPanel({ activeSurface: WALL_REF })

    expect(
      screen.getByRole('button', { name: 'Wall 1 (side A)' }).getAttribute('aria-pressed'),
    ).toBe('true')
    expect(screen.getByRole('button', { name: 'Floor' }).getAttribute('aria-pressed')).not.toBe(
      'true',
    )
  })

  it('exposes the solid treatment color through data-paint, defaulting to none when unpainted', () => {
    const treatmentFor = (ref: SurfaceRef): SurfaceTreatment | undefined =>
      surfaceKey(ref) === surfaceKey(WALL_REF) ? solidTreatment(PAINT_COLOR, 'matte') : undefined

    renderPanel({ treatmentFor })

    expect(screen.getByRole('button', { name: 'Wall 1 (side A)' }).getAttribute('data-paint')).toBe(
      PAINT_COLOR.srgbHex,
    )
    expect(screen.getByRole('button', { name: 'Floor' }).getAttribute('data-paint')).toBe('none')
  })

  it('shows a surface with a tiled-image finish as painted in the finish tint', () => {
    const treatmentFor = (ref: SurfaceRef): SurfaceTreatment | undefined =>
      surfaceKey(ref) === surfaceKey(WALL_REF)
        ? tiledImageTreatment(GRASS.reference, { tint: PAINT_COLOR })
        : undefined

    renderPanel({ treatmentFor })

    expect(screen.getByRole('button', { name: 'Wall 1 (side A)' }).getAttribute('data-paint')).toBe(
      PAINT_COLOR.srgbHex,
    )
  })

  it('mounts the color picker when a surface is active', () => {
    renderPanel({ activeSurface: WALL_REF })

    expect(screen.getByRole('searchbox')).toBeTruthy()
  })

  it('shows a hint and no color picker when no surface is active', () => {
    renderPanel({ activeSurface: null })

    expect(screen.getByText(/pick a surface to paint/i)).toBeTruthy()
    expect(screen.queryByRole('searchbox')).toBeNull()
  })

  it('presents the empty hint as a heading when no surface is active', () => {
    renderPanel({ activeSurface: null })

    expect(screen.getByRole('heading', { name: 'Pick a surface to paint' })).toBeInTheDocument()
  })

  it('mounts the finish picker when the active surface already has a solid treatment', () => {
    const treatmentFor = (ref: SurfaceRef): SurfaceTreatment | undefined =>
      surfaceKey(ref) === surfaceKey(WALL_REF) ? solidTreatment(PAINT_COLOR, 'matte') : undefined

    renderPanel({ activeSurface: WALL_REF, treatmentFor })

    expect(
      within(screen.getByRole('group', { name: 'Finish' })).getAllByRole('radio'),
    ).toHaveLength(6)
  })

  it('the paint panel offers image textures for the selected surface', async () => {
    render(
      withInstalledTextures(
        [GRASS],
        <PaintPanel
          surfaces={SURFACES}
          activeSurface={WALL_REF}
          treatmentFor={noTreatment}
          recent={[]}
          onSelectSurface={vi.fn()}
          dispatch={vi.fn()}
        />,
      ),
    )

    expect(await screen.findByRole('radio', { name: GRASS.name })).toBeInTheDocument()
  })

  it('choosing a color on a surface with an image finish changes the tint and keeps the image', async () => {
    const user = userEvent.setup()
    const rotation = 90
    const { project, dispatcher } = projectWithWallTreatment(
      tiledImageTreatment(GRASS.reference, { tint: PAINT_COLOR, rotation }),
    )
    const chosen = Object.values(builtinPalettes.entries)[0]!.colors[0]!
    renderPanel({
      activeSurface: WALL_REF,
      treatmentFor: (ref) => project.paint?.[surfaceKey(ref)],
      dispatch: (command) => dispatcher.dispatch(command),
    })

    await user.click(screen.getByRole('button', { name: chosen.name }))

    expect(project.paint?.[surfaceKey(WALL_REF)]).toEqual(
      tiledImageTreatment(GRASS.reference, { tint: chosen.color, rotation }),
    )
  })

  it('choosing a color on a solid surface paints it that color with its finish', async () => {
    const user = userEvent.setup()
    const { project, dispatcher } = projectWithWallTreatment(solidTreatment(PAINT_COLOR, 'matte'))
    const chosen = Object.values(builtinPalettes.entries)[0]!.colors[0]!
    renderPanel({
      activeSurface: WALL_REF,
      treatmentFor: (ref) => project.paint?.[surfaceKey(ref)],
      dispatch: (command) => dispatcher.dispatch(command),
    })

    await user.click(screen.getByRole('button', { name: chosen.name }))

    expect(project.paint?.[surfaceKey(WALL_REF)]).toEqual(solidTreatment(chosen.color, 'matte'))
  })
})

describe("PaintPanel with a room's floor active", () => {
  it("paints a room's own floor without pressing the floor or ceiling of the story", async () => {
    const user = userEvent.setup()
    const room = { id: 'room:record:parlor', floorId: 'floor-1', recordId: 'parlor' }
    const ceiling: SurfaceRef = { kind: 'ceiling', floorId: 'floor-1' }
    const surfaces: readonly PaintableSurface[] = [
      ...SURFACES,
      { ref: ceiling, label: 'Ceiling', group: 'floor-ceiling' },
    ]
    const chosen = Object.values(builtinPalettes.entries)[0]!.colors[0]!
    const { dispatch } = renderPanel({
      surfaces,
      activeSurface: roomSurfaceRef('room-floor', room),
    })

    await user.click(screen.getByRole('button', { name: chosen.name }))

    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'paint/assign',
        params: expect.objectContaining({ room: { roomId: room.id, recordId: room.recordId } }),
      }),
    )
    for (const name of ['Floor', 'Ceiling']) {
      expect(screen.getByRole('button', { name }).getAttribute('aria-pressed')).not.toBe('true')
    }
  })
})
