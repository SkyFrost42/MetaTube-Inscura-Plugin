# MetaTube for Inscura

[日本語](../README.md) · **English** · [简体中文](README.zh-CN.md) · [繁體中文（台灣）](README.zh-TW.md) · [한국어](README.ko.md)

MetaTube 1.2.0 searches and retrieves movie and person metadata from your self-hosted MetaTube server. The plugin keeps ID `metatube`, author and repository [SkyFrost42](https://github.com/SkyFrost42/MetaTube-Inscura-Plugin), and implements the current `media` and `actor` capabilities.

## Install and configure

In Inscura → Settings → Plugins → Install from ZIP, select `metatube-v1.2.0.zip`. Set `apiUrl` to your server root URL, including HTTP or HTTPS. Do not append `/v1`. A reverse-proxy base path is supported. Enter the administrator-configured Bearer token in `apiToken` only if your server requires authentication. Keep tokens in Inscura settings, never in source files or URLs.

Enabling the plugin tests the protected, read-only `/v1/db/version` endpoint. Then select the plugin and source in the scraping interface. A connection test does not establish that every upstream source works. Defaults are suitable for the remaining settings.

| Setting | Key | Required | Default | Description |
| --- | --- | --- | --- | --- |
| Server URL | `apiUrl` | yes | empty | Your MetaTube root URL, including http:// or https://. |
| Bearer token (optional) | `apiToken` | no | empty | Get it from your server administrator. Leave empty if authentication is disabled. Sent in Authorization only. |
| Movie sources | `movieProviders` | no | `["default"]` | Used only with the MetaTube source. Default or an empty list lets the server select sources. A source selected in Inscura takes priority. |
| Actor sources | `actorProviders` | no | `["default"]` | Used only with MetaTube. Empty/default uses server defaults. A source selected in Inscura takes priority. |
| Include cached search results | `fallback` | no | `true` | Pass fallback to MetaTube to supplement searches from its database. This is not a plugin retry loop. |
| Detail mode | `detailMode` | no | `"full"` | Full sends lazy=false for upstream refresh. Cached mode sends lazy=true. |
| Include image URLs | `includeImages` | no | `true` | Enabled by default to preserve image assets. Return image URLs. Inscura downloads supported images when applying metadata. Source image terms still apply. |
| Image URL mode | `imageMode` | no | `"direct"` | Direct uses source images. Proxy uses MetaTube for posters, covers and avatars. Inscura Server blocks private image addresses. Galleries always use source URLs. |
| Include preview photos | `includePreviewImages` | no | `true` | Requires image URLs to be enabled. |
| Maximum preview photos | `maxPreviewImages` | no | `20` | Limit returned preview photo URLs, from 0 to 100. |
| Preview video URL | `previewVideoMode` | no | `"auto"` | Auto uses MP4 for the trailer and keeps HLS as a link. HLS links require source custom fields. Off omits both. |
| Include extended actor fields | `includeActorExtendedFields` | no | `true` | Return available dates, aliases, measurements, skills and declared custom traits. Missing values stay omitted. |
| Include source custom fields | `includeCustomFields` | no | `true` | Include source IDs, ratings, runtime in minutes and source links. This does not change your rating or file duration. |
| Request timeout (seconds) | `requestTimeout` | no | `30` | Per-request timeout, 5–180 seconds. |

## Behavior

- MetaTube v1.4.1 lists 31 movie sources including FC2DB and one actor source, Gfriends. A source chosen in Inscura takes priority over the aggregate filters. Leaving the list empty or including `default` delegates selection to MetaTube.
- If a movie query contains one recognizable catalog number, the plugin searches by that number and keeps only matching results. Multiple distinct numbers leave the query intact. For aggregate movie details, the plugin retries the same source and ID once after HTTP 500, 502, 503 or 504, except for region restrictions.
- Aggregate movie IDs combine the upstream provider and its ID. This keeps same-ID results separate when you select or clear them. Direct searches and actor identities retain native IDs. A temporary failure in one configured source does not discard valid hits from another. Authentication and rate-limit errors stop the search.
- Use `direct` with Inscura Server when MetaTube is on a private network. An existing `proxy` preference is retained. Desktop users can use `proxy` for cropped posters. Galleries use source URLs. Turn off `includeImages` to omit every image link. New libraries may require enabling `photos.still`, `crew` and `previewVideo` in Inscura.
- Gfriends typically provides a name, source page and photos. Missing profile fields are omitted.
- FANZA, HEYZO and 1Pondo retain their five-point ratings separately. Preview scores use ten points. Other positive scores retain the source name and raw value. Your personal rating and original media are untouched. Runtime uses `runtime_minutes`. The host handles translation.

## Acknowledgements

Thank you to the developers and contributors behind the projects that make this plugin possible:

- [MetaTube](https://github.com/metatube-community/metatube-sdk-go) provides the movie and person metadata API and self-hosted server used by this plugin.
- [Inscura](https://inscura.app) provides the media library, plugin system and development specification. This plugin also uses the reference implementation and validation tools from [Inscura Scraper Skill](https://github.com/InscuraApp/inscura-scraper-skill).

See [ATTRIBUTION.md](../ATTRIBUTION.md) and [LICENSE](../LICENSE) for source credits and license details.

## Sources and verification

[Official MetaTube source](https://github.com/metatube-community/metatube-sdk-go/tree/d530c1395cc2c45fa7a4a3947e1104dcc4f37777) was reviewed on 2026-12-13 for routes, authentication, models, images, FANZA ratings and Gfriends behavior. The implementation adapts the MIT reference in [Inscura Scraper Skill](https://github.com/InscuraApp/inscura-scraper-skill/tree/94190ee7704e285b2ae243af6ee9d22fbc8fb983). See root `ATTRIBUTION.md` and `LICENSE`. The SDK's Apache-2.0 license does not license upstream metadata or images. Follow source terms. No universal published rate limit was found. Retry later after HTTP 429.

The [verification record](../README.md#検証状況) covers real API calls, image decoding outside the app and ZIP installation in Inscura Server. Server previews returned 403 because local DNS resolved to reserved addresses. Desktop UI, browser display, image persistence and translation remain untested.

## Development and upgrade

Use Node.js 18.13 or newer. No npm dependency installation is needed. Edit `src/client.js`, `src/index.js` and `manifest.json`. Run `npm run build`, `npm run validate`, `npm test` and `npm run pack` for build, validation, tests and packaging. The upstream toolkit is bundled under `vendor/inscura-scraper-skill/`. Synthetic fixtures are excluded from install packages.

Version 1.2.0 keeps the plugin ID and ignores old review settings. It reads ratings from movie details without requesting reviews. Existing custom fields stay intact. See the [upgrade notes](UPGRADE.md).
