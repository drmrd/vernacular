import type { SurfaceTreatment } from '../../core'

const DEFAULT_FINISH_ID = 'matte'

/** The finish a chosen color takes: the one of the solid treatment it replaces, or else matte. */
export function finishIdOf(treatment: SurfaceTreatment | undefined): string {
  return treatment?.kind === 'solid' ? treatment.finishId : DEFAULT_FINISH_ID
}
