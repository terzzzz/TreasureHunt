// js/stage-paths.js — classic script, after the book definitions/runtimes.
(() => {
  "use strict";

  const books = globalThis.UBBooks;
  if (!books || typeof books.list !== "function") {
    throw new Error("[stage-paths] Load js/books.js and the books first.");
  }

  // Resolve from js/stage-paths.js, not from the domain root.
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

  function catalog(folder, names) {
    const file = filesIn(folder);
    const urls = {};
    for (const [key, name] of Object.entries(names)) {
      const url = file(name);
      urls[key] = url;
      oldCharStems.set(name.slice(0, name.lastIndexOf(".")), url);
    }
    return Object.freeze(urls);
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
    const id = String(definition.id).padStart(3, "0");
    const runtime = globalThis.UBBookRuntimes?.get(id) || null;
    const folder = `Stages/${id}/`;
    const asset = filesIn(folder);
    const music = filesIn(folder + "music/");
    const monsters = catalog(folder + "monsters/", runtime?.monsterFiles || {});

    const paths = {
      definition,
      runtime,
      asset,
      bg: filesIn(folder + "bg/"),
      monsters,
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

    byId.set(id, Object.freeze(paths));
  }

  if (oldCharStems.has("blade")) {
    oldCharStems.set("blade_enemy", oldCharStems.get("blade"));
  }

  globalThis.UBStagePaths = Object.freeze({
    common,
    traitsURL: heroFile("traits.json"),

    // Compatibility for older game code that calls char("wolf.png") or
    // char("yeti001.jpeg"). New registrations use their real owner below.
    char(name) {
      const original = heroFile(name);
      const match = /^(.*)\.(?:jpe?g|png)$/i.exec(name);
      return match && oldCharStems.has(match[1])
        ? oldCharStems.get(match[1]) : original;
    },

    forBook(value) {
      const id = String(value).padStart(3, "0");
      if (!byId.has(id)) throw new RangeError("Unknown book: " + id);
      return byId.get(id);
    }
  });
})();
