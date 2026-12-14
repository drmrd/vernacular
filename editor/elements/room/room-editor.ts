import { ROOM_KIND_ID } from '../../../core'
import type { ElementEditor } from '../element-editor'
import { RoomInspector } from './room-inspector'

export const roomEditor: ElementEditor = {
  kind: ROOM_KIND_ID,
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the entry field is a component, so its name is PascalCase.
  Inspector: RoomInspector,
}
