"""Find a utility by task or build its offline HTML files."""
import argparse
import json
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
TOOLS = ROOT / "tools"


def main():
    choices = sorted(p.parent.name for p in TOOLS.glob("*/build.cjs"))
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("tool", nargs="?", choices=choices)
    parser.add_argument("--find", metavar="WORDS", help="Match all words in a catalog entry")
    args = parser.parse_args()
    if args.find is not None:
        if args.tool:
            parser.error("Pass a tool name or --find on its own.")
        words = args.find.casefold().split()
        catalog = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))
        hits = [item for item in catalog["tools"]
                if all(w in json.dumps(item, ensure_ascii=False).casefold() for w in words)]
        sys.stdout.reconfigure(encoding="utf-8")
        print(json.dumps(hits, ensure_ascii=False, indent=2))
    elif args.tool:
        subprocess.run(["node", "build.cjs"], cwd=TOOLS / args.tool, check=True)
        print(TOOLS / args.tool / "release" / f"{args.tool}-Pro.html")
    else:
        parser.print_help()


if __name__ == "__main__":
    main()
