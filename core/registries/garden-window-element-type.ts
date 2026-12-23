import type { ElementType } from './element-types'

/** A glazed box that stands out from the outer face of the wall, for plants on its shelf. */
export const gardenWindowElementType: ElementType = {
  id: 'garden-window',
  category: 'opening',
  plan2D: { symbol: 'window-fixed' },
  scene3D: { builder: 'window-frame', voidContour: 'rectangular', fill: 'window-sash' },
  opening: {
    family: 'window-fixed',
    defaultWidth: 900,
    defaultHeight: 900,
    defaultSillHeight: 1050,
    defaultProjection: 350,
  },
}
