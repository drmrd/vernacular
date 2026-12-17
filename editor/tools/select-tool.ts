import { CursorClick } from '@phosphor-icons/react'
import type { ToolEntry } from './tool-entry'

export const selectTool: ToolEntry = {
  id: 'select',
  label: 'Select',
  icon: CursorClick,
  cursor: 'grab',
  chip: { section: 'select', order: 0 },
}
