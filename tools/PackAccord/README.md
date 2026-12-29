# PackAccord

Preview path collisions and compare which pack supplies each file under a different load order.

预演调整资源包顺序后的文件覆盖关系，减少反复启动游戏试加载。

**Inputs** · Godot PCK resource packs

[Usage guide](Guide.txt) · [Browse all tools](../../README.md) · [License and data](../../THIRD_PARTY.md)

## Run locally

From the **repository root**, with Python 3.12 and Node.js 24 installed, run the following command.

~~~sh
python build.py PackAccord
~~~

Open `tools/PackAccord/release/PackAccord-Pro.html` in desktop Chrome or Edge. Use `tools/PackAccord/release/PackAccord-Demo.html` to try the included practice case. Rebuilding replaces the generated pages. Work on copies of your own files.
