import type { CommandOf } from './command'
import type { BayCommands } from './handlers/bay-commands'
import type { ChimneyCommands } from './handlers/chimney-commands'
import type { DimensionCommands } from './handlers/dimension-commands'
import type { ElementCommands } from './handlers/element-commands'
import type { EntranceCommands } from './handlers/entrance-commands'
import type { EnvironmentSceneCommands } from './handlers/environment-scene-commands'
import type { FinishRegionCommands } from './handlers/finish-region-commands'
import type { PaintCommands } from './handlers/paint-commands'
import type { PaletteCommands } from './handlers/palette-commands'
import type { SiteCommands } from './handlers/site-commands'
import type { FurnitureCommands } from './handlers/furniture-commands'
import type { FurnitureElevationAndFitCommands } from './handlers/furniture-elevation-and-fit-commands'
import type { OpeningCommands } from './handlers/opening-commands'
import type { OpeningLightCommands } from './handlers/opening-light-commands'
import type { FloorAndProjectCommands } from './handlers/floor-and-project-command-types'
import type { RoomCommands } from './handlers/room-commands'
import type { PorchCommands } from './handlers/porch-commands'
import type { RoofCommands } from './handlers/roof-commands'
import type { StairCommands } from './handlers/stair-commands'
import type { TransformCommands } from './handlers/transform-commands'
import type { UnderlayCommands } from './handlers/underlay-commands'
import type { WallCommands } from './handlers/wall-commands'

/**
 * The parameters of every project command, by command type. To add a command:
 *
 * 1. Give its type and parameters to the part of the map in its handler file. The part of a new
 *    file joins the list below.
 * 2. Register its handler in the register function of that file. `registerAllProjectCommands`
 *    calls the register function of a new file.
 * 3. Give it sample parameters in `testing/`, which the tests of every command read.
 * 4. Add its type to the list of its part in a `project-command-map-*.test.ts` file.
 */
export interface ProjectCommandMap
  extends
    WallCommands,
    OpeningCommands,
    OpeningLightCommands,
    RoomCommands,
    FloorAndProjectCommands,
    DimensionCommands,
    TransformCommands,
    FurnitureCommands,
    FurnitureElevationAndFitCommands,
    StairCommands,
    ChimneyCommands,
    UnderlayCommands,
    RoofCommands,
    PorchCommands,
    BayCommands,
    PaintCommands,
    FinishRegionCommands,
    PaletteCommands,
    SiteCommands,
    EnvironmentSceneCommands,
    EntranceCommands,
    ElementCommands {}

export type ProjectCommandType = keyof ProjectCommandMap

export type ProjectCommand<Type extends ProjectCommandType = ProjectCommandType> = CommandOf<
  ProjectCommandMap,
  Type
>
