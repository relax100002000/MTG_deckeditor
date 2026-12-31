# MTG_deckeditor

Magic: The Gathering（魔法風雲會）的組牌器，以 WIXOSS_deckeditor 為基礎改寫（與 FAB_deckeditor 同架構）。非官方。

> MTG Deck Builder is unofficial Fan Content permitted under the Fan Content Policy. Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.

## 使用方式
直接用瀏覽器開啟 `index.html`。

- 賽制切換：Standard／Commander（EDH）。張數上限、禁限卡、卡池跟著變；賽制會寫進 Deck Code
- 搜尋結果點一下 → 加到「加入到」所選的區（指揮官／牌組／備牌）。Commander 還沒有指揮官時會自動選「指揮官」；已有指揮官要先移出，才能放入另一張（拍檔、背景等可以放 2 張）
- 牌組中點一下 → 移除；右鍵 → 再加一張。基本地可用牌組上方的 − ＋ 調整
- 滑鼠移到卡片上顯示大圖與效果；按住 ALT 可鎖定預覽；雙面卡可按「看背面」
- 點預覽大圖（或 ALT＋點牌組的卡）→ 選擇該卡的其他版本（再版／異圖）；選了系列或稀有度時，搜尋結果直接顯示那個版本
- 中文／EN：切換卡名、類別、規則文字。搜尋永遠中英文都找
- 關鍵字：空白 = AND，`"片語"` 用引號；剛好是卡名的卡排最前面
- Deck Code：匯出／匯入、下載 CSV、存到 Deck List (localStorage)；也能貼上 MTG Arena、Moxfield、Archidekt、MTGO 的文字牌表
- Card List 可複製 MTG Arena 格式的文字牌表；Comment：每張卡可寫備註，可匯出／匯入 JSON

## 卡片搜尋頁（search/index.html）
手機友善，可安裝成 App；牌組、註解、賽制、語言和 `index.html` 共用（localStorage）。

- 搜尋語法（類 Scryfall）：`t:`類別 `c:`顏色 `id:`代表色 `k:`關鍵字 `s:`系列代碼 `r:`稀有度 `f:`賽制 `banned:`禁止 `is:`標記；`mv` `pow` `tou` `loy` 可用 `= > >= < <= !=`。例：`t:天使 c:w mv<=4`、`id:esper is:commander`
- 程式更新後要把 `search/sw.js` 的 `CACHE` 版本往上加

## 構築規則
依 Comprehensive Rules（2026-11-06）100.2・702.124・903。

| | Standard | Commander |
|---|---|---|
| 牌組 | 60 以上 | 含指揮官剛好 100 |
| 同名卡 | 4（牌組＋備牌） | 1 |
| 備牌 | 15 以下 | 不使用（改為備選 Maybeboard，不計入） |

- 加卡時只擋張數與指揮官；其他只提示不阻擋：禁止卡（紅色實線框）、不在卡池或代表色超出指揮官（橘色虛線框）
- 基本地不限張數；卡片文字另有規定的（Relentless Rats、Seven Dwarves、Nazgûl 等）依文字
- 可當指揮官：傳奇生物、傳奇載具、有力量／防禦力的傳奇太空船（Spacecraft）、寫明可當指揮官的卡
- 兩張指揮官：Partner、Partner with、Partner—X、Choose a Background、Doctor's companion
- 代表色例外：Rulebreaker（903.5e）、自選一色的指揮官（The Prismatic Piper 等）。混血法術力仍算兩種顏色
- 不檢查同伴（Companion）的構築條件；Commander 只顯示 Game Changer 張數，不判定 Bracket

## 檔案
- `update.bat`：下載最新資料並重建 `js/` 的資料檔（需要 Node.js；下載約 220 MB）
- `js/card_info.js` 卡片、`js/card_prints.js` 版本與卡圖、`js/card_zh.js` 中文、`js/data_ver.js` 資料日期（以上由 `tools/build_card_info.js` 產生）
- `js/common.js`：兩個頁面共用的卡圖、中文、構築規則、Deck Code 解析
- `js/function.js`：`index.html` 專用；`search/app.js`：搜尋頁專用

## 資料
- 來源：[Scryfall bulk data](https://scryfall.com/docs/api/bulk-data) 的 all_cards。收實體卡，不收衍生物、藝術卡、時空牌、貼紙等；不收風味文字
- 禁限表、Game Changer 用 Scryfall 的資料，出新系列或禁限改訂後雙擊 `update.bat` 即可更新
- 中文：官方印刷文字。繁中印刷優先，沒有才用簡中印刷轉繁體（OpenCC＋官方繁中用語對照）。都沒有的顯示英文，類別用官方譯名組出來。舊版印刷文字可能和現行 Oracle 不同，以英文為準
- 卡圖：外連 Scryfall

## Release note
20261231 v1.03
1.search/：修正頁尾的版權標示

20261231 v1.02
1.search/：牌組面板新增「刪除」按鈕，可刪除已儲存的牌組（與 deckeditor 主頁共用）

20261231 v1.01
1.未發售的卡、系列、版本不列出（搜尋、選單、換卡圖），到發售日自動出現；發售後要跑 `update.bat` 才會有正確的賽制可用狀態

20261231 v1.00
1.First release.
