# TempoBerth

Retain elapsed cue times across a tempo change while selected performance tracks follow the new grid.

改变速度图时保留提示点的绝对时间，省去逐个对回画面。

**Inputs** · MIDI tempo map and cue tracks

[Usage guide](Guide.txt) · [Browse all tools](../../README.md) · [License and data](../../THIRD_PARTY.md)

## Run locally

From the **repository root**, with Python 3.12 and Node.js 24 installed, run the following command.

~~~sh
python build.py TempoBerth
~~~

Open `tools/TempoBerth/release/TempoBerth-Pro.html` in desktop Chrome or Edge. Use `tools/TempoBerth/release/TempoBerth-Demo.html` to try the included practice case. Rebuilding replaces the generated pages. Work on copies of your own files.
