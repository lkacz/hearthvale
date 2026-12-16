# Mindsettlers · The village of Hearthvale

## 3D – North

| [By the well](docs/north.jpg) | [Midnight](docs/north-night.jpg) |
| --- | --- |
| [![By the well](docs/north.jpg)](docs/north.jpg) | [![Moonlight and lanterns](docs/north-night.jpg)](docs/north-night.jpg) |

The [live village](docs/north-world.jpg) uses dark split shingles, exposed iron, weathered timber and woven banners. The [villagers and wildlife](public/people3d.js) have articulated joints. Faces, garments and carried items are meshes. Construction progress and workshop installations change the [buildings](public/buildings3d.js). The observer can rotate the camera into a street or follow someone through the woods.

The [renderer](public/renderer3d.js) streams [terrain](public/terrain3d.js) around the camera, with a nearby origin to preserve fine details at distant atlas coordinates. The [sky](public/sky3d.js) follows the village clock. The [water and lighting passes](public/river3d.js) include reflected geometry, shoreline foam, ambient occlusion, mist, bloom, light shafts and optional depth of field. The camera, weather and quality settings belong to the observer. They never add observations or change the village's random sequence.

The local [Three.js distribution](public/three-license.txt) loads on demand in 3D. After installing development dependencies with `npm ci`, run `node tools/vendor-three.mjs` to refresh it from the pinned package. Run `node tools/render-north.mjs` with Playwright Chromium installed to render the settings preview and portrait sheets from the game models. Each sheet covers ten costumes and four expressions.

## 3D – Isometric

| Map layout | Classic isometric |
| --- | --- |
| [![North-up isometric map](docs/isometric.jpg)](docs/isometric.jpg) | [![Diagonal isometric map](docs/isometric-classic.jpg)](docs/isometric-classic.jpg) |

Both cameras use the same terrain, villagers and lighting as North. The [orthographic projection](public/isometric3d.js) keeps the size of objects constant from the foreground to the far bank. Map layout compensates for the foreshortening of the ground, which keeps the screen positions of roads and doorsteps aligned with the two 2D views. Classic projects the ground axes at 30° to the horizontal and gives all three axes equal scale.

Run `node tools/render-north.mjs --iso-only` to refresh the isometric swatch.

## Two 2D views of the same world

Both screenshots show the same test village with a mill, a bakery and a greenhouse. The landscape, houses and actors keep their world coordinates when you switch styles.

| 2D – Pixel | 2D – Detailed |
| --- | --- |
| [![Pixel village](docs/pixel-world.jpg)](docs/pixel-world.jpg) | [![Illustrated village](docs/illustrated-world.jpg)](docs/illustrated-world.jpg) |

The built-in image generation tool redrew [the starting meadow](public/clearing.png) as [the detailed landscape](public/glade.png). Both images cover the same 1536 × 1024 world units. The atlas and settings previews share the in-game landscapes.

The detailed edition uses original Canvas 2D illustrations for the [six procedural regions](public/illustrated-frontier.js), [construction stages, cottages, workshops, chests and altar](public/illustrated-buildings.js), [wildlife](public/illustrated-wildlife.js) and [117 icons](public/illustrated-icons.js). Terrain uses the simulation's existing seed, road geometry and landmarks with a separate random stream for the artwork. [Sunset, window lighting, butterflies, daytime pollen and chimney smoke](public/illustrated-light.js) follow the simulation clock.

<details>
<summary>Detailed landscape prompt for the built-in image generation tool</summary>

> Use case: style-transfer. Asset type: a complete playable world landscape, edge-to-edge rectangular 3:2 game background. Render at 3072 x 2048 if possible. Image 1 is the edit target. Redraw it from scratch as a gorgeous high-resolution illustrated fairy-tale world for a polished cozy fantasy RPG. Keep EXACTLY the same layout, camera and framing. Replace the chunky pixel graphics throughout with hand-inked smooth curving outlines, elegant polished cel shading, subtle painted gradients, intricate botanical details, warm highlights, cool blue violet bounced-light shadows and luminous pools of leafy sunshine on the grass. Premium hand-drawn animated feature background quality. Fresh emerald, spring green and teal foliage with individual sculpted leaves, golden grass tips and airy white daisies, tiny pink and periwinkle flower clusters. Sparkling translucent turquoise water over rounded stones, timber bridges with carved railings, fine curled ornamental woodwork and an ornate little golden lantern at the cottage. Beautiful terracotta tiles, climbing roses, a cozy storybook well with shingled roof, winding creamy sandstone trails with occasional irregular flagstones. Sunny late morning. Richly detailed edges, calmer soft meadows with light and shadow for contrast behind moving characters.
>
> Absolutely lock the footprint and location of each game object to input. Same single cottage centered at 52% from left with door at 22% from top, chimney at 56% from left. Same well at (49%,45%), bridges at (11%,22%) and (10%,70%), same river on left, same four clear grassy meadows, same fenced kitchen garden on right, same surrounding trees and rocks. Same complete top-down three-quarter view. No new buildings or obstacles in the open play areas. No people, creatures, smoke, floating objects, icons, UI, text, borders, horizon, pixelation, dithering, blur or 3D rendering.

</details>

## Villagers

![Ten villagers in detailed 2D with their original pixel counterparts](docs/villagers.png)

Both styles share villager IDs, palettes and movement. The detailed characters are original Canvas 2D drawings. [The renderer](public/avatars.js) layers the outfits, faces, hair and hats. It animates the arms and legs, turns the head, blinks and reflects each villager's mood. A bounded cache lets characters reuse head and body frames independently. The [character preview](public/avatar-view.js) uses the same drawings with its own clock and stage.

## Original pixel landscape

The playable landscape in [public/clearing.png](public/clearing.png) is an imagegen edit of the original village. Only the northern starter cottage remains. Four meadows give the villagers room to build. The [transparent cottage sheet](public/cottages.png) contains a foundation, timber frame, partially roofed house and three finished cottage designs generated for this world. The browser selects the frame from measured construction progress. Night lighting, chimney smoke, shadows and the progress meter are drawn at runtime.

The original background in [public/village.png](public/village.png) was generated with the built-in image generation tool. Its prompt follows.

Use case: stylized-concept. Asset type: a complete original playable tilemap background for a cozy, beautifully designed 16-bit pixel art village simulation. Create a landscape 1536x1024 image edge to edge, absolutely NO UI, text, letters, labels, borders, map icons, animals or people anywhere. This is the actual in-game environment art, designed for tiny player characters to walk around it. Pure crisp and exquisite pixel art at a consistent pixel scale, clusters of square pixels and beautiful shading, rich colors. Camera classic straight-on overhead three-quarter view like a top-down SNES fantasy RPG, buildings upright, horizontal roof edges, orthographic, no perspective horizon, no sky. A sunny, lush green forest glade village full of charm. Broad open sunny light green and spring yellow-green grassy meadows with tiny scattered pixel flowers, and winding pale ochre dirt paths connecting all parts in a large loop with branches, a small circular village square with ONE small roofed stone well precisely in the middle. Arrange five small distinct highly detailed cottages loosely spaced in a ring around it: charming cream plaster and wood beams, warm orange-red steep tiled gabled roofs, one dark blue tiled roof, stone chimneys, window boxes, garden details, doors facing down. Each house about 11 percent the width of the image. A little fenced golden wheat and vegetable garden, a couple piles of cut wood and crates near the houses. A slender sparkling meandering turquoise blue stream down the LEFT fifth of the scene flowing top to bottom with grassy stone edges, water ripples and two horizontal rustic wooden bridges crossing it, upper left and lower left. Tree lined left bank. Lush dark teal and emerald woodland canopy along all four outer edges framing the clearing in irregular shapes, mossy rocky outcrops, a few tall leafy deciduous trees with dappled sunlit lime green crowns, shrubs, wildflowers and little mushrooms. Strong visible cast shadows down and right. Inviting tranquil golden morning sunshine, strong depth and saturated luminous colors, warm bright clearing, cool deep forest shadows. Keep the scene readable and uncluttered with at least half the area as open walkable grassy meadows and trails for villagers. Handcrafted polished video game art, rhythmic detail, beautifully art directed. No people, no HUD, no words.
