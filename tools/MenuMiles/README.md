# MenuMiles

Replay directional focus paths across menu revisions and find where keyboard or gamepad navigation changed.

对照两版菜单的方向键焦点路径，定位手柄导航从哪一步开始走偏。

**Inputs** · Two Godot menu focus captures, JSON

[Usage guide](Guide.txt) · [Browse all tools](../../README.md) · [License and data](../../THIRD_PARTY.md)

## Run locally

From the **repository root**, with Python 3.12 and Node.js 24 installed, run the following command.

~~~sh
python build.py MenuMiles
~~~

Open `tools/MenuMiles/release/MenuMiles-Pro.html` in desktop Chrome or Edge. Use `tools/MenuMiles/release/MenuMiles-Demo.html` to try the included practice case. Rebuilding replaces the generated pages. Work on copies of your own files.
