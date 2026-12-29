# CutFerry

Reconform guide tracks to a recut, isolating new or repeated shots that need a decision.

根据新旧剪辑表重排多轨参考音，集中处理新增和重复镜头，减少整段重剪。

**Inputs** · Old and new edit decision lists (EDL), WAV

[Usage guide](Guide.txt) · [Browse all tools](../../README.md) · [License and data](../../THIRD_PARTY.md)

## Run locally

From the **repository root**, with Python 3.12 and Node.js 24 installed, run the following command.

~~~sh
python build.py CutFerry
~~~

Open `tools/CutFerry/release/CutFerry-Pro.html` in desktop Chrome or Edge. Use `tools/CutFerry/release/CutFerry-Demo.html` to try the included practice case. Rebuilding replaces the generated pages. Work on copies of your own files.
