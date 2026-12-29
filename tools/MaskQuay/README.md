# MaskQuay

Turn a color-coded mask into clickable regions and test the exported scene.

从颜色蒙版生成可点击区域，导出可测试的场景，免去逐个描热点。

**Inputs** · Color mask PNG, Ren’Py 8 or Godot 4

[Usage guide](Guide.txt) · [Browse all tools](../../README.md) · [License and data](../../THIRD_PARTY.md)

## Run locally

From the **repository root**, with Python 3.12 and Node.js 24 installed, run the following command.

~~~sh
python build.py MaskQuay
~~~

Open `tools/MaskQuay/release/MaskQuay-Pro.html` in desktop Chrome or Edge. Use `tools/MaskQuay/release/MaskQuay-Demo.html` to try the included practice case. Rebuilding replaces the generated pages. Work on copies of your own files.
