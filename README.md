# MATH ARPG 公開試玩

這是 MATH ARPG 的公開網頁試玩。打開網站就能玩，給國中生在地圖上打怪、解數學題。

它不是伍華數學練習，也不會取代 [https://donaldcpk.github.io/nwcs-matsa/](https://donaldcpk.github.io/nwcs-matsa/)。

用 RPG Maker MZ 製作。戰鬥是地圖上的即時動作，不是回合制。

現在公開的內容對應提交 `dce24b8`。新遊戲從試煉坡開始，塔頂是會連放八招的天使首領。

## 特色功能

- 五張主線是同一座試煉塔：試煉坡、環塔林徑、試煉門廳、塔基岩道、塔頂平台。最後一張是首領戰。
- 打怪和答題都在同一張圖上：清光還活著的怪物，並在發光水晶答對 3 題，北門才會開。畫面上方會顯示「答對 X/3　還剩 N 隻」。答題石跟著你選的年級。塔頂的首領之門只看有沒有答對 3 題。
- 題目仍是五個課題：基礎計算、有向數、基礎代數（一）、百分法、基礎代數（二）。選了年級之後，同一五張圖會換成那個年級的題。
- 這個網站沒有題目圖片。答題石會改出文字題。
- 示範村有學堂。數學導師分課教火匕首、傳送、冰霜、火盤。
- 塔頂首領會輪流使用火盤、冰花加冰彗星、落劍、火匕首、追擊劍加近身。

## 怎麼玩

1. 打開 [https://donaldcpk.github.io/nwcs-matsa2/](https://donaldcpk.github.io/nwcs-matsa2/)。
2. 等遊戲載入。
3. 選「新遊戲」。
4. 你會站在試煉坡。這是地圖 1，座標 (16, 22)。第一次會分段教你，教完再自己做。

| 要做的事 | 怎麼做 |
| --- | --- |
| 移動 | `W` `A` `S` `D` 或方向鍵 |
| 衝刺 | 空白鍵。手掣是左搖桿按下（L3） |
| 對話、答題、開門 | `E` 或 Enter |
| 攻擊 | 走近怪物，按 `U` 或滑鼠左鍵。一開始已經裝備短劍 |
| 血包 | 鍵盤按 `G`。手掣按三角（△）或 L2 |
| 技能 | 第 1／2／3 格是 `Q`／`C`／`F`。手掣是 R1／R2／L1。放進快捷欄後會一直留著 |
| 快捷欄 | 鍵盤 `Tab`，或手掣圓形（○）。先選 `Q`／`C`／`F`，再選已學會的技能。放進去會留著 |
| 泉水 | 走到藍色瀑布旁按 `E`。回復一半 HP，同一口泉要 45 秒才能再用 |

每一張圖的發光水晶就是答題石。走到旁邊按 `E`。題目開著的時候不能攻擊，也不會受傷。答錯會看到正解和一行算式，但不算通過。答對 3 題，並且這張圖上的怪物都打倒，再走到北邊的門。

倒下後會回到這張圖的入口，血量一半，不進結束畫面。答過的題和道具都還在。

| 順序 | 地圖 | 題目仍是 | 怪物 |
| --- | --- | --- | --- |
| 1 | 試煉坡 | 基礎計算 | 史萊姆 8 隻 |
| 2 | 環塔林徑 | 有向數 | 火蝕蝠 6、蠍子 4 |
| 3 | 試煉門廳 | 基礎代數（一） | 幽靈 4、火法師 4 |
| 4 | 塔基岩道 | 百分法 | 冰女王 4、魔蝠 4 |
| 5 | 塔頂平台 | 基礎代數（二） | 天使首領，八招要躲開 |

第一次進示範村的學堂，可以選中一至中六。沒選的話，主線仍用中一的題。學堂一次教一課：說明、學會、按 Tab 或手掣圓形（○）打開快捷欄、先選 Q／C／F 再選技能、對假人施放。放進去會留著。第一課教火匕首。

畫面是 1280×720。用電腦瀏覽器玩最順。

## 安裝與執行

平常只要開試玩網址，不用安裝。

若要在自己的電腦看同一份檔案：

```bash
git clone https://github.com/Donaldcpk/nwcs-matsa2.git
cd nwcs-matsa2
python3 -m http.server 8080
```

然後打開 `http://localhost:8080/`。不要直接雙擊 `index.html`，遊戲會載入失敗。

## 使用說明

- 遊戲標題是 MATH ARPG。
- 起始位置在 `data/System.json`：`startMapId` 是 1，`startX` 是 16，`startY` 是 22。
- `js/plugins.js` 維持 RPG Maker MZ 官方格式：註解、`var $plugins =`、一行一個外掛、結尾 `];`、換行是 LF。
- 發布前已檢查設定，沒有 API 金鑰或密碼。

## 架構總覽

瀏覽器從根目錄的 `index.html` 啟動，再載入 `js/`、`data/`、`img/`、`audio/`、`fonts/`、`effects/`。`css/` 和 `icon/` 負責畫面和圖示。

## 沒有放上來的東西

- `img/pictures/AIQ`：來源 git 裡沒有這包題圖。
- `img/pictures/初中題庫`：本地題圖庫，沒有放上公開站。沒有題圖時會改出文字題。

這四張系統圖仍在，血條和暴擊圖才載得到：

- `img/system/Enemy_HP_Window.png`
- `img/system/Critical.png`
- `img/system/Hendrix_HUD_Designer/on_screen_slot.png`
- `img/system/Hendrix_HUD_Designer/on_screen_slot_cursor.png`

`開啟說明.txt` 是給編輯器用的舊備忘。公開試玩以這份 README 為準。

## 測試方法

打開試玩網址，選新遊戲。確認人站在試煉坡，可以走路。走到水晶按 `E`，應出現文字題。

有 Node.js 時，也可以在倉庫裡執行：

```bash
node tools/check_campaign.js
```

## 版本與變更

公開內容對應提交 `dce24b8`。變更紀錄見 [CHANGELOG.md](CHANGELOG.md)。版本號用 [Semantic Versioning](https://semver.org/lang/zh-TW/)。

## 授權與維護者

維護者： [Donaldcpk](https://github.com/Donaldcpk)。

這是試玩發布。倉庫沒有另附開源授權條款。

有問題請到 [Issues](https://github.com/Donaldcpk/nwcs-matsa2/issues) 回報，寫清楚哪一張圖、按了什麼鍵、畫面上出現什麼。
