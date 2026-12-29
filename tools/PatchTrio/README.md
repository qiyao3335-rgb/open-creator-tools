# PatchTrio

Compare an update against both the previous package and local edits to identify overwrite risks.

更新资源包前做三方比对，先找可能被覆盖的本地修改，减少逐文件检查。

**Inputs** · Unity .unitypackage, old and new packages, local assets

[Usage guide](Guide.txt) · [Browse all tools](../../README.md) · [License and data](../../THIRD_PARTY.md)

## Run locally

From the **repository root**, with Python 3.12 and Node.js 24 installed, run the following command.

~~~sh
python build.py PatchTrio
~~~

Open `tools/PatchTrio/release/PatchTrio-Pro.html` in desktop Chrome or Edge. Use `tools/PatchTrio/release/PatchTrio-Demo.html` to try the included practice case. Rebuilding replaces the generated pages. Work on copies of your own files.
