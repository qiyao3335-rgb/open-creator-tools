# MuxLetters

Compare font coverage before and after muxing to catch missing fonts and glyphs.

用同一份外挂字幕核对封装前后的字体附件，定位缺字体和缺字，减少逐句排查。

**Inputs** · ASS subtitle script, font files or MKV attachments

[Usage guide](Guide.txt) · [Browse all tools](../../README.md) · [License and data](../../THIRD_PARTY.md)

## Run locally

From the **repository root**, with Python 3.12 and Node.js 24 installed, run the following command.

~~~sh
python build.py MuxLetters
~~~

Open `tools/MuxLetters/release/MuxLetters-Pro.html` in desktop Chrome or Edge. Use `tools/MuxLetters/release/MuxLetters-Demo.html` to try the included practice case. Rebuilding replaces the generated pages. Work on copies of your own files.
