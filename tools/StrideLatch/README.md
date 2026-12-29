# StrideLatch

Estimate travel speed and planted-foot intervals for a steady biped gait to diagnose foot sliding.

用原地走跑动画估算移动速度和脚掌着地时段，减少反复猜速度造成的滑步。

**Inputs** · GLB, in-place walk or run

[Usage guide](Guide.txt) · [Browse all tools](../../README.md) · [License and data](../../THIRD_PARTY.md)

## Run locally

From the **repository root**, with Python 3.12 and Node.js 24 installed, run the following command.

~~~sh
python build.py StrideLatch
~~~

Open `tools/StrideLatch/release/StrideLatch-Pro.html` in desktop Chrome or Edge. Use `tools/StrideLatch/release/StrideLatch-Demo.html` to try the included practice case. Rebuilding replaces the generated pages. Work on copies of your own files.
