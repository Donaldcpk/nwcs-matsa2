/*:
 * @target MZ
 * @plugindesc 沒有 AIQ 題圖時使用的文字數學題。中一開場跟工作紙甲部。
 * @author MATH ARPG
 *
 * @help
 * 題庫鍵是課題代碼（1A01、1A02、1A03、1A05、1A04）。
 * 沒選年級時，試煉坡和學堂練習都用 1A01。
 * 這 16 題是「同類項與解方程」工作紙甲部第 1 至 16 題，依工作紙次序。
 * 第 1 題是 3a + 2a。第 1 至 8 題是同類項，第 9 至 16 題是解方程。
 * 填充和短答仍留在工作紙。這裡只出四個選項。
 * MZQuizzer 在 img/pictures 找不到題圖時會改出這裡的題。
 * answer 是 choices 的索引，從 0 起算。expect 是正確選項的文字，給檢查腳本核對。
 */
var MZQ_TEXT_BANK = {
    "1A01": [
        { q: "3a + 2a = ?", choices: ["5a²", "5a", "6a", "a^5"], answer: 1, work: "同類項相加只加係數，字母不變，不會變成 a²", expect: "5a" },
        { q: "4 · 2a = ?", choices: ["6a", "8a", "8", "4a²"], answer: 1, work: "4 乘 2a，係數 4×2=8，字母仍是 a", expect: "8a" },
        { q: "5x − 2x + x = ?", choices: ["8x", "4x", "3x", "2x"], answer: 1, work: "x 是 1x，5−2+1=4", expect: "4x" },
        { q: "7a − 3a + 2a = ?", choices: ["12a", "6a", "4a", "2a"], answer: 1, work: "7−3+2=6", expect: "6a" },
        { q: "(2x + 1) + (x − 4) = ?", choices: ["3x + 5", "3x − 5", "3x − 3", "2x − 3"], answer: 2, work: "2x+x=3x，1−4=−3", expect: "3x − 3" },
        { q: "2(3a − 1) + 4a = ?", choices: ["10a − 1", "10a − 2", "9a − 2", "6a − 2"], answer: 1, work: "2 要乘括號裡每一項，得到 6a−2，再加 4a", expect: "10a − 2" },
        { q: "3x + 2y − x + 5y = ?", choices: ["4x + 7y", "2x + 3y", "2x + 7y", "2x + 7"], answer: 2, work: "x：3−1=2；y：2+5=7", expect: "2x + 7y" },
        { q: "6b − 2 · 4b = ?", choices: ["2b", "−2b", "8b", "−8b"], answer: 1, work: "先算 2×4b=8b，6b−8b=−2b", expect: "−2b" },
        { q: "解 2x = 10，x = ?", choices: ["2", "5", "8", "20"], answer: 1, solve: "10/2", work: "兩邊除以 2", expect: "5" },
        { q: "解 x + 7 = 3，x = ?", choices: ["10", "4", "−4", "−10"], answer: 2, solve: "3-7", work: "兩邊減 7", expect: "−4" },
        { q: "解 3x − 2 = 7，x = ?", choices: ["3", "5", "9", "1"], answer: 0, solve: "(7+2)/3", work: "兩邊加 2，再除以 3", expect: "3" },
        { q: "解 2(x − 1) = 8，x = ?", choices: ["5", "9/2", "4", "3"], answer: 0, solve: "8/2+1", work: "括號內兩項都乘 2，得到 2x−2=8", expect: "5" },
        { q: "解 4x − x = 9，x = ?", choices: ["9", "3", "4", "9/4"], answer: 1, solve: "9/3", work: "4x−x=3x，x=9÷3", expect: "3" },
        { q: "解 5x + 5 = 0，x = ?", choices: ["0", "1", "−1", "5"], answer: 2, solve: "-5/5", work: "5x=−5，x=−1", expect: "−1" },
        { q: "解 x/2 = 6，x = ?", choices: ["3", "8", "12", "6"], answer: 2, solve: "6*2", work: "兩邊乘 2", expect: "12" },
        { q: "解 3(x + 2) = 2x + 9，x = ?", choices: ["7", "15", "3", "1"], answer: 2, solve: "(9-6)/(3-2)", work: "展開得 3x+6=2x+9，x=3", expect: "3" }
    ],
    "1A02": [
        { q: "(−3) + (−5) = ?", choices: ["−8", "8", "−2", "2"], answer: 0, solve: "-3+(-5)", expect: "-8" },
        { q: "7 + (−4) = ?", choices: ["−3", "3", "11", "−11"], answer: 1, solve: "7+(-4)", expect: "3" },
        { q: "(−6) − (−2) = ?", choices: ["−8", "−4", "4", "−3"], answer: 1, solve: "-6-(-2)", expect: "-4" },
        { q: "(−4) × (−3) = ?", choices: ["−12", "12", "−7", "7"], answer: 1, solve: "-4*-3", expect: "12" },
        { q: "(−12) ÷ 3 = ?", choices: ["4", "−4", "9", "−9"], answer: 1, solve: "-12/3", expect: "-4" },
        { q: "|−9| = ?", choices: ["−9", "0", "9", "81"], answer: 2, solve: "9", expect: "9" },
        { q: "(−2) + 5 + (−1) = ?", choices: ["2", "−2", "4", "8"], answer: 0, solve: "-2+5+(-1)", expect: "2" },
        { q: "0 − (−8) = ?", choices: ["−8", "0", "8", "1"], answer: 2, solve: "0-(-8)", expect: "8" }
    ],
    "1A03": [
        { q: "若 x = 3，2x + 1 = ?", choices: ["5", "6", "7", "8"], answer: 2, solve: "2*3+1", expect: "7" },
        { q: "3a + 2a = ?", choices: ["5a", "6a", "5a²", "a^5"], answer: 0, expect: "5a" },
        { q: "若 y = 4，y² − 6 = ?", choices: ["2", "10", "16", "22"], answer: 1, solve: "4*4-6", expect: "10" },
        { q: "2(x + 3) 展開是？", choices: ["2x + 3", "2x + 6", "x + 6", "2x + 5"], answer: 1, expect: "2x + 6" },
        { q: "若 a = −2，3a + 4 = ?", choices: ["10", "−2", "−10", "2"], answer: 1, solve: "3*(-2)+4", expect: "-2" },
        { q: "5x − 2x + x = ?", choices: ["4x", "8x", "3x", "2x"], answer: 0, expect: "4x" },
        { q: "若 n + 5 = 12，n = ?", choices: ["5", "6", "7", "17"], answer: 2, solve: "12-5", expect: "7" },
        { q: "4 × 2a = ?", choices: ["6a", "8a", "8", "24a"], answer: 1, expect: "8a" }
    ],
    "1A05": [
        { q: "80 的 50% 是？", choices: ["20", "30", "40", "50"], answer: 2, solve: "80*50/100", expect: "40" },
        { q: "0.25 寫成百分數是？", choices: ["2.5%", "25%", "250%", "0.25%"], answer: 1, expect: "25%" },
        { q: "200 元打八折，售價是？", choices: ["160元", "180元", "120元", "80元"], answer: 0, solve: "200*80/100", expect: "160元" },
        { q: "20 是 80 的百分之幾？", choices: ["20%", "25%", "40%", "4%"], answer: 1, solve: "20/80*100", expect: "25%" },
        { q: "50 增加 10% 之後是？", choices: ["55", "60", "45", "15"], answer: 0, solve: "50*110/100", expect: "55" },
        { q: "3/4 寫成百分數是？", choices: ["34%", "43%", "75%", "0.75%"], answer: 2, expect: "75%" },
        { q: "100 元減 15%，剩下多少？", choices: ["85元", "15元", "115元", "75元"], answer: 0, solve: "100*85/100", expect: "85元" },
        { q: "1/5 寫成百分數是？", choices: ["5%", "15%", "20%", "25%"], answer: 2, expect: "20%" }
    ],
    "1A04": [
        { q: "解 2x = 10，x = ?", choices: ["2", "5", "8", "12"], answer: 1, solve: "10/2", expect: "5" },
        { q: "解 x + 7 = 3，x = ?", choices: ["10", "4", "−4", "−10"], answer: 2, solve: "3-7", expect: "-4" },
        { q: "解 3x − 2 = 7，x = ?", choices: ["3", "5", "2", "9"], answer: 0, solve: "(7+2)/3", expect: "3" },
        { q: "若 2(x − 1) = 8，x = ?", choices: ["3", "4", "5", "6"], answer: 2, solve: "8/2+1", expect: "5" },
        { q: "解 x ÷ 2 = 6，x = ?", choices: ["3", "8", "12", "4"], answer: 2, solve: "6*2", expect: "12" },
        { q: "若 y = 2x 且 x = 5，y = ?", choices: ["7", "10", "3", "25"], answer: 1, solve: "2*5", expect: "10" },
        { q: "解 5x + 5 = 0，x = ?", choices: ["0", "1", "−1", "5"], answer: 2, solve: "-5/5", expect: "-1" },
        { q: "解 4x − x = 9，x = ?", choices: ["3", "9", "4", "2"], answer: 0, solve: "9/3", expect: "3" }
    ],
    "2A01": [
        { q: "把 3.47 四捨五入到十分位。", choices: ["3.4", "3.5", "3.47", "4"], answer: 1, work: "百分位 7，向十分位進 1", expect: "3.5" },
        { q: "把 6.04 四捨五入到個位。", choices: ["6", "7", "6.0", "10"], answer: 0, work: "十分位是 0，不進位", expect: "6" },
        { q: "2.5 厘米大約是多少毫米？", choices: ["25", "250", "2.5", "0.25"], answer: 0, work: "1 厘米 = 10 毫米，2.5×10", expect: "25" },
        { q: "哪一個數最接近 100？", choices: ["89", "109", "120", "80"], answer: 1, work: "|109−100|=9，其餘都更大", expect: "109" }
    ],
    "2A02": [
        { q: "(2x + 1) + (x − 4) 的 x 係數是？", choices: ["2", "3", "−3", "1"], answer: 1, work: "2x + x = 3x", expect: "3" },
        { q: "3a × 2a = ?", choices: ["5a", "6a", "6a²", "5a²"], answer: 2, work: "3×2=6，a×a=a²", expect: "6a²" },
        { q: "5y − 2y + y = ?", choices: ["4y", "8y", "3y", "2y"], answer: 0, work: "5−2+1=4", expect: "4y" },
        { q: "(x + 3) − (x − 1) = ?", choices: ["2", "4", "−4", "2x"], answer: 1, work: "x+3−x+1=4", expect: "4" }
    ],
    "2A03": [
        { q: "3(x − 1) 展開是？", choices: ["3x − 1", "3x − 3", "x − 3", "3x + 3"], answer: 1, work: "3×x 和 3×(−1)", expect: "3x − 3" },
        { q: "若 2(x + 1) = 2x + 2，這是？", choices: ["方程", "恆等式", "不等式", "因式"], answer: 1, work: "左右兩邊永遠相等", expect: "恆等式" },
        { q: "(a + 2)² 的展開有哪一項？", choices: ["2a", "4a", "a²", "4"], answer: 2, work: "(a+2)² = a²+4a+4", expect: "a²" },
        { q: "2(x + 4) − 2x = ?", choices: ["8", "4", "2x", "0"], answer: 0, work: "2x+8−2x=8", expect: "8" }
    ],
    "2A04": [
        { q: "長方形面積 A = 長 × 闊。長 5、闊 4，A = ?", choices: ["9", "20", "18", "1"], answer: 1, work: "5×4=20", expect: "20" },
        { q: "若 C = 2πr，r = 3，用 π = 3，C = ?", choices: ["6", "9", "18", "12"], answer: 2, work: "2×3×3=18", expect: "18" },
        { q: "速度 = 距離 ÷ 時間。距離 20、時間 4，速度 = ?", choices: ["5", "16", "24", "80"], answer: 0, work: "20÷4=5", expect: "5" },
        { q: "若 y = 3x − 1，x = 2，y = ?", choices: ["5", "4", "7", "3"], answer: 0, work: "3×2−1=5", expect: "5" }
    ],
    "2A05": [
        { q: "x + y = 5，x − y = 1。x = ?", choices: ["2", "3", "4", "1"], answer: 1, work: "兩式相加，2x=6", expect: "3" },
        { q: "x + y = 5，x − y = 1。y = ?", choices: ["1", "2", "3", "4"], answer: 1, work: "x=3，所以 y=2", expect: "2" },
        { q: "2x + y = 7，y = 1。x = ?", choices: ["3", "4", "2", "6"], answer: 0, work: "2x+1=7，2x=6", expect: "3" },
        { q: "x = 4，y = x − 1。x + y = ?", choices: ["7", "8", "3", "5"], answer: 0, work: "y=3，4+3=7", expect: "7" }
    ],
    "3A01": [
        { q: "x² − 9 可以寫成？", choices: ["(x−9)(x+1)", "(x−3)(x+3)", "(x−9)²", "x(x−9)"], answer: 1, work: "平方差 a²−b²", expect: "(x−3)(x+3)" },
        { q: "x² + 5x + 6 = ?", choices: ["(x+2)(x+3)", "(x+1)(x+6)", "(x−2)(x−3)", "(x+5)(x+1)"], answer: 0, work: "2+3=5，2×3=6", expect: "(x+2)(x+3)" },
        { q: "2x² − 2x 的公因式是？", choices: ["2", "x", "2x", "x²"], answer: 2, work: "兩項都有 2x", expect: "2x" },
        { q: "(x − 4)(x + 4) = ?", choices: ["x² − 16", "x² + 16", "x² − 8", "x² − 4"], answer: 0, work: "平方差", expect: "x² − 16" }
    ],
    "3A02": [
        { q: "2³ × 2² = ?", choices: ["2⁵", "2⁶", "4⁵", "2¹"], answer: 0, work: "同底相乘，指數相加", expect: "2⁵" },
        { q: "2³ × 2² 的值是？", choices: ["16", "32", "64", "12"], answer: 1, work: "2⁵=32", expect: "32" },
        { q: "a⁵ ÷ a² = ?", choices: ["a³", "a⁷", "a¹⁰", "a²"], answer: 0, work: "同底相除，指數相減", expect: "a³" },
        { q: "(3²)² = ?", choices: ["3⁴", "3²", "6²", "9²"], answer: 0, work: "指數相乘 2×2=4", expect: "3⁴" }
    ],
    "3A03": [
        { q: "200 的 10% 是？", choices: ["10", "20", "2", "100"], answer: 1, work: "200×0.1=20", expect: "20" },
        { q: "50 增加 20% 之後是？", choices: ["60", "70", "10", "52"], answer: 0, work: "50×1.2=60", expect: "60" },
        { q: "80 減少 25% 之後是？", choices: ["55", "60", "20", "75"], answer: 1, work: "80×0.75=60", expect: "60" },
        { q: "3/5 寫成百分數是？", choices: ["35%", "53%", "60%", "15%"], answer: 2, work: "3÷5=0.6", expect: "60%" }
    ],
    "3A04": [
        { q: "x + 1 > 4，x 的範圍是？", choices: ["x > 3", "x > 5", "x < 3", "x > 4"], answer: 0, work: "兩邊減 1", expect: "x > 3" },
        { q: "2x ≤ 8，x 的範圍是？", choices: ["x ≤ 4", "x ≤ 6", "x ≥ 4", "x ≤ 16"], answer: 0, work: "兩邊除以 2", expect: "x ≤ 4" },
        { q: "哪一個數符合 x > 2？", choices: ["2", "1", "0", "3"], answer: 3, work: "3 比 2 大", expect: "3" },
        { q: "−x < 2 等同？", choices: ["x > −2", "x < −2", "x > 2", "x < 2"], answer: 0, work: "乘負數要改向", expect: "x > −2" }
    ],
    "3A05": [
        { q: "公平硬幣出正面的概率是？", choices: ["1/3", "1/2", "1", "0"], answer: 1, work: "兩面機會相同", expect: "1/2" },
        { q: "公平骰子出 6 的概率是？", choices: ["1/6", "1/2", "6/1", "1/5"], answer: 0, work: "六面各一面", expect: "1/6" },
        { q: "袋中 3 紅 1 藍，抽到紅的概率是？", choices: ["1/3", "1/4", "3/4", "3/1"], answer: 2, work: "3/(3+1)", expect: "3/4" },
        { q: "必然事件的概率是？", choices: ["0", "1/2", "1", "2"], answer: 2, work: "一定發生就是 1", expect: "1" }
    ],
    "4A01": [
        { q: "i² = ?", choices: ["1", "−1", "i", "0"], answer: 1, work: "i 的定義", expect: "−1" },
        { q: "(2 + i) + (1 − i) = ?", choices: ["3", "3 + 2i", "1", "3i"], answer: 0, work: "實部 2+1，虛部抵消", expect: "3" },
        { q: "3i + 2i = ?", choices: ["5i", "6i", "5", "i⁵"], answer: 0, work: "係數相加", expect: "5i" },
        { q: "哪一個是實數？", choices: ["2i", "i", "4", "1+i"], answer: 2, work: "沒有 i 的數", expect: "4" }
    ],
    "4A02": [
        { q: "過原點、斜率 2 的直線是？", choices: ["y = 2x", "y = x + 2", "y = 2", "x = 2"], answer: 0, work: "y = mx，m=2", expect: "y = 2x" },
        { q: "水平線 y = 3 的斜率是？", choices: ["3", "0", "1", "沒有"], answer: 1, work: "水平線斜率是 0", expect: "0" },
        { q: "點 (1, 2) 在哪條線上？", choices: ["y = 2x", "y = x", "y = x + 2", "y = 1"], answer: 0, work: "2=2×1", expect: "y = 2x" },
        { q: "直線 y = −x + 1 的 y 截距是？", choices: ["−1", "1", "0", "x"], answer: 1, work: "x=0 時 y=1", expect: "1" }
    ],
    "4A03": [
        { q: "x² − 5x + 6 = 0 的一個根是？", choices: ["1", "2", "4", "6"], answer: 1, work: "(x−2)(x−3)=0", expect: "2" },
        { q: "x² = 9，x 可以是？", choices: ["3", "9", "81", "0"], answer: 0, work: "3²=9，也有 −3", expect: "3" },
        { q: "方程 x² + 1 = 0 在實數中有幾個根？", choices: ["0", "1", "2", "4"], answer: 0, work: "x²=−1 不是實數", expect: "0" },
        { q: "(x − 1)² = 0 的根是？", choices: ["0", "1", "−1", "2"], answer: 1, work: "重根 x=1", expect: "1" }
    ],
    "4A04": [
        { q: "f(x) = 2x，f(3) = ?", choices: ["5", "6", "8", "9"], answer: 1, work: "2×3=6", expect: "6" },
        { q: "g(x) = x + 4，g(0) = ?", choices: ["0", "4", "1", "x"], answer: 1, work: "代入 0", expect: "4" },
        { q: "若 f(1) = 5，哪一個可能是 f？", choices: ["f(x)=5x", "f(x)=x", "f(x)=1", "f(x)=x+1"], answer: 0, work: "5×1=5", expect: "f(x)=5x" },
        { q: "函數 f(x)=x²，f(−2) = ?", choices: ["−4", "2", "4", "−2"], answer: 2, work: "(−2)²=4", expect: "4" }
    ],
    "4A05": [
        { q: "正比例 y = kx 的圖像一定經過？", choices: ["原點", "(1,0)", "(0,1)", "(1,1)"], answer: 0, work: "x=0 時 y=0", expect: "原點" },
        { q: "y = 2x + 1 在 y 軸的交點是？", choices: ["(0,1)", "(1,0)", "(2,1)", "(0,2)"], answer: 0, work: "x=0，y=1", expect: "(0,1)" },
        { q: "直線 y = −2 是哪一種？", choices: ["水平", "垂直", "過原點斜向上", "拋物線"], answer: 0, work: "y 不變", expect: "水平" },
        { q: "x = 4 的圖像是？", choices: ["垂直線", "水平線", "拋物線", "原點"], answer: 0, work: "x 不變", expect: "垂直線" }
    ],
    "5A01": [
        { q: "sin 30° = ?", choices: ["1/2", "√3/2", "1", "0"], answer: 0, work: "特殊角", expect: "1/2" },
        { q: "cos 60° = ?", choices: ["1/2", "√3/2", "0", "1"], answer: 0, work: "和 sin 30° 相同", expect: "1/2" },
        { q: "tan 45° = ?", choices: ["0", "1", "√3", "1/2"], answer: 1, work: "對邊等於鄰邊", expect: "1" },
        { q: "sin 90° = ?", choices: ["0", "1/2", "1", "√2/2"], answer: 2, work: "特殊角", expect: "1" }
    ],
    "5A02": [
        { q: "2x < 6，x 的範圍是？", choices: ["x < 3", "x < 4", "x > 3", "x < 12"], answer: 0, work: "兩邊除以 2", expect: "x < 3" },
        { q: "x + 2 ≥ 5，x 的範圍是？", choices: ["x ≥ 3", "x ≥ 7", "x ≤ 3", "x ≥ 2"], answer: 0, work: "兩邊減 2", expect: "x ≥ 3" },
        { q: "哪一個數同時符合 x > 1 和 x < 4？", choices: ["1", "4", "3", "5"], answer: 2, work: "3 在中間", expect: "3" },
        { q: "−2x > 4，x 的範圍是？", choices: ["x < −2", "x > −2", "x > 2", "x < 2"], answer: 0, work: "除以負數要改向", expect: "x < −2" }
    ],
    "5A04": [
        { q: "y 與 x 成正比。x=2 時 y=6。x=4 時 y = ?", choices: ["8", "12", "10", "3"], answer: 1, work: "y=3x", expect: "12" },
        { q: "y 與 x 成反比。x=2 時 y=6。x=3 時 y = ?", choices: ["4", "9", "12", "1"], answer: 0, work: "xy=12", expect: "4" },
        { q: "若 y = kx 且 k = 5，x = 2，y = ?", choices: ["7", "10", "3", "25"], answer: 1, work: "5×2", expect: "10" },
        { q: "正方形面積和邊長成哪一種關係？", choices: ["正比於邊長的平方", "反比", "一定相等", "無關"], answer: 0, work: "面積 = 邊長²", expect: "正比於邊長的平方" }
    ],
    "5A05": [
        { q: "3 個人排隊，有幾種排法？", choices: ["3", "6", "9", "1"], answer: 1, work: "3×2×1=6", expect: "6" },
        { q: "從 4 本書選 1 本，有幾種選法？", choices: ["4", "8", "16", "1"], answer: 0, work: "每本都可以選", expect: "4" },
        { q: "2 個不同字母排成一列，有幾種？", choices: ["1", "2", "4", "8"], answer: 1, work: "AB 和 BA", expect: "2" },
        { q: "5! ÷ 4! = ?", choices: ["5", "4", "20", "1"], answer: 0, work: "5×4! / 4! = 5", expect: "5" }
    ],
    "5A06": [
        { q: "公平骰子出偶數的概率是？", choices: ["1/6", "1/3", "1/2", "2/3"], answer: 2, work: "2、4、6 共三面", expect: "1/2" },
        { q: "兩枚公平硬幣都是正面的概率是？", choices: ["1/2", "1/4", "1/3", "1"], answer: 1, work: "1/2 × 1/2", expect: "1/4" },
        { q: "不可能事件的概率是？", choices: ["0", "1", "1/2", "−1"], answer: 0, work: "不會發生", expect: "0" },
        { q: "P(A) = 0.3，P(不是 A) = ?", choices: ["0.3", "0.7", "1.3", "3"], answer: 1, work: "1−0.3", expect: "0.7" }
    ],
    "601": [
        { q: "數列 2, 5, 8 的公差是？", choices: ["2", "3", "5", "8"], answer: 1, work: "5−2=3", expect: "3" },
        { q: "等差數列首項 4、公差 2，第 3 項是？", choices: ["6", "8", "10", "4"], answer: 1, work: "4+2+2=8", expect: "8" },
        { q: "3, 6, 12 是等差數列嗎？", choices: ["是", "不是", "公差是 3", "公差是 6"], answer: 1, work: "差是 3 和 6，不相同", expect: "不是" },
        { q: "首項 10、公差 −1，第 2 項是？", choices: ["9", "11", "−1", "8"], answer: 0, work: "10+(−1)", expect: "9" }
    ],
    "602": [
        { q: "1 + 2 + … + 10 = ?", choices: ["45", "55", "100", "10"], answer: 1, work: "10×11/2=55", expect: "55" },
        { q: "首項 2、末項 8、共 4 項的等差和是？", choices: ["20", "16", "32", "10"], answer: 0, work: "(2+8)×4/2=20", expect: "20" },
        { q: "等比數列 2, 6, 18 的公比是？", choices: ["2", "3", "4", "6"], answer: 1, work: "6÷2=3", expect: "3" },
        { q: "2 + 2 + 2 共 3 個 2，和是？", choices: ["6", "8", "4", "23"], answer: 0, work: "2×3=6", expect: "6" }
    ],
    "603": [
        { q: "x ≥ 0 且 y ≥ 0 的區域在？", choices: ["第一象限含軸", "第三象限", "只有原點", "y 軸左側"], answer: 0, work: "兩個座標都不小於 0", expect: "第一象限含軸" },
        { q: "x + y ≤ 4 且 x, y ≥ 0，哪一點在區域內？", choices: ["(1,1)", "(3,3)", "(5,0)", "(−1,0)"], answer: 0, work: "1+1=2≤4", expect: "(1,1)" },
        { q: "x ≤ 2 的邊界是？", choices: ["直線 x=2", "直線 y=2", "拋物線", "原點"], answer: 0, work: "垂直線", expect: "直線 x=2" },
        { q: "要求最大值時，通常看區域的？", choices: ["頂點", "原點一定最大", "隨便一點", "邊界以外"], answer: 0, work: "線性目標在頂點取得", expect: "頂點" }
    ],
    "604": [
        { q: "1, 2, 9 的平均數是？", choices: ["3", "4", "9", "2"], answer: 1, work: "(1+2+9)/3=4", expect: "4" },
        { q: "1, 2, 9 的中位數是？", choices: ["1", "2", "4", "9"], answer: 1, work: "排好後中間一個", expect: "2" },
        { q: "哪一個數最容易把平均數拉高？", choices: ["極端大的數", "中位數", "眾數", "最小的數"], answer: 0, work: "平均數受極端值影響", expect: "極端大的數" },
        { q: "四個數的平均是 5，總和是？", choices: ["5", "9", "20", "4"], answer: 2, work: "5×4=20", expect: "20" }
    ]
};

if (typeof window !== "undefined") {
    window.MZQ_TEXT_BANK = MZQ_TEXT_BANK;
}
