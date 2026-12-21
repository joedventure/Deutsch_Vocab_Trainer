# WortSchatz 德文單字庫

離線優先（Offline-First PWA）的繁體中文德文單字學習應用。無需註冊帳號、後端伺服器或 API 金鑰，適合任何人免費使用、管理個人字庫，並可上傳至 **GitHub** 做版本控管，未來也能透過 **Capacitor** 直接打包成 **iOS 與 Android App**。

## 主要功能

- **多字庫管理**：可自由建立、編輯、複製、刪除多個字庫，並附有預設字庫可立即體驗。
- **單字卡模式**：完整顯示詞性、中文解釋、名詞四格單複數變格表（`Nominativ → Genitiv → Dativ → Akkusativ`）、動詞五項變化表與例句；支援「遮蔽釋義」主動回憶、洗牌、常速／慢速德文語音朗讀與鍵盤快捷鍵（`←` / `→` 換卡、`S` 朗讀、`B` 加入複習、`Space` 顯示答案）。
- **同字異義 Twin Link**：如 `umfahren`（可分離／不可分離）或 `der See`／`die See` 等同形異義或不同詞性用法，可拆為獨立條目保存各自的變格／變位、例句與複習標記，並於單字卡與字表中顯示 Twin Link 一鍵跳轉對照。
- **可捲動字表瀏覽**：支援關鍵字搜尋、詞性篩選、加強複習篩選、「遮蔽中文」快速背誦，點擊任一列即可展開完整文法表與例句。
- **互動測驗模式**：支援「德文選中文」、「中文選德文」與「名詞冠詞特訓（`der / die / das`）」，題幹與選項會自動標示同字異義用法提示，測驗結束可一鍵將錯題加入加強複習並重測錯題。
- **手動編輯與 AI 友善匯入**：內建動態表單編輯器、支援 Excel 友善 UTF-8 BOM 的 CSV 與 JSON 匯入匯出，並內建**「AI 產生格式提示詞」**一鍵複製功能（貼上 AI 回覆時會自動清除 Markdown 程式碼圍欄並提供匯入前預覽）。
- **淺色／深色滑動切換條**：頂部滑動開關即時切換雙主題並自動記憶偏好。
- **離線優先 PWA**：支援桌面與手機「安裝 / 加入主畫面」，離線時仍可背單字。

---

## 本機開發

```bash
npm install
npm run dev
```

建置正式版：

```bash
npm run build
npm run preview
```

---

## 上傳 GitHub 與部署網頁版

1. 在 GitHub 建立一個新的 repository（例如 `wortschatz-vocab`）。
2. 將專案推送至 GitHub：

```bash
git init
git add .
git commit -m "Initial commit: WortSchatz German vocab PWA"
git branch -M main
git remote add origin https://github.com/<你的帳號>/<你的repo名稱>.git
git push -u origin main
```

3. 免費部署公開網頁版（擇一即可）：
   - **Vercel / Netlify / Cloudflare Pages**：直接連結 GitHub repo，建置指令填入 `npm run build`，輸出目錄填入 `dist`。
   - **GitHub Pages**：在 `vite.config.ts` 加上 `base: '/<你的repo名稱>/'` 後，透過 GitHub Actions 部署 `dist/`。

---

## 打包成 iOS / Android 原生 App（Capacitor）

本專案採用純前端架構，未來準備上架 Google Play 與 App Store 時，**不需要重寫程式碼**，只需用 Capacitor 包裝即可：

```bash
# 1. 安裝 Capacitor
npm install @capacitor/core
npm install -D @capacitor/cli

# 2. 初始化（App ID 請改為你的網域倒寫）
npx cap init "WortSchatz" "com.example.wortschatz" --web-dir dist

# 3. 建置網頁版
npm run build

# 4. 加入 Android 與 iOS 平台
npm install @capacitor/android @capacitor/ios
npx cap add android
npx cap add ios

# 5. 同步更新至原生專案並開啟編輯器
npx cap sync
npx cap open android   # 使用 Android Studio 建置／上架
npx cap open ios       # 使用 Xcode 建置／上架（需 macOS）
```

> 提示：之後每次修改網頁功能後，只需執行 `npm run build && npx cap sync`，就能把最新內容同步到 Android 與 iOS App。若需要更穩定的跨裝置離線德文發音，可再額外安裝 `@capacitor-community/text-to-speech`。

---

## 使用 AI 產出可匯入的單字表

打開 App 的 **「匯入 / AI 產表範本」 → 「AI 產生格式提示詞」**：
1. 輸入你想學的主題（例如：餐廳點餐、租屋合約）或貼上自己的零散單字清單。
2. 選擇 **JSON（完整格式）** 或 **CSV（表格格式）**，勾選是否包含變格／變位與例句。
3. 點擊 **「複製提示詞」**，貼到任何你常用的 AI 工具（ChatGPT、Gemini、Claude）。
4. 將產出的內容貼回 **「匯入單字」** 頁籤，檢查預覽結果後即可匯入至現有字庫或建立為新字庫。

### 標準 JSON 結構範例

```json
[
  {
    "word": "der Tisch",
    "pos": "noun",
    "meaning": "桌子",
    "declension": {
      "nom_sg": "der Tisch",
      "nom_pl": "die Tische",
      "gen_sg": "des Tisches",
      "gen_pl": "der Tische",
      "dat_sg": "dem Tisch",
      "dat_pl": "den Tischen",
      "akk_sg": "den Tisch",
      "akk_pl": "die Tische"
    },
    "examples": [
      { "de": "Das Buch liegt auf dem Tisch.", "zh": "書放在桌子上。" }
    ]
  },
  {
    "word": "umfahren",
    "pos": "verb",
    "meaning": "撞倒、輾過",
    "variantLabel": "可分離",
    "stress": "ÚM·fahren",
    "groupKey": "umfahren",
    "conjugation": {
      "infinitiv": "umfahren",
      "du_praesens": "fährst um",
      "ich_praeteritum": "fuhr um",
      "partizip_ii": "umgefahren",
      "hilfsverb": "haben"
    },
    "examples": [
      { "de": "Er hat ein Verkehrsschild umgefahren.", "zh": "他開車撞倒了一塊交通標誌。" }
    ]
  }
]
```
