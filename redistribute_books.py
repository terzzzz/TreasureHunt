# redistribute_books.py
# One-time project migration. Python 3.8+. No third-party packages.
# Run from the game root: python3 redistribute_books.py
# If the real art is one level up: python3 redistribute_books.py ../char

import json
import re
import shutil
import sys
import tempfile
import textwrap
from pathlib import Path


ROOT = Path(__file__).resolve().parent
CHAR = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / "char"
OUT = ROOT.with_name(ROOT.name + "-books")

KEEP = (
    "normal_char.jpg", "asthma.jpeg", "blind.jpeg", "deaf.jpeg",
    "prosthesis.jpeg", "tremor.jpeg", "traits.json", "readme.txt",
)

# This is the physical move list and the source for the JS art catalogs.
GROUPS = {
    "common/monsters": {
        "alien": "alien.png",
        "cannonball": "cannonball.jpeg",
        "giant": "giant.jpeg",
    },
    "common/pickups": {
        "hat": "hat.png",
        "chicken": "chicken.png",
    },
    "Stages/001/monsters": {
        "blade": "blade.jpeg",
        "knifer": "knifer.png",
    },
    "Stages/002/monsters": {
        "bowman": "bowman.png",
        "wolf": "wolf.png",
        "alpha_wolf": "alpha_wolf.png",
        "yeti_hand": "yeti_hand.png",
        "idleWalk": "yeti001.jpg",
        "melee": "yeti002.jpg",
        "summon": "yeti003.jpeg",
    },
}


def js_catalog(folder):
    return json.dumps(GROUPS[folder], indent=2)


def read(path):
    return path.read_text(encoding="utf-8-sig")


def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text.rstrip() + "\n", encoding="utf-8")


def heading(text, title):
    # Locate the section headings in the pasted assets.js and stages.js.
    match = re.search(r"(?m)^// [-=]+\n// " + re.escape(title), text)
    if not match:
        raise ValueError("Expected source heading not found: " + title)
    return match.start()


def replace_span(text, start, end, replacement):
    a = text.index(start)
    b = text.index(end, a)
    return text[:a] + replacement.strip() + "\n\n" + text[b:]


def book1_defaults(text):
    # Keep explicit stage.json overrides; use book.js for the defaults.
    return (text
            .replace('"RUIN CAVE"', "UBAssetIO.book1.definition.stageName")
            .replace('"music/music001.mp3"', "UBAssetIO.book1.bgm"))


def add_runtime_tag(html, book_id):
    # Preserve the original book tag and its loading mode. Insert only
    # the matching runtime, immediately afterwards.
    pattern = re.compile(
        r"""<script\b[^>]*?\bsrc\s*=\s*(["'])"""
        r"""(?P<src>[^"']*?Stages/""" + book_id +
        r"""/book\.js(?:[?#][^"']*)?)\1[^>]*>\s*</script\s*>""",
        re.I,
    )
    hits = list(pattern.finditer(html))
    if len(hits) != 1:
        raise ValueError(
            f"Expected one classic script tag for Stages/{book_id}/book.js; "
            f"found {len(hits)}. No output published."
        )

    m = hits[0]
    tag = m.group(0)
    if re.search(r"""\sasync(?=[\s=>])|\stype\s*=\s*["']?module\b""",
                 tag, re.I):
        raise ValueError(f"Book {book_id} needs ordered classic scripts.")

    defer = " defer" if re.search(r"\sdefer(?=[\s=>])", tag, re.I) else ""
    nonce = re.search(r"""\snonce\s*=\s*(["'])[^"']*\1""", tag, re.I)
    nonce_attr = nonce.group(0) if nonce else ""
    src = re.sub(r"/book\.js(?=[?#]|$)", "/runtime.js", m.group("src"))
    new_tag = f'\n<script{defer}{nonce_attr} src="{src}"></script>'
    return html[:m.end()] + new_tag + html[m.end():]


STAGE_PATHS = r"""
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
    monsters: catalog("common/monsters/", @COMMON_MONSTERS@),
    pickups: catalog("common/pickups/", @COMMON_PICKUPS@)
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
"""


INK_RUNTIME = r"""
(globalThis.UBBookRuntimes ||= new Map()).set("001", {
  monsterFiles: @FILES@,

  // Ink Ruins keeps its existing JSON/default room dispatch.
  generators: {},

  sprites(p) {
    return {
      blade: loadGroundEnemySprite([p.monsters.blade], 0.785),
      knifer: loadGroundEnemySprite([p.monsters.knifer], 1.0),

      // Book-local sheet, not the optional single treasure pickup icon.
      treasureSheet: loadTreasureSheetSprite(
        UBAssetIO.variants(p.asset, "treasure", [".jpeg", ".jpg", ".png"])
      )
    };
  }
});
"""


SNOW_RUNTIME = r"""
(globalThis.UBBookRuntimes ||= new Map()).set("002", {
  monsterFiles: @FILES@,
  yetiKeys: ["idleWalk", "melee", "summon"],

  generators: {
    generateStart: generateStage002Start,
    generateFloor: generateStage002Floor,
    generateBoss: generateStage002Boss,
    generateVault: generateStage002Vault
  },

  sprites(p) {
    const m = p.monsters;
    return {
      bowman: loadBowmanSpriteSheet([m.bowman]),
      wolf: loadWolfSpriteSheet([m.wolf], false),
      alpha_wolf: loadWolfSpriteSheet([m.alpha_wolf], true),
      yeti_hand: loadYetiHandSpriteSheet([m.yeti_hand])
    };
  }
});
"""


EXTRA_AND_BACKGROUNDS = r"""
const EXTRA_SPRITES = (() => {
  const { monsters: m, pickups: item } = globalThis.UBStagePaths.common;
  const emptyImage = () => UBAssetIO.image([]);

  const sprites = {
    giant: loadGroundEnemySprite([m.giant], 0.785),
    alien: loadGroundEnemySprite([m.alien], 0.90),
    cannonball: loadSpriteFloodFill(m.cannonball, null),
    hat: loadGroundEnemySprite([item.hat], 1.0),
    chicken: loadOptionalImage(item.chicken),

    // These four standalone images are NOT in the supplied char listing.
    // Retain the raw Image/.loaded contract without requesting missing URLs.
    giantAxe: emptyImage(),
    bone: emptyImage(),
    crown: emptyImage(),
    treasure: emptyImage()
  };

  for (const [, p] of UBAssetIO.registeredBookPaths()) {
    if (p.runtime) Object.assign(sprites, p.runtime.sprites(p));
  }

  // Preserve sheet entry shapes if Snow Peak is not installed.
  for (const key of ["bowman", "wolf", "alpha_wolf", "yeti_hand"]) {
    if (!sprites[key]) {
      sprites[key] = { img: emptyImage(), frames: null, loaded: false };
    }
  }

  return sprites;
})();

function ubBookBackgrounds(book, absentKeys = []) {
  const keys = book ? book.definition.backgroundKeys : absentKeys;
  return Object.fromEntries(keys.map(key => [
    key,
    book
      ? loadImageWithExtFallback(key, UBAssetIO.jpgFirst, book.bg)
      : UBAssetIO.image([])
  ]));
}

const STAGE_001_BG_TEMPLATES = ubBookBackgrounds(UBAssetIO.book1);
const STAGE_002_BG_TEMPLATES = ubBookBackgrounds(
  UBAssetIO.book2, ["bg001", "bg002", "bg003", "bg004"]
);
"""


BOOK_MENU = r"""
const STAGE_BOOKS = (() => {
  const cards = [];
  for (const [id, paths] of UBAssetIO.registeredBookPaths()) {
    // Do not advertise an installed definition with no playable runtime.
    if (!paths.runtime) continue;

    const b = paths.definition;
    const card = {
      id,
      bookNo: b.bookNo,
      titleEn: b.titleEn,
      titleZh: b.titleZh,
      titleJp: b.titleJp,
      subtitle: b.subtitle,
      themeColor: b.themeColor,
      accentColor: b.accentColor,
      cover: loadBookCoverSprite(
        UBAssetIO.variants(paths.asset, b.coverStem, UBAssetIO.jpgFirst),
        b.coverTheme
      )
    };

    if (paths.yetiSheets) {
      // Preserve lazy raw Images: do not turn these into processed canvases.
      card.yetiSheets = UBAssetIO.lazyImages(paths.yetiSheets);
    }
    cards.push(card);
  }
  return cards;
})();

// Shared: BOTH start rooms use the Hat Alien and floor-height helpers.
"""


DISPATCH = r"""
const STAGE_GENERATORS = (() => {
  const stages = {};
  for (const b of globalThis.UBBooks.list()) {
    const id = String(b.id).padStart(3, "0");
    const runtime = globalThis.UBBookRuntimes?.get(id);
    if (!runtime) continue;

    stages[id] = {
      stageId: id,
      stageName: b.stageName,
      bgm: "music/" + b.musicFile,
      maxFloors: MAX_FLOORS,
      ...runtime.generators
    };
  }

  if (!stages["001"]) {
    throw new Error("[stages] Missing default Ink Ruins runtime.");
  }
  return stages;
})();
"""


def build(dst):
    assets_path = dst / "js/assets.js"
    stages_path = dst / "js/stages.js"
    a = read(assets_path)
    s = read(stages_path)

    # Extract the actual functions from the user's version.
    snow_system = a[a.index("const SNOW_SYSTEM ="):
                    heading(a, "Book 001 setup")].strip()

    default_start = a.index('if (typeof STAGE_001_DEFAULT !==')
    serial_start = a.index("let ubStage001LoadSerial =", default_start)
    audio_start = heading(a, "Audio")
    defaults = book1_defaults(a[default_start:serial_start]).strip()
    ink_loader = book1_defaults(a[serial_start:audio_start]).strip()

    snow_start = heading(s, 'STAGE 002 ("SNOW PEAK")')
    registry_start = heading(s, "STAGE REGISTRY & UNIFIED DISPATCHER")
    snow_rooms = s[snow_start:registry_start].strip()

    ink_file = (
        '"use strict";\n\n'
        'function ubPrepareStage001Defaults() {\n'
        + textwrap.indent(defaults, "  ")
        + '\n}\n\n' + ink_loader + '\n\n'
        + INK_RUNTIME.replace("@FILES@", js_catalog("Stages/001/monsters"))
    )
    snow_file = (
        '"use strict";\n\n' + snow_system + "\n\n" + snow_rooms + "\n\n"
        + SNOW_RUNTIME.replace("@FILES@", js_catalog("Stages/002/monsters"))
    )

    for book_id, content in (("001", ink_file), ("002", snow_file)):
        target = dst / "Stages" / book_id / "runtime.js"
        if target.exists():
            raise FileExistsError("Not overwriting an existing runtime: " + str(target))
        write(target, content)

    # The default-stage preparation still runs at its original point in
    # assets.js, NOT while the early book/runtime script is loading.
    a = a[:default_start] + "ubPrepareStage001Defaults();\n\n" + a[audio_start:]
    a = replace_span(a, "const STAGE_BOOKS =", "function getFloorYAtX(", BOOK_MENU)
    a = replace_span(a, "const EXTRA_SPRITES =",
                     "// Terrain strips are directly inside", EXTRA_AND_BACKGROUNDS)
    a = book1_defaults(a)
    write(assets_path, a)

    # Keep shared seeds, RNG, attack scaling and the original active dispatcher.
    active = s.index("function getActiveStageGenerator()", registry_start)
    write(stages_path, s[:snow_start] + DISPATCH.strip() + "\n\n" + s[active:])

    write(
        dst / "js/stage-paths.js",
        STAGE_PATHS.strip()
        .replace("@COMMON_MONSTERS@", js_catalog("common/monsters"))
        .replace("@COMMON_PICKUPS@", js_catalog("common/pickups"))
    )

    html_path = dst / "index.html"
    html = read(html_path)
    for book_id in ("001", "002"):
        html = add_runtime_tag(html, book_id)
    write(html_path, html)

    # Real moves, in the output project only.
    if CHAR != ROOT / "char":
        shutil.copytree(CHAR, dst / "char", dirs_exist_ok=True)

    old_paths = {}
    for folder, files in GROUPS.items():
        for name in files.values():
            old = dst / "char" / name
            new = dst / folder / name
            new.parent.mkdir(parents=True, exist_ok=True)
            if new.exists():
                raise FileExistsError("Not overwriting existing art: " + str(new))
            old.rename(new)
            old_paths[Path(name).stem] = folder + "/" + name

    # Correct direct literal URLs in other project files as well as calls
    # through UBStagePaths. Keep URL prefixes such as "./" and "../".
    old_paths["blade_enemy"] = old_paths["blade"]
    names = "|".join(re.escape(k) for k in sorted(old_paths, key=len, reverse=True))
    old_url = re.compile(
        r"(?<![\w-])char/(" + names + r")\.(?:jpe?g|png)(?![\w.-])", re.I
    )
    protected = {"js/scoreboard.js", "js/input.js"}

    for path in dst.rglob("*"):
        if not path.is_file() or path.suffix.lower() not in {
            ".html", ".js", ".css", ".json"
        }:
            continue
        text = read(path)
        fixed = old_url.sub(lambda m: old_paths[m.group(1).lower()], text)
        if fixed != text:
            rel = path.relative_to(dst).as_posix()
            if rel in protected:
                raise ValueError(
                    rel + " contains a direct old monster URL; "
                    "refusing to modify this protected shared file."
                )
            write(path, fixed)
            print("Updated literal art URL:", rel)

    # Check the physical result and the two files requested to stay unchanged.
    for folder, files in GROUPS.items():
        for name in files.values():
            assert (dst / folder / name).is_file(), name
            assert not (dst / "char" / name).exists(), name
    for name in KEEP:
        assert (dst / "char" / name).is_file(), name
    for rel in protected:
        assert (dst / rel).read_bytes() == (ROOT / rel).read_bytes(), rel


def main():
    if OUT.exists():
        sys.exit("Output already exists; not overwriting it: " + str(OUT))

    required = [
        "index.html", "js/books.js", "js/assets.js", "js/stages.js",
        "js/stage-paths.js", "js/input.js", "js/scoreboard.js",
        "Stages/001/book.js", "Stages/002/book.js", "Stages/001/stage.json",
    ]
    missing = [str(ROOT / rel) for rel in required if not (ROOT / rel).is_file()]
    names = list(KEEP) + [n for group in GROUPS.values() for n in group.values()]
    missing += [str(CHAR / n) for n in names if not (CHAR / n).is_file()]
    if missing:
        sys.exit("Missing input files:\n  " + "\n  ".join(missing))

    # Publish only after all edits and checks succeed.
    with tempfile.TemporaryDirectory(prefix=".book-build-", dir=ROOT.parent) as tmp:
        dst = Path(tmp) / "game"
        shutil.copytree(
            ROOT, dst,
            ignore=shutil.ignore_patterns(".git", "__pycache__", Path(__file__).name),
        )
        build(dst)
        dst.rename(OUT)

    print("Created:", OUT)
    print("14 art files redistributed; scoreboard.js and input.js byte-checked.")


if __name__ == "__main__":
    main()
