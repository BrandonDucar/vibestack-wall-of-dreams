import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { render } from "../../../repos/dreamnet-portable-proof-room-20261120/src/proof.mjs";

const require = createRequire(new URL("../apps/app/package.json", import.meta.url));
const { chromium } = require("playwright");
const base = new URL(process.argv[2] ?? "http://127.0.0.1:5189");
assert.equal(base.hostname, "127.0.0.1");
assert.equal(base.protocol, "http:");
assert.equal(base.pathname, "/");
assert(!base.search && !base.username && !base.password);
const file = name => new URL(name, import.meta.url);
const digest = bytes => "sha256:" + createHash("sha256").update(bytes).digest("hex");
const appSource = ["spec/app/wall.md", "apps/app/src/wall.vibe", "apps/app/src/WallOfDreams.tsx",
  "apps/app/src/main.tsx", "apps/app/public/tidal-signal.webp"];
const pins = Object.fromEntries(await Promise.all(appSource.map(async name =>
  [name, digest(await readFile(new URL("../" + name, import.meta.url)))])));
const revision = digest(JSON.stringify(pins));
const browser = await chromium.launch();
const observed = [];
try {
  const context = await browser.newContext({ viewport: { width: 1365, height: 850 } });
  await context.route("**/*", route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
  const page = await context.newPage();
  const faults = [];
  page.on("pageerror", error => faults.push(error.name));
  const phase = page.locator("[data-phase]");
  const decision = page.locator("[data-decision]");
  const gallery = page.getByRole("region", { name: "Gallery preview" });
  const observe = async (expected, shown) => {
    await page.locator('[data-phase="' + expected + '"]').waitFor();
    assert.equal(await gallery.getByRole("img").count(), Number(shown));
    observed.push({ phase: await phase.getAttribute("data-phase"), galleryVisible: shown });
  };
  await page.goto(base.href);
  await observe("Empty", false);
  const artRevision = await page.locator("[data-art-revision]").getAttribute("data-art-revision");
  assert.equal(artRevision, pins["apps/app/public/tidal-signal.webp"]);
  await page.waitForFunction(() => document.querySelector("img")?.naturalWidth === 960);
  await page.getByRole("button", { name: "Submit artwork" }).click();
  await observe("Pending", false);
  assert(await page.getByRole("button", { name: "Submit artwork" }).isDisabled());
  await page.getByRole("button", { name: "Approve revision" }).click();
  await observe("Approved", true);
  await page.getByRole("button", { name: "Withdraw", exact: true }).click();
  await observe("Withdrawn", false);
  await page.reload();
  await observe("Withdrawn", false);
  await page.getByRole("button", { name: "Replay approval" }).click();
  await page.locator('[data-decision="refused"]').waitFor();
  await observe("Withdrawn", false);
  const refusal = await decision.getAttribute("data-decision");
  assert.equal(refusal, "refused");
  assert.deepEqual(faults, []);
  await page.screenshot({ path: fileURLToPath(file("wall-review-desktop.png")) });
  await page.setViewportSize({ width: 390, height: 844 });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.screenshot({ path: fileURLToPath(file("wall-review-mobile.png")), fullPage: true });
  const recordedAt = new Date().toISOString();
  const body = { schema: "dreamnet.wall-review-proof.v1", scope: "LOCAL_SYNTHETIC",
    revision, artRevision, pins, observed, refusal, recordedAt, posts: 0, queueWrites: 0,
    productionWrites: 0, authorityGranted: false };
  const json = JSON.stringify(body, null, 2) + "\n";
  const proofDigest = digest(json);
  const receiptName = "wall-review-receipt.json";
  await writeFile(file(receiptName), json);
  await writeFile(file("wall-proof.html"), render({
    id: "wall-review-stale-approval",
    revision, digest: proofDigest, project: "Wall of Dreams", version: "Review",
    title: "The prior approval was refused after withdrawal and reload.",
    publishedAt: recordedAt, dateLabel: recordedAt, dateHeading: "RECORDED",
    recordLabel: "Local verification", headingLabel: "REVIEW RECEIPT",
    revisionLabel: "CANDIDATE SHA-256", evidenceHeading: "Observed behavior",
    evidence: [
      { state: "Verified", label: "Approval changed the gallery", detail: "The pending artwork was invisible until the exact revision was approved.", url: "./" + receiptName },
      { state: "Verified", label: "Stale approval blocked", detail: "The prior approval was submitted again after withdrawal and a page reload. The app refused it and the gallery remained empty.", url: "./" + receiptName },
      { state: "Not established", label: "Public or concurrent operation", detail: "One synthetic artwork in a local browser. This run does not authorize public moderation or prove concurrent database behavior.", url: "./" + receiptName },
    ],
  }));
  const independent = await browser.newPage();
  await independent.goto(file("wall-proof.html").href);
  assert.equal(await independent.locator("main").getAttribute("data-digest"), proofDigest);
  assert.equal(await independent.getByRole("heading", { name: "Stale approval blocked" }).count(), 1);
  assert.equal(digest(await readFile(file(receiptName))), proofDigest);
  console.log(JSON.stringify({ state: "PROOF_ROOM_READBACK_VERIFIED", proofDigest, revision, observed, refusal }));
} finally {
  await browser.close();
}
