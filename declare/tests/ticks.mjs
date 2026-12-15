// The listen page under playback: what a tick costs the page. The ticker's advance()
// writes app.head each frame; this script writes it the same way, 180 times at 1/60 s
// (3 s of play), then once across a word, each under drive.profile. The fixture
// holds nine words, so the words and cuts come from the live Studio server
// (studio-port.json): app.api is pointed at it and both fetched again, which gives
// the page the project's every word, its paragraphs virtualized as on the page.
// Reports go to $PROF_OUT/<$PROF_SETUP>-{words-arrive-live,ticks-3s,tick-one-word-advance}.txt;
// docs/declare-perf.md cites them.
//
//   cd ~/declarelang && PROF_OUT=<dir> PROF_SETUP=listen \
//     npx declare-verify /Users/jonudell/bram-studio/declare/app.declare \
//       --assert /Users/jonudell/bram-studio/declare/tests/ticks.mjs \
//       --fixtures /Users/jonudell/bram-studio/declare/tests/fixtures
import fs from "node:fs";
const OUT = process.env.PROF_OUT ?? ".", SETUP = process.env.PROF_SETUP ?? "listen";
const port = JSON.parse(fs.readFileSync(new URL("../../studio-port.json", import.meta.url), "utf8")).port;

export default async ({ drive, expect }) => {
  await drive.settleData();
  await drive.set("app", "api", `http://127.0.0.1:${port}`);
  await drive.set("app.shell", "api", `http://127.0.0.1:${port}`);
  await drive.call("app.shell.projects", "fetch");
  await drive.settleData();
  const arrival = await drive.profile(async () => {
    await drive.call("app.words", "fetch");
    await drive.call("app.cuts", "fetch");
    await drive.settleData();
    await drive.settleMotion();
  }, { why: true });
  const words = await drive.read("app.words.value");
  expect(words.length).toBeGreaterThan(1000);
  fs.writeFileSync(`${OUT}/${SETUP}-words-arrive-live.txt`, arrival.text + `\n[words: ${words.length}]\n`);
  const t0 = words[Math.min(200, words.length - 1)].t0;

  const play = await drive.profile(async () => {
    for (let i = 0; i < 180; i++) { await drive.set("app", "head", t0 + i / 60); await drive.wait(16); }
  }, { why: true });
  fs.writeFileSync(`${OUT}/${SETUP}-ticks-3s.txt`, play.text);

  const before = await drive.read("app.currentId");
  const one = await drive.profile(async () => { await drive.set("app", "head", t0 + 4); await drive.wait(16); }, { why: true });
  fs.writeFileSync(`${OUT}/${SETUP}-tick-one-word-advance.txt`, one.text);
  expect(await drive.read("app.currentId")).not.toBe(before);
};
