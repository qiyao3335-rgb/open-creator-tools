# EventCrate

Move common events between projects of the same generation and remap referenced switches and variables.

在同代工程间迁移公共事件及调用链，减少手工重排开关和变量编号。

**Inputs** · RPG Maker MV or MZ project data, JSON

[Usage guide](Guide.txt) · [Browse all tools](../../README.md) · [License and data](../../THIRD_PARTY.md)

## Run locally

From the **repository root**, with Python 3.12 and Node.js 24 installed, run the following command.

~~~sh
python build.py EventCrate
~~~

Open `tools/EventCrate/release/EventCrate-Pro.html` in desktop Chrome or Edge. Use `tools/EventCrate/release/EventCrate-Demo.html` to try the included practice case. Rebuilding replaces the generated pages. Work on copies of your own files.
