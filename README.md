# AI 台灣旅遊情報員 × 智慧行程推薦網站

島途旅行是以每週台灣旅遊情報引導諮詢的旅行社網站示範。親子、情侶與熟齡旅客可輸入偏好、比較行程及複製諮詢摘要。

## 開啟網站

在瀏覽器開啟 [index.html](index.html) 即可使用。若以靜態 HTTP 服務預覽或部署，請以專案根目錄為網站根目錄。網站使用 HTML、CSS、原生 JavaScript 與研究 JSON。

1. 選擇旅遊對象、天數、風格與預算上限。預算按新台幣元／人／整趟計算。
2. 按「比對旅遊方案」，查看推薦理由、官方來源與待確認事項。這一期缺少正式的整趟報價，相關方案顯示「費用待確認」。
3. 測試價格比對時勾選「使用教學示範」。示範方案、價格及諮詢摘要均標有模擬資料。
4. 選擇方案並按「複製諮詢需求」。摘要留在瀏覽器，網站沒有送出表單或儲存旅客聯絡資料的功能。

## 檔案導覽

| 位置 | 用途 |
| --- | --- |
| [AGENTS.md](AGENTS.md) | 六個角色的分工、交接與驗收規則 |
| [研究資料](research/travel-data.json) · [來源紀錄](research/sources.md) | 九筆官方來源情報、查詢日期及待確認事項 |
| [旅遊週報](docs/weekly-report.md) | 2026-W48 情報、推薦與業務訓練 |
| [CCI](docs/CCI.md) · [SIPOC](docs/SIPOC.md) · [PRD](docs/PRD.md) | 獲客流程、推薦規則及產品需求 |
| [網站樣式](website/site.css) · [推薦程式](website/site.js) | 新粗獷風介面與規則式匹配 |
| [行銷簡報](slides.html) · [簡報大綱](slides-outline.md) | 八張 HTML 簡報與來源 |
| [影片分鏡](video/storyboard.md) · [生成提示詞](video/prompts.md) · [字幕](video/captions.srt) | 30 秒宣傳片的製作文件 |
| [網站測試紀錄](qa/website-v1.md) | 已實測項目與驗證範圍 |

## 資料更新與版本管理

更新研究資料時保留來源 ID、官方來源連結、台北時間查詢日期與待確認事項。HTTP 版會讀取 `research/travel-data.json`。直接在瀏覽器開啟 HTML 時會使用 `index.html` 內的 JSON 快照，更新研究檔時一併同步快照。週報及衍生內容沿用同一週次，發布前依 [AGENTS.md](AGENTS.md) 驗收。

環境變數、憑證、本機設定、客戶資料與暫存檔由 `.gitignore` 排除。投影片及影片的重複匯出檔、ZIP 備份也留在本機。網站與分鏡共同引用的 AI 示意圖 `slides-gpt-poster-art.png` 會納入版本管理。加入新資料前先核對暫存清單，帳密、API Key 與旅客聯絡資料不可寫入前端或提交。
