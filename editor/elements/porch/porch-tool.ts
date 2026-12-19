import { Columns } from '@phosphor-icons/react'
import type { ToolEntry } from '../../tools/tool-entry'

export const porchTool: ToolEntry = {
  id: 'draw-porch',
  label: 'Porch',
  icon: Columns,
  cursor: 'crosshair',
  chip: { section: 'draw', order: 3 },
}
