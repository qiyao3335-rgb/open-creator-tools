# GripKiln

Place an item in a moving hand once per pose, then export aligned sprite atlases for multiple items.

记录角色每个姿势的握点，批量换装导出图集，少为每种装备重复对齐。

**Inputs** · Sprite sheets, equipment PNGs

[Usage guide](Guide.txt) · [Browse all tools](../../README.md) · [License and data](../../THIRD_PARTY.md)

## Run locally

From the **repository root**, with Python 3.12 and Node.js 24 installed, run the following command.

~~~sh
python build.py GripKiln
~~~

Open `tools/GripKiln/release/GripKiln-Pro.html` in desktop Chrome or Edge. Use `tools/GripKiln/release/GripKiln-Demo.html` to try the included practice case. Rebuilding replaces the generated pages. Work on copies of your own files.
