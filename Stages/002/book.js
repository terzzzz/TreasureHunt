// Stages/002/book.js — Book 02: Snow Peak
"use strict";

globalThis.UBBooks.register(document.currentScript.src, {
  id: "002",
  bookNo: "BOOK 02",

  // Book-selection screen
  titleEn: "SNOW PEAK",
  titleZh: "雪山攀登",
  titleJp: "雪山クライム",
  subtitle: "SLOPES • SLIPPERY SNOW • BOTTOMLESS CHASMS",
  themeColor: "#b48a60",
  accentColor: "#991b1b",
  coverStem: "book",
  coverTheme: "brown",

  // In-game stage header and scoreboard dropdown
  stageName: "SNOW PEAK 雪山攀登",
  scoreLabel: "Stage 002 · Snow Peak",

  // Snow Peak has no JSON layout. Do not fetch Stages/002/stage.json.
  layoutFile: null,

  // Relative to Stages/002/music/
  musicFile: "music002.mp3",

  // Image stems inside Stages/002/bg/
  backgroundKeys: ["bg001", "bg002", "bg003", "bg004"],

  timeLimit: 600
});
