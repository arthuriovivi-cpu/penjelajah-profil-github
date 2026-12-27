import assert from "node:assert/strict";
import { test } from "node:test";
import { createStore } from "../js/storage.js";
import { fakeStorage, profile, repo } from "./contoh.js";

const spine = (login) => ({ login, name: login, ink: "laut" });
const logins = (store) => store.recent().map(({ login }) => login);

test("profil yang terakhir diputar berdiri paling depan, tanpa ganda", () => {
  const store = createStore(fakeStorage());
  for (const login of ["ani", "budi", "citra", "ani"]) store.remember(spine(login));
  assert.deepEqual(logins(store), ["ani", "citra", "budi"]);
});

test("rak hanya mengingat 40 profil, dan data yang tersingkir ikut dibuang", () => {
  const storage = fakeStorage();
  const store = createStore(storage);
  for (let i = 1; i <= 41; i++) {
    store.saveProfile(profile([], { login: `orang${i}` }));
    store.remember(spine(`orang${i}`));
  }
  assert.equal(store.recent().length, 40);
  assert.equal(store.profile("orang1"), null);
  assert.ok(store.profile("orang2"));
});

test("besar kecil huruf username tidak berpengaruh", () => {
  const store = createStore(fakeStorage());
  store.saveProfile(profile([], { login: "SariMelati" }));
  assert.equal(store.profile("sarimelati").user.login, "SariMelati");
});

test("akun yang sudah tidak ada bisa dibuang dari rak, apa pun besar kecil hurufnya", () => {
  const store = createStore(fakeStorage());
  store.saveProfile(profile([], { login: "SariMelati" }));
  store.remember(spine("SariMelati"));
  store.forget("sarimelati");
  assert.deepEqual(logins(store), []);
  assert.equal(store.profile("SariMelati"), null);
});

test("saat penyimpanan penuh, profil terlama mengalah untuk yang baru", () => {
  const store = createStore(fakeStorage({}, { room: 9000 }));
  const heavy = (login) =>
    profile(
      Array.from({ length: 12 }, () => repo()),
      { login },
    );
  for (const login of ["ani", "budi", "citra", "dewi"]) {
    store.saveProfile(heavy(login));
    store.remember(spine(login));
  }
  assert.ok(store.profile("dewi"));
  assert.equal(store.profile("ani"), null);
  assert.ok(!logins(store).includes("ani"));
});

test("isi yang separuh jadi dianggap tidak ada", () => {
  const store = createStore(
    fakeStorage({
      "alur:rak": JSON.stringify([{ login: "ani" }, null, spine("budi")]),
      "alur:profil:ani": JSON.stringify({ user: { login: "ani" }, fetchedAt: 1 }),
      "alur:diikuti:ani": JSON.stringify({ fetchedAt: 1 }),
    }),
  );
  assert.deepEqual(logins(store), ["budi"]);
  assert.equal(store.profile("ani"), null);
  assert.equal(store.following("ani"), null);
});

test("isi yang rusak dianggap tidak ada", () => {
  const store = createStore(
    fakeStorage({ "alur:rak": "{bukan json", "alur:profil:ani": "[", "alur:diikuti:ani": "" }),
  );
  assert.deepEqual(store.recent(), []);
  assert.equal(store.profile("ani"), null);
  assert.equal(store.following("ani"), null);
});

test("tanpa penyimpanan browser, raknya tetap jalan selama halaman terbuka", () => {
  const store = createStore(null);
  store.saveProfile(profile([], { login: "ani" }));
  store.remember(spine("ani"));
  assert.deepEqual(logins(store), ["ani"]);
  assert.ok(store.profile("ani"));
});

test("penyimpanan yang selalu menolak tidak membuat halaman macet", () => {
  const refuse = () => {
    throw new DOMException("ditolak", "SecurityError");
  };
  const store = createStore({ getItem: refuse, setItem: refuse, removeItem: refuse });
  store.saveProfile(profile());
  store.remember(spine("ani"));
  assert.deepEqual(store.recent(), []);
});
