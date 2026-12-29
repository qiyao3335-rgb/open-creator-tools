# LoopWharf

Recover loop points after re-export, compare the seam and normalize sample-based loop tags.

找回重新导出时丢失的循环点，试听接缝，减少手工数采样点。

**Inputs** · Ogg Vorbis loop tags, source and re-export

[Usage guide](Guide.txt) · [Browse all tools](../../README.md) · [License and data](../../THIRD_PARTY.md)

## Run locally

From the **repository root**, with Python 3.12 and Node.js 24 installed, run the following command.

~~~sh
python build.py LoopWharf
~~~

Open `tools/LoopWharf/release/LoopWharf-Pro.html` in desktop Chrome or Edge. Use `tools/LoopWharf/release/LoopWharf-Demo.html` to try the included practice case. Rebuilding replaces the generated pages. Work on copies of your own files.
