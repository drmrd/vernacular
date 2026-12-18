import { Stairs } from '@phosphor-icons/react'
import { STAIR_KIND_ID } from '../../../core'
import type { ElementEditor } from '../element-editor'
import { StairInspector } from './stair-inspector'
import { StairToolChip } from './stair-tool-chip'

export const stairEditor: ElementEditor = {
  kind: STAIR_KIND_ID,
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the entry field is a component, so its name is PascalCase.
  Inspector: StairInspector,
  tool: {
    id: 'place-stair',
    label: 'Stairs',
    icon: Stairs,
    cursor: 'crosshair',
    // eslint-disable-next-line @typescript-eslint/naming-convention -- the chip field is a component, so its name is PascalCase.
    chip: { section: 'period', order: 2, Chip: StairToolChip },
  },
}
