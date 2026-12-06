import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SurfaceSelectionProvider, createSurfaceSelectionStore } from '../../bridge'
import {
  assignSurfaceTreatment,
  builtinPalettes,
  colorFromHex,
  CommandRegistry,
  createEmptyProject,
  Dispatcher,
  registerPaintCommands,
  surfaceKey,
  tiledImageTreatment,
  type Project,
  type SurfaceRef,
} from '../../core'
import { GRASS, withInstalledTextures } from '../paint/texture-picker-test-support'
import { WallFinishSection } from './wall-finish-section'

afterEach(cleanup)

describe('WallFinishSection image textures', () => {
  it('the wall finish section offers image textures for the selected face', async () => {
    render(
      withInstalledTextures(
        [GRASS],
        <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
          <WallFinishSection
            wallId="w1"
            treatmentFor={() => undefined}
            recent={[]}
            dispatch={vi.fn()}
          />
        </SurfaceSelectionProvider>,
      ),
    )

    expect(await screen.findByRole('radio', { name: GRASS.name })).toBeInTheDocument()
  })
})

describe('WallFinishSection color on an image finish', () => {
  it('choosing a color on a wall face with a tiled-image finish keeps the texture and rotation and sets the tint', async () => {
    const user = userEvent.setup()
    const face: SurfaceRef = { kind: 'wall-face', wallId: 'w1', side: 'left' }
    const project: Project = createEmptyProject({
      name: 'House',
      units: 'metric',
      period: 'victorian',
      appVersion: '0.1.0',
    })
    const registry = new CommandRegistry<Project>()
    registerPaintCommands(registry)
    const dispatcher = new Dispatcher<Project>(project, registry)
    const rotation = 90
    dispatcher.dispatch(
      assignSurfaceTreatment(
        face,
        tiledImageTreatment(GRASS.reference, { tint: colorFromHex('#6e2b2b'), rotation }),
      ),
    )
    const chosen = Object.values(builtinPalettes.entries)[0]!.colors[0]!
    render(
      <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
        <WallFinishSection
          wallId="w1"
          treatmentFor={(ref) => project.paint?.[surfaceKey(ref)]}
          recent={[]}
          dispatch={(command) => dispatcher.dispatch(command)}
        />
      </SurfaceSelectionProvider>,
    )

    await user.click(screen.getByRole('button', { name: chosen.name }))

    expect(project.paint?.[surfaceKey(face)]).toEqual(
      tiledImageTreatment(GRASS.reference, { tint: chosen.color, rotation }),
    )
  })
})
