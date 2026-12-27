// Cara berdiri piringan di rak.
import assert from "node:assert/strict";
import { test } from "node:test";
import { stand } from "../js/view/shelf.js";

const record = (login, format = null) => ({ login, format });
const logins = Array.from({ length: 60 }, (_, i) => record(`orang-${i}`));

test("piringan yang sama selalu berdiri dengan cara yang sama", () => {
  assert.deepEqual(stand(logins), stand(logins));
  const [, second] = stand([record("baru"), ...logins]);
  assert.equal(second.lean, stand(logins)[0].lean);
});

test("LP paling tinggi, single paling pendek, yang belum dibuka sama semua", () => {
  const [lp, ep, single, a, b] = stand([
    record("a", "lp"),
    record("b", "ep"),
    record("c", "single"),
    record("d"),
    record("e"),
  ]).map(({ tall }) => tall);
  assert.ok(lp > ep && ep > single);
  assert.equal(a, b);
});

test("dua yang terakhir merebah ke kiri, sisanya paling banyak dua derajat", () => {
  const leans = stand(logins).map(({ lean }) => lean);
  assert.ok(leans.at(-1) < leans.at(-2) && leans.at(-2) < 0);
  assert.ok(leans.slice(0, -2).every((lean) => Math.abs(lean) <= 2));
});

test("yang miring diberi ruang sehingga tidak menembus tetangganya", () => {
  const poses = stand(logins);
  const tan = (lean) => Math.tan((lean * Math.PI) / 180);
  poses.slice(1).forEach((pose, i) => {
    const left = poses[i];
    const need = Math.min(left.tall, pose.tall) * (tan(left.lean) - tan(pose.lean));
    assert.ok(left.after + pose.before >= need - 1e-9, `celah ${i}`);
  });
});

test("rak kosong dan rak berisi satu piringan", () => {
  assert.deepEqual(stand([]), []);
  assert.ok(stand([record("sendiri")])[0].before > 0);
});
