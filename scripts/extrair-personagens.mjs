// Os personagens chibi 3D vivem no repo em base64 (assets/personagens/*.webp.b64)
// e são extraídos para public/personagens/ antes de dev/build.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const origem = join(raiz, "assets", "personagens");
const destino = join(raiz, "public", "personagens");
mkdirSync(destino, { recursive: true });
let total = 0;
for (const arquivo of readdirSync(origem)) {
  if (!arquivo.endsWith(".webp.b64")) continue;
  const b64 = readFileSync(join(origem, arquivo), "utf8").replace(/\s/g, "");
  writeFileSync(join(destino, arquivo.replace(/\.b64$/, "")), Buffer.from(b64, "base64"));
  total++;
}
console.log(`personagens extraídos: ${total}`);
