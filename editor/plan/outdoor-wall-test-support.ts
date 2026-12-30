import { DEFAULT_METRIC_PREFERENCES } from '../../core'
import type { OutdoorWall } from './outdoor-wall'

type OutdoorStory = OutdoorWall['story']

/** A story with no cladding, in a plan that has no other story. */
const BARE_STORY: OutdoorStory = {
  hasCladding: false,
  ownCladdings: 0,
  ownCladdingRefs: [],
  otherFloorIds: [],
}

type OutdoorWallOverrides = Partial<Omit<OutdoorWall, 'story'>> & {
  story?: Partial<OutdoorStory>
}

/** What the inspector knows of a house wall with its right side outdoors, on a bare story. */
export function outdoorWall({ story, ...overrides }: OutdoorWallOverrides = {}): OutdoorWall {
  return {
    floorId: 'ground',
    extents: { left: 'none', right: 'whole' },
    preferences: DEFAULT_METRIC_PREFERENCES,
    ...overrides,
    story: { ...BARE_STORY, ...story },
  }
}
