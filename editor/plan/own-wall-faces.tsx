import type { SurfaceRef } from '../../core'
import { Button } from '../design-system'

export interface OwnWallFacesProps {
  /** The whole wall sides that have a finish of their own. */
  faces: readonly SurfaceRef[]
  onReset: (faces: readonly SurfaceRef[]) => void
}

function ownWallFacesLine(count: number): string {
  return count === 1
    ? '1 wall face keeps its own finish.'
    : `${count} wall faces keep their own finish.`
}

/** How one wall gets a finish of its own, how many wall faces keep one, and the button that takes it
 *  off them. */
export function OwnWallFaces({ faces, onReset }: OwnWallFacesProps) {
  return (
    <>
      <p className="finish-section__hint">For one wall, select the wall and choose This wall.</p>
      {faces.length > 0 && (
        <>
          <p role="status" className="finish-section__hint">
            {ownWallFacesLine(faces.length)}
          </p>
          <Button onClick={() => onReset(faces)}>Reset them</Button>
        </>
      )}
    </>
  )
}
