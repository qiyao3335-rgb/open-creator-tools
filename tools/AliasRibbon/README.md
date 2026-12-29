# AliasRibbon

Check pitch and voice-color coverage, find aliases that fall back and export candidate settings.

检查不同音高下声色是否回退，定位缺失别名并导出候选配置，减少逐音试唱。

**Inputs** · OpenUtau voicebank configuration, oto.ini

[Usage guide](Guide.txt) · [Browse all tools](../../README.md) · [License and data](../../THIRD_PARTY.md)

## Run locally

From the **repository root**, with Python 3.12 and Node.js 24 installed, run the following command.

~~~sh
python build.py AliasRibbon
~~~

Open `tools/AliasRibbon/release/AliasRibbon-Pro.html` in desktop Chrome or Edge. Use `tools/AliasRibbon/release/AliasRibbon-Demo.html` to try the included practice case. Rebuilding replaces the generated pages. Work on copies of your own files.
