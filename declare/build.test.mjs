// Checks build.mjs's stamp against a scratch program with an include, and
// that each page's parseStamp (index.html, final/index.html) reads what
// build.mjs writes. Run from the repo root:
//
//   node declare/build.test.mjs
//
// The scratch program goes in the Declare checkout's own scratch folder
// (declare-cache/tmp/agent/, which its tools clean up), never under declare/,
// where build.mjs would pick it up as a program of Studio's.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildProgram, declareHome, digestFiles, parseStamp, stampLine } from "./build.mjs";

const here = dirname(fileURLToPath(import.meta.url));
let failed = 0;
function check(name, ok, detail = "") {
  console.log((ok ? "ok   " : "FAIL ") + name + (ok || !detail ? "" : ": " + detail));
  if (!ok) failed++;
}

// A program in a subdirectory including a file beside its parent, the shape
// declare/final/app.declare takes with ../shell.declare.
const scratch = join(declareHome(), "declare-cache/tmp/agent/build-test");
mkdirSync(join(scratch, "page"), { recursive: true });
writeFileSync(join(scratch, "part.declare"), "// a scratch include\nschema Pet [ name: string ]\n");
writeFileSync(join(scratch, "page/app.declare"),
  'declareVersion [ "0.8.0" ]\ninclude [ "../part.declare" ]\nApp [ Text [ text = "hi" ] ]\n');
const out = join(scratch, "dist/page.js");

const built = await buildProgram({ dir: join(scratch, "page"), out });
const first = readFileSync(out, "utf8").split("\n", 1)[0];
const stamp = parseStamp(first);

check("stamp parses", stamp !== null, first);
check("stamp lists the main first, then the include, relative to the page",
  JSON.stringify(stamp?.paths) === JSON.stringify(["app.declare", "../part.declare"]), JSON.stringify(stamp?.paths));
const expected = createHash("sha256")
  .update(readFileSync(join(scratch, "page/app.declare")))
  .update(readFileSync(join(scratch, "part.declare")))
  .digest("hex");
check("stamp hash is sha256 of the files concatenated in that order", stamp?.hash === expected);
check("buildProgram reports the same files and hash",
  built.hash === expected && built.files.map((f) => f.rel).join(" ") === "app.declare ../part.declare");
check("digestFiles agrees", digestFiles([readFileSync(join(scratch, "page/app.declare")), readFileSync(join(scratch, "part.declare"))]) === expected);
check("stampLine round-trips", JSON.stringify(parseStamp(stampLine(expected, ["a", "../b"]))) === JSON.stringify({ hash: expected, paths: ["a", "../b"] }));
check("the old one-path stamp is stale", parseStamp("// declare-source-sha256 " + expected) === null);
check("a non-stamp line is stale", parseStamp("export const x = 1;") === null);

// Each page carries its own copy of parseStamp (a module script can't import
// build.mjs); read it out of the page and run it on the same lines.
for (const page of ["index.html", "final/index.html"]) {
  const html = readFileSync(join(here, page), "utf8");
  const m = /function parseStamp\(line\) \{[\s\S]*?\n  \}/.exec(html);
  check(page + " carries parseStamp", m !== null);
  if (m === null) continue;
  const pageParse = new Function(m[0] + "; return parseStamp;")();
  check(page + "'s parseStamp reads the build's stamp", JSON.stringify(pageParse(first)) === JSON.stringify(stamp));
  check(page + "'s parseStamp refuses the old form", pageParse("// declare-source-sha256 " + expected) === null);
  check(page + " fetches what the stamp names", /stamp\.paths\.map\(\(p\) => fetch\(p\)\)/.test(html));
  // Bundle-only (2026-12-14): no page imports Declare's Pages-site boot or
  // compiles its source in the browser, so nothing is fetched from outside.
  const code = html.replace(/<!--[\s\S]*?-->/g, "");
  check(page + " names no boot bundle outside the repo", !/declare-boot\.js|davidtemkin\.github\.io/.test(code));
  check(page + " has no ?source fallback", !/has\("source"\)/.test(code));
}

console.log(failed === 0 ? "all checks passed" : failed + " check(s) failed");
process.exit(failed === 0 ? 0 : 1);
