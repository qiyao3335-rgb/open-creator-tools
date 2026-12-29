# StemSail

Audition replacement recordings for timing offsets and relink selected sources in a new project copy.

比对降噪前后的录音偏移，把选中的素材一次替换到工程副本中的多处剪辑。

**Inputs** · REAPER RPP, old and replacement WAV

[Usage guide](Guide.txt) · [Browse all tools](../../README.md) · [License and data](../../THIRD_PARTY.md)

## Run locally

From the **repository root**, with Python 3.12 and Node.js 24 installed, run the following command.

~~~sh
python build.py StemSail
~~~

Open `tools/StemSail/release/StemSail-Pro.html` in desktop Chrome or Edge. Use `tools/StemSail/release/StemSail-Demo.html` to try the included practice case. Rebuilding replaces the generated pages. Work on copies of your own files.
