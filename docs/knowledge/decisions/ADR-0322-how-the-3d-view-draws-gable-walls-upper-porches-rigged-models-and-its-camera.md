---
slug: decisions/ADR-0322-how-the-3d-view-draws-gable-walls-upper-porches-rigged-models-and-its-camera
title: 'ADR-0322: How the 3D view draws gable walls, upper porches, rigged models, and its camera'
type: decision
tags: [three-dimensional, roofs, porches, walls, stories, furniture, camera, walk-mode, materials]
related:
  [
    decisions/ADR-0075-three-dimensional-preview-camera-fit,
    decisions/ADR-0083-three-dimensional-camera-presets,
    decisions/ADR-0095-furniture-3d-mesh-loader,
    decisions/ADR-0102-depth-bias-for-coincident-surfaces,
    decisions/ADR-0107-furniture-failed-load-stand-in,
    decisions/ADR-0135-walk-collision-swept-movement-and-thickness-standoff,
    decisions/ADR-0233-aim-guide-in-walk-mode,
    decisions/ADR-0238-a-texture-cache-lives-for-one-effect-run-of-one-view,
    decisions/ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity,
    decisions/ADR-0259-the-porch-core-lands-as-pure-functions-and-its-roof-is-a-roof-body,
    decisions/ADR-0268-the-live-3d-view-renders-on-demand,
  ]
sourceFiles:
  [
    docs/specs/2026-12-04-roofs-and-porches.md,
    docs/plans/2026-12-24-correct-the-3d-view.md,
    core/roof/joined-gable-end-walls.ts,
    core/scene/roof-gable-walls.ts,
    core/porch/porch-levels.ts,
    core/porch/porch-supports.ts,
    core/porch/porch-deck.ts,
    core/scene/porch-kind.ts,
    core/scene/camera-framing.ts,
    engine/materials/surface-material-provider.ts,
    engine/scene/roof-gable-builder.ts,
    engine/scene/porch-steps-builder.ts,
    engine/scene/furniture-model.ts,
    engine/scene/selection-outline.ts,
    bridge/react/fit-camera.ts,
    bridge/react/scene-camera-rig.tsx,
    bridge/react/walk-session.ts,
    bridge/react/furniture-model-cache.ts,
    bridge/react/use-furniture-model-cache.ts,
    session/assets/user-library.ts,
    storage/assets/user-source.ts,
  ]
status: current
updated: 2026-12-31
---

# ADR-0322: How the 3D view draws gable walls, upper porches, rigged models, and its camera

## Status

Accepted. The project owner has not ruled on decisions 3 to 5 (what carries an upper porch) or 13
(when a model is asked for again). They are defaults and open to change.

## Context

Ten defects of the 3D view were found by reading the code and confirmed. Most of them are plain
mistakes, but some could not be corrected without deciding what the right picture is.

- A gable-end wall has one top height for its outside and its inside face. That is right only where
  the roof runs level across the wall. Under the high side of a shed roof, the inside of the top
  comes through the roofing, by the wall thickness times the pitch. A gable whose eaves are not
  square to it has the same fault.
- The skirt and the piers of a porch always run down to the ground. On an upper story they cover
  the front of the story below.
- "Top down" turns the up direction of the camera to plan north. Nothing turned it back, so the
  horizon was tilted in every later orbit and walk.
- The near and far planes of the camera are set only when the view is framed. A house that grows
  afterward is cut off at the back, and in a walk the near plane can pass the wall in front of the
  walker.
- A rigged furniture model was cloned with the skeleton of the original, so a second copy was drawn
  in the place of the first or not at all.
- A furniture model that failed to load once stayed a gray box until the page was loaded again, also
  after the missing file had been imported.

## Decision

### Gable-end walls

1. The wall is cut to the roof across its thickness. Its ground strip is divided into convex parts,
   one for each roof plane that is the lowest there, and every corner of a part has its own bottom
   and top height. The bottom is the plate, or the surface of another roof body under the wall where
   that is higher. The derived elevation on the edge line still says where along the edge a wall
   stands. Where two gable walls meet at a corner, they are mitered (ADR-0323, decision 12).
2. The part list belongs to the scene node, because the thickness comes from the wall under the
   edge. It replaces the row of pieces on the node. The notices keep reading the elevation.

### Porches on an upper story

3. A porch builds its own story and nothing below it. Over another story it has no skirt, and its
   deck keeps its whole outline. What carries it is the house, or a porch drawn on the story below.
   Someone who wants posts down to the ground draws the lower porch.
4. The raised piers of such a porch are pedestals that stand on its deck. A porch with a pier height
   of 0 has none.
5. A porch is over another story when some lower floor both stands above ground and lies under the
   host floor. "Above ground" means that more than half of the floor's ceiling height is above
   grade, so a porch over a basement or a half-sunk service floor keeps its skirt. "Under the host
   floor" means that the host is at least three quarters of that ceiling height higher, so the two
   halves of a split level do not count as one over the other. Steps drawn on an upper porch still
   run to the ground. Where the top step ends below the underside of the deck, the flight closes the
   space between them, because no skirt does.

### Camera

6. Only the turn that aims a pose uses the pose's own up direction. Afterward the camera's up is
   world up again. The view keeps its direction, so plan north stays at the top after "Top down",
   and the first drag no longer turns the picture.
7. The near and far planes follow the box of everything drawn, whoever steers. They change with the
   model and never move the camera. The far plane follows the camera as well as the model: in every
   drawn frame it reaches past the model from where the camera stands. A model that shrinks far from
   a steered camera stays in the picture, also when the user then zooms out or orbits.
8. In a walk the near plane also stays closer than the walker's stop distance, measured to the
   corner of the picture and with 25 mm to spare, because an open leaf stands 22 mm into its doorway.
   It is not a fixed small number: a near plane of a few centimeters in front of a large lot would
   make distant faces flicker.

### Finishes, models, and the outline

9. A painted surface keeps everything that its role says about drawing: the sides that show, the
   depth bias, and the blending. The finish changes the color, the texture, and the sheen.
10. A rigged model is fixed in the pose of its file when it is read. The skinned meshes become plain
    meshes, so copies, picks, measurements, and outlines need no special case. Vernacular plays no
    animations.
11. The selection outline of a door leaf or a sash follows the part while it moves. The aim guide
    stays on the shut frame, as ADR-0233 says.
12. Walk keys do nothing while a text field, a list, or another field that takes letters has the
    focus, or while Control, Command, or Alt is held.
13. A model that failed is asked for again when its file is added to the user's library, when a new
    piece with that model is placed, and when the browser is online again. No other edit asks again,
    so a broken file does not cause repeated requests. A piece counts as new the first time the view
    shows it, so the first look at another floor can ask once more; going back and forth does not.

## Alternatives

- Lower the whole top of a gable wall to its lowest edge. This hides the fault and leaves a gap
  under the high side.
- Let the roofing cover the wall by raising the roof. The eaves and the trim would move with it, and
  the plate height would no longer say where the roof stands.
- Run posts of an upper porch to the ground without a skirt. The posts would stand in front of the
  windows below, in places the user never chose, and would double those of a porch below.
- Give the porch a field for what carries it. It could be added later. A field now would need a
  schema change and a control for a case that drawing the lower porch already covers.
- Clone the skeleton for each copy of a model. That corrects the place of the copies. The outline
  and the edge lines would still show the unposed mesh.
- Ask again for a failed model on every edit. A file that cannot be read would be read again without
  end.

## Consequences

- Scenes with a shed roof, a gable that is not square to its eaves, or a gable that ends on another
  roof get different vertices for that wall. Square gables keep theirs.
- An upper porch in an existing project loses its skirt and the lower part of its piers. No stored
  data changes.
- The seam between a gable part and the next is closed on both sides, as it was between pieces.
- A model with a skeleton takes a little longer to read once. It is cheaper to pick and draw.
- Textures that failed to load are not asked for again. Issue #1149 covers them.
