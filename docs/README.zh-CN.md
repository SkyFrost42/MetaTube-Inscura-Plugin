# MetaTube for Inscura

[日本語](../README.md) · [English](README.en.md) · **简体中文** · [繁體中文（台灣）](README.zh-TW.md) · [한국어](README.ko.md)

MetaTube 1.2.0 通过你自建的 MetaTube 服务刮削影片和人物信息，支持搜索与详情获取。插件 ID 保持为 `metatube`，能力为 `media` 和 `actor`，作者及仓库仍为 [SkyFrost42](https://github.com/SkyFrost42/MetaTube-Inscura-Plugin)。

## 安装与配置

在 Inscura → 设置 → 插件 → 从 ZIP 安装，选择 `metatube-v1.2.0.zip`。填入服务根地址 `apiUrl`，不需要追加 `/v1`，可以保留反向代理子路径。服务启用鉴权时，再填写管理员设置的 Bearer 令牌 `apiToken`。令牌仅在 Inscura 中填写，不放入源码或 URL。服务未启用鉴权时可留空。

启用插件会访问受保护的只读接口 `/v1/db/version` 进行连接测试。随后在刮削界面选择插件和来源。连接测试成功不代表每个上游来源都可用。除连接信息外，其余配置可采用默认值。

| 设置 / 键 | 必填 | 默认值 | 用途 / 取值来源 |
| --- | --- | --- | --- |
| 服务地址 / `apiUrl` | 是 | 空 | 由服务器管理员提供 MetaTube 根地址，包含 http:// 或 https://。 |
| Bearer 令牌（可选） / `apiToken` | 否 | 空 | 由服务管理员提供。未开启鉴权时留空。仅经 Authorization 请求头发送。 |
| 影片来源 / `movieProviders` | 否 | `["default"]` | 仅选中 MetaTube 时使用。默认或空列表交由服务端选择。原生来源选择优先。 |
| 演员来源 / `actorProviders` | 否 | `["default"]` | 仅选中 MetaTube 时使用。空值/default 使用服务端默认。原生来源优先。 |
| 使用缓存补全搜索 / `fallback` | 否 | `true` | 将 fallback 交给 MetaTube，使用其数据库补全搜索结果，不代表插件重试。 |
| 详情模式 / `detailMode` | 否 | `"full"` | 完整模式发送 lazy=false 刷新上游。缓存模式发送 lazy=true。 |
| 返回图片 URL / `includeImages` | 否 | `true` | 默认开启，保留重要图片资产。返回图片 URL。应用元数据时 Inscura 下载受支持的图片。仍须遵守来源图片使用条款。 |
| 图片地址模式 / `imageMode` | 否 | `"direct"` | 直连使用来源图片。代理通过 MetaTube 获取海报、封面和头像。Inscura Server 会拦截内网图片地址。图库始终使用来源地址。 |
| 返回预览图片 / `includePreviewImages` | 否 | `true` | 需同时开启返回图片 URL。 |
| 预览图片数量上限 / `maxPreviewImages` | 否 | `20` | 限制返回的预览图片 URL 数量，范围 0–100。 |
| 预览视频 URL / `previewVideoMode` | 否 | `"auto"` | 自动模式用 MP4 作为预告片，HLS 仅保存链接。HLS 链接需开启来源自定义字段。关闭时两者均不返回。 |
| 返回演员扩展字段 / `includeActorExtendedFields` | 否 | `true` | 返回已有日期、别名、身高三围、技能及已声明的自定义属性。缺失值不补造。 |
| 返回来源自定义字段 / `includeCustomFields` | 否 | `true` | 返回来源标识、评分、片长（分钟）和来源链接，不修改个人评分或文件时长。 |
| 请求超时（秒） / `requestTimeout` | 否 | `30` | 单次请求超时，5–180 秒。 |

## 行为说明

- **先选来源**。标准版 MetaTube v1.4.1 提供 31 个影片来源（含 FC2DB）和演员来源 Gfriends。直接选择来源时，以这次选择为准。选择 MetaTube 聚合时才读取配置中的来源列表。空列表或包含 `default` 时由服务端选择。
- **番号匹配**。搜索词中只有一个可识别的番号时，按番号搜索并过滤不匹配的候选。多个不同番号保留原搜索词。聚合影片详情遇到 HTTP 500、502、503、504 时会对同一来源和 ID 重试一次，地区限制除外。
- **聚合搜索**。影片按真实来源和 ID 去重，勾选与取消都归入当前 MetaTube 选项。单独选择来源和演员搜索沿用原始 ID。编号格式不适用时跳过该源。多选来源中有网站暂时不可用时，仍返回其他有效候选。没有可用结果时保留错误。认证失败与限流会立即中止。
- **图片和视频**。Inscura Server 连接内网 MetaTube 时用 `direct`。旧配置中已保存的 `proxy` 会继续生效。桌面版想让 MetaTube 裁剪竖版海报，可以选 `proxy`。图库始终使用源站地址，关闭 `includeImages` 会去掉全部图片链接。新库要导入剧照、导演、预告片时，还需在 Inscura 打开 `photos.still`、`crew`、`previewVideo`。
- **评分和时长**。FANZA、HEYZO、1Pondo 各自保存原始五分制评分，预览换算成十分制。其他来源的正分值连同来源名原样保留。片长使用 `runtime_minutes`。插件不修改个人评分、本地文件时长或原片。
- **演员资料**。Gfriends 通常提供姓名、来源页和照片。缺少的生日、身高和三围会省略。翻译由 Inscura 按库设置处理。

## 致谢

感谢以下项目的开发者和贡献者，为本插件提供基础能力与开发支持：

- [MetaTube](https://github.com/metatube-community/metatube-sdk-go)：提供影片与人物元数据 API，以及可自行部署的服务端。
- [Inscura](https://inscura.app)：提供媒体库、插件机制与开发规范。本插件还使用了 [Inscura Scraper Skill](https://github.com/InscuraApp/inscura-scraper-skill) 的参考实现和校验工具。

源码署名与许可详见 [ATTRIBUTION.md](../ATTRIBUTION.md) 和 [LICENSE](../LICENSE)。

## 来源与验证

2026-12-13 核对了 [MetaTube 官方源码](https://github.com/metatube-community/metatube-sdk-go/tree/d530c1395cc2c45fa7a4a3947e1104dcc4f37777)，包括路由、鉴权、模型、图片、FANZA 评分和 Gfriends 行为。实现基于 [Inscura Scraper Skill](https://github.com/InscuraApp/inscura-scraper-skill/tree/94190ee7704e285b2ae243af6ee9d22fbc8fb983) 的 MIT 参考实现。署名与许可见根目录 `ATTRIBUTION.md`、`LICENSE`。SDK 的 Apache-2.0 许可不授予上游元数据和图片的使用权，请遵守各来源条款。未查到统一公开限流值，遇到 429 请稍后再试。

[数据与实测记录](METATUBE-1.4.1.md) 列出了来源样本、字段对应关系和限制。已验证实际 API、独立图片解码和 Inscura Server 安装。测试网络把图片域名解析到保留地址，Server 内的预览返回 403。未验证桌面和浏览器界面、图片入库或实际翻译。

## 开发与升级

Node.js 18.13 及以上，无需安装 npm 依赖。编辑 `src/client.js`、`src/index.js` 和 `manifest.json`。`npm run build` 生成单文件入口，`npm run validate` 校验，`npm test` 运行测试，`npm run pack` 打包。官方工具和测试在 `vendor/inscura-scraper-skill/`，合成测试数据不会进入安装包。

1.2.0 保留插件 ID，忽略旧版评论设置，不再请求评论。影片评分仍从详情读取。旧自定义字段保留原样，升级时不会自动迁移或删除。详见[字段变化](METATUBE-1.4.1.md#升级已有插件)。
