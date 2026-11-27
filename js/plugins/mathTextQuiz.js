/*:
 * @target MZ
 * @plugindesc 沒有 AIQ 題圖時使用的文字數學題（中一，由易到難）。
 * @author MATH ARPG
 *
 * @help
 * 題庫鍵是課題代碼（1A01、1A02、1A03、1A05、1A04）。
 * MZQuizzer 在 img/pictures 找不到題圖時會改出這裡的題。
 * answer 是 choices 的索引，從 0 起算。expect 是正確選項的文字，給檢查腳本核對。
 */
var MZQ_TEXT_BANK = {
    "1A01": [
        { q: "12 + 8 × 2 = ?", choices: ["40", "28", "32", "22"], answer: 1, solve: "12+8*2", expect: "28" },
        { q: "100 − 36 = ?", choices: ["74", "64", "66", "76"], answer: 1, solve: "100-36", expect: "64" },
        { q: "7 × 8 = ?", choices: ["54", "56", "64", "48"], answer: 1, solve: "7*8", expect: "56" },
        { q: "48 ÷ 6 = ?", choices: ["6", "7", "8", "9"], answer: 2, solve: "48/6", expect: "8" },
        { q: "2 + 3 × 4 − 5 = ?", choices: ["9", "15", "5", "19"], answer: 0, solve: "2+3*4-5", expect: "9" },
        { q: "18 的一半是？", choices: ["6", "8", "9", "12"], answer: 2, solve: "18/2", expect: "9" },
        { q: "5 的平方是？", choices: ["10", "20", "25", "15"], answer: 2, solve: "5*5", expect: "25" },
        { q: "3/4 + 1/4 = ?", choices: ["1", "1/2", "4/8", "2"], answer: 0, solve: "1", expect: "1" }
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
    ]
};

if (typeof window !== "undefined") {
    window.MZQ_TEXT_BANK = MZQ_TEXT_BANK;
}
