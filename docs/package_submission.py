#!/usr/bin/env python3
import argparse
import hashlib
import json
import subprocess
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://jingchengao0208.github.io/Information-Visualization-Final-Project/"
REPO = "https://github.com/jingchengao0208/Information-Visualization-Final-Project"


def main():
    parser = argparse.ArgumentParser(description="Package the Gradescope source-code submission.")
    parser.add_argument("--output", type=Path, default=ROOT / "output/submission/Power-Atlas-Source-Code.zip")
    args = parser.parse_args()
    files = [ROOT / name for name in ("index.html", "package.json", "prepare_data.py")]
    files.extend(path for path in ROOT.glob("*.css") if path.is_file())
    for folder, pattern in (("js", "*.js"), ("data", "*.csv"), ("data", "*.json"),
                            ("data", "*.geojson"), ("lib", "*"), ("assets/chapters", "*.webp"),
                            ("tests", "*.py"), ("tests", "*.mjs")):
        files.extend(path for path in (ROOT / folder).glob(pattern) if path.is_file() and path.name != ".DS_Store")
    payload = {f"src/{path.relative_to(ROOT).as_posix()}": path.read_bytes() for path in sorted(set(files))}
    readme = (ROOT / "README.md").read_text()
    start, end = readme.index("## Course deliverables"), readme.index("## Interpretation and limits")
    payload["src/README.md"] = (readme[:start] + readme[end:]).encode()
    package = {
        "name": "power-atlas-submission", "private": True, "type": "module",
        "scripts": {
            "start": "python3 -m http.server 4173 --bind 127.0.0.1 --directory src",
            "test": "node --test src/tests/*.test.mjs",
            "test:data": "python3 -m unittest discover -s src/tests -p 'test_*.py'"
        }
    }
    payload["package.json"] = (json.dumps(package, indent=2) + "\n").encode()
    commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    payload["GITHUB_PAGES_URL.txt"] = (SITE + "\n").encode()
    payload["README.md"] = f"""# Power Atlas - Gradescope Source Code

Rohan Ahmad (ra4059) and Jingchen Gao (jg7920)

Public visualization: {SITE}
Repository: {REPO}
Repository reference: {commit}

## Run after extracting

From this folder, run `npm start` or:

```bash
python3 -m http.server 4173 --bind 127.0.0.1 --directory src
```

Open http://127.0.0.1:4173/. No install or build step is needed. Python 3 serves the static files. Node is only needed for npm commands and the optional Node tests. Open the application over HTTP rather than double-clicking index.html.

`src/` contains the complete working application, prepared data, local D3, preprocessing script and tests. Its original package.json is preserved; the ZIP-root package.json serves src/ and runs its tests. See src/README.md for sources, licenses, controls, preparation, limitations, team roles and AI assistance.

## Optional checks

```bash
node --test src/tests/*.test.mjs
python3 -m unittest discover -s src/tests -p 'test_*.py'
```

The prepared dataset used by the website is included in src/data/. The raw monthly download is not needed to run the website; its source URL, date and SHA256 are recorded in src/data/metadata.json. The application needs no external data service.

This ZIP answers the Source Code assignment's Q1. Paste GITHUB_PAGES_URL.txt into Q2. The final report is a separate course deliverable and is not included here. Git history, node_modules and caches are excluded. SOURCE_FILES.sha256 records every included file except itself.
""".encode()
    payload["SOURCE_FILES.sha256"] = "".join(
        f"{hashlib.sha256(value).hexdigest()}  {name}\n" for name, value in sorted(payload.items())
    ).encode()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with ZipFile(args.output, "w", compression=ZIP_DEFLATED, compresslevel=9) as archive:
        for name, value in sorted(payload.items()):
            archive.writestr(name, value)
    with ZipFile(args.output) as archive:
        if archive.testzip() is not None:
            raise ValueError("ZIP integrity check failed")
    print(f"Created {args.output}: {len(payload)} files, {args.output.stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
