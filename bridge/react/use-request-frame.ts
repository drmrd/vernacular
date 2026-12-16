import { useThree } from '@react-three/fiber'

/**
 * Asks the on-demand canvas to draw one more frame; call it after a change the view must show.
 *
 * The canvas draws on demand by default. An animation source (walking, a swinging door, and any
 * later one) calls this from its own `useFrame` callback on each frame while it is active, so the
 * view draws continuously while any source is active and goes idle when none asks.
 */
export function useRequestFrame(): () => void {
  return useThree((state) => state.invalidate)
}
