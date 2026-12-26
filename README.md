# Gary Paul — Headlands

Run these commands in `final` with Node 24.11 or newer in the Node 24 series. The project includes Vite+ locally. On a fresh checkout, use `npm ci` first.

| Command | Result |
| --- | --- |
| `npm run dev` | Development server with live updates |
| `npm run lint` | Static checks |
| `npm run build` | Production site in `dist/` |
| `npm run preview` | Local HTTP preview of the last production build |
| `npm run offline` | Separate local copy in `offline/` for opening by double-click |

## Publishing

Upload the contents of `dist/` to a static web host. The site uses relative asset URLs and hash navigation, so it also works in a subdirectory. Serve `index.html` with revalidation. The filenames under `assets/` contain content hashes and can be cached for a year with `immutable`. Enable Brotli or gzip for HTML, CSS and JavaScript if the host offers it.

For a local copy with no server, rebuild with `npm run offline` after source changes and open `offline/index.html`. Keep that folder together. It embeds the walk code, tree texture and audio so the browser can open them from disk. Use the smaller, split web build for hosting.

## Paintings in the walk

The 63 hung works are listed in `collection.js` in display order by area. Each row gives the original path relative to `public/paintings`, title, pixel dimensions and initial detail centre as two percentages from the left and top. Three portrait frames are reserved at the entrance. The walk uses compact WebP sheets from `exhibition/` and requests an original only when the viewer opens. The homepage and 2D gallery share the same viewer and catalogue. `allWorks` adds the eight unmounted pieces. The four gallery categories use the folder names under `public/paintings`.

To change a detail or title, edit the row and rebuild. For new source images or changes to the hanging order, also regenerate the sheets before building. Run `npm install --no-save --package-lock=false sharp@0.35.6` once for the optional image tool, then `node scripts/previews.mjs`. Normal builds use the checked-in sheets.

Walk up to a frame and face it. Use Enter or the on-screen prompt to open it. Drag the artwork to tilt it, or drag the detail to pan. Arrow keys move the detail. Enter, Escape or the close button returns to the same viewpoint.

“Painting in context” opens a room preview from any painting. Close it with ×, Escape or Enter to return to the same detail view. The placement uses the 2304 × 1726 room photo in `art/room.webp` and estimates scale from the painting's pixel dimensions. It does not represent measured canvas sizes.

## What loads when

- Home opens with Five Crows. The supporting works and gallery grid use lazy-loaded WebP files from `public/previews`. The viewer requests the original.
- Entering the walk first checks WebGL 2 support. Only then does the web build request the walk and Three.js chunks. The normal gallery remains available without WebGL.
- The sound mixer fetches local MP3 files within earshot and releases silent loops. Muting suspends playback. Press Space or tap the Day or Night button at the bottom right of the touchscreen to switch between sunset and night.
- The two animation systems share `instances.js` and upload only the active portions of their buffers. Foliage detail falls off at distance. The renderer also limits resolution and frame rate on smaller devices.

To smoke-test a build, open a fresh tab at `#gallery`, check the thumbnails and lightbox arrows, and verify that no Three.js or audio requests have fired. Then enter `#walk`, switch lighting, toggle mute, exit, and re-enter. Check the touch stick and drag controls on a narrow screen.
