// js/books.js // Updated: 2026-12-04 (Book Registry + Cartridge Hooks)
// Load as a regular <script> before any Stages/<id>/book.js file.

(() => {
  "use strict";

  if (globalThis.UBBooks) {
    throw new Error("[books] js/books.js was loaded more than once.");
  }

  const byId = new Map();
  const cartridgesById = new Map();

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
      layoutURL: definition.layoutFile === null
        ? null
        : asset(definition.layoutFile),
      defaultBgmURL: definition.musicFile ? music(definition.musicFile) : null
    });

    const systems = Object.create(null);
    const book = Object.freeze({
      ...definition,
      id,
      backgroundKeys: Object.freeze([...(definition.backgroundKeys || [])]),
      paths,
      systems,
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

  /**
   * Registers a book's gameplay cartridge (classic generators or completely custom
   * onEnter / update / render / touchButtons hooks for standalone books like 003+).
   */
  function registerCartridge(id, cartridge) {
    const key = normalizeId(id);
    if (!cartridge || typeof cartridge !== "object") {
      throw new TypeError("[books] Invalid cartridge for book: " + key);
    }
    const frozen = Object.freeze({ id: key, ...cartridge });
    cartridgesById.set(key, frozen);
    if (byId.has(key) && !Object.prototype.hasOwnProperty.call(byId.get(key).systems, "cartridge")) {
      byId.get(key).systems.cartridge = frozen;
    }
    return frozen;
  }

  function getCartridge(id) {
    const key = normalizeId(id);
    return cartridgesById.get(key) || null;
  }

  globalThis.UBBookCartridges = cartridgesById;

  globalThis.UBBooks = Object.freeze({
    shared,
    register,
    get,
    install,
    registerCartridge,
    getCartridge,
    list: () => Array.from(byId.values())
  });
})();
