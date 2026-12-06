import type { ReactElement } from 'react'
import {
  assignSurfacePaint,
  assignSurfaceTreatment,
  surfaceTint,
  tiledImageTreatment,
  type AssetReference,
  type Command,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { useTextureChoices } from '../../bridge'
import type { TextureItem } from '../../session'

export interface TexturePickerProps {
  surface: SurfaceRef
  treatment: SurfaceTreatment | undefined
  textures: TextureItem[]
  dispatch: (command: Command) => void
}

const QUARTER_TURN_DEGREES = 90
const ROTATIONS = [0, QUARTER_TURN_DEGREES]

function chosenImage(treatment: SurfaceTreatment | undefined) {
  return treatment?.kind === 'tiled-image' ? treatment : undefined
}

function isChosen(chosen: AssetReference | undefined, item: TextureItem): boolean {
  return (
    chosen !== undefined &&
    chosen.scope === item.reference.scope &&
    chosen.contentHash === item.reference.contentHash
  )
}

interface RotationSelectProps {
  rotation: number
  onChange: (rotation: number) => void
}

function RotationSelect({ rotation, onChange }: RotationSelectProps): ReactElement {
  return (
    <label>
      Rotation
      <select value={rotation} onChange={(event) => onChange(Number(event.target.value))}>
        {ROTATIONS.map((degrees) => (
          <option key={degrees} value={degrees}>
            {degrees}
          </option>
        ))}
      </select>
    </label>
  )
}

interface TextureRadioProps {
  item: TextureItem
  checked: boolean
  onChoose: () => void
}

function TextureRadio({ item, checked, onChoose }: TextureRadioProps): ReactElement {
  return (
    <label>
      <input
        type="radio"
        name="image-texture"
        value={item.reference.contentHash}
        checked={checked}
        onChange={onChoose}
      />
      {item.name}
    </label>
  )
}

/** Pick an image texture, or no image, for the selected surface. */
export function TexturePicker({
  surface,
  treatment,
  textures,
  dispatch,
}: TexturePickerProps): ReactElement {
  const image = chosenImage(treatment)
  const tint = surfaceTint(treatment)
  const assign = (texture: AssetReference, rotation: number): void =>
    dispatch(assignSurfaceTreatment(surface, tiledImageTreatment(texture, { tint, rotation })))
  return (
    <fieldset>
      <legend>Image texture</legend>
      <label>
        <input
          type="radio"
          name="image-texture"
          value=""
          checked={image === undefined}
          onChange={() => dispatch(assignSurfacePaint(surface, tint))}
        />
        No image
      </label>
      {textures.map((item) => (
        <TextureRadio
          key={`${item.reference.scope}:${item.reference.contentHash}`}
          item={item}
          checked={isChosen(image?.texture, item)}
          onChoose={() => assign(item.reference, image?.rotation ?? 0)}
        />
      ))}
      {image !== undefined ? (
        <RotationSelect
          rotation={image.rotation}
          onChange={(next) => assign(image.texture, next)}
        />
      ) : null}
    </fieldset>
  )
}

/** The picker fed with the textures of the installed packs. */
export function InstalledTexturePicker(props: Omit<TexturePickerProps, 'textures'>): ReactElement {
  return <TexturePicker {...props} textures={useTextureChoices()} />
}
