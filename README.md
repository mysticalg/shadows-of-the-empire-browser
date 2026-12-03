# Shadows of the Empire — native browser development

[Play the Hoth development build](https://mysticalg.github.io/shadows-of-the-empire-browser/)

An editable JavaScript/WebGL port in progress. The browser executes native game
systems in this repository, with Three.js for rendering. It does not run an N64
emulator, execute MIPS instructions, or require a ROM picker. Extracted assets
needed by this development build load from the hosted site.

## Current playable scope: 0.1.0

The first Hoth wave: fly the snowspeeder, fire its twin lasers, encounter the four
probe droids at their original wave positions, take damage, clear the wave, pause
and restart. Both keyboard and standard Gamepad API input are supported.

This is an incomplete development playtest, not the complete original game.
Probe-droid AI, damage values, projectile collision and the camera are provisional
native implementations. Audio, original menus and HUD, walker encounters,
tow-cable mechanics, later waves and later levels are not implemented. Rendering
uses original geometry and textures, but lighting, material states, LOD selection
and blending are not yet faithful to the original renderer.

## Recovered and verified

- Source: retail N64 USA Rev 2, 12,582,912 bytes, internal name
  `Shadow of the Empire`, revision byte 2.
- SHA-256: `e7085e013123537f34e0edec8801318016da4dbac424172d6dc5f3b67d98642c`.
- JavaScript byte-flag LZ and adaptive Huffman/LZ decoders expand all 32 `Ogre`
  segments and the 968,832-byte main executable. Outputs matched the ROM's own
  decoder byte for byte using an independent Unicorn reference run.
- `LStb` pointer relocation, scene transforms, model roots, Hoth wave spawn lists,
  the game's vertex packing and triangle encoding are decoded in editable source.
- 2,426 static Hoth triangles, 290 snowspeeder triangles and 162 probe-droid
  triangles are imported directly; additional walker models are recovered for
  future work. All 73 texture IDs referenced by the initial extracted model set
  decode, including palette and shared mipmap lists.
- Normal-flight steering dead zone, gains, bank response, yaw coupling, pitch
  response, angle integration and tiny-angle snapping were recovered from retail
  `func_8008F6E4`. Thirty-seven control cases match execution of the corresponding
  original instruction fragments. This verifies that branch, not the complete
  vehicle state machine, collision behavior or visual fidelity.

## Controls

| Action | Standard controller | Keyboard |
| --- | --- | --- |
| Steering / climb / dive | Left stick | Arrows or WASD |
| Fire | RT / R2 | Space |
| Boost | A / Cross | Shift |
| Brake | B / Circle | Ctrl |
| Start / pause | Start / Options | Enter |
| Restart | Back / Select | R |
| Change view | Right stick or RB | C |

Flight uses pull-back-to-climb controls. Input clears on focus loss and pad
disconnect. Controller software tests do not establish physical-pad verification.

## Run and test

No build or dependency install is needed to play locally:

```sh
python -m http.server 8193
# Open http://localhost:8193
npm test
```

The first-wave regression drives the real native game loop, original exported
meshes, collision queries and standard-pad mapping. It must destroy all four
probe droids and reach the clear state with nonzero shields. Separate tests
compare flight calculations to retail reference results and check pad release.

## Modify the game

- `src/flight.js`: recovered normal-flight calculations, with original addresses.
- `src/game.js`: combat, actor behavior, damage, restart and wave completion.
- `src/input.js`: controller and keyboard mappings.
- `src/render.js`: editable native scene construction, camera and collision rays.
- `src/level.js`, `src/rom.js`, `src/textures.js`: reproducible source importers.
- `assets/hoth/scene.json`: extracted model layout and original spawn records.

Re-export from the matching local source:

```sh
node tools/export-hoth.mjs "/path/to/Star Wars - Shadows of the Empire (USA) (Rev 2).z64"
```

`tools/verify-rom.mjs` optionally compares JavaScript extraction to independent
local segment files. `tools/reference-flight.py` regenerates test fixtures from a
local extracted executable using Unicorn 2.1.4. Neither the ROM nor extracted
executable is stored in this repository or required by the browser runtime.

## References and attribution

Container locations and decoder entry points were cross-checked against
[GTTeancum/SotE-Recomp](https://github.com/GTTeancum/SotE-Recomp), reference commit
recorded in `docs/SOURCE-RESEARCH.md`. The JavaScript decoders and native systems
here were implemented for this project; the reference project's runtime is not
included. [EltaleLibrarian/SotE](https://github.com/EltaleLibrarian/SotE) provided
additional context, but targets a prototype rather than this retail revision.

[Three.js](https://github.com/mrdoob/three.js) is vendored with its MIT license.
Original game artwork and data retain their respective owners' rights and are
not covered by this project's code license. This is an unofficial fan project.

Donate with crypto — Solana (SOL): `G7UcLGoFL8fMuJk1D2eHBCtX8sLYedLZygg4kmK9Kwuw`
