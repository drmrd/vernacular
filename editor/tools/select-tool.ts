import type { ToolEntry } from './tool-entry'

export const selectTool: ToolEntry = {
  id: 'select',
  label: 'Select',
  cursor: 'grab',
  chip: { section: 'select', order: 0 },
}
