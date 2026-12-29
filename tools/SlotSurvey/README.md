# SlotSurvey

Compare two game versions with old saves to prioritize which slots to replay after an update.

比对更新前后的数据库和旧存档，筛出需要优先回测的存档位。

**Inputs** · RPG Maker MZ data folders and .rmmzsave slots

[Usage guide](Guide.txt) · [Browse all tools](../../README.md) · [License and data](../../THIRD_PARTY.md)

## Run locally

From the **repository root**, with Python 3.12 and Node.js 24 installed, run the following command.

~~~sh
python build.py SlotSurvey
~~~

Open `tools/SlotSurvey/release/SlotSurvey-Pro.html` in desktop Chrome or Edge. Use `tools/SlotSurvey/release/SlotSurvey-Demo.html` to try the included practice case. Rebuilding replaces the generated pages. Work on copies of your own files.
