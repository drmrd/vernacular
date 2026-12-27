import type { LaidBrick } from '../patterns/bond-raster'
import { createRegistry, type Registry, type RegistryEntry } from './registry'

export interface NamedBrickSize extends RegistryEntry, LaidBrick {
  name: string
  /** The size as the trade writes it, and its period. Two or three short sentences. */
  note: string
  group: 'made-today' | 'older'
}

const BRICK_SIZE_REGISTRY_VERSION = 1

// Each comment gives the length by the height by the width of the brick without its mortar. A
// course can be more than the height and the joint, because the bed joints of three courses in
// 8 in. are laid a little thicker.

/**
 * BIA Technical Note 10 (2009), Table 1: 7 5/8 by 2 1/4 by 3 5/8 in., 3/8 in. joint, three
 * courses in 8 in.
 */
export const DEFAULT_BRICK_SIZE: NamedBrickSize = {
  id: 'modular',
  name: 'Modular',
  note: '7 5/8 by 2 1/4 in., 3/8 in. joint (nominal 8 by 2 2/3 in.). The usual brick of the United States today.',
  group: 'made-today',
  brick: { length: 193.7, width: 92.1, joint: 9.5 },
  courseHeight: 67.7,
}

export const builtinBrickSizes: Registry<NamedBrickSize> = createRegistry(
  BRICK_SIZE_REGISTRY_VERSION,
  [
    DEFAULT_BRICK_SIZE,
    // BIA Technical Note 10 (2009), Table 2: 8 by 2 1/4 by 3 5/8 in., 3/8 in. joint, three courses
    // in 8 in. Its date: Hool and Johnson, "Handbook of Building Construction" (1920), page 915,
    // and Bureau of Standards, Circular 109 (1921), section 6, which give a width of 3 3/4 in.
    {
      id: 'us-standard',
      name: 'Standard, 1920',
      note: '8 by 2 1/4 in., 3/8 in. joint. The United States standard from about 1920, still made.',
      group: 'made-today',
      brick: { length: 203.2, width: 92.1, joint: 9.5 },
      courseHeight: 67.7,
    },
    // BIA Technical Note 10 (2009), Table 1: 7 5/8 by 2 13/16 by 3 5/8 in., 3/8 in. joint, five
    // courses in 16 in.
    {
      id: 'engineer-modular',
      name: 'Engineer modular',
      note: '7 5/8 by 2 13/16 in., 3/8 in. joint. A taller brick of today, five courses in 16 in.',
      group: 'made-today',
      brick: { length: 193.7, width: 92.1, joint: 9.5 },
      courseHeight: 81.3,
    },
    // BIA Technical Note 10 (2009), Table 1: 11 5/8 by 2 1/4 by 3 5/8 in., 3/8 in. joint, three
    // courses in 8 in. The size of 1920: Hool and Johnson, page 915.
    {
      id: 'norman',
      name: 'Norman',
      note: '11 5/8 by 2 1/4 in., 3/8 in. joint (nominal 12 by 2 2/3 in.). Around 1920 it was 12 by 2 3/4 in. Usually laid in one-third running bond.',
      group: 'made-today',
      brick: { length: 295.3, width: 92.1, joint: 9.5 },
      courseHeight: 67.7,
    },
    // BIA Technical Note 10 (2009), Table 1: 11 5/8 by 1 5/8 by 3 5/8 in., 3/8 in. joint, two
    // courses in 4 in.
    {
      id: 'roman',
      name: 'Roman',
      note: '11 5/8 by 1 5/8 in., 3/8 in. joint (nominal 12 by 2 in.). The long, low brick as it is made today. Usually laid in one-third running bond.',
      group: 'made-today',
      brick: { length: 295.3, width: 92.1, joint: 9.5 },
      courseHeight: 50.8,
    },
    // Brick Development Association, "Designing to Brickwork Dimensions" (2023), pages 6 and 7:
    // 215 by 65 by 102.5 mm, 10 mm joint.
    {
      id: 'uk-metric',
      name: 'UK metric',
      note: '215 by 65 mm, 10 mm joint. The usual brick of the United Kingdom today.',
      group: 'made-today',
      brick: { length: 215, width: 102.5, joint: 10 },
      courseHeight: 75,
    },
    // Kidder, "Building Construction and Superintendence", Part I (1898), sections 230 and 234:
    // 8 1/4 by 2 1/4 by 4 in., 1/4 in. joint.
    {
      id: 'us-common-1889',
      name: 'Common brick, 1889',
      note: '8 1/4 by 2 1/4 in., 1/4 in. joint. The United States trade standard for common brick by 1889.',
      group: 'older',
      brick: { length: 209.6, width: 101.6, joint: 6.4 },
      courseHeight: 63.5,
    },
    // Kidder (1898), sections 230 and 234: 7 3/4 by 2 1/4 by 3 3/4 in., 1/4 in. joint.
    {
      id: 'us-common-new-england',
      name: 'Common brick, New England',
      note: '7 3/4 by 2 1/4 in., 1/4 in. joint. About average for New England in the 1890s.',
      group: 'older',
      brick: { length: 196.9, width: 95.3, joint: 6.4 },
      courseHeight: 63.5,
    },
    // Kidder (1898), sections 230 and 234: 8 1/2 by 2 1/2 by 4 1/8 in., 1/4 in. joint.
    {
      id: 'us-common-west',
      name: 'Common brick, Western States',
      note: '8 1/2 by 2 1/2 in., 1/4 in. joint. Usual in most of the Western States in the 1890s.',
      group: 'older',
      brick: { length: 215.9, width: 104.8, joint: 6.4 },
      courseHeight: 69.9,
    },
    // Kidder (1898), sections 230 and 235: 8 3/8 by 2 3/8 by 4 1/8 in., 3/16 in. joint.
    {
      id: 'us-face-1900',
      name: 'Pressed face brick',
      note: '8 3/8 by 2 3/8 in., 3/16 in. joint. The smooth front brick of the 1890s, with thin joints.',
      group: 'older',
      brick: { length: 212.7, width: 104.8, joint: 4.8 },
      courseHeight: 65.1,
    },
    // Hool and Johnson (1920), page 915, for the size: 12 by 1 1/2 by 4 in. Kidder (1898),
    // section 235, for the joint: 1/4 in.
    {
      id: 'roman-1889',
      name: 'Roman, 1889',
      note: '12 by 1 1/2 in., 1/4 in. joint. The size the United States trade adopted in 1889.',
      group: 'older',
      brick: { length: 304.8, width: 101.6, joint: 6.4 },
      courseHeight: 44.5,
    },
    // The least certain entry. Pages on local history report the laws of New York (1703) and
    // Massachusetts (1711) for the size: 9 by 2 1/2 by 4 in. National Park Service, Preservation
    // Brief 2, figure 19, for the joint: up to 1/2 in.
    {
      id: 'us-handmade-1700s',
      name: 'Handmade, early 1700s',
      note: '9 by 2 1/2 in., 1/2 in. joint. Set by law in 1703 and 1711; later bricks were often smaller. Measure yours.',
      group: 'older',
      brick: { length: 228.6, width: 101.6, joint: 12.7 },
      courseHeight: 76.2,
    },
  ],
)
