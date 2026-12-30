import type { ReactNode } from 'react'
import type { FinishRegion } from '../../core'

/** The option "An area" of a wall face, as the finish controls show it. */
export interface FaceAreas {
  /** Whether the option is chosen. */
  isShown: boolean
  /** The area that the controls finish. */
  chosen: FinishRegion | undefined
  list: ReactNode
  onShow: () => void
}

export const AREA_OPTION = { value: 'area', label: 'An area' }
