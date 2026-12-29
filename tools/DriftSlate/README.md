# DriftSlate

Estimate clock drift from shared sound and align the recorder tracks to the camera reference.

处理开头对齐、结尾却跑偏的录音，同一校正可用于多支麦克风。

**Inputs** · Camera guide WAV, recorder WAV, ISO tracks

[Usage guide](Guide.txt) · [Browse all tools](../../README.md) · [License and data](../../THIRD_PARTY.md)

## Run locally

From the **repository root**, with Python 3.12 and Node.js 24 installed, run the following command.

~~~sh
python build.py DriftSlate
~~~

Open `tools/DriftSlate/release/DriftSlate-Pro.html` in desktop Chrome or Edge. Use `tools/DriftSlate/release/DriftSlate-Demo.html` to try the included practice case. Rebuilding replaces the generated pages. Work on copies of your own files.
