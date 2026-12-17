import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { loadPlugin } from "../vendor/inscura-scraper-skill/tools/lib/sandbox.mjs";

const plugin = loadPlugin(readFileSync(new URL("../index.js", import.meta.url), "utf8")).exports;
const apiUrl = "https://example.invalid/proxy/v1/";
const row = { provider: "FC2DB", id: "101", number: "FC2-101", title: "Example" };
const reply = data => ({ ok: true, status: 200, json: async () => ({ data }) });
const failure = (status, message) => ({ ok: false, status, json: async () => ({ error: { code: status, message } }) });
const fields = data => Object.fromEntries(data.customFields.map(f => [f.metaKey, f.value]));

function context(responses, options = {}, provider = "MetaTube") {
    const calls = [];
    return {
        config: { apiUrl, ...options }, request: { provider }, calls,
        fetch: async (url, options) => {
            calls.push({ url, options });
            return responses[calls.length - 1];
        }
    };
}

test("FC2DB and JavBus retain the selected source and round-trip the upstream ID", async () => {
    for (const provider of ["FC2DB", "JavBus"]) {
        const movie = { ...row, provider };
        const ctx = context([reply([movie, movie, null, { ...movie, provider: "Unknown" }]), reply(movie)],
            { imageMode: "proxy" });
        const hits = await plugin.searchMedia("fc2-ppv-101", ctx);
        assert.equal(hits.length, 1);
        assert.equal(hits[0].matchScore, 1);
        assert.equal(hits[0].provider, "MetaTube");
        assert.equal(hits[0].id, provider + "::101");
        const result = await plugin.getMediaDetail(hits[0].provider, hits[0].id, ctx);
        assert.equal(result.id, hits[0].id);
        assert.equal(result.provider, hits[0].provider);
        assert.equal(fields(result).metatube_id, "101");
        assert.equal(fields(result).metatube_provider, provider);
        assert.equal(ctx.calls.length, 2);
        assert.equal(ctx.calls[1].url, "https://example.invalid/proxy/v1/movies/" + provider + "/101?lazy=false");
    }
    const native = context([reply([row])], {}, "JavBus");
    await assert.rejects(plugin.searchMedia("101", native));
    for (const id of ["MetaTube::101", "Unknown::101", "JavBus::..", "JavBus::a/b"]) {
        await assert.rejects(plugin.getMediaDetail("MetaTube", id, native));
    }
    assert.equal(native.calls.length, 1);
});

test("multi-source searches distinguish incompatible keywords, unavailable sources, auth and rate limiting", async () => {
    const config = { movieProviders: ["JavBus", "FC2DB"] };
    for (const error of [failure(400, "invalid id"), failure(400, "invalid keyword"),
        failure(404, "provider not found"), failure(500, "not-available-in-your-region"), failure(502, "unavailable")]) {
        const [hit] = await plugin.searchMedia("101", context([error, reply([row])], config));
        assert.equal(hit.id, "FC2DB::101");
        const empty = plugin.searchMedia("101", context([error, reply([])], config));
        if (error.status === 400) assert.equal((await empty).length, 0);
        else await assert.rejects(empty);
    }
    for (const status of [400, 401, 403, 429]) {
        const ctx = context([reply([{ ...row, provider: "JavBus" }]), failure(status, "private text")], config);
        await assert.rejects(plugin.searchMedia("101", ctx), error =>
            error.message.includes("HTTP " + status) && !error.message.includes("private text"));
    }
});

test("source scores, HLS links, stills and runtime do not replace personal ratings, files or download URLs", async () => {
    for (const [provider, key, score, preview] of [["HEYZO", "heyzo_rating", 3.6176, 7.2], ["1Pondo", "onepondo_rating", 4.3846, 8.8]]) {
        const movie = { ...row, provider, score, runtime: 50, release_date: "0001-01-01T00:00:00Z",
            thumb_url: "https://moviepages/101/a.jpg", cover_url: "https://example.org/cover.jpg",
            preview_images: ["https://example.org/photo.jpg", "https://example.org/photo.jpg"],
            preview_video_url: "https://example.org/list.m3u8?a=1" };
        const ctx = context([reply(movie)],
            { requestTimeout: null, maxPreviewImages: null });
        const detail = await plugin.getMediaDetail(provider, row.id, ctx);
        assert.equal(ctx.calls[0].options.timeoutMs, 30000);
        assert.equal(detail.releaseDate, undefined);
        assert.equal(detail.rating, undefined);
        assert.equal(detail.score, preview);
        assert.equal(fields(detail)[key], String(score));
        assert.equal(fields(detail).runtime_minutes, "50");
        assert.equal(ctx.calls.length, 1);
        assert.equal(detail.thumbUrl, movie.cover_url);
        assert.equal(detail.photos.length, 1);
        assert.equal(detail.photos[0].type, "still");
        assert.equal(detail.previewVideoUrl, undefined);
        assert.equal(fields(detail).preview_video_hls_url, movie.preview_video_url);
    }
    const unknown = await plugin.getMediaDetail("JAV321", "101", context([reply({ ...row, provider: "JAV321", score: 4 })]));
    assert.equal(unknown.score, undefined);
    assert.equal(fields(unknown).metatube_score, "JAV321 4");
});

test("media searches extract a single catalog number and require the same prefix and serial", async () => {
    for (const [input, query, number] of [
        ["PRTD-020 sample title - site.mp4", "PRTD-020", "PRTD-020"],
        ["【字幕】ｐｏｓｔ－０５３ 中文名", "POST-053", "post053"],
        ["[site] prtd_020-C.1080p.mkv", "PRTD-020", "PRTD-020"],
        ["PRTD 020", "PRTD-020", "PRTD-020"],
        ["PPPE-062 extra", "PPPE-062", "PPPE-062"],
        ["PPPE-062UC sample", "PPPE-062", "PPPE-062"],
        ["SDDE-582 sample", "SDDE-582", "SDDE-582"],
        ["GACHI1151 sample", "GACHI-1151", "GACHI-1151"],
        ["SERO-0200 sample", "SERO-0200", "SERO-200"],
        ["FC2-PPV-1100033 sample 19", "FC2-PPV-1100033", "FC2-1100033"],
        ["fc2ppv3816060 sample", "FC2-PPV-3816060", "FC2-3816060"],
        ["FC2 1100033", "FC2-PPV-1100033", "FC2-1100033"],
        ["Heydouga4037-356-1 - sample", "HEYDOUGA-4037-356", "HEYDOUGA-4037-356"],
    ]) {
        const right = { ...row, id: "upstream-id", provider: "JavBus", number };
        const ctx = context([reply([{ ...right, id: "other", number: "PRTD-0201" }, right])]);
        const hits = await plugin.searchMedia(input, ctx);
        assert.equal(ctx.calls.length, 1);
        assert.equal(new URL(ctx.calls[0].url).searchParams.get("q"), query, input);
        assert.equal(hits.length, 1, input);
        assert.equal(hits[0].id, "JavBus::upstream-id");
        assert.equal(hits[0].matchScore, 1);
    }
    const fc2 = context([reply([{ ...row, id: "1100033", number: "" }])], {}, "FC2DB");
    assert.equal((await plugin.searchMedia("FC2-PPV-1100033 sample", fc2))[0].matchScore, 1);
    const ctx = context([reply([{ ...row, provider: "JavBus", number: "KKV-270", id: "KKV-270" }])]);
    assert.equal((await plugin.searchMedia("KV-270 sample", ctx)).length, 0);
});

test("ordinary titles, native IDs, ambiguous queries, URLs and actor names stay intact", async () => {
    for (const input of ["A.Sample.Movie.1985.BluRay.1080p.x264", "Movie 2024",
        "The.100.S01E02", "Flight.7500.2014", "WEB-DL-1080", "ROOM.104.S01E01",
        "Show.S01E02.1080p", "ABC-2024", "Movie - 1080p H264 AAC", "071319_870", "midv00047",
        "h_422sero00200", "PRTD-020 POST-053", "https://example.org/PRTD-020"]) {
        const ctx = context([reply([row])]);
        const hits = await plugin.searchMedia(input, ctx);
        assert.equal(new URL(ctx.calls[0].url).searchParams.get("q"), input);
        assert.equal(hits.length, 1);
    }
    const actor = context([reply([])], {}, "Gfriends");
    await plugin.searchActors("PRTD-020 name", actor);
    assert.equal(new URL(actor.calls[0].url).searchParams.get("q"), "PRTD-020 name");
});

test("aggregate detail retries one transient failure on the identical source and ID", async () => {
    const item = { provider: "JavBus", id: "PRTD-020", number: "PRTD-020", title: "Example" };
    const id = "JavBus::" + item.id;
    const ctx = context([failure(500, "temporary"), reply(item)]);
    const result = await plugin.getMediaDetail("MetaTube", id, ctx);
    assert.equal(result.id, id);
    assert.equal(result.number, item.number);
    assert.equal(ctx.calls.length, 2);
    assert.equal(ctx.calls[0].url, ctx.calls[1].url);
    for (const [status, message, expected] of [
        [500, "temporary", 2], [500, "not-available-in-your-region", 1],
        [401, "auth", 1], [403, "access", 1], [404, "missing", 1], [429, "limit", 1],
    ]) {
        const error = failure(status, message);
        const failed = context([error, error, reply(item)]);
        await assert.rejects(plugin.getMediaDetail("MetaTube", id, failed));
        assert.equal(failed.calls.length, expected);
    }
    const mismatch = context([failure(502, "temporary"), reply({ ...item, id: "PRTD-021" })]);
    await assert.rejects(plugin.getMediaDetail("MetaTube", id, mismatch));
});
