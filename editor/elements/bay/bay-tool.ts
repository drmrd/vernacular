import { Polygon } from '@phosphor-icons/react'
import type { ToolEntry } from '../../tools/tool-entry'

export const bayTool: ToolEntry = {
  id: 'place-bay',
  label: 'Bay window',
  icon: Polygon,
  cursor: 'crosshair',
  chip: { section: 'period', order: 3 },
}
