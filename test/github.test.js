import assert from "node:assert/strict";
import { test } from "node:test";
import { GitHubError, cleanLogin, createGitHub } from "../js/github.js";
import { createStore } from "../js/storage.js";
import { NOW, apiRepo, apiUser, fakeFetch, fakeStorage } from "./contoh.js";

const MINUTE = 60_000;

function setup(answers) {
  const fetch = fakeFetch(answers);
  const clock = { time: NOW };
  const store = createStore(fakeStorage());
  const github = createGitHub({ fetch, store, now: () => clock.time });
  return { fetch, clock, github };
}

const usual = (repos = [apiRepo(), apiRepo()]) => ({
  "/repos?": { body: repos },
  "/users/": { body: apiUser({ public_repos: repos.length }) },
});

const limited = {
  status: 403,
  headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": String(NOW / 1000 + 1800) },
  body: { message: "API rate limit exceeded" },
};

test("username dikenali dari semua bentuk yang biasa ditempel", () => {
  for (const text of [
    "torvalds",
    " @torvalds ",
    "https://github.com/torvalds",
    "http://www.github.com/torvalds/linux?tab=readme",
    "github.com/orgs/torvalds",
  ]) {
    assert.equal(cleanLogin(text), "torvalds", text);
  }
});

test("teks yang bukan username ditolak", () => {
  for (const text of ["", "   ", "@", "dua kata", "a".repeat(40), "-depan", "https://contoh.id/"]) {
    assert.equal(cleanLogin(text), null, text);
  }
});

test("profil kecil hanya memakai dua permintaan", async () => {
  const { github, fetch } = setup(usual());
  const { user, repos, complete, stale } = await github.loadProfile("sarimelati");
  assert.equal(fetch.requests.length, 2);
  assert.equal(user.name, "Sari Melati");
  assert.equal(repos.length, 2);
  assert.equal(complete, true);
  assert.equal(stale, false);
});

test("akun raksasa berhenti di 300 repo terbaru", async () => {
  const { github, fetch } = setup({
    "/repos?": { body: Array.from({ length: 100 }, () => apiRepo()) },
    "/users/": { body: apiUser({ public_repos: 7213 }) },
  });
  const { repos, complete } = await github.loadProfile("gudang");
  assert.equal(repos.length, 300);
  assert.equal(complete, false);
  assert.equal(fetch.requests.length, 4);
});

test("repo yang belum pernah di-push memakai tanggal dibuatnya", async () => {
  const { github } = setup(usual([apiRepo({ pushed_at: null })]));
  const { repos } = await github.loadProfile("sarimelati");
  assert.equal(repos[0].pushed, repos[0].created);
});

test("membuka profil yang sama dalam satu jam tidak memakai jatah", async () => {
  const { github, fetch, clock } = setup(usual());
  await github.loadProfile("sarimelati");
  clock.time += 59 * MINUTE;
  await github.loadProfile("SARIMELATI");
  assert.equal(fetch.requests.length, 2);
  clock.time += 2 * MINUTE;
  await github.loadProfile("sarimelati");
  assert.equal(fetch.requests.length, 4);
});

test("akun yang tidak ada dilaporkan apa adanya", async () => {
  const { github } = setup({ "/users/": { status: 404, body: { message: "Not Found" } } });
  await assert.rejects(github.loadProfile("tidakada"), { kind: "not-found" });
});

test("saat jatahnya habis, jam pulihnya ikut diberitahukan", async () => {
  const { github } = setup({ "/users/": limited });
  await assert.rejects(github.loadProfile("sarimelati"), (error) => {
    assert.ok(error instanceof GitHubError);
    assert.equal(error.kind, "limit");
    assert.equal(error.resetAt, NOW + 30 * MINUTE);
    return true;
  });
});

test("batas kedua GitHub memakai waktu tunggu dari retry-after", async () => {
  const answer = { status: 429, headers: { "retry-after": "90" }, body: {} };
  const { github } = setup({ "/users/": answer });
  await assert.rejects(github.loadProfile("sarimelati"), { kind: "limit", resetAt: NOW + 90_000 });
});

test("salinan lama dipakai kalau GitHub tidak bisa dihubungi", async () => {
  const answers = usual();
  const { github, clock } = setup(answers);
  await github.loadProfile("sarimelati");
  clock.time += 48 * 60 * MINUTE;
  for (const failure of [new TypeError("Failed to fetch"), limited, { status: 502, body: {} }]) {
    answers["/repos?"] = answers["/users/"] = failure;
    const { stale, repos } = await github.loadProfile("sarimelati");
    assert.equal(stale, true);
    assert.equal(repos.length, 2);
  }
});

test("akun yang sudah dihapus tidak dipalsukan dengan salinan lama", async () => {
  const answers = usual();
  const { github, clock } = setup(answers);
  await github.loadProfile("sarimelati");
  clock.time += 120 * MINUTE;
  answers["/repos?"] = answers["/users/"] = { status: 404, body: {} };
  await assert.rejects(github.loadProfile("sarimelati"), { kind: "not-found" });
});

test("tanpa salinan, internet putus dan server rusak dibedakan", async () => {
  const offline = setup({ "/users/": new TypeError("Failed to fetch") });
  await assert.rejects(offline.github.loadProfile("sarimelati"), { kind: "offline" });
  const broken = setup({ "/users/": { status: 500, body: {} } });
  await assert.rejects(broken.github.loadProfile("sarimelati"), { kind: "server" });
});

test("pencarian yang dibatalkan tidak dianggap internet putus", async () => {
  const { github } = setup(usual());
  const search = github.loadProfile("sarimelati", { signal: AbortSignal.abort() });
  await assert.rejects(search, { name: "AbortError" });
});

test("daftar yang diikuti disimpan sehari", async () => {
  const people = [apiUser({ login: "budi", id: 9, type: "Organization" })];
  const { github, fetch, clock } = setup({ "/following?": { body: people } });
  const [person] = await github.loadFollowing("sarimelati");
  assert.deepEqual([person.login, person.organization], ["budi", true]);
  clock.time += 20 * 60 * MINUTE;
  await github.loadFollowing("sarimelati");
  assert.equal(fetch.requests.length, 1);
});

test("nama yang mirip dicari dengan teks yang aman di alamat", async () => {
  const { github, fetch } = setup({ "/search/users": { body: { items: [apiUser()] } } });
  const [person] = await github.searchPeople("sari&per_page=100");
  assert.equal(person.login, "SariMelati");
  assert.match(fetch.requests[0], /q=sari%26per_page%3D100$/);
});
