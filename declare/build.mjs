// Precompile Studio's Declare programs: every <dir>/app.declare under declare/
// that has an index.html beside it becomes one standalone module in
// declare/dist/ (declare/app.declare -> dist/app.js, declare/final/app.declare
// -> dist/final.js), whose first line is a comment naming the source's sha256
// (Bram's static server doesn't serve a dotfile, so no .local manifest). A page
// (index.html) imports its bundle only when that hash matches the source as
// served; otherwise it compiles the source in the browser, so a stale dist/
// is harmless until this is run again.
//
//   node declare/build.mjs            from the repo root
//   DECLARE_HOME=/path/to/declarelang   a Declare checkout with npm ci done
//                                       (default: ../declarelang beside the repo)
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, readdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const dist = join(here, "dist");
const digest = source => createHash("sha256").update(source).digest("hex");

// The programs: declare/app.declare as "app", declare/<dir>/app.declare as "<dir>".
async function programs() {
  const out = [];
  if (existsSync(join(here, "app.declare")) && existsSync(join(here, "index.html"))) out.push({ name: "app", dir: here });
  for (const entry of await readdir(here, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === "dist") continue;
    const dir = join(here, entry.name);
    if (existsSync(join(dir, "app.declare")) && existsSync(join(dir, "index.html"))) out.push({ name: entry.name, dir });
  }
  return out;
}

async function build() {
  const home = resolve(process.env.DECLARE_HOME || join(here, "../../declarelang"));
  const tools = join(home, "tools/declarec.mjs");
  if (!existsSync(tools)) throw new Error(`No Declare checkout at ${home}: set DECLARE_HOME to one with npm ci done.`);
  const { buildProduction } = await import(pathToFileURL(tools));
  await mkdir(dist, { recursive: true });
  let built = 0;
  for (const { name, dir } of await programs()) {
    const source = readFileSync(join(dir, "app.declare"), "utf8");
    const result = await buildProduction(source, { originDir: dir, render: "dom", accessibility: true });
    if (!result.ok) throw new Error(`${name}: ` + (result.report || JSON.stringify(result.errors)));
    if (result.warnings.length) console.warn(result.report);
    const bundle = result.files.find(f => /\.js$/.test(f.name));
    if (!bundle || result.files.length !== 2 || !result.capabilities.absent.includes("compiler")) {
      throw new Error(`${name}: unexpected Declare build; expected one standalone module without the compiler.`);
    }
    const out = name + ".js";
    await writeFile(join(dist, out), `// declare-source-sha256 ${digest(source)}\n` + bundle.contents);
    built++;
    console.log(`Built declare/dist/${out} from ${name === "app" ? "declare" : "declare/" + name}/app.declare (${result.sizes.appGzip} bytes gzip)`);
  }
  if (built === 0) throw new Error("Nothing to build: no app.declare with an index.html beside it under declare/.");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await build();
