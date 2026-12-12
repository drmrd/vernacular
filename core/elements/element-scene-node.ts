import type { ElementRef } from './element-ref'

export interface ElementSceneNode {
  id: string
  kind: string
  element: ElementRef
  floorId: string
}
