# 同梱ツールについて

出典: [Inscura Scraper Skill](https://github.com/InscuraApp/inscura-scraper-skill/tree/94190ee7704e285b2ae243af6ee9d22fbc8fb983)

- 取得日: 2026-10-28
- リビジョン: `94190ee7704e285b2ae243af6ee9d22fbc8fb983`
- ライセンス: MIT（同梱の `LICENSE` を参照）
- `tools`、`checks`、`templates` と MetaTube の合成フィクスチャを収録。
- このディレクトリは開発・検証用であり、プラグイン ZIP には含まれません。

ネットワークや npm パッケージの取得に依存せず、同じ検証を再実行できるよう固定しています。
1.2.0 では Inscura の現行仕様に合わせ、次の 2 ファイルに差分があります。上流の著作権表示とライセンスは維持しています。

- `tools/lib/results.mjs` で写真の `still` を許可。
- `checks/metatube.mjs` の期待値を現行のプリセット、集約 ID、直リンク、劇中写真、動画形式、評価と人物の項目に更新。
