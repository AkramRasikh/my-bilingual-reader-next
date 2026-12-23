/** @jest-environment node */
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { UploadDraftSource } from "@/app/types/upload-draft-types";
import { draftKeyFor, startDraft } from "./drafts";
import { GET, PUT } from "./route";

const url = "https://www.youtube.com/watch?v=JyJGBINzLZc";
const key = "JyJGBINzLZc-french";
const line = (id: string, baseLang = "") => ({
  id,
  baseLang,
  targetLang: "x",
  time: 1,
});
const source: UploadDraftSource = {
  form: { url, title: "Demo", language: "french" },
  transcript: [line("a"), line("b")],
  publicUrl: "/youtube/JyJGBINzLZc.mp3",
  formatSelectionRequired: false,
};
let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "draft-test-"));
  jest.spyOn(process, "cwd").mockReturnValue(dir);
});
afterEach(async () => {
  jest.restoreAllMocks();
  await rm(dir, { recursive: true, force: true });
});
const media = async (...files: string[]) => {
  for (const name of files) {
    const target = path.join(dir, "public", name);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, "x");
  }
};
const base = "http://localhost:3000/api/uploadDrafts";
const get = async (query = "") => {
  const res = await GET(new Request(base + query));
  return { status: res.status, body: await res.json() };
};
const put = (body: unknown, headers = {}) =>
  PUT(
    new Request(base, {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    }),
  );

test("one draft per video and language, whatever the URL format", () => {
  expect(draftKeyFor(url + "&t=30s", "french")).toBe(key);
  expect(draftKeyFor("https://youtu.be/JyJGBINzLZc", "french")).toBe(key);
  expect(draftKeyFor(url, "chinese")).not.toBe(key);
  expect(draftKeyFor("https://example.com/a", "french")).toMatch(
    /^url-\w{16}-french$/,
  );
});
test("saves, lists and restores progress", async () => {
  expect((await get()).body).toEqual({ drafts: [] });
  await media("youtube/JyJGBINzLZc.mp3", "youtube-video/JyJGBINzLZc.mp4");
  await startDraft(source);
  const transcript = [line("a", "Hello"), line("b")];
  expect((await put({ key, progress: { transcript } })).status).toBe(200);
  expect((await get()).body.drafts).toMatchObject([
    { key, lines: 2, translated: 1, uploaded: false, precise: false },
  ]);
  expect((await get("?key=" + key)).body).toMatchObject({
    source,
    progress: { transcript },
    mediaMissing: false,
  });
  await put({ key, uploaded: true });
  expect((await get()).body.drafts[0].uploaded).toBe(true);
});
test("starting over keeps the previous progress as a backup", async () => {
  await startDraft(source);
  await put({ key, progress: { transcript: [line("a", "Old")] } });
  await put({ key, uploaded: true });
  await startDraft(source);
  expect((await get("?key=" + key)).body).toMatchObject({
    progress: null,
    uploaded: false,
  });
  expect(
    await readFile(
      path.join(dir, ".upload-drafts", key, "progress.previous.json"),
      "utf8",
    ),
  ).toContain("Old");
});
test("tells deleted media apart from a pending format choice", async () => {
  await startDraft(source);
  expect((await get("?key=" + key)).body.mediaMissing).toBe(true);
  await media("youtube/JyJGBINzLZc.mp3");
  expect((await get("?key=" + key)).body.mediaMissing).toBe(true);
  await startDraft({ ...source, formatSelectionRequired: true });
  expect((await get("?key=" + key)).body).toMatchObject({
    mediaMissing: false,
    source: { formatSelectionRequired: true },
  });
  await media("youtube-video/JyJGBINzLZc.mp4");
  expect((await get("?key=" + key)).body.source.formatSelectionRequired).toBe(
    false,
  );
});
test("rejects bad keys, unknown drafts, other sites and remote hosts", async () => {
  const progress = { transcript: [] };
  expect((await put({ key: "../../etc", progress })).status).toBe(400);
  expect((await put({ key, progress: {} })).status).toBe(400);
  expect((await put({ key, progress })).status).toBe(404);
  expect((await get("?key=../x")).status).toBe(404);
  expect(
    (await put({ key, progress }, { origin: "https://evil.test" })).status,
  ).toBe(403);
  expect(
    (await GET(new Request("https://reader.test/api/uploadDrafts"))).status,
  ).toBe(403);
});
test("an unreadable draft does not hide the others", async () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  await startDraft(source);
  const broken = path.join(dir, ".upload-drafts", "broken-french");
  await mkdir(broken);
  await writeFile(path.join(broken, "source.json"), "{");
  expect((await get()).body.drafts).toHaveLength(1);
});
