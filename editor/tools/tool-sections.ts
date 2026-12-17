import type { Icon } from '@phosphor-icons/react'
import { Buildings, Flame, Tag } from '@phosphor-icons/react'
import type { ToolSection } from './tool-entry'

interface ToolSectionLayout {
  readonly section: ToolSection
  readonly heading: string
  /** Whether the section's chips sit in the two-column grid. */
  readonly grid: boolean
}

export const TOOL_SECTIONS: readonly ToolSectionLayout[] = [
  { section: 'select', heading: 'Select', grid: false },
  { section: 'draw', heading: 'Draw', grid: true },
  { section: 'period', heading: 'Period', grid: true },
  { section: 'annotate', heading: 'Annotate', grid: true },
]

/** A chip for a tool that is planned but has no entry in the registry yet. */
export interface ToolPlaceholder {
  readonly section: ToolSection
  readonly order: number
  readonly label: string
  readonly icon: Icon
}

export const TOOL_PLACEHOLDERS: readonly ToolPlaceholder[] = [
  { section: 'period', order: 0, label: 'Fireplace', icon: Flame },
  { section: 'period', order: 1, label: 'Chimney', icon: Buildings },
  { section: 'annotate', order: 1, label: 'Label', icon: Tag },
]
