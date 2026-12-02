// js/books.js
// Load as a regular <script> before any Stages/<id>/book.js file.
(() => {
  "use strict";

  if (globalThis.UBBooks) {
    throw new Error("[books] js/books.js was loaded more than once.");
  }

  const byId = new Map();

  // Resolve from js/books.js, not from the page URL.
  // This preserves the project folder on GitHub Pages and other static hosts.
  const projectRoot = new URL("../", document.currentScript.src);

  function normalizeId(value) {
    const text = String(value ?? "").trim();
    if (!/^\d{1,3}$/.test(text) || Number(text) < 1) {
      throw new RangeError("[books] Invalid book ID: " + value);
    }
    return text.padStart(3, "0");
  }

  // Each resolver accepts a filename, not another folder or a whole URL.
  // Example: book.paths.bg("bg001.jpg"), not book.paths.bg("bg/bg001.jpg").
  function filesIn(directoryURL) {
    return function resolveFile(name) {
      if (
        typeof name !== "string" ||
        !name.trim() ||
        name === "." ||
        name === ".." ||
        /[\\/]/.test(name)
      ) {
        throw new TypeError("[books] Expected a filename, got: " + name);
      }
      return new URL(encodeURIComponent(name), directoryURL).href;
    };
  }

  const shared = Object.freeze({
    root: projectRoot.href,
    asset: filesIn(projectRoot),
    char: filesIn(new URL("char/", projectRoot)),
    bgm: filesIn(new URL("BGM/", projectRoot))
  });

  function register(ownerScriptURL, definition) {
    const id = normalizeId(definition.id);
    if (byId.has(id)) {
      throw new Error("[books] Duplicate book ID: " + id);
    }

    // ownerScriptURL is the URL of this particular book's book.js.
    const root = new URL("./", ownerScriptURL);
    const asset = filesIn(root);
    const music = filesIn(new URL("music/", root));

    const paths = Object.freeze({
      root: root.href,
      asset,
      bg: filesIn(new URL("bg/", root)),
      music,
      monster: filesIn(new URL("monsters/", root)),
      loot: filesIn(new URL("loot/", root)),
      path: filesIn(new URL("paths/", root)),

      // A generated book can explicitly have no JSON layout.
      layoutURL: definition.layoutFile === null
        ? null
        : asset(definition.layoutFile),

      defaultBgmURL: music(definition.musicFile)
    });

    // The book's metadata stays fixed. Its scripts install their systems here.
    const systems = Object.create(null);
    const book = Object.freeze({
      ...definition,
      id,
      backgroundKeys: Object.freeze([...definition.backgroundKeys]),
      paths,
      systems,

      // Matches what the existing book-selection renderer expects.
      get cover() {
        return systems.assets?.cover ?? null;
      }
    });

    byId.set(id, book);
    return book;
  }

  function get(id) {
    const key = normalizeId(id);
    const book = byId.get(key);
    if (!book) throw new Error("[books] Book not registered: " + key);
    return book;
  }

  function install(id, name, system) {
    const book = get(id);
    if (typeof name !== "string" || !name.trim() || system == null) {
      throw new TypeError("[books] Invalid system for book " + book.id);
    }
    if (Object.prototype.hasOwnProperty.call(book.systems, name)) {
      throw new Error(`[books] ${book.id}.${name} was installed more than once.`);
    }
    book.systems[name] = system;
    return system;
  }

  // A separate namespace: no collision with the existing STAGE_BOOKS,
  // UBStagePaths, stageManager, or game globals during migration.
  globalThis.UBBooks = Object.freeze({
    shared,
    register,
    get,
    install,
    list: () => Array.from(byId.values())
  });
})();
