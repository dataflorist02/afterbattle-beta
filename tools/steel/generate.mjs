/**
 * Writes the session card's seven pictures of steel (spec 36 B8) to src/assets/steel/.
 * Run from the repository root: `node tools/steel/generate.mjs`. The pictures are kept in the
 * repository; a test checks them against textures.mjs, so run this after changing it.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { STATES, encodePng, fileName, renderState } from "./textures.mjs";

const folder = "src/assets/steel";
mkdirSync(folder, { recursive: true });
for (const state of STATES) {
  const file = encodePng(renderState(state));
  writeFileSync(`${folder}/${fileName(state)}`, file);
  console.log(`${fileName(state)}  ${file.length} bytes`);
}
