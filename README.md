# 🗺️ 台灣迷因地圖 Taiwan Meme Map

> **全台實體迷因聖地巡禮與數位百科**  
> 收錄全台灣各大社群經典迷因的現實實體發生地、歷史淵源、名言金句、朝聖指引與 Google Maps 精準導航。

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![React 19](https://img.shields.io/badge/React-19.0-61dafb.svg?logo=react)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6.1-646CFF.svg?logo=vite)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-38B2AC.svg?logo=tailwind-css)](https://tailwindcss.com/)
[![Leaflet](https://img.shields.io/badge/Leaflet-1.9-199900.svg?logo=leaflet)](https://leafletjs.com/)
[![Playwright Tests](https://img.shields.io/badge/Playwright-Tested-2EAD33.svg?logo=playwright)](https://playwright.dev/)
[![GitHub Pages Deployment](https://github.com/c910335/meme-map/actions/workflows/deploy.yml/badge.svg)](https://github.com/c910335/meme-map/actions/workflows/deploy.yml)

🌐 **線上成果展示**：[https://tatsujin.moe/meme-map/](https://tatsujin.moe/meme-map/)

---

## ✨ 核心特色 (Features)

* 📍 **全台實證迷因地標**：嚴選涵蓋政壇名場面、社會爆紅短影音、街頭傳奇、校園事件與次文化發源地。
* 🧭 **Google Maps 雙模組整合**：
  * **開啟地標**：結合專屬消歧義檢索詞（`gmapQuery`），一鍵直達 Google 地圖官方 POI 或特定門牌號碼，避免多點搜尋困擾。
  * **導航路線**：自動帶入起點與目的地座標，無縫呼叫行動裝置 Google Maps 規劃行車或大眾運輸路徑。
* 🎲 **隨機傳送門**：點擊一鍵隨機漫遊全台，發掘意想不到的台灣荒謬與歡樂瞬間。
* 🌓 **三種地圖底圖自由切換**：
  * **深色霓虹 (Dark Mode)**：OpenStreetMap 繁中開放圖資搭配自訂高對比暗色濾鏡。
  * **標準街圖 (Light Mode)**：OpenStreetMap 繁中開放圖資，清楚顯示街廓道路與建物輪廓。
  * **衛星空拍 (Satellite Mode)**：Esri ArcGIS World Imagery 高解析度空照圖，身歷其境俯瞰現場。
* 🔍 **多維度分類與即時搜尋**：支援按分類、區域、年份新舊、熱門程度與 GPS 距離排序，內建「台／臺」異體字正規化與可點擊標籤搜尋。
* 🧩 **智慧地標叢集與原生無障礙體驗**：採用 Leaflet MarkerCluster 解決都會區地標重疊，並以原生 HTML `<dialog>` 打造完整鍵盤操作與 `Esc` 關閉體驗。
* 📖 **迷因百科全書 Modal**：完整呈現事件概要、前因後果、經典台詞金句、文化影響、朝聖安全須知、原始影音出處與雙向 URL 深層分享連結（`#meme-<id>`）。
* 📬 **社群共筆與回報系統**：提供一鍵複製格式範本，無縫串接 GitHub Issues 與 Threads 管道。

---

## 🗺️ 收錄迷因精選列表

| 編號 | 迷因名稱 | 所屬縣市 | 地標地點與考證 |
| :--- | :--- | :--- | :--- |
| 1 | **九天玄女降肉** | 台北市中正區 | 中華路二段55號（和平當舖，廖麗芳指定唯一姐妹九天玄女降肉地） |
| 2 | **白飯之亂** | 台北市中山區 | 市民大道三段35號（大道創意料理快炒原址，2023年復業易主後於2026年2月底歇業） |
| 3 | **開山里** | 台南市中西區 | 開山路203號（六合境大埔福德祠，開山里正中心信仰樞紐） |
| 4 | **一生監督你一人** | 台南市安平區 | 永華路二段2號（臺南市議會永華議事廳，謝龍介質詢賴清德） |
| 5 | **台中一中旗木卡卡西** | 台中市北區 | 台中一中慎思湖（學生於慎思湖畔木棧平台「通靈之術」召喚校狗名場面） |
| 6 | **我ㄉ豆花 30塊！** | 苗栗縣苗栗市 | 民族路與府前路交叉口（建臺中學女學生過馬路慘摔現場） |
| 7 | **山道猴子的一生** | 新北市三峽區 | 台七乙線起點「三七萊」（萊爾富三埔店車友集結地標，串聯 8K–9K 追焦彎道） |
| 8 | **杰哥不要** | 基隆市中正區 | 山海觀社區（超大社區穿廊與網咖相遇經典性平宣導神片） |
| 9 | **大埔張藥房** | 苗栗縣竹南鎮 | 公義路與仁愛路交叉口（「今天拆大埔，明天拆政府」原址重建議題地標） |
| 10 | **百齡橋水上樂園** | 台北市士林區 | 百齡橋堤外平面停車場（尼莎颱風水門案泡水車名場面） |

*(更多地標完整收錄於專案資料庫 [`src/data/memes.ts`](src/data/memes.ts))*

---

## 🛠️ 技術架構 (Tech Stack)

* **核心框架**：[React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
* **建置工具**：[Vite 6](https://vitejs.dev/)
* **樣式設計**：[Tailwind CSS 3](https://tailwindcss.com/) + 毛玻璃質感 Glassmorphism UI
* **地圖渲染**：[Leaflet 1.9](https://leafletjs.com/) 原生整合 + 自訂 HTML/SVG 動態發光 Marker
* **圖示元件**：[Lucide React](https://lucide.dev/)
* **自動化測試**：[Playwright](https://playwright.dev/)（包含全島地圖載入、圖層切換、Modal 互動、座標連動、GPS 距離雷達與 Google Maps 單一卡片實測）
* **CI/CD 自動部署**：[GitHub Actions](https://github.com/features/actions) 部署至 GitHub Pages

---

## 🚀 本機開發與建置 (Getting Started)

### 系統需求
* Node.js `>= 20.0.0`
* npm `>= 10.0.0`

### 1. 複製專案
```bash
git clone https://github.com/c910335/meme-map.git
cd meme-map
```

### 2. 安裝相依套件
```bash
npm install
```

### 3. 啟動開發伺服器
```bash
npm run dev
```
啟動後於瀏覽器開啟 `http://localhost:5173`。

### 4. 執行 Production 正式建置
```bash
npm run build
```
產出靜態網頁檔案將位於 `dist/` 目錄。

### 5. 執行自動化測試
```bash
npm run test:data   # 執行 46 筆迷因資料 Schema、座標範圍、金句語法與防幻覺檢核
npm run test:e2e    # 執行 Playwright 全功能端對端測試（自動啟動預覽伺服器）
npm run test:gmap   # 執行 Google Maps 全量 46 筆單一卡片＋座標誤差（≤ 0.5km）實測
```

---

## 🚢 自動部署至 GitHub Pages

本專案配置有完整 GitHub Actions 自動部署工作流程（位於 [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)）。

### 啟用步驟：
1. 將專案 Push 至 GitHub 儲存庫 `main` 分支。
2. 進入 GitHub 儲存庫的 **Settings** -> **Pages**。
3. 在 **Build and deployment** 下的 **Source** 選擇 **GitHub Actions**。
4. 每當推動程式碼更新至 `main` 分支，GitHub Actions 將自動執行 TypeScript 型別檢查、Vite 生產建置與 Pages 部署發布。

---

## 🤝 參與貢獻與地標回報 (Contributing)

如果你有發現有趣的台灣在地實體迷因尚未被收錄，或是現存地標有更精準的門牌、路口與歷史典故，歡迎向我們提供！

1. **GitHub Issues 提案**：前往 [GitHub Issues](https://github.com/c910335/meme-map/issues) 開立 Issue。
2. **Threads 聯繫**：直接私訊 [@c910335](https://www.threads.com/@c910335)。

**建議提供之資訊範本：**
```markdown
【迷因地標名稱】：
【真實發生地點】：（縣市區、路名/門牌或交叉路口）
【精確座標或 Google Maps 連結】：
【發生年份】：
【名言金句】：
【事發經過與背景】：
【原始影音或資料來源】：
```

---

## ⚖️ 免責聲明與下架政策 (Disclaimer)

* 本專案為社群文化記錄與研究性質之開源網頁應用。
* 資料由 **Antigravity** 與 **Gemini 4 Neon High** 協助彙整、交叉查證與消歧義。
* 標註之地點資訊皆本於網路公開影音、新聞報導與公開社群討論記錄。
* **資料勘誤與隱私下架**：若收錄之地點資訊有誤、涉及私人產權維護，或相關當事人與地主因隱私考量不願列入者，請隨時透過 [GitHub Issues](https://github.com/c910335/meme-map/issues) 或 [Threads (@c910335)](https://www.threads.com/@c910335) 聯繫，我們將第一時間配合修正或移除。

---

## 📄 授權條款 (License)

本專案採用 [MIT License](LICENSE) 開源授權。  
Copyright (c) 2026 Tatsujin Chin <c910335@gmail.com>
