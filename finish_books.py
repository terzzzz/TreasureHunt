# finish_books.py
# Python 3.8+. No pip install needed.
# Keep the previously supplied redistribute_books.py beside this file.

import argparse
import filecmp
import shutil
import sys
import tempfile
from pathlib import Path


ROOT = Path(__file__).resolve().parent
OUT = ROOT.with_name(ROOT.name + "-books")
OLD_SCRIPT = ROOT / "redistribute_books.py"

CHAR = Path("char")
GIANT = Path("Stages/001/monsters/giant.jpeg")
OLD_GIANT = Path("common/monsters/giant.jpeg")

REQUIRED = (
    "index.html",
    "js/assets.js",
    "js/books.js",
    "js/stages.js",
    "js/stage-paths.js",
    "js/input.js",
    "js/scoreboard.js",
    "Stages/001/book.js",
    "Stages/001/stage.json",
    "Stages/002/book.js",
)


def same_file_contents(a, b):
    return filecmp.cmp(a, b, shallow=False)


def load_generator():
    if not OLD_SCRIPT.is_file():
        raise ValueError(
            "Cannot find the previously saved generator:\n  "
            + str(OLD_SCRIPT)
            + "\nKeep BOTH .py files together. Do not rename the old one."
        )

    missing = [name for name in REQUIRED if not (ROOT / name).is_file()]
    if missing:
        raise ValueError(
            "This does not look like the expected book-based game folder.\n"
            "Missing:\n  " + "\n  ".join(missing)
            + "\nPut both .py files next to the index.html that loads this game."
            + "\nDo not create empty JS files to bypass this check."
        )

    # Import the generator without running its old main() or writing __pycache__.
    sys.dont_write_bytecode = True
    import redistribute_books as gen

    # We handle external art ourselves. The old build step should only use
    # the normalized char/ in our temporary project.
    gen.ROOT = ROOT
    gen.CHAR = ROOT / "char"

    # Correct the ownership of giant.jpeg. Keep the existing sprite key
    # so every caller that draws "giant" still gets the same image.
    common = gen.GROUPS["common/monsters"]
    if common.get("giant") != "giant.jpeg":
        raise ValueError("The saved generator is not the version expected here.")

    old_loader = "loadGroundEnemySprite([m.giant], 0.785)"
    new_loader = "loadGroundEnemySprite([UBAssetIO.book1.monsters.giant], 0.785)"
    if gen.EXTRA_AND_BACKGROUNDS.count(old_loader) != 1:
        raise ValueError("Could not identify the giant sprite loader safely.")

    gen.GROUPS["Stages/001/monsters"]["giant"] = common.pop("giant")
    gen.EXTRA_AND_BACKGROUNDS = gen.EXTRA_AND_BACKGROUNDS.replace(
        old_loader, new_loader, 1
    )
    return gen


def plan_art(gen, external_char):
    # A home is (project folder, original character-art folder).
    homes = [(ROOT, ROOT / "char")]
    if external_char is not None:
        external_char = external_char.resolve()
        if not external_char.is_dir():
            raise ValueError("External char folder not found: " + str(external_char))
        homes.append((external_char.parent, external_char))

    targets = [CHAR / name for name in gen.KEEP]
    for folder, files in gen.GROUPS.items():
        targets.extend(Path(folder) / name for name in files.values())

    plan = {}
    problems = []

    for target in targets:
        candidates = []
        for home, char_folder in homes:
            if target.parent != CHAR:
                candidates.append(home / target)
            candidates.append(char_folder / target.name)
            if target == GIANT:
                candidates.append(home / OLD_GIANT)

        candidates = list(dict.fromkeys(candidates))
        hits = [p for p in candidates if p.is_file()]

        if not hits:
            problems.append(
                "Missing " + target.name + "; looked in:\n    "
                + "\n    ".join(str(p) for p in candidates)
            )
            continue

        if any(not same_file_contents(hits[0], p) for p in hits[1:]):
            problems.append(
                "Different copies of " + target.name + ":\n    "
                + "\n    ".join(str(p) for p in hits)
            )
            continue

        plan[target] = hits[0]
        status = "found" if len(hits) == 1 else f"{len(hits)} matching copies"
        print(f"  {target.as_posix():43} {status}")

    if problems:
        raise ValueError("\n\n".join(problems))

    return plan


def prepare_temporary_art(dst, plan):
    # The old generator expects the 14 movable files in char/ and empty
    # destinations. Give it that layout ONLY INSIDE THE TEMPORARY COPY.
    char = dst / "char"
    char.mkdir(parents=True, exist_ok=True)

    for target, source in plan.items():
        staged = char / target.name

        if staged.exists():
            if not same_file_contents(staged, source):
                raise ValueError("File changed during staging: " + str(source))
        else:
            shutil.copy2(source, staged)

        if target.parent == CHAR:
            continue

        locations = [target, OLD_GIANT] if target == GIANT else [target]
        for rel in locations:
            duplicate = dst / rel
            if duplicate.exists():
                if not same_file_contents(staged, duplicate):
                    raise ValueError("Conflicting staged copy: " + str(rel))
                duplicate.unlink()  # temporary copy only


def check_snow_declaration(gen, dst):
    # Both files are classic browser scripts. If the source layout caused
    # the generator to leave the same top-level const in assets.js as well
    # as runtime.js, the browser would reject the second declaration.
    assets_path = dst / "js/assets.js"
    shared = gen.read(assets_path)
    marker = "const SNOW_SYSTEM ="

    if marker not in shared:
        return

    runtime = gen.read(dst / "Stages/002/runtime.js")
    start = runtime.index(marker)
    end = gen.heading(runtime, 'STAGE 002 ("SNOW PEAK")')
    block = runtime[start:end].strip()

    if not block or shared.count(block) != 1 or shared.count(marker) != 1:
        raise ValueError(
            "Found two snow-system declarations but could not match their "
            "source exactly. Stopping rather than editing the wrong JS."
        )

    gen.write(assets_path, shared.replace(
        block, "// SNOW_SYSTEM is defined in Stages/002/runtime.js.", 1
    ))


def verify_output(dst, plan):
    for target, source in plan.items():
        final = dst / target
        if not final.is_file() or not same_file_contents(final, source):
            raise ValueError("Output image/file did not verify: " + str(target))

        if target.parent != CHAR and (dst / "char" / target.name).exists():
            raise ValueError("Unexpected char/ duplicate: " + target.name)

    if (dst / OLD_GIANT).exists():
        raise ValueError("Unexpected second giant.jpeg in common/monsters/.")

    # Report the actual engine filenames instead of assuming render.js
    # versus renderer.js. They stay wherever they already are in js/.
    for original in sorted((ROOT / "js").rglob("*.js")):
        name = original.stem.lower()
        if "physic" in name or "render" in name:
            rel = original.relative_to(ROOT)
            if not (dst / rel).is_file():
                raise ValueError("Missing shared engine file: " + str(rel))
            print("  Shared engine file kept:", rel.as_posix())


def main():
    parser = argparse.ArgumentParser(description="Finish the TreasureHunt book split.")
    parser.add_argument(
        "--check", action="store_true",
        help="Build and check a temporary copy without publishing an output folder."
    )
    parser.add_argument(
        "--char", type=Path, metavar="FOLDER",
        help="Also look in an external char folder, e.g. --char ../char."
    )
    args = parser.parse_args()

    if not args.check and OUT.exists():
        raise ValueError(
            "Output already exists; it will not be overwritten:\n  " + str(OUT)
            + "\nRename the earlier output if you want to build another copy."
        )

    gen = load_generator()

    print("Checking art:")
    plan = plan_art(gen, args.char)

    with tempfile.TemporaryDirectory(prefix=".book-check-", dir=ROOT.parent) as tmp:
        dst = Path(tmp) / "game"
        shutil.copytree(
            ROOT, dst,
            ignore=shutil.ignore_patterns(
                ".git", "__pycache__", OLD_SCRIPT.name, Path(__file__).name
            ),
        )

        prepare_temporary_art(dst, plan)
        gen.build(dst)
        check_snow_declaration(gen, dst)
        verify_output(dst, plan)

        if args.check:
            print("\nCHECK PASSED. No output folder was published.")
            print("Run the same command without --check to create the game.")
            return

        if OUT.exists():
            raise ValueError("Output appeared during the build; not overwriting it.")
        dst.rename(OUT)

    print("\nBUILD COMPLETE")
    print("Finished game:", OUT)
    print("Original game:", ROOT, "(unchanged)")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        sys.exit(f"\nSTOPPED: {type(exc).__name__}: {exc}\nNo new game was published.")
