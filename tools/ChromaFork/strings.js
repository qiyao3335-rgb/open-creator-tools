const copy={
commitRow:['Keep Remix','配色を追加'],useRGB:['Set','適用'],hexFail:['Use six hexadecimal digits, e.g. #2AF1A9.','6 桁の RGB を指定。例 #2AF1A9'],
rowInfo:['Keep Remix saves the edit as a numbered row. Start the next Remix from any row.','「配色を追加」で今の Remix を 1 行として確定し、どの行からでも新しい Remix を作れます。'],
rowLimit:['Row limit reached. The last Remix still exports.','行数または画素数の上限です。最後の Remix も書き出されます。'],
restore:['Open kit','ZIP を再編集'],restored:['Kit restored. Row numbers retained. Source names were not stored.','ZIP を復元しました。行番号は保持され、元のファイル名は含まれません。'],
badKit:['Select an original ChromaFork 1.0 or 1.1 Godot ZIP. Keep it unmodified.','ChromaFork 1.0 または 1.1 から出力した未変更の Godot 用 ZIP を指定してください。'],
replaceSet:['Leave this set and replace your changes? Export a kit first if you need them.','現在の作業を置き換えますか？ 必要なら先に ZIP を保存してください。'],
undo:['Undo','元に戻す'],redo:['Redo','やり直す'],divide:['Split this slot','この色を分割'],
island:['One patch','ひとつずつ'],twins:['Same shape','同じ形'],include:['Box +','矩形 ＋'],exclude:['Box −','矩形 −'],
islandTip:['Click a mint patch to mark it. Click a fully marked patch again to remove it. Only horizontal and vertical neighbors connect.','緑の部分をクリックして選択。全体が選択済みならクリックで解除します。上下左右につながった部分が対象です。'],
twinsTip:['Click a patch to add every patch in this slot with exactly the same shape, anywhere on the sheet. Check unrelated matches before applying.','クリックした部分と形が完全に一致する同スロット内の領域を、シート全体から追加します。別の部位が含まれていないか確認してください。'],
includeTip:['Drag to add pixels of this slot inside a box, or click a single pixel. Other slots are protected.','ドラッグした範囲からこのスロットの画素だけを追加。クリックで 1 px ずつ追加できます。'],
excludeTip:['Drag to remove pixels from the selection or click one pixel. This leaves the artwork intact.','ドラッグした範囲を選択から除外。クリックで 1 px ずつ除外できます。画像は変わりません。'],
keep:['Keep in original','元のまま'],marked:['Move to new slot','分割する部分'],reset:['Clear','解除'],inverse:['Invert','反転'],apply:['Create slot','新規スロットを作成'],identical:['matches including source','か所が一致（選択元を含む）'],
outside:['Click a mint or gold pixel from the chosen slot.','対象スロットの緑か黄色の画素をクリックしてください。'],
full:['All 255 slots are in use.','255 スロットをすべて使用中です。'],partial:['Mark some pixels and leave at least one behind.','一部を選び、元のスロットにも 1 画素以上残してください。'],single:['One pixel. Choose a larger slot to split.','この枠は 1 画素です。分割には複数画素の枠を選んでください。'],
moveNote:['All rows keep their colors. Edit the new swatch to recolor just these pixels.','全行の色を維持します。作成後に色見本を変更すると、この部分だけを塗り替えられます。'],
exercise:['Recolor the beaks. Keep the feet.','くちばしだけ色替え。足はそのまま。'],lesson:['The three beaks and six feet share slot 08. Preview the matching shapes, create slot 11, then pick a new color.','くちばし 3 個と足 6 個は同じ 08 番です。同じ形の選択を確認し、11 番を作成して色を変更してみましょう。'],
beak:['Try six pixels','6 画素を試す'],external:['A slot can hold several jobs.','同じ色の中から一部を分ける'],howSplit:['Choose a pixel, then split a connected patch, its repeated shape or a rectangle. The new slot starts with the original colors.','画像で対象の画素を選び、つながった領域、同じ形、または矩形で分割。作成時はすべての色を維持します。'],
filterEmpty:['No matching slot. Switch the filter to edit or export a mask.','該当する枠がありません。フィルターを変えると編集やマスク出力ができます。'],
lang:['日本語','English'],practice:['Load example','作例に戻る'],demo:['Sample only','作例専用'],open:['Open PNGs','PNG を開く'],
title:['One color. Two different jobs.','同じ色でも、帽子と羽は別々に。'],
lead:['Compare matching skins to find shared colors that need separate slots. Click a pixel to see its job.','同じ配置の差分を比較し、塗り分けが必要な同色部分を検出。ピクセルを選んで確認できます。'],
kit:['Export Godot kit ↓','Godot 用 ZIP を保存 ↓'],
base:['Base colors','基準色'],split:['Split base colors','分割した基準色'],slots:['Visible slots','使用スロット'],wrong:['1:1 swap errors','単純置換の誤差'],
exact:['Rebuilt','復元'],naive:['1:1 swap','単純置換'],diff:['Misses','誤差'],bg:['Backdrop','背景'],solo:['Isolate','選択範囲'],fit:['Fit','全体'],
rows:['Skin rows','スキン一覧'],promote:['Make base','基準にする'],edit:['Slot mixer','色を調整'],discard:['Clear remix','編集を破棄'],guide:['Pick a color to create a Remix. Stay on that row for more changes. Split a slot to edit only part of it.','色見本で Remix 行を作成。その行で編集を続けられます。一部だけを変えたいときはスロットを分割してください。'],
sheet:['Skin PNG','スキン PNG'],mask:['Slot mask','選択マスク'],matrix:['Slot map','対応表'],all:['All slots','すべて'],only:['Split colors','分割した色'],small:['≤ 4 pixels','4 px 以下'],splitTag:['Split','分割'],
help:['How to read the results & import into Godot','結果の見方と Godot への取り込み'],helptext:[
`Pro opens 1–16 static PNGs at once. Each must show the same pixels in the same places, with identical alpha. Use matching sRGB art. Profiles and hidden RGB under zero alpha are ignored. Non-interlaced 8-bit PNG and 1/2/4-bit indexed PNG only. Limit: 16 MiB per file, 4096 px per side, 16,777,216 pixels across all sheets, 255 visible slots.
One slot groups pixels that stay identical in every supplied skin. Automatic splits follow the supplied skins. Use Split this slot to divide a color manually. Same shape matches translated four-connected patches of this slot only. It does not identify parts, rotate, mirror or compare between different slots. Check all the marked pixels. In Pro, Open kit reloads an original unmodified ChromaFork 1.0 or 1.1 Godot ZIP with its row numbers and Remix, without filenames or edit history. 1:1 swap shows the most common target for each base RGBA. The error count is the number of visible pixels it would miss on the selected row. Check tiny groups for stray edits. This compares pixels, not object shapes.
Enter six hex digits and press Set or Enter. Keep Remix makes the temporary row permanent while you work, up to 16 numbered rows within the combined pixel limit. Export the kit to save. Undo and redo cover row and slot edits during this session. Skin PNG always saves the exact selected row. Slot mask is a binary white selection. ZIP includes every row and the Remix if present. Make base moves the current row to the top. Clear the remix first. Loading or resetting replaces the current session. No autosave.
Extract together to a new folder in a backed-up Godot 4.5 project. Use lossless import. Open Skin.tscn and change the material’s Skin number. indices.png carries data in alpha and looks almost blank. For pixel clicks use SlotPicker.gd and the example in Setup.txt. The built-in opaque test reads the index alpha.`,
`Pro は同じ位置・同じアルファの静止 PNG 1～16 枚をまとめて開きます。同じ sRGB で書き出してください。プロファイルと完全透明部分の RGB は無視します。非インターレース 8 bit または 1/2/4 bit パレット PNG。1 枚 16 MiB・各辺 4096 px、合計 16,777,216 px、可視 255 スロットまで。
全差分で常に同色の画素を一つにまとめます。色が同じ部分は手動で分割できます。「同じ形」は同じ枠の上下左右につながった部分を平行移動して比べます。部位の認識、回転や反転はしません。対象を確認してから作成してください。Pro の「ZIP を再編集」は未変更の 1.0 または 1.1 の Godot 用 ZIP から配色と Remix を復元。元のファイル名と履歴は含みません。単純置換は基準 RGBA ごとに最も多い変換先を採用します。誤差は選択行で再現できない画素数です。微細な塗り間違いは 4 px 以下で確認してください。形状の意味は判定しません。
RGB は 6 桁を入力し「適用」または Enter で確定。「配色を追加」で合計画素数の上限内で 16 行まで追加できます。保存には ZIP を出力。行やスロットの編集は作業中に元に戻せます。スキン PNG は選択行の復元画像、マスクは白の二値選択範囲です。ZIP は Remix を含む全行を保存。基準にすると選択行が先頭になります。先に Remix を破棄してください。再読込・作例に戻る操作で作業内容が置き換わります。自動保存はありません。
バックアップを取った Godot 4.5 プロジェクトの新しいフォルダーに展開し、ロスレスで取り込みます。Skin.tscn を開き、マテリアルの Skin を変更。indices.png はアルファに番号を持つためほぼ透明です。クリック判定は番号画像のアルファに注意。SlotPicker.gd と Setup.txt の使用例を参照してください。`],
footer:['LOCAL ONLY  /  NO AUTOSAVE','ローカル処理のみ  /  自動保存なし'],
ok:['All input pixels verified. Click any visible pixel to select a slot.','全入力を照合済み。見えている画素をクリックして選択。'],
isolated:['Only this slot is in color. Other slots are dimmed.','選択した部分だけをカラー表示。'],
miss:['px differ. Misses shows them in pink. PNG export uses the exact row.','画素が異なります。誤差はピンクで表示。PNG には復元画像を保存します。'],
none:['No slots match this filter.','該当するスロットはありません。'],
count:['Select 1–16 matching PNGs together.','PNG を 1～16 枚まとめて選択してください。'],size:['Too large. Check the limits under Help.','サイズ上限を超えました。下の説明をご確認ください。'],
shape:['Dimensions differ in file','寸法が異なります。ファイル番号'],alpha:['Alpha mismatch. File number, first location and total','アルファが異なります。ファイル番号、最初の位置と総数'],
capacity:['Over 255 visible slots. Check stray shades. File','可視 255 枠を超えました。塗り残しを確認。ファイル番号'],
empty:['The base is entirely transparent.','基準画像が完全に透明です。'],png:['Check PNG format and integrity. File','PNG 形式と破損を確認。ファイル番号'],fail:['Could not complete this action.','処理を完了できませんでした。'],kept:['Previous session retained.','直前の作業状態を保持しました。'],work:['Checking…','照合中…'],
done:['Download requested','保存を開始しました'],confirm:['Replace the current Remix?','現在の Remix を上書きしますか？']
}
let lang=navigator.language.startsWith('ja')?1:0
const t=k=>copy[k][lang]
