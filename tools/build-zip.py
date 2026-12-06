"""Build dist/das-cthulhu.zip and dist/module.json for a GitHub release (module.json at the zip's root, forward slashes)."""
import json, pathlib, shutil, zipfile

root = pathlib.Path(__file__).resolve().parent.parent
module = root / "module"
dist = root / "dist"
dist.mkdir(exist_ok=True)
manifest = json.loads((module / "module.json").read_text(encoding="utf-8"))
target = dist / "das-cthulhu.zip"
with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as archive:
    for path in sorted(module.rglob("*")):
        if path.is_file():
            archive.write(path, path.relative_to(module).as_posix())
    archive.write(root / "LICENSE", "LICENSE")
shutil.copyfile(module / "module.json", dist / "module.json")
print(manifest["version"], target, target.stat().st_size)
