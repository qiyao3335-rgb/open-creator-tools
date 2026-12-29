ClashRaster  /  contact comparison  /  luojin

Open Replay/project.godot as a separate Godot 4.5 project. Import, then press F6 with replay.tscn open or F5. No addon required. The target is an editor preview. Keep match.json and both PNGs beside the viewer. This folder includes the full sheets even if your selected move uses only a few cells.

Arrow keys change spacing and B's start tick. Press Space to play or pause, comma or period to step, Home to jump to first contact, R to compare a stored reference. A miss opens at the start of the exchange in Godot. In the browser the miss preview tries a nearby approach instead.

Replay/duel_math.gd is the portable part. Load it and pass match.json's moves array to first(moves, gap, delay) or at_tick(moves, gap, delay, tick). Code 0 means neither connects, 1 A only, 2 B only, 3 both. Rect2i is evaluated on integer ticks with strictly positive overlap. No Area2D response, damage, game rules or hit stop. You may adapt the two GDScript files inside your games, including commercial games. The editor code is MIT licensed. Do not redistribute the practice art or demo moves separately. Use your own licensed assets when shipping.

Spacing.csv covers every tested distance. Both From_px and Through_px are included. Tick_from_A can be negative. A blank tick means a miss. Positive B_start_ticks means B starts later. Each row in Outcomes.png is a B delay, from +24 on top to -24 at the bottom. Each column is the integer spacing from 0 at the left to max_gap at the right. RGB is #46e1c2 A, #ff8166 B, #ffd872 trade, #2a394e miss. Contact.png shows the selected exchange in the current configuration. These files describe the first overlap, even if you scrub beyond it. For a reloadable editor session use Save session in Pro.

Contacts.csv lists all overlapping attack and hurt pairs for the selected gap and delay, for both current and saved reference if available. Empty below the header means no overlap. Striker A targets B and vice versa. Each frame and box number starts at 1 in the editor and CSV. Left and Top are world coordinates relative to A. Only rows marked first determine the map. Later rows show what geometry alone would do if both moves kept running. In the browser open Inspect tick and click a box to select it in the editor. The reference is read-only.

The two moves face right in the source. B mirrors around its own anchor. A's origin is (0,0), B's is (gap,0). Boxes are [left, top, width, height] in local source-frame pixels, right/bottom exclusive. Each frame holds for ticks at 60 ticks/second. Outside the move, the first or last hurt rectangles remain, and all attacks are off. Later contacts after the first do not change the outcome. This does not model movement between ticks.

日本語
Replay/project.godot を独立した Godot 4.5 プロジェクトとして開き、インポート後に F5 で再生します。左右キーは間合い、上下キーは B の開始時刻、Space は再生と停止、コンマとピリオドはコマ送り、Home は初接触、R は保存した比較元への切り替えです。空振りの場合、Godot では先頭、ブラウザーでは近づく場面を表示します。
Spacing.csv の From_px と Through_px は両端を含みます。B_start_ticks が正なら B が後発です。Tick_from_A は A 開始からの時間で、負の値もあります。Outcomes.png は左端が距離 0、上端が B 開始 +24、下端が -24 です。緑は A、赤は B、黄は相打ち、紺は空振り。判定は重なりの面積が正の場合に限ります。開始前と終了後は端のやられ判定だけを残します。ダメージ、物理的な押し合い、停止処理などは含みません。
Contacts.csv には選んだ間合いと開始差で重なった枠を tick ごとに記録します。Striker が攻撃側で、コマ番号と枠番号は1始まり。座標の基準は A です。first が初接触、later は動きを止めない場合の参考値です。「接触内訳」で該当する枠を選ぶと編集できます。比較元は表示専用です。
両方の PNG 全体が含まれます。制作に使う場合は権利のある素材に差し替えてください。出力された2本の GDScript は自作ゲームに組み込んで改変・商用利用できます。編集ソフトのコードは MIT ライセンスです。練習用画像・動作の単体での再配布は禁止です。Pro で作業を再開するには別途セッションを保存してください。
