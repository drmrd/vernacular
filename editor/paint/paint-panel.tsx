import type { ReactElement } from 'react'
import {
  surfaceKey,
  surfaceTintHex,
  type Color,
  type Command,
  type PaintableSurface,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { ColorPicker } from './color-picker'
import { FinishPicker } from './finish-picker'
import { InstalledTexturePicker } from './texture-picker'
import { EmptyState, Stack } from '../design-system'

export interface PaintPanelProps {
  surfaces: readonly PaintableSurface[]
  activeSurface: SurfaceRef | null
  treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined
  recent: Color[]
  onSelectSurface: (ref: SurfaceRef) => void
  dispatch: (command: Command) => void
}

const UNPAINTED = 'none'

function paintHex(treatment: SurfaceTreatment | undefined): string {
  return treatment === undefined ? UNPAINTED : surfaceTintHex(treatment)
}

function isSurfaceActive(active: SurfaceRef | null, surface: SurfaceRef): boolean {
  return active !== null && surfaceKey(active) === surfaceKey(surface)
}

interface SurfaceRowProps {
  surface: PaintableSurface
  isActive: boolean
  hex: string
  onSelect: () => void
}

function SurfaceRow({ surface, isActive, hex, onSelect }: SurfaceRowProps): ReactElement {
  const isPainted = hex !== UNPAINTED
  return (
    <button type="button" aria-pressed={isActive} data-paint={hex} onClick={onSelect}>
      <span aria-hidden style={{ background: isPainted ? hex : 'transparent' }} />
      {surface.label}
    </button>
  )
}

interface SurfaceSectionProps {
  heading: string
  surfaces: readonly PaintableSurface[]
  activeSurface: SurfaceRef | null
  treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined
  onSelectSurface: (ref: SurfaceRef) => void
}

function SurfaceSection(props: SurfaceSectionProps): ReactElement | null {
  if (props.surfaces.length === 0) {
    return null
  }
  return (
    <Stack>
      <h2>{props.heading}</h2>
      {props.surfaces.map((surface) => (
        <SurfaceRow
          key={surfaceKey(surface.ref)}
          surface={surface}
          isActive={isSurfaceActive(props.activeSurface, surface.ref)}
          hex={paintHex(props.treatmentFor(surface.ref))}
          onSelect={() => props.onSelectSurface(surface.ref)}
        />
      ))}
    </Stack>
  )
}

interface ActiveSurfaceEditorProps {
  activeSurface: SurfaceRef
  treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined
  recent: Color[]
  dispatch: (command: Command) => void
}

// The finish handed to ColorPicker before the user has chosen one: a new
// solid treatment starts matte until they pick a different finish.
const DEFAULT_FINISH_ID = 'matte'

function ActiveSurfaceEditor(props: ActiveSurfaceEditorProps): ReactElement {
  const treatment = props.treatmentFor(props.activeSurface)
  const finishId = treatment?.kind === 'solid' ? treatment.finishId : DEFAULT_FINISH_ID
  return (
    <Stack>
      <ColorPicker
        surface={props.activeSurface}
        finishId={finishId}
        treatment={treatment}
        recent={props.recent}
        dispatch={props.dispatch}
      />
      {treatment?.kind === 'solid' ? (
        <FinishPicker
          surface={props.activeSurface}
          color={treatment.color}
          finishId={treatment.finishId}
          dispatch={props.dispatch}
        />
      ) : null}
      <InstalledTexturePicker
        surface={props.activeSurface}
        treatment={treatment}
        dispatch={props.dispatch}
      />
    </Stack>
  )
}

export function PaintPanel(props: PaintPanelProps): ReactElement {
  const walls = props.surfaces.filter((surface) => surface.group === 'wall')
  const floorCeiling = props.surfaces.filter((surface) => surface.group === 'floor-ceiling')
  const renderSection = (heading: string, surfaces: readonly PaintableSurface[]): ReactElement => (
    <SurfaceSection
      heading={heading}
      surfaces={surfaces}
      activeSurface={props.activeSurface}
      treatmentFor={props.treatmentFor}
      onSelectSurface={props.onSelectSurface}
    />
  )
  return (
    <Stack>
      {renderSection('Walls', walls)}
      {renderSection('Floor & ceiling', floorCeiling)}
      {props.activeSurface !== null ? (
        <ActiveSurfaceEditor
          activeSurface={props.activeSurface}
          treatmentFor={props.treatmentFor}
          recent={props.recent}
          dispatch={props.dispatch}
        />
      ) : (
        <EmptyState title="Pick a surface to paint" asRegion={false} />
      )}
    </Stack>
  )
}
