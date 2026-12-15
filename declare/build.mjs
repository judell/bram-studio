// Precompile Studio's Declare programs: every <dir>/app.declare under declare/
// that has an index.html beside it becomes one standalone module in
// declare/dist/ (declare/app.declare -> dist/app.js, declare/final/app.declare
// -> dist/final.js). The bundle's first line is a stamp naming what it was
// built from:
//
//   // declare-source-sha256 <hash> app.declare ../shell.declare
//
// the sha256 of every source file the compile read (the main, then each file
// its `include [ … ]` and `script [ "file" ]` lines brought in, as the
// compiler's own dependency closure lists them), concatenated in that order,
// then the files' paths relative to the page's directory, as the page must
// fetch them. A page (index.html) fetches those files, hashes them the same
// way, and imports the bundle only on a match; otherwise it compiles the
// source in the browser, so a stale dist/ is harmless until this is run again.
// A stamp with no paths (the form before includes) is stale by definition.
// Bram's static server doesn't serve a dotfile, so the stamp rides in the
// bundle rather than a .local manifest.
//
//   node declare/build.mjs            from the repo root
//   node declare/build.test.mjs       checks the stamp against a scratch program
//   DECLARE_HOME=/path/to/declarelang   a Declare checkout with npm ci done
//                                       (default: ../declarelang beside the repo)
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, readdir, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const dist = join(here, "dist");

export const STAMP = "// declare-source-sha256 ";

// The hash: sha256 over the files' bytes, concatenated in order.
export function digestFiles(buffers) {
  const h = createHash("sha256");
  for (const b of buffers) h.update(b);
  return h.digest("hex");
}

// The stamp line, and its reading. parseStamp is the same function each
// index.html carries (build.test.mjs checks the two agree): null for a line
// that isn't a stamp, including the old form with no paths.
export function stampLine(hash, paths) { return STAMP + hash + " " + paths.join(" "); }
export function parseStamp(line) {
  if (typeof line !== "string" || !line.startsWith("// declare-source-sha256 ")) return null;
  const parts = line.slice(25).trim().split(/\s+/);
  if (parts.length < 2 || !/^[0-9a-f]{64}$/.test(parts[0])) return null;
  return { hash: parts[0], paths: parts.slice(1) };
}

// Where Declare is: the checkout whose compiler builds the program.
export function declareHome() {
  return resolve(process.env.DECLARE_HOME || join(here, "../../declarelang"));
}

// The files a build read, from the compiler's dependency closure: the main
// first, then every other file the compile opened, except the Declare
// checkout's own library (its classes and autoincludes manifest, which change
// only with the compiler), each as a path relative to the page's directory.
export function sourceFiles(result, dir, home) {
  const library = resolve(home, "library") + sep;
  const entries = (result.closure?.entries ?? []).filter((e) => e.kind === "file" && !resolve(e.id).startsWith(library));
  const main = resolve(dir, "app.declare");
  const rest = entries.map((e) => resolve(e.id)).filter((p) => p !== main);
  const uniq = [main, ...rest.filter((p, i) => rest.indexOf(p) === i)];
  return uniq.map((abs) => ({ abs, rel: relative(dir, abs).split(sep).join("/") }));
}

// Build one program: <dir>/app.declare to <out>, stamped. Returns what was
// hashed, so a caller can check the stamp against the files.
export async function buildProgram({ dir, out, home = declareHome(), log = () => {} }) {
  const tools = join(home, "tools/declarec.mjs");
  if (!existsSync(tools)) throw new Error(`No Declare checkout at ${home}: set DECLARE_HOME to one with npm ci done.`);
  const { buildProduction } = await import(pathToFileURL(tools));
  const source = readFileSync(join(dir, "app.declare"), "utf8");
  const result = await buildProduction(source, { originDir: dir, render: "dom", accessibility: true });
  if (!result.ok) throw new Error(`${dir}: ` + (result.report || JSON.stringify(result.errors)));
  if (result.warnings.length) console.warn(result.report);
  const bundle = result.files.find((f) => /\.js$/.test(f.name));
  if (!bundle || result.files.length !== 2 || !result.capabilities.absent.includes("compiler")) {
    throw new Error(`${dir}: unexpected Declare build; expected one standalone module without the compiler.`);
  }
  const files = sourceFiles(result, dir, home);
  const hash = digestFiles(files.map((f) => readFileSync(f.abs)));
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, stampLine(hash, files.map((f) => f.rel)) + "\n" + bundle.contents);
  log(`Built ${out} from ${files.map((f) => f.rel).join(" + ")} (${result.sizes.appGzip} bytes gzip)`);
  return { files, hash, gzip: result.sizes.appGzip };
}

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
  let built = 0;
  for (const { name, dir } of await programs()) {
    await buildProgram({ dir, out: join(dist, name + ".js"),
      log: (line) => console.log(line.replace(dist, "declare/dist")) });
    built++;
  }
  if (built === 0) throw new Error("Nothing to build: no app.declare with an index.html beside it under declare/.");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await build();
