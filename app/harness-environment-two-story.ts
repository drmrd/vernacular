import type { HarnessScene } from '../bridge'

/**
 * The scenes of two test houses with two stories. The first house has an upper story that overhangs
 * its front: from outside, from inside its main ground-floor room, and close to the front west
 * corner of its upper story, for finishes there. The second has a shed roof over an upper porch.
 */
export const TWO_STORY_SCENE_KEYS: readonly HarnessScene[] = [
  'story-joint',
  'story-joint-interior',
  'story-joint-painted',
  'shed-roof-upper-porch',
]
