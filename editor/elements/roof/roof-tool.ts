import { HouseLine } from '@phosphor-icons/react'
import type { ToolEntry } from '../../tools/tool-entry'

export const roofTool: ToolEntry = {
  id: 'draw-roof',
  label: 'Roof',
  icon: HouseLine,
  cursor: 'crosshair',
  chip: { section: 'draw', order: 2 },
}
