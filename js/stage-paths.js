/* js/stage-paths.js — load as a regular script before js/assets.js */
(() => {
  "use strict";

  // Resolve from this script so the game also works in a hosted subfolder.
  const projectRoot = new URL("../", document.currentScript.src);

  function filesIn(folder) {
    const base = new URL(folder, projectRoot).href;

    return function urlFor(filename) {
      if (
        typeof filename !== "string" || !filename.trim() ||
        filename === "." || filename === ".." || /[\\/]/.test(filename)
      ) {
        throw new TypeError(`Expected a filename without a folder: ${filename}`);
      }
      return base + encodeURIComponent(filename);
    };
  }

  const char = filesIn("char/");
  const books = new Map();

  function registerBook(id, layoutFile, extras = {}) {
    const folder = `Stages/${id}/`;
    const asset = filesIn(folder);

    books.set(id, Object.freeze({
      asset,                         // Files directly inside Stages/<id>/
      bg: filesIn(`${folder}bg/`),   // Images inside Stages/<id>/bg/
      layoutURL: layoutFile === null ? null : asset(layoutFile),
      ...extras
    }));
  }

  registerBook("001", "stage.json");

  // Snow Peak generates its rooms in JS; there is no 002/stage.json.
  registerBook("002", null, {
    yetiSheets: Object.freeze({
      idleWalk: char("yeti001.jpeg"),
      melee:    char("yeti002.jpeg"),
      summon:   char("yeti003.jpeg")
    })
  });

  globalThis.UBStagePaths = Object.freeze({
    char,
    traitsURL: char("traits.json"),

    forBook(id) {
      const key = String(id).padStart(3, "0");
      const book = books.get(key);
      if (!book) throw new RangeError(`Unknown book ID: ${id}`);
      return book;
    }
  });
})();
