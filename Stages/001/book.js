// Stages/001/book.js — Book 01: Ink Ruins
"use strict";

globalThis.UBBooks.register(document.currentScript.src, {
  id: "001",
  bookNo: "BOOK 01",

  // Book-selection screen
  titleEn: "INK RUINS",
  titleZh: "墨跡遺跡",
  titleJp: "インク遺跡",
  subtitle: "FLAT STONE & LADDERS • NORMAL GRIP",
  themeColor: "#f472b6",
  accentColor: "#1e293b",
  coverStem: "book",
  coverTheme: "pink",

  // In-game stage header and scoreboard dropdown
  stageName: "INK RUINS 遺跡洞窟",
  scoreLabel: "Stage 001 · Ink Ruins",

  // Relative to Stages/001/
  layoutFile: "stage.json",

  // Relative to Stages/001/music/
  musicFile: "music001.mp3",

  // Image stems inside Stages/001/bg/
  backgroundKeys: ["bg001", "bg002", "bg003"],

  timeLimit: 600
});
