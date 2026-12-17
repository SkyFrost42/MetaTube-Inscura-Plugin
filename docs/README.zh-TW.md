# MetaTube for Inscura

[日本語](../README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · **繁體中文（台灣）** · [한국어](README.ko.md)

MetaTube 1.2.0 可透過自行架設的 MetaTube 服務，搜尋並取得影片與人物的中繼資料。外掛 ID 維持 `metatube`，支援 `media` 與 `actor`，作者及儲存庫仍為 [SkyFrost42](https://github.com/SkyFrost42/MetaTube-Inscura-Plugin)。

## 安裝與設定

在 Inscura → 設定 → 外掛 → 從 ZIP 安裝，選取 `metatube-v1.2.0.zip`。將伺服器根網址填入 `apiUrl`，不必加上 `/v1`，可保留反向代理的子路徑。伺服器啟用身分驗證時，請在 `apiToken` 填入管理員設定的 Bearer 權杖。未啟用身分驗證時可留白。權杖只在 Inscura 的設定畫面輸入，不放入原始碼或網址。

啟用外掛會透過受保護的唯讀端點 `/v1/db/version` 測試連線。之後取得中繼資料時，選取此外掛與資料來源。連線成功不代表所有上游來源都可使用。除了連線資訊，其餘設定可沿用預設值。

| 設定 | 鍵 | 必填 | 預設值 | 說明 |
| --- | --- | --- | --- | --- |
| 伺服器網址 | `apiUrl` | 是 | 留白 | 填入 MetaTube 伺服器的根網址，包含 http:// 或 https://。 |
| Bearer 權杖（選填） | `apiToken` | 否 | 留白 | 由伺服器管理員提供。未啟用身分驗證時留白。僅透過 Authorization 標頭傳送。 |
| 影片來源 | `movieProviders` | 否 | `["default"]` | 僅在選取 MetaTube 時使用。預設選項或空清單會交由伺服器選擇。在 Inscura 中直接選取的來源優先。 |
| 演員來源 | `actorProviders` | 否 | `["default"]` | 僅在選取 MetaTube 時使用。空清單或 default 使用伺服器預設值。在 Inscura 中直接選取的來源優先。 |
| 使用快取補足搜尋結果 | `fallback` | 否 | `true` | 將 fallback 交給 MetaTube，透過資料庫補足搜尋結果，不會觸發外掛重試。 |
| 詳細資料取得模式 | `detailMode` | 否 | `"full"` | 完整模式傳送 lazy=false，向來源取得最新資料。快取模式傳送 lazy=true。 |
| 傳回圖片 URL | `includeImages` | 否 | `true` | 預設開啟以保留來源圖片。外掛傳回圖片 URL，由 Inscura 在套用中繼資料時下載支援的圖片。請遵守來源的圖片使用條款。 |
| 圖片取得方式 | `imageMode` | 否 | `"direct"` | 直連使用來源圖片。代理透過 MetaTube 取得海報、封面與頭像。Inscura Server 會封鎖內網圖片位址。圖庫一律使用來源網址。 |
| 傳回預覽圖片 | `includePreviewImages` | 否 | `true` | 需同時開啟傳回圖片 URL。 |
| 預覽圖片數量上限 | `maxPreviewImages` | 否 | `20` | 限制傳回的預覽圖片 URL 數量，範圍 0–100。 |
| 預覽影片 URL | `previewVideoMode` | 否 | `"auto"` | 自動模式使用 MP4 作為預告片，HLS 僅保留連結。HLS 連結需啟用來源自訂欄位。關閉時兩者皆不回傳。 |
| 傳回演員延伸欄位 | `includeActorExtendedFields` | 否 | `true` | 傳回來源提供的日期、別名、身高與三圍、技能及已宣告的自訂屬性。不填入來源未提供的資料。 |
| 傳回來源自訂欄位 | `includeCustomFields` | 否 | `true` | 回傳來源識別碼、評分、片長（分鐘）及來源連結，不修改個人評分或檔案長度。 |
| 請求逾時（秒） | `requestTimeout` | 否 | `30` | 每次請求的等待時間上限，5–180 秒。 |

## 運作方式

- MetaTube v1.4.1 列出 31 個影片來源（含 FC2DB）和演員來源 Gfriends。直接選取來源時以本次選擇為準。只有彙整搜尋才使用設定清單，空清單或包含 `default` 時交由伺服器決定。
- **番號比對**。搜尋詞中只有一個可辨識的番號時，依番號搜尋並排除不符合的結果。多個不同番號保留原搜尋詞。彙整影片詳情遇到 HTTP 500、502、503、504 時會對同一來源和 ID 重試一次，地區限制除外。
- 彙整搜尋以實際來源及 ID 區分影片，勾選及取消時保留 MetaTube 的選擇狀態。直接選取來源及演員搜尋保留原始 ID。個別來源暫時失效時仍保留其他有效結果。驗證失敗與流量限制會立即中止搜尋。
- Inscura Server 連線至內網 MetaTube 時請使用 `direct`。已儲存的 `proxy` 仍會生效。桌面版選取 `proxy` 可讓 MetaTube 裁切直式海報。圖庫一律使用來源網址。關閉 `includeImages` 會省略所有圖片連結。新媒體庫要匯入劇照、導演與預告片時，請在 Inscura 啟用 `photos.still`、`crew`、`previewVideo`。
- FANZA、HEYZO、1Pondo 分別保留原始五分制評分，預覽換算為十分制。其他正分值會連同來源名稱保留。片長使用 `runtime_minutes`。外掛不變更個人評分、檔案長度或原始媒體。
- Gfriends 通常提供姓名、來源頁面及照片。翻譯由 Inscura 處理。

## 來源與驗證

2026-12-13 已核對 [MetaTube 官方原始碼](https://github.com/metatube-community/metatube-sdk-go/tree/d530c1395cc2c45fa7a4a3947e1104dcc4f37777)，涵蓋路由、驗證、模型、圖片、FANZA 評分及 Gfriends 行為。實作以 [Inscura Scraper Skill](https://github.com/InscuraApp/inscura-scraper-skill/tree/94190ee7704e285b2ae243af6ee9d22fbc8fb983) 的 MIT 參考實作為基礎。著作權及授權資訊見根目錄 `ATTRIBUTION.md`、`LICENSE`。SDK 的 Apache-2.0 授權不包含上游中繼資料與圖片的使用權，請遵守各來源的使用條款。尚未查到通用且公開的請求頻率上限，收到 429 時請稍後再試。

[驗證紀錄](../README.md#検証状況) 涵蓋實際 API、獨立圖片解碼與 Inscura Server 安裝。測試 DNS 回傳保留位址，Server 內的圖片預覽收到 403。尚未驗證桌面及瀏覽器介面、圖片儲存或翻譯。

## 致謝

感謝 [MetaTube](https://github.com/metatube-community/metatube-sdk-go) 提供影片與人物中繼資料 API，讓此外掛能透過自行架設的服務取得資料。

也感謝 [Inscura](https://inscura.app) 提供媒體庫、外掛機制與開發規範，以及 [Inscura Scraper Skill](https://github.com/InscuraApp/inscura-scraper-skill) 提供的參考實作與驗證工具。

## 開發與升級

使用 Node.js 18.13 以上版本，無須安裝 npm 相依套件。編輯 `src/client.js`、`src/index.js` 與 `manifest.json`。`npm run build` 產生單一入口檔，`npm run validate` 驗證，`npm test` 執行測試，`npm run pack` 封裝。官方工具與測試位於 `vendor/inscura-scraper-skill/`，合成測試資料不會放入安裝套件。

1.2.0 保留外掛 ID，忽略舊版評論設定，不再擷取評論。影片評分仍從詳細資料取得，既有自訂欄位保持不變。詳見[更新紀錄](UPGRADE.md)。
