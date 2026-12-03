# Source and implementation evidence

Source ROM and original ZIP are preserved locally outside the repository.
Downloads was resolved through Windows User Shell Folders, rather than guessed.
ZIP CRC verification succeeded before extraction. The ROM's header, country,
revision and complete SHA-256 were checked before applying retail offsets.

Reference repositories inspected:
- `GTTeancum/SotE-Recomp` at `959efa95d09a434c90964bb77a1ba5ee733d634b`.
- `EltaleLibrarian/SotE` at `510851c571a24f947aec1f3e7b2ad10cc72403f0`.

The former's extraction tools supplied independently executable comparisons;
the latter targets a prototype and its executable addresses were not applied to
this retail revision.

## Retail layout

| Item | ROM / RDRAM location |
| --- | --- |
| Big-endian N64 magic | ROM `0x000000`, `80371240` |
| Entry point | `0x80000400` |
| Boot image | ROM `0x1000`, RDRAM `0x80000400` |
| Ogre header | ROM `0x1F30` |
| Main executable packed range | Header `+8`, `+12` |
| Segment offsets | ROM `0x1F70`, 32 big-endian words |
| Segment packed lengths / flags | ROM `0x1FF0`, 32 words |
| Segment names | ROM `0x2070`, 32 records of 64 bytes |
| Huffman/LZ decoder | RDRAM `0x80000E64` |
| Byte-flag LZ decoder | RDRAM `0x8000051C` |
| Main executable expansion | `0x80001EC0..0x800EE740` |
| Named segment link address | `0x80196950` |
| Global texture pool | ROM `0x4E8C30..0x619280`, byte-flag LZ |
| Texture pool base | `0x80400000` |
| Texture bank A | ROM `0x619280..0x65E090`, base `0x80700000` |
| Texture bank B | ROM `0x65E090..0x67DCB0`, base `0x80900000` |

## Hoth

Segment 3 is `1. Battle on Hoth`; packed size 154,288 bytes, expanded 654,112.
Expanded SHA-256:
`a8eca3c9cc29305cf3ce25db7b921e2e3bd166152d84b4efbf342ac2cf9d84ea`.
The main executable's expanded SHA-256 is
`5093d879ddabba68ceb3acc541a0093530b2cebaeff0ca9eeb97d5f7f6569d4f`.

The segment contains relocation metadata at header `+0x3C`. The payload has a
bitmap identifying pointer words. Pointer tags 1–8 index tables of records with
strides 72, 72, 20, 24, 24, 44, 12 and 16. Ordinary relocated values are relative
to the payload. Tag 9 refers to externally streamed model data and is not yet
implemented by the native importer.

Scene node types `D0`, `50`, `30` provide transform, grouping and geometry nodes.
Geometry refers to 44-byte bound records; display-list pointers sit at `+40`,
material pointers at `+36`. The scene root is reached through header `+0x40`.
Vertices use signed 16-bit XYZ divided by 8, signed 11.5 UVs and four color/normal
bytes. The shipped microcode's vertex count is `floor(((word0>>4)&0xFFF)/33)+1`.
Triangle indices use stride 5. These are decoded into plain native mesh buffers;
display lists are not executed by a browser emulator.

The scene contains live actor roots as well as static terrain. Exporting the
whole scene and adding actors again caused duplication; the exporter now omits
actor roots from the static mesh. Static world geometry is 2,426 triangles.

`Spdr` records have size 604, `PRBT` 532, `ATST` 552 and `ATAT` 584.
Model roots are at object `+0xB0` for `Spdr` / `ATAT`, and `+0xF0` for
`PRBT` / `ATST`. Instance position is `+8..+16`, angles `+20..+28`.
The snowspeeder's `+0x218` points to the four wave descriptions. Wave 0 contains
four probes at `(800,500,40)`, `(1000,250,30)`, `(250,250,40)`, `(500,750,50)`.
Later wave compositions are retained as data but are not yet playable.

## Control recovery

The normal player-flight branch is in `0x8008F6E4`:

- `0x8008FFFC..0x8009004C`: normalized X dead zone .2, bank gain 1.4×70.
- `0x80090248..0x80090288`: temporary bank response .2, yaw coupling bank/5.
- `0x80090444..0x80090650`: Y dead zone .2, gain −1.4×25, pitch bias −1,
  pitch response .2; pitch feedback outside ±10 degrees.
- `0x800908FC..0x80090994`: shortest-angle deltas ×5×elapsed time.
- `0x80090998..0x800909E0`: angles between −.1 and .1 snap to zero.
- `0x8008FC58..0x8008FD48`: base speed 120, brake inputs −25 each, boost +70.
- `0x8008C758`: twin muzzle offsets ±3.5, forward 10; launch speed argument 1000.

The fixture generator executes the original control fragments internally under
Unicorn. The browser includes only the resulting editable mathematical formulas.
The test oracle covers ordinary control at clearance 84; it does not validate
all flight states, acceleration, ceiling/floor handling, combat or renderer parity.

## Remaining work

Recover PRBT movement, attacks, damage handling and animation rather than treating
the provisional combat code as original behavior. Recover and validate vehicle
collision against the native sector/polygon system. Restore native rendering
states, original camera/HUD/audio, allied craft behavior and encounter progression.
Then implement AT-ST and AT-AT waves and cable interaction before later levels.

Physical controller testing remains for the user; software Gamepad API tests are
reported separately.
