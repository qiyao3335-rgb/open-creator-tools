# RectoGauge

Pair fronts and backs, calibrate the reverse-side offset and export aligned print pages.

为双面卡片配对正反页，按试印偏差校正背面，减少手排页和重复试印。

**Inputs** · Duplex PDF sheets and test measurements

[Usage guide](Guide.txt) · [Browse all tools](../../README.md) · [License and data](../../THIRD_PARTY.md)

## Run locally

From the **repository root**, with Python 3.12 and Node.js 24 installed, run the following command.

~~~sh
python build.py RectoGauge
~~~

Open `tools/RectoGauge/release/RectoGauge-Pro.html` in desktop Chrome or Edge. Use `tools/RectoGauge/release/RectoGauge-Demo.html` to try the included practice case. Rebuilding replaces the generated pages. Work on copies of your own files.
