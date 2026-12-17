import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { configDefaults, loadPlugin } from "../vendor/inscura-scraper-skill/tools/lib/sandbox.mjs";
import { checkResult } from "../vendor/inscura-scraper-skill/tools/lib/results.mjs";

const root = new URL("../", import.meta.url);
const manifest = JSON.parse(fs.readFileSync(new URL("manifest.json", root), "utf8"));
const source = fs.readFileSync(new URL(manifest.entry, root), "utf8");
const fixtures = JSON.parse(fs.readFileSync(new URL("fixtures/api.json", root), "utf8"));

test("旧版のレビュー設定を無視し、作品情報の取得だけで評価を返す", async () => {
    const plugin = loadPlugin(source, fileURLToPath(new URL(manifest.entry, root))).exports;
    const apiUrl = "https://metatube.example.invalid";
    for (const legacy of [
        {},
        { includeReviews: true, maxReviews: 5 },
        { includeReviews: false, maxReviews: 5 },
        { includeReviews: true, maxReviews: "invalid" },
    ]) {
        const calls = [];
        const ctx = {
            config: { ...configDefaults(manifest), apiUrl, detailMode: "lazy", ...legacy },
            request: {},
            fetch: async (url) => {
                calls.push(url);
                const fixture = fixtures.requests.find((item) => item.url === url);
                assert.ok(fixture, `未定義のリクエスト: ${url}`);
                return { ok: true, status: 200, json: async () => fixture.json };
            },
        };
        const result = await plugin.getMediaDetail("FANZA", "movie-1", ctx);
        checkResult("media", "detail", result, "FANZA");
        assert.deepEqual(calls, [apiUrl + "/v1/movies/FANZA/movie-1?lazy=true"]);
        const fields = Object.fromEntries(result.customFields.map(field => [field.metaKey, field.value]));
        assert.equal(fields.fanza_rating, "4.5");
        assert.equal(result.score, 9);
        assert.ok(!("reviews" in fields) && !("review_count" in fields));
    }
    assert.ok(!manifest.config.some(field => ["includeReviews", "maxReviews"].includes(field.key)));
    assert.ok(!("reviews" in manifest.customFieldPresets.media));
    assert.ok(!("review_count" in manifest.customFieldPresets.media));
    assert.ok(manifest.providers.media.every(source => !source.translation?.custom?.includes("reviews")));
});
