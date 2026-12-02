/* js/stage-paths.js — load after the book definitions and before js/assets.js */
(() => {
  "use strict";

  if (typeof UBBooks === "undefined" || !UBBooks || typeof UBBooks.list !== "function") {
    throw new Error("Load js/books.js and the book definitions before js/stage-paths.js.");
  }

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

  function bookKey(id) {
    return String(id).padStart(3, "0");
  }

  const char = filesIn("char/");
  const pathsById = new Map();

  for (const book of UBBooks.list()) {
    const id = bookKey(book.id);
    const folder = `Stages/${id}/`;
    const asset = filesIn(folder);

    const paths = {
      asset,
      bg: filesIn(`${folder}bg/`),

      // Ink Ruins uses a JSON layout. Do not invent a stage.json for Snow Peak.
      layoutURL: id === "001" ? asset("stage.json") : null
    };

    if (id === "002") {
      // These are shared character assets, NOT files inside Stages/002/.
      paths.yetiSheets = Object.freeze({
        idleWalk: char("yeti001.jpeg"),
        melee:    char("yeti002.jpeg"),
        summon:   char("yeti003.jpeg")
      });
    }

    pathsById.set(id, Object.freeze(paths));
  }

  globalThis.UBStagePaths = Object.freeze({
    char,
    traitsURL: char("traits.json"),

    forBook(id) {
      const paths = pathsById.get(bookKey(id));
      if (!paths) throw new RangeError(`Unknown book ID: ${id}`);
      return paths;
    }
  });
})();
