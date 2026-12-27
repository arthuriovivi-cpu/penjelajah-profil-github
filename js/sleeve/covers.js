// Semua rancangan sampul. Tiap akun mendapat satu menurut nomornya, dan bisa minta rancangan lain.

import { PHOTO_COVERS } from "./portrait.js";
import { SHAPE_COVERS } from "./shapes.js";
import { TYPE_COVERS } from "./type.js";

const [closeUp, grooves] = PHOTO_COVERS;
const [slices, rings, gongs] = SHAPE_COVERS;
const [legs, turned] = TYPE_COVERS;

// Diselang-seling supaya permintaan rancangan lain selalu terasa jauh berbeda.
export const COVERS = [turned, gongs, closeUp, slices, rings, grooves, legs];
