import { describe, expect, expectTypeOf, it } from 'vitest'
import * as regions from './handlers/finish-region-commands'
import * as paint from './handlers/paint-commands'
import * as palettes from './handlers/palette-commands'
import * as sites from './handlers/site-commands'
import * as scenes from './handlers/environment-scene-commands'
import * as entrance from './handlers/entrance-commands'
import type { ProjectCommand, ProjectCommandType } from './project-command-map'
import { typesRegisteredBy } from './testing/types-registered-by'

const FLOOR = 'floor-ground'

/** The commands of the project map for the given types, by type. */
type CommandsByType<Types extends ProjectCommandType> = {
  [Type in Types]: ProjectCommand<Type>
}

/** Gives the command back. A command the project map does not allow fails to compile at the call. */
function accepted(command: ProjectCommand): ProjectCommand {
  return command
}

describe('the paint commands', () => {
  it('register by the types of the project map', () => {
    expect(typesRegisteredBy(paint.registerPaintCommands)).toEqual(
      [paint.ASSIGN_SURFACE_TREATMENT, paint.CLEAR_SURFACE_PAINT, paint.SET_SURFACE_ENTRIES].sort(),
    )
  })

  it('come from creators that return the command of their type', () => {
    interface Returned {
      [paint.ASSIGN_SURFACE_TREATMENT]: ReturnType<typeof paint.assignSurfaceTreatment>
      [paint.CLEAR_SURFACE_PAINT]: ReturnType<typeof paint.clearSurfacePaint>
      [paint.SET_SURFACE_ENTRIES]: ReturnType<typeof paint.setSurfaceEntries>
    }
    expectTypeOf<Returned>().toEqualTypeOf<CommandsByType<keyof Returned>>()
    expectTypeOf(paint.assignSurfacePaint).returns.toEqualTypeOf<
      ProjectCommand<typeof paint.ASSIGN_SURFACE_TREATMENT>
    >()
  })

  it('do not compile with a missing parameter', () => {
    const params = { key: 'floor:floor-ground' }
    // @ts-expect-error paint needs a treatment
    accepted({ type: paint.ASSIGN_SURFACE_TREATMENT, params, description: 'Paint' })
  })
})

describe('the finish region commands', () => {
  it('register by the types of the project map', () => {
    expect(typesRegisteredBy(regions.registerFinishRegionCommands)).toEqual(
      [
        regions.ADD_FINISH_REGION,
        regions.UPDATE_FINISH_REGION,
        regions.REMOVE_FINISH_REGION,
        regions.REORDER_FINISH_REGION,
      ].sort(),
    )
  })

  it('come from creators that return the command of their type', () => {
    interface Returned {
      [regions.ADD_FINISH_REGION]: ReturnType<typeof regions.addFinishRegion>
      [regions.UPDATE_FINISH_REGION]: ReturnType<typeof regions.updateFinishRegion>
      [regions.REMOVE_FINISH_REGION]: ReturnType<typeof regions.removeFinishRegion>
      [regions.REORDER_FINISH_REGION]: ReturnType<typeof regions.reorderFinishRegion>
    }
    expectTypeOf<Returned>().toEqualTypeOf<CommandsByType<keyof Returned>>()
  })

  it('do not compile with a missing parameter', () => {
    const params = { regionId: 'finish-region-main' }
    // @ts-expect-error a region moves to an index
    accepted({ type: regions.REORDER_FINISH_REGION, params, description: 'Reorder' })
  })
})

describe('the palette commands', () => {
  it('register by the types of the project map', () => {
    expect(typesRegisteredBy(palettes.registerPaletteCommands)).toEqual(
      [
        palettes.CREATE_PROJECT_PALETTE,
        palettes.REMOVE_PROJECT_PALETTE,
        palettes.RENAME_PROJECT_PALETTE,
        palettes.ADD_PALETTE_COLOR,
        palettes.REMOVE_PALETTE_COLOR,
      ].sort(),
    )
  })

  it('come from creators that return the command of their type', () => {
    interface Returned {
      [palettes.CREATE_PROJECT_PALETTE]: ReturnType<typeof palettes.createProjectPalette>
      [palettes.REMOVE_PROJECT_PALETTE]: ReturnType<typeof palettes.removeProjectPalette>
      [palettes.RENAME_PROJECT_PALETTE]: ReturnType<typeof palettes.renameProjectPalette>
      [palettes.ADD_PALETTE_COLOR]: ReturnType<typeof palettes.addPaletteColor>
      [palettes.REMOVE_PALETTE_COLOR]: ReturnType<typeof palettes.removePaletteColor>
    }
    expectTypeOf<Returned>().toEqualTypeOf<CommandsByType<keyof Returned>>()
  })

  it('do not compile with a wrong parameter', () => {
    const params = { paletteId: 'palette-main', index: 'sage' }
    // @ts-expect-error a color is removed by its place in the palette
    accepted({ type: palettes.REMOVE_PALETTE_COLOR, params, description: 'Remove' })
  })
})

describe('the site commands', () => {
  it('register by the types of the project map', () => {
    expect(typesRegisteredBy(sites.registerSiteCommands)).toEqual(
      [
        sites.SET_SITE_LOCATION,
        sites.SET_SITE_NORTH_BEARING,
        sites.SET_SITE_TIMEZONE,
        sites.SET_SITE_GRADE_ELEVATION,
        sites.CLEAR_SITE_GRADE_ELEVATION,
        sites.ADD_OBSTRUCTION,
        sites.REMOVE_OBSTRUCTION,
      ].sort(),
    )
  })

  it('come from creators that return the command of their type', () => {
    interface Returned {
      [sites.SET_SITE_LOCATION]: ReturnType<typeof sites.setSiteLocation>
      [sites.SET_SITE_NORTH_BEARING]: ReturnType<typeof sites.setSiteNorthBearing>
      [sites.SET_SITE_TIMEZONE]: ReturnType<typeof sites.setSiteTimezone>
      [sites.SET_SITE_GRADE_ELEVATION]: ReturnType<typeof sites.setSiteGradeElevation>
      [sites.CLEAR_SITE_GRADE_ELEVATION]: ReturnType<typeof sites.clearSiteGradeElevation>
      [sites.ADD_OBSTRUCTION]: ReturnType<typeof sites.addObstruction>
      [sites.REMOVE_OBSTRUCTION]: ReturnType<typeof sites.removeObstruction>
    }
    expectTypeOf<Returned>().toEqualTypeOf<CommandsByType<keyof Returned>>()
  })

  it('do not compile with a missing parameter', () => {
    const params = {}
    // @ts-expect-error a grade needs its elevation
    accepted({ type: sites.SET_SITE_GRADE_ELEVATION, params, description: 'Grade' })
  })

  it('do not compile with a wrong parameter', () => {
    const params = { gradeElevation: -450 }
    // @ts-expect-error clearing the grade takes no parameter
    accepted({ type: sites.CLEAR_SITE_GRADE_ELEVATION, params, description: 'Clear' })
  })
})

describe('the environment scene commands', () => {
  it('register by the types of the project map', () => {
    expect(typesRegisteredBy(scenes.registerEnvironmentSceneCommands)).toEqual(
      [
        scenes.ADD_ENVIRONMENT_SCENE,
        scenes.REMOVE_ENVIRONMENT_SCENE,
        scenes.RENAME_ENVIRONMENT_SCENE,
      ].sort(),
    )
  })

  it('come from creators that return the command of their type', () => {
    interface Returned {
      [scenes.ADD_ENVIRONMENT_SCENE]: ReturnType<typeof scenes.addEnvironmentScene>
      [scenes.REMOVE_ENVIRONMENT_SCENE]: ReturnType<typeof scenes.removeEnvironmentScene>
      [scenes.RENAME_ENVIRONMENT_SCENE]: ReturnType<typeof scenes.renameEnvironmentScene>
    }
    expectTypeOf<Returned>().toEqualTypeOf<CommandsByType<keyof Returned>>()
  })

  it('do not compile with a missing parameter', () => {
    const params = { id: 'scene-dusk' }
    // @ts-expect-error a rename needs the name
    accepted({ type: scenes.RENAME_ENVIRONMENT_SCENE, params, description: 'Rename' })
  })
})

describe('the entrance commands', () => {
  it('register by the types of the project map', () => {
    expect(typesRegisteredBy(entrance.registerEntranceCommands)).toEqual(
      [entrance.MARK_MAIN_ENTRANCE, entrance.CLEAR_MAIN_ENTRANCE].sort(),
    )
  })

  it('come from creators that return the command of their type', () => {
    interface Returned {
      [entrance.MARK_MAIN_ENTRANCE]: ReturnType<typeof entrance.markMainEntrance>
      [entrance.CLEAR_MAIN_ENTRANCE]: ReturnType<typeof entrance.clearMainEntrance>
    }
    expectTypeOf<Returned>().toEqualTypeOf<CommandsByType<keyof Returned>>()
  })

  it('do not compile with a missing parameter', () => {
    const params = { floorId: FLOOR }
    // @ts-expect-error the mark needs the door
    accepted({ type: entrance.MARK_MAIN_ENTRANCE, params, description: 'Mark' })
  })
})
