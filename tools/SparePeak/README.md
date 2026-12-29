# SparePeak

Patch clipped peaks with clean samples from the simultaneous safety channel and audition the difference.

借同录的低增益备份修补爆音，可试听改动，减少手工剪接波峰。

**Inputs** · Main and lower-gain backup WAV

[Usage guide](Guide.txt) · [Browse all tools](../../README.md) · [License and data](../../THIRD_PARTY.md)

## Run locally

From the **repository root**, with Python 3.12 and Node.js 24 installed, run the following command.

~~~sh
python build.py SparePeak
~~~

Open `tools/SparePeak/release/SparePeak-Pro.html` in desktop Chrome or Edge. Use `tools/SparePeak/release/SparePeak-Demo.html` to try the included practice case. Rebuilding replaces the generated pages. Work on copies of your own files.
