// Stages/001/book.js // Updated: 2026-12-04 (Book 01 Metadata + Default Screens)
"use strict";

const STAGE_001_DEFAULT = {
  stageId: "001",
  stageName: "INK RUINS 遺跡洞窟",
  timeLimit: 600,
  bgm: "music/music001.mp3",
  screens: [
    {
      id: "001",
      image: "start.jpg",
      pageLeft: "26",
      pageRight: "27",
      spawn: { x: 112, y: 492 },
      exit: { x: 424, y: 364, w: 40, h: 24, dir: "up" },
      solids: [
        { x: 0,   y: 548, w: 984, h: 73, hatched: true },
        { x: 0,   y: 0,   w: 24,  h: 548 },
        { x: 944, y: 370, w: 22,  h: 178 },
        { x: 24,  y: 382, w: 392, h: 18, hatched: true },
        { x: 472, y: 382, w: 494, h: 18, hatched: true }
      ],
      oneWay: [],
      ladders: [
        { x: 424, y: 382, w: 40, h: 166 }
      ],
      pickups: [
        { type: "crown",   x: 215, y: 455, w: 26, h: 20 },
        { type: "crown",   x: 785, y: 435, w: 26, h: 20 },
        { type: "chicken", x: 845, y: 516, w: 34, h: 28 }
      ],
      enemies: [
        { kind: "blade", x: 310, y: 496, minX: 185, maxX: 405, hp: 40 },
        { kind: "giant", x: 635, y: 448, minX: 525, maxX: 775, hp: 150 }
      ]
    },
    {
      id: "002",
      image: "001.jpg",
      pageLeft: "28",
      pageRight: "29",
      spawn: { x: 64, y: 492 },
      exit: { x: 944, y: 430, w: 32, h: 118, dir: "right" },
      solids: [
        { x: 0,   y: 548, w: 984, h: 73, hatched: true },
        { x: 0,   y: 0,   w: 24,  h: 548 },
        { x: 956, y: 0,   w: 28,  h: 430 }
      ],
      oneWay: [
        { x: 220, y: 416, w: 220, h: 12 },
        { x: 540, y: 310, w: 220, h: 12 }
      ],
      ladders: [
        { x: 310, y: 416, w: 40, h: 132 },
        { x: 620, y: 310, w: 40, h: 238 }
      ],
      pickups: [
        { type: "hat",   x: 625, y: 274, w: 30, h: 24 },
        { type: "crown", x: 280, y: 384, w: 26, h: 20 }
      ],
      enemies: [
        { kind: "giant", x: 460, y: 448, minX: 360, maxX: 840, hp: 170 }
      ]
    },
    {
      id: "003",
      image: "exit.jpg",
      pageLeft: "30",
      pageRight: "31",
      isFinal: true,
      spawn: { x: 64, y: 492 },
      exit: { x: 896, y: 430, w: 54, h: 118, dir: "right", label: "VAULT" },
      solids: [
        { x: 0,   y: 548, w: 984, h: 73, hatched: true },
        { x: 0,   y: 0,   w: 24,  h: 548 },
        { x: 956, y: 0,   w: 28,  h: 430 },
        { x: 620, y: 400, w: 280, h: 20, hatched: true }
      ],
      oneWay: [
        { x: 360, y: 470, w: 180, h: 12 }
      ],
      ladders: [
        { x: 640, y: 400, w: 40, h: 148 }
      ],
      pickups: [
        { type: "chicken",  x: 160, y: 516, w: 34, h: 28 },
        { type: "treasure", x: 810, y: 356, w: 42, h: 36 }
      ],
      enemies: [
        { kind: "blade", x: 380, y: 496, minX: 240, maxX: 580, hp: 50 },
        { kind: "giant", x: 700, y: 300, minX: 685, maxX: 880, hp: 200 }
      ]
    }
  ]
};

if (typeof stageManager !== "undefined" && stageManager && !stageManager.data) {
  stageManager.data = STAGE_001_DEFAULT;
}

globalThis.UBBooks.register(document.currentScript.src, {
  id: "001",
  bookNo: "BOOK 01",

  titleEn: "INK RUINS",
  titleZh: "墨跡遺跡",
  titleJp: "インク遺跡",
  subtitle: "FLAT STONE & LADDERS • NORMAL GRIP",
  themeColor: "#f472b6",
  accentColor: "#1e293b",
  coverStem: "book",
  coverTheme: "pink",

  stageName: "INK RUINS 遺跡洞窟",
  scoreLabel: "Stage 001 · Ink Ruins",

  layoutFile: "stage.json",
  musicFile: "music001.mp3",
  backgroundKeys: ["bg001", "bg002", "bg003"],

  timeLimit: 600
});
