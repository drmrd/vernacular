import type { HeightRef } from '../../core'
import type { SeenAlong } from './face-side-words'
import { MeasureField, type MeasureFieldProps } from './measure-field'
import { measuredFrom } from './measured-from'

type PlaceFieldProps<Place extends SeenAlong | HeightRef> = Omit<
  MeasureFieldProps<Place['from']>,
  'origins' | 'remeasured'
>

const ALONG_ORIGINS = [
  { value: 'left', label: 'from the left' },
  { value: 'right', label: 'from the right' },
  { value: 'center', label: 'from the middle' },
] satisfies { value: SeenAlong['from']; label: string }[]

interface AlongFieldProps extends PlaceFieldProps<SeenAlong> {
  /** The length of the face that a person sees. */
  lengthMm: number
}

/** A place along a wall, from its left, its right, or its middle. */
export function AlongField({ lengthMm, ...field }: AlongFieldProps) {
  return (
    <MeasureField
      {...field}
      origins={ALONG_ORIGINS}
      remeasured={(from, before) => measuredFrom(from, before, { nearEnd: 'left', lengthMm })}
    />
  )
}

interface HeightFieldProps extends PlaceFieldProps<HeightRef> {
  /** What a height from the bottom and from the top of the scope reads as. */
  words: { bottom: string; top: string }
  /** The height of the scope. Without it, a height that is measured from elsewhere keeps its number
   *  and not its place. */
  scopeHeightMm?: number | undefined
}

/** A height above the bottom, below the top, or from the middle of the scope. */
export function HeightField({ words, scopeHeightMm, ...field }: HeightFieldProps) {
  return (
    <MeasureField
      {...field}
      origins={[
        { value: 'bottom', label: words.bottom },
        { value: 'top', label: words.top },
        { value: 'center', label: 'from the middle', nameInLabel: 'from the middle of the height' },
      ]}
      remeasured={(from, measure) =>
        scopeHeightMm === undefined
          ? { from, mm: measure.mm }
          : measuredFrom(from, measure, { nearEnd: 'bottom', lengthMm: scopeHeightMm })
      }
    />
  )
}
