// js/stage-paths.js // Updated: 2026-12-11 (Dynamic Runtime & Multi-Book Support)
// Classic script, loaded after book definitions/runtimes.
(() => {
  "use strict";

  const books = globalThis.UBBooks;
  if (!books || typeof books.list !== "function") {
    throw new Error("[stage-paths] Load js/books.js and the books first.");
  }

  const root = new URL("../", document.currentScript.src);
  const byId = new Map();
  const oldCharStems = new Map();

  function filesIn(folder) {
    const base = new URL(folder, root);
    return name => {
      if (typeof name !== "string" || !name.trim() ||
          name === "." || name === ".." || /[\\/]/.test(name)) {
        throw new TypeError("Expected a filename, not a path: " + name);
      }
      return new URL(encodeURIComponent(name), base).href;
    };
  }

  function catalog(folder, names, registerLegacyStem = true) {
    const file = filesIn(folder);
    const urls = {};
    for (const [key, name] of Object.entries(names)) {
      const url = file(name);
      urls[key] = url;
      if (registerLegacyStem) {
        const dotIdx = name.lastIndexOf(".");
        const stem = dotIdx > 0 ? name.slice(0, dotIdx) : name;
        if (!oldCharStems.has(stem)) {
          oldCharStems.set(stem, url);
        }
      }
    }
    return Object.freeze(urls);
  }

  function resolveRuntime(id) {
    return (
      globalThis.UBBookRuntimes?.get?.(id) ||
      books.getCartridge?.(id) ||
      globalThis[`STAGE_${id}_RUNTIME`] ||
      null
    );
  }

  function registerBookPaths(definition) {
    const id = String(definition.id).padStart(3, "0");
    const runtime = resolveRuntime(id);
    const cartridge = books.getCartridge?.(id) || null;
    const folder = `Stages/${id}/`;
    const asset = filesIn(folder);
    const music = filesIn(folder + "music/");
    const legacyStemEnabled = id === "001" || id === "002";
    const monsters = catalog(folder + "monsters/", runtime?.monsterFiles || {}, legacyStemEnabled);
    const loot = catalog(folder + "loot/", runtime?.lootFiles || {}, false);

    const paths = {
      definition,
      runtime,
      cartridge,
      asset,
      bg: filesIn(folder + "bg/"),
      monsters,
      loot,
      paths: filesIn(folder + "paths/"),
      layoutURL: definition.layoutFile == null
        ? null : asset(definition.layoutFile),
      bgm: definition.musicFile ? "music/" + definition.musicFile : null,
      musicURL: definition.musicFile ? music(definition.musicFile) : null
    };

    if (runtime?.yetiKeys) {
      paths.yetiSheets = Object.freeze(Object.fromEntries(
        runtime.yetiKeys.map(key => [key, monsters[key]])
      ));
    }

    const frozen = Object.freeze(paths);
    byId.set(id, frozen);
    return frozen;
  }

  const heroFile = filesIn("char/");
  const common = Object.freeze({
    monsters: catalog("common/monsters/", {
      "alien": "alien.png",
      "cannonball": "cannonball.jpeg"
    }),
    pickups: catalog("common/pickups/", {
      "hat": "hat.png",
      "chicken": "chicken.png"
    })
  });

  for (const definition of books.list()) {
    if (!definition || definition.id == null) continue;
    registerBookPaths(definition);
  }

  if (oldCharStems.has("blade")) {
    oldCharStems.set("blade_enemy", oldCharStems.get("blade"));
  }

  globalThis.UBStagePaths = Object.freeze({
    common,
    traitsURL: heroFile("traits.json"),

    char(name) {
      const original = heroFile(name);
      const match = /^(.*)\.(?:jpe?g|png)$/i.exec(name);
      return match && oldCharStems.has(match[1])
        ? oldCharStems.get(match[1]) : original;
    },

    refresh() {
      for (const definition of books.list()) {
        if (!definition || definition.id == null) continue;
        const id = String(definition.id).padStart(3, "0");
        const existing = byId.get(id);
        const liveRuntime = resolveRuntime(id);
        if (!existing || (!existing.runtime && liveRuntime)) {
          registerBookPaths(definition);
        }
      }
      return byId;
    },

    forBook(value) {
      const id = String(value).padStart(3, "0");
      const existing = byId.get(id);
      const liveRuntime = resolveRuntime(id);
      if (existing && (existing.runtime || !liveRuntime)) {
        return existing;
      }
      const def = books.list().find(d => String(d.id).padStart(3, "0") === id)
        || existing?.definition;
      if (!def) throw new RangeError("Unknown book: " + id);
      return registerBookPaths(def);
    }
  });
})();
