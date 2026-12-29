# OtoRetrace

Recalculate timing offsets after lossless cuts and review ambiguous repeated sounds.

无损裁剪录音后重算音源标记，重点复核重复片段，减少逐行重标。

**Inputs** · UTAU oto.ini, original and trimmed WAV

[Usage guide](Guide.txt) · [Browse all tools](../../README.md) · [License and data](../../THIRD_PARTY.md)

## Run locally

From the **repository root**, with Python 3.12 and Node.js 24 installed, run the following command.

~~~sh
python build.py OtoRetrace
~~~

Open `tools/OtoRetrace/release/OtoRetrace-Pro.html` in desktop Chrome or Edge. Use `tools/OtoRetrace/release/OtoRetrace-Demo.html` to try the included practice case. Rebuilding replaces the generated pages. Work on copies of your own files.
