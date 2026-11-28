import { createServer } from "vite";
import { format } from "prettier";
import { writeFile } from "node:fs/promises";

// Format full functions after recipe fragments have been assembled. The fingerprint
// keeps edited recipes from being replaced by a stale generated definition.
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, hmr: false, ws: false },
  resolve: { alias: { "@": new URL("../src", import.meta.url).pathname } },
});
try {
  const { recipeCodeOriginals } =
    await server.ssrLoadModule("/src/js-recipes.ts");
  const { codeHash } = await server.ssrLoadModule(
    "/src/format-prepared-code.ts",
  );
  const prepared = {};
  for (const [name, original] of Object.entries(recipeCodeOriginals)) {
    prepared[name] = {};
    for (const kind of ["source", "render"]) {
      prepared[name][kind] = {
        hash: codeHash(original[kind]),
        code: (
          await format(original[kind], {
            parser: "babel",
            singleQuote: true,
            printWidth: 88,
            tabWidth: 2,
          })
        ).trim(),
      };
    }
  }
  await writeFile(
    new URL("../src/prepared-code.json", import.meta.url),
    JSON.stringify(prepared, null, 2) + "\n",
  );
} finally {
  await server.close();
}
