# LineLoom

Review dialogue offline and reconcile feedback from multiple reviewers before applying edits.

汇总多人的离线译稿意见，把分歧集中到对应台词，减少手工合表。

**Inputs** · Ren’Py .rpy translations and review JSON

[Usage guide](Guide.txt) · [Browse all tools](../../README.md) · [License and data](../../THIRD_PARTY.md)

## Run locally

From the **repository root**, with Python 3.12 and Node.js 24 installed, run the following command.

~~~sh
python build.py LineLoom
~~~

Open `tools/LineLoom/release/LineLoom-Pro.html` in desktop Chrome or Edge. Use `tools/LineLoom/release/LineLoom-Demo.html` to try the included practice case. Rebuilding replaces the generated pages. Work on copies of your own files.
