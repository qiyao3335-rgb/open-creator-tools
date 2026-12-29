# FlatKite

Transfer flat colors from adjacent frames and flag ambiguous regions for review.

从前后帧给线稿传递底色，只复核不确定的区域，减少逐帧重涂。

**Inputs** · Animation line art, painted PNG frames

[Usage guide](Guide.txt) · [Browse all tools](../../README.md) · [License and data](../../THIRD_PARTY.md)

## Run locally

From the **repository root**, with Python 3.12 and Node.js 24 installed, run the following command.

~~~sh
python build.py FlatKite
~~~

Open `tools/FlatKite/release/FlatKite-Pro.html` in desktop Chrome or Edge. Use `tools/FlatKite/release/FlatKite-Demo.html` to try the included practice case. Rebuilding replaces the generated pages. Work on copies of your own files.
