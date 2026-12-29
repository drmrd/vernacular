import { isSameFace, type FaceRun, type WallFaceId } from '../../core'

export function faceKey({ wallId, side }: WallFaceId): string {
  return `${wallId} ${side}`
}

export function coversWall(run: FaceRun, face: WallFaceId): boolean {
  return run.kind === 'all'
    ? !(run.except ?? []).some((except) => isSameFace(except, face))
    : run.spans.some((span) => isSameFace(span, face))
}
