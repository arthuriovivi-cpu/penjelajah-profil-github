// Tinta dan alat gamelan untuk tiap bahasa pemrograman. Bahasa yang sering muncul bersama dalam
// satu profil sengaja diberi tinta yang berbeda.

const FAMILIES = {
  // Tampilan web
  saron: {
    kunyit: ["JavaScript", "MDX", "Less"],
    laut: ["TypeScript"],
    cabai: ["HTML", "Svelte"],
    terung: ["CSS"],
    jambu: ["SCSS", "Sass", "Stylus"],
    daun: ["Vue"],
    karat: ["Astro", "CoffeeScript", "Pug", "EJS", "Handlebars"],
    toska: ["Elm", "Nunjucks"],
  },
  // Data, sains, dan bahasa fungsional
  gender: {
    nila: ["Python", "Racket"],
    karat: ["Jupyter Notebook", "OCaml", "Prolog"],
    laut: ["R", "Lua", "PLpgSQL", "Scheme"],
    terung: ["Julia", "Haskell", "Elixir", "F#"],
    cabai: ["MATLAB", "Scala", "Mathematica", "Stan"],
    daun: ["TeX", "Clojure", "Common Lisp"],
    jambu: ["Erlang", "Gleam"],
    toska: ["Perl", "TSQL", "PLSQL"],
  },
  // Sistem dan mesin
  bonang: {
    abu: ["C", "Crystal"],
    jambu: ["C++"],
    toska: ["Go", "HLSL"],
    karat: ["Rust", "Assembly"],
    kunyit: ["Zig", "Nim", "Pascal"],
    laut: ["Objective-C", "GLSL", "V", "Odin"],
    daun: ["CUDA", "Ada", "Verilog", "VHDL"],
    terung: ["Fortran", "WebAssembly", "Objective-C++"],
    cabai: ["D"],
  },
  // Aplikasi dan server
  slenthem: {
    karat: ["Java"],
    terung: ["Kotlin", "Apex"],
    jambu: ["PHP"],
    cabai: ["Ruby", "Swift"],
    daun: ["C#"],
    toska: ["Dart", "Blade", "Twig"],
    laut: ["GDScript", "Visual Basic .NET", "Groovy"],
    nila: ["Solidity", "ABAP"],
  },
  // Skrip dan pengaturan
  kemanak: {
    daun: ["Shell", "Makefile", "Vim Script", "Vim script", "Batchfile"],
    nila: ["PowerShell", "CMake"],
    laut: ["Dockerfile"],
    toska: ["Nix", "AutoHotkey"],
    terung: ["HCL", "Emacs Lisp"],
    kunyit: ["Awk", "Jinja", "Mustache"],
    abu: ["Roff"],
  },
};

const PARTS = new Map(
  Object.entries(FAMILIES).flatMap(([instrument, inks]) =>
    Object.entries(inks).flatMap(([ink, names]) =>
      names.map((name) => [name, { ink, instrument }]),
    ),
  ),
);
const UNKNOWN = { ink: "abu", instrument: "kemanak" };

/** `null` (repo tanpa kode yang dikenali) dan bahasa yang belum terdaftar mendapat tinta abu. */
export const partOf = (language) => PARTS.get(language) ?? UNKNOWN;
