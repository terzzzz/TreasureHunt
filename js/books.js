// js/books.js
// Load as a regular <script> before any Stages/<id>/book.js file.

/**
 * Initializes the global `UBBooks` registry, which tracks installed stage books
 * and builds safe, relative asset-path resolvers for each book folder.
 */
(() => {
  "use strict";

  if (globalThis.UBBooks) {
    throw new Error("[books] js/books.js was loaded more than once.");
  }

  const byId = new Map();

  // Resolve from js/books.js, not from the page URL.
  // This preserves the project folder on GitHub Pages and other static hosts.
  const projectRoot = new URL("../", document.currentScript.src);

  /**
   * Validates a book identifier (1–3 digits, >= 1) and zero-pads it to 3 characters
   * (e.g., `1` or `"01"` -> `"001"`).
   */
  function normalizeId(value) {
    const text = String(value ?? "").trim();
    if (!/^\d{1,3}$/.test(text) || Number(text) < 1) {
      throw new RangeError("[books] Invalid book ID: " + value);
    }
    return text.padStart(3, "0");
  }

  // Each resolver accepts a filename, not another folder or a whole URL.
  // Example: book.paths.bg("bg001.jpg"), not book.paths.bg("bg/bg001.jpg").
  /**
   * Creates a filename-to-URL resolver function bound to a specific directory URL.
   * Rejects directory traversal or nested path separators to keep asset lookups safe.
   */
  function filesIn(directoryURL) {
    /**
     * Resolves a single plain filename inside `directoryURL` into an encoded full URL.
     */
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

  /**
   * Registers a new stage book using its `book.js` script URL and metadata definition.
   * Builds frozen subdirectory resolvers (`bg`, `music`, `monster`, `loot`, `path`)
   * and attaches an extensible `systems` container for runtime modules.
   */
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

  /**
   * Looks up and returns a registered book object by ID, throwing an error if missing.
   */
  function get(id) {
    const key = normalizeId(id);
    const book = byId.get(key);
    if (!book) throw new Error("[books] Book not registered: " + key);
    return book;
  }

  /**
   * Attaches a named runtime subsystem (such as `assets`, `physics`, or `render`)
   * onto a registered book's `systems` map, throwing if the slot is already taken.
   */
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
    /**
     * Returns an array of all registered book objects in registration order.
     */
    list: () => Array.from(byId.values())
  });
})();
