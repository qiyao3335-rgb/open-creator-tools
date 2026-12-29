# AtlasRivet

Match old and resliced sprites and rewrite approved animation references in clip copies.

图集重新切片后匹配精灵，批量修复动画副本里的引用，减少重绑关键帧。

**Inputs** · Unity 2D PNG, .meta and .anim files

[Usage guide](Guide.txt) · [Browse all tools](../../README.md) · [License and data](../../THIRD_PARTY.md)

## Run locally

From the **repository root**, with Python 3.12 and Node.js 24 installed, run the following command.

~~~sh
python build.py AtlasRivet
~~~

Open `tools/AtlasRivet/release/AtlasRivet-Pro.html` in desktop Chrome or Edge. Use `tools/AtlasRivet/release/AtlasRivet-Demo.html` to try the included practice case. Rebuilding replaces the generated pages. Work on copies of your own files.
