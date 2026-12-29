# InkQuota

Allocate per-slice and total file sizes while protecting selected lettering from heavy compression.

在单张和整话体积上限内给条漫分配画质，优先保住对白，少反复试压缩。

**Inputs** · Vertical comic images, PNG and JPEG size budgets

[Usage guide](Guide.txt) · [Browse all tools](../../README.md) · [License and data](../../THIRD_PARTY.md)

## Run locally

From the **repository root**, with Python 3.12 and Node.js 24 installed, run the following command.

~~~sh
python build.py InkQuota
~~~

Open `tools/InkQuota/release/InkQuota-Pro.html` in desktop Chrome or Edge. Use `tools/InkQuota/release/InkQuota-Demo.html` to try the included practice case. Rebuilding replaces the generated pages. Work on copies of your own files.
