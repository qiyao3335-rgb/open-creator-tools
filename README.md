# Open Creator Tools

项目署名 · Project credits　[**luojin × GPT**](CREDITS.json)

**29 offline tools for artists, audio editors and game developers.** Search by file type or task, build just one tool, then open its HTML locally. The full version is included. No account, server or package installation is needed once Node.js 24 and Python 3.12 are available.

**要让 AI 修改画面和声音的时间关系？** 先看独立引擎 [CueGraph Engine](https://github.com/qiyao3335-rgb/cuegraph-engine)。Give an agent a timeline change and check the resulting frame and sample offsets.

[Find a tool](#find-a-tool) · [Run one](#run-one) · [JSON catalog](catalog.json) · [中文使用](#中文使用) · [Licenses](THIRD_PARTY.md)

## Find a tool

| If you already know the problem | Start here |
| --- | --- |
| The audio starts in sync but drifts by the last take. | [DriftSlate](tools/DriftSlate/) |
| A Unity update might overwrite local changes. | [PatchTrio](tools/PatchTrio/) |
| An RPG Maker MZ translation runs past the text box. | [RowKeeper](tools/RowKeeper/) |
| The back of a printed card misses the front by a few millimeters. | [RectoGauge](tools/RectoGauge/) |

Search this page for a keyword such as `WAV`, `Godot`, `音源` or `换行`. Tool names lead to setup instructions and detailed guides.

## Run one

Download the source and open a terminal in the repository root. This example finds the clock drift tool and builds it.

~~~sh
python build.py --find "WAV drift"
python build.py DriftSlate
~~~

Open `tools/DriftSlate/release/DriftSlate-Demo.html` for the practice case or `tools/DriftSlate/release/DriftSlate-Pro.html` for your own files. Use a desktop browser such as Chrome or Edge. A rebuild overwrites the generated pages. If you already have Node.js 24, you can also run `node build.cjs` from inside a single tool folder.

## 中文使用

在下方按问题找工具。点工具名查看用法。在仓库根目录把命令中的 `DriftSlate` 换成相应的英文工具名。用浏览器打开生成的页面，Demo 用来练习，Pro 可处理自己的文件。建议先使用备份。界面语言因工具而异，部分工具提供日文指南。

**For agents** · Read [catalog.json](catalog.json) or run `python build.py --find "换行"`. Matching is case-insensitive and requires all query words. A query returns a JSON array with inputs, task, guide, build command and local output paths. These are interactive browser tools. Building a page does not process user files.

[Art and animation · 动画与图像](#group-1) · [Audio and post-production · 录音与后期](#group-2) · [Game projects and localization · 游戏工程与本地化](#group-3) · [Comics and print · 漫画与印刷](#group-4)

<a id="group-1"></a>

## Art and animation · 动画与图像

| Tool | Input | What it helps you do | 省下哪一步 |
| --- | --- | --- | --- |
| [FlatKite](tools/FlatKite/) | Animation line art, painted PNG frames | Transfer flat colors from adjacent frames and flag ambiguous regions for review. | 从前后帧给线稿传递底色，只复核不确定的区域，减少逐帧重涂。 |
| [GripKiln](tools/GripKiln/) | Sprite sheets, equipment PNGs | Place an item in a moving hand once per pose, then export aligned sprite atlases for multiple items. | 记录角色每个姿势的握点，批量换装导出图集，少为每种装备重复对齐。 |
| [CelTether](tools/CelTether/) | Aseprite, WAV | Retime poses to footsteps or impacts and export a revised .aseprite file with a frame timing sheet. | 让落脚或击打动作对准录音，导出调整后的动画和帧表，省去逐帧试时长。 |
| [ChromaFork](tools/ChromaFork/) | PNG skins, Godot | Separate palette slots on a sprite and export a recolored PNG, slot mask or Godot palette kit. | 把同色但要分开改的部位拆成色槽，换皮时不用重新选区。 |
| [ClashRaster](tools/ClashRaster/) | 2D fighter sprite sheets, hitboxes | Edit attack and hurt boxes, find the first contact tick and replay the exchange in Godot. | 调整两招的攻击框与受击框，找出首次接触时刻，减少逐帧试碰撞。 |
| [StrideLatch](tools/StrideLatch/) | GLB, in-place walk or run | Estimate travel speed and planted-foot intervals for a steady biped gait to diagnose foot sliding. | 用原地走跑动画估算移动速度和脚掌着地时段，减少反复猜速度造成的滑步。 |
| [PaceParcel](tools/PaceParcel/) | APNG stickers | Check animated sticker timing, repair frame delays and package a set for review. | 统一动态贴图时长并打包检查，减少逐张修改帧延时。 |

<a id="group-2"></a>

## Audio and post-production · 录音与后期

| Tool | Input | What it helps you do | 省下哪一步 |
| --- | --- | --- | --- |
| [DriftSlate](tools/DriftSlate/) | Camera guide WAV, recorder WAV, ISO tracks | Estimate clock drift from shared sound and align the recorder tracks to the camera reference. | 处理开头对齐、结尾却跑偏的录音，同一校正可用于多支麦克风。 |
| [SparePeak](tools/SparePeak/) | Main and lower-gain backup WAV | Patch clipped peaks with clean samples from the simultaneous safety channel and audition the difference. | 借同录的低增益备份修补爆音，可试听改动，减少手工剪接波峰。 |
| [CutFerry](tools/CutFerry/) | Old and new edit decision lists (EDL), WAV | Reconform guide tracks to a recut, isolating new or repeated shots that need a decision. | 根据新旧剪辑表重排多轨参考音，集中处理新增和重复镜头，减少整段重剪。 |
| [StemSail](tools/StemSail/) | REAPER RPP, old and replacement WAV | Audition replacement recordings for timing offsets and relink selected sources in a new project copy. | 比对降噪前后的录音偏移，把选中的素材一次替换到工程副本中的多处剪辑。 |
| [MinusGrid](tools/MinusGrid/) | Reference mix, stems and delivery WAV | Compare an alternate mix with the expected stem sum and locate residual sound or track mix-ups. | 核对去人声版或其他分轨交付，定位残留声音和错轨，缩小复听范围。 |
| [LoopWharf](tools/LoopWharf/) | Ogg Vorbis loop tags, source and re-export | Recover loop points after re-export, compare the seam and normalize sample-based loop tags. | 找回重新导出时丢失的循环点，试听接缝，减少手工数采样点。 |
| [MuxLetters](tools/MuxLetters/) | ASS subtitle script, font files or MKV attachments | Compare font coverage before and after muxing to catch missing fonts and glyphs. | 用同一份外挂字幕核对封装前后的字体附件，定位缺字体和缺字，减少逐句排查。 |
| [OtoRetrace](tools/OtoRetrace/) | UTAU oto.ini, original and trimmed WAV | Recalculate timing offsets after lossless cuts and review ambiguous repeated sounds. | 无损裁剪录音后重算音源标记，重点复核重复片段，减少逐行重标。 |
| [AliasRibbon](tools/AliasRibbon/) | OpenUtau voicebank configuration, oto.ini | Check pitch and voice-color coverage, find aliases that fall back and export candidate settings. | 检查不同音高下声色是否回退，定位缺失别名并导出候选配置，减少逐音试唱。 |
| [TempoBerth](tools/TempoBerth/) | MIDI tempo map and cue tracks | Retain elapsed cue times across a tempo change while selected performance tracks follow the new grid. | 改变速度图时保留提示点的绝对时间，省去逐个对回画面。 |

<a id="group-3"></a>

## Game projects and localization · 游戏工程与本地化

| Tool | Input | What it helps you do | 省下哪一步 |
| --- | --- | --- | --- |
| [PatchTrio](tools/PatchTrio/) | Unity .unitypackage, old and new packages, local assets | Compare an update against both the previous package and local edits to identify overwrite risks. | 更新资源包前做三方比对，先找可能被覆盖的本地修改，减少逐文件检查。 |
| [AtlasRivet](tools/AtlasRivet/) | Unity 2D PNG, .meta and .anim files | Match old and resliced sprites and rewrite approved animation references in clip copies. | 图集重新切片后匹配精灵，批量修复动画副本里的引用，减少重绑关键帧。 |
| [MaskQuay](tools/MaskQuay/) | Color mask PNG, Ren’Py 8 or Godot 4 | Turn a color-coded mask into clickable regions and test the exported scene. | 从颜色蒙版生成可点击区域，导出可测试的场景，免去逐个描热点。 |
| [BezelFold](tools/BezelFold/) | Godot button PNG states and translated labels | Check nine-slice margins and translated label fit at different sizes before exporting button resources. | 同时检查按钮九宫格边距与多语言文字溢出，减少在引擎中来回试尺寸。 |
| [MenuMiles](tools/MenuMiles/) | Two Godot menu focus captures, JSON | Replay directional focus paths across menu revisions and find where keyboard or gamepad navigation changed. | 对照两版菜单的方向键焦点路径，定位手柄导航从哪一步开始走偏。 |
| [PackAccord](tools/PackAccord/) | Godot PCK resource packs | Preview path collisions and compare which pack supplies each file under a different load order. | 预演调整资源包顺序后的文件覆盖关系，减少反复启动游戏试加载。 |
| [EventCrate](tools/EventCrate/) | RPG Maker MV or MZ project data, JSON | Move common events between projects of the same generation and remap referenced switches and variables. | 在同代工程间迁移公共事件及调用链，减少手工重排开关和变量编号。 |
| [RowKeeper](tools/RowKeeper/) | RPG Maker MZ Show Text, JSON | Reflow dialogue while preserving the number and positions of existing text commands. | 重排对话换行并保持原有指令位置，减少翻译后手改事件页。 |
| [SlotSurvey](tools/SlotSurvey/) | RPG Maker MZ data folders and .rmmzsave slots | Compare two game versions with old saves to prioritize which slots to replay after an update. | 比对更新前后的数据库和旧存档，筛出需要优先回测的存档位。 |
| [LineLoom](tools/LineLoom/) | Ren’Py .rpy translations and review JSON | Review dialogue offline and reconcile feedback from multiple reviewers before applying edits. | 汇总多人的离线译稿意见，把分歧集中到对应台词，减少手工合表。 |

<a id="group-4"></a>

## Comics and print · 漫画与印刷

| Tool | Input | What it helps you do | 省下哪一步 |
| --- | --- | --- | --- |
| [InkQuota](tools/InkQuota/) | Vertical comic images, PNG and JPEG size budgets | Allocate per-slice and total file sizes while protecting selected lettering from heavy compression. | 在单张和整话体积上限内给条漫分配画质，优先保住对白，少反复试压缩。 |
| [RectoGauge](tools/RectoGauge/) | Duplex PDF sheets and test measurements | Pair fronts and backs, calibrate the reverse-side offset and export aligned print pages. | 为双面卡片配对正反页，按试印偏差校正背面，减少手排页和重复试印。 |

## Scope and license

All 29 tools build to standalone HTML. Source and build steps were checked with Node.js 24 and Python 3.12 on Windows. Each pair of Demo and Pro pages was rebuilt and compared byte for byte with its earlier build. This checks reproducibility. Compatibility with every target application, device and file variant still depends on the tool. Review its guide before exporting changes.

AI assisted development and testing. The original code is available under [MIT](LICENSE). Third-party libraries, model data and practice media have separate terms in [THIRD_PARTY.md](THIRD_PARTY.md). Older Demo and Pro labels distinguish feature sets. Use your own assets for production.
