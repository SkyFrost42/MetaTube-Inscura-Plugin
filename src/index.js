// MetaTube for Inscura (apiVersion 1). Bundled with client.js by build.mjs.
// https://github.com/metatube-community/metatube-sdk-go/tree/v1.4.1
const FIVE_STAR = { FANZA: "fanza_rating", HEYZO: "heyzo_rating", "1Pondo": "onepondo_rating" };

function compact(record) {
    return Object.fromEntries(Object.entries(record).filter(([, value]) =>
        value !== undefined && (!Array.isArray(value) || value.length > 0)));
}

function names(values) {
    if (!Array.isArray(values)) return [];
    return [...new Set(values.map(v => text(isObject(v) ? v.name : v)).filter(Boolean))];
}

// Go のゼロ日付を除外し、UTC への変換で日付がずれないよう暦日を使う。
function date(value, full = false) {
    const match = /^(\d{4})(?:-(\d{2})(?:-(\d{2})(?:T.+)?)?)?$/.exec(text(value) || "");
    if (!match || Number(match[1]) < 1900 || (full && !match[3])) return;
    const month = Number(match[2] || 1);
    const day = Number(match[3] || 1);
    const parsed = new Date(Date.UTC(Number(match[1]), month - 1, day));
    if (parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day) return match[0].slice(0, 10);
}

function url(value) {
    const s = text(value);
    // 1Pondo 系で返る "https://moviepages/..." はホスト名が欠落した相対パス。
    if (s && /^https?:\/\/[^\s/?#@\\]+\.[^\s/?#@\\]+(?:[/?#][^\s\\]*)?$/i.test(s)) return s;
}

function photoUrls(values, api) {
    return api.config.includeImages ? names(values).map(url).filter(Boolean) : [];
}

function imageFor(item, api, type, direct) {
    if (!api.config.includeImages || !direct) return;
    if (api.config.imageMode === "direct") return direct;
    return api.base + "/v1/images/" + type + "/" + item.provider + "/" + encodeURIComponent(item.id);
}

function movieImages(item, api, detail) {
    const cover = url(item.cover_url) || url(item.big_cover_url);
    const thumb = url(item.thumb_url) || url(item.big_thumb_url) || cover;
    return {
        thumbUrl: imageFor(item, api, "primary", thumb),
        coverUrl: imageFor(item, api, "backdrop", cover),
        bigThumbUrl: detail ? imageFor(item, api, "primary", url(item.big_thumb_url) || thumb) : undefined,
        bigCoverUrl: detail ? imageFor(item, api, "backdrop", url(item.big_cover_url) || cover) : undefined
    };
}

function score(item) {
    if (FIVE_STAR[item.provider] && Number.isFinite(item.score) && item.score > 0 && item.score <= 5) {
        return Math.round(item.score * 20) / 10;
    }
}

// 検索専用。元のタイトル、提供元固有の ID、詳細取得時の ID は書き換えない。
function movieNumber(input) {
    if (/^https?:\/\//i.test(input)) return;
    const value = input.replace(/[！-～]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
        .replace(/[‐‑‒–—−]/g, "-");
    const numbers = new Set();
    // FC2 の PPV と HeyDouga の作品番号は、一般の「英字＋通番」より先に読む。
    const pattern = /(?:^|[^a-z0-9])(?:fc2[-_.\s]*(?:ppv[-_.\s]*)?(\d{5,8})|heydouga[-_.\s]*(\d{4})[-_](\d+)(?:-\d{1,2})?|([a-z]{2,8})([-_.\s]?)(\d{3,4})(?:u?c)?)(?![a-z0-9])/gi;
    let match;
    while ((match = pattern.exec(value))) {
        if (match[1]) numbers.add("FC2-PPV-" + match[1]);
        else if (match[2]) numbers.add("HEYDOUGA-" + match[2] + "-" + match[3]);
        else {
            const [, , , , prefix, separator, digits] = match;
            // 解像度、年、コーデックや章番号は識別子に使わない。
            if (/^(?:480|720|1080|2160|4320)$/.test(digits) && !/[-_]/.test(separator)) continue;
            if (/^(?:18|19|20)\d\d$/.test(digits) || /^(?:HD|UHD|HDR|HDTV|WEB|DL|AAC|AVC|HEVC|XVID|BLURAY|CD|DVD|VOL|PART|DISC|DISK|EP|EPISODE|PPV|HEYDOUGA)$/i.test(prefix)) continue;
            if (/[.\s]/.test(separator) && prefix !== prefix.toUpperCase()) continue;
            if (!/[-_]/.test(separator) && /(?:^|[^a-z0-9])s\d{1,2}[. _-]*e\d+/i.test(value)) continue;
            numbers.add(prefix.toUpperCase() + "-" + digits);
        }
    }
    // 複数の異なる番号がある場合は一つを勝手に選ばない。
    if (numbers.size === 1) return numbers.values().next().value;
}

function numberKey(value) {
    return (text(value) || "").toLowerCase().replace(/[-_.\s]/g, "")
        .replace(/^fc2ppv(?=\d)/, "fc2").replace(/^([a-z]+)0+(?=\d+$)/, "$1");
}

function candidateNumber(item) {
    if (text(item.number)) return item.number;
    const id = sourceId(item.id);
    if (["FC2", "FC2DB", "FC2PPVDB", "fc2hub"].includes(item.provider) && /^\d+$/.test(id)) return "FC2-" + id;
    return id;
}

function exactMatch(query, item, media) {
    const key = s => (text(s) || "").toLowerCase();
    const target = key(query);
    if ([item.id, item.homepage, media ? item.title : item.name].some(s => key(s) === target)) return 1;
    if (!media) return names(item.aliases).some(s => key(s) === target) ? 1 : undefined;
    if (numberKey(query) && numberKey(query) === numberKey(candidateNumber(item))) return 1;
}

// 手動選択のキーは選択中の provider と id の組。集約した作品だけ実際の提供元も id に含める。
// 人物の永続 ID は従来どおり実際の提供元と上流の ID をそのまま使う。
function candidate(item, aggregate, media, query, api) {
    const id = sourceId(item.id);
    const matchScore = exactMatch(query, item, media);
    if (!media) return compact({
        id, provider: item.provider, name: text(item.name), matchScore,
        avatar: imageFor(item, api, "primary", photoUrls(item.images, api)[0])
    });
    return compact({
        provider: aggregate ? "MetaTube" : item.provider,
        id: aggregate ? item.provider + "::" + id : id,
        title: text(item.title), number: text(item.number), releaseDate: date(item.release_date),
        score: score(item), matchScore, ...movieImages(item, api, false)
    });
}

async function search(cap, keyword, ctx) {
    const input = text(keyword);
    if (!input) return [];
    const api = client(ctx);
    const media = cap === "media";
    const number = media && movieNumber(input);
    const q = number || input;
    const expectedNumber = number && numberKey(number);
    const selected = ctx.request && ctx.request.provider;
    const sources = api.sources(cap, selected);
    const results = new Map();
    let invalid = false;
    let unavailable;
    for (const provider of sources) {
        let rows;
        try {
            rows = await api.get(media ? "movies/search" : "actors/search", { q, provider, fallback: api.config.fallback }, { search: true });
        } catch (error) {
            if (sources.length === 1 || !error.sourceUnavailable) throw error;
            unavailable = error;
            continue;
        }
        if (!Array.isArray(rows)) api.fail("data");
        for (const row of rows) {
            if (!isObject(row) || !sourceId(row.id) || !text(media ? row.title : row.name) ||
                row.provider === "MetaTube" || !PROVIDERS[cap].includes(row.provider) ||
                (provider && row.provider !== provider)) {
                invalid = true;
                continue;
            }
            // 自動取得では先頭の候補が採用される。部分一致 (KV-270 / KKV-270) は返さない。
            if (expectedNumber && numberKey(candidateNumber(row)) !== expectedNumber) continue;
            const key = row.provider + "::" + sourceId(row.id);
            if (!results.has(key)) results.set(key, candidate(row, selected === "MetaTube", media, q, api));
        }
    }
    if (!results.size && invalid) api.fail("data");
    if (!results.size && unavailable) throw unavailable;
    return [...results.values()];
}

async function detail(cap, provider, id, api) {
    const media = cap === "media";
    let actual = provider;
    let remoteId = id;
    if (media && provider === "MetaTube") {
        const separator = id.indexOf("::");
        if (separator <= 0) api.fail("identity");
        actual = id.slice(0, separator);
        remoteId = id.slice(separator + 2);
    }
    if (actual === "MetaTube" || !PROVIDERS[cap].includes(actual)) api.fail("provider");
    if (!sourceId(remoteId)) api.fail("identity");
    const path = (media ? "movies/" : "actors/") + actual + "/" + encodeURIComponent(remoteId);
    const item = await api.get(path, { lazy: api.lazy }, { retryDetail: media && provider === "MetaTube" });
    if (!isObject(item) || item.provider !== actual || sourceId(item.id) !== remoteId) api.fail("identity");
    if (!text(media ? item.title : item.name)) api.fail("data");
    return item;
}

function field(cap, metaKey, value) {
    return { metaKey, ...FIELDS[cap][metaKey], value: String(value) };
}

function sourceFields(cap, item, api) {
    const { includeCustomFields, includeImages, previewVideoMode } = api.config;
    if (!includeCustomFields) return [];
    const fields = [field(cap, "metatube_provider", item.provider), field(cap, "metatube_id", sourceId(item.id))];
    if (cap === "actor") return fields;
    const add = (key, value) => { if (value !== undefined) fields.push(field(cap, key, value)); };
    if (Number.isSafeInteger(item.runtime) && item.runtime > 0) add("runtime_minutes", item.runtime);
    if (score(item) !== undefined) add(FIVE_STAR[item.provider], item.score);
    else if (!FIVE_STAR[item.provider] && Number.isFinite(item.score) && item.score > 0) {
        add("metatube_score", item.provider + " " + item.score);
    }
    if (includeImages) {
        add("thumb_url", url(item.thumb_url) || url(item.big_thumb_url));
        add("cover_url", url(item.cover_url) || url(item.big_cover_url));
    }
    if (previewVideoMode === "auto" || previewVideoMode === "hls") {
        add("preview_video_hls_url", url(item.preview_video_hls_url) || hlsUrl(item.preview_video_url));
    }
    return fields;
}

function hlsUrl(value) {
    const link = url(value);
    if (link && /\.m3u8(?:[?#]|$)/i.test(link)) return link;
}

async function getMediaDetail(provider, value, ctx) {
    const api = client(ctx);
    const id = sourceId(value) || api.fail("identity");
    const item = await detail("media", provider, id, api);
    const { includePreviewImages, maxPreviewImages, previewVideoMode } = api.config;
    const photos = includePreviewImages ? photoUrls(item.preview_images, api).slice(0, maxPreviewImages)
        .map(url => ({ url, type: "still" })) : [];
    const video = url(item.preview_video_url);
    const director = text(item.director);
    return compact({
        id, provider, title: text(item.title), number: text(item.number), summary: text(item.summary),
        releaseDate: date(item.release_date), sourceUrl: url(item.homepage), score: score(item),
        maker: text(item.maker), label: text(item.label), series: text(item.series), genres: names(item.genres),
        cast: names(item.actors).map((name, sortOrder) => ({ name, roles: [{ slug: "actor", name: "Actor" }], sortOrder })),
        crew: director ? [{ name: director, roles: [{ slug: "director", name: "Director", job: "Director" }] }] : [],
        ...movieImages(item, api, true), photos,
        previewVideoUrl: (previewVideoMode === "auto" || previewVideoMode === "mp4") && !hlsUrl(video) ? video : undefined,
        customFields: sourceFields("media", item, api)
    });
}

async function getActorDetail(provider, value, ctx) {
    const api = client(ctx);
    const id = sourceId(value) || api.fail("identity");
    const person = await detail("actor", provider, id, api);
    const photos = photoUrls(person.images, api);
    const customFields = sourceFields("actor", person, api);
    const result = {
        id, provider, name: text(person.name), description: text(person.summary), sourceUrl: url(person.homepage),
        avatar: imageFor(person, api, "primary", photos[0]), photos, customFields
    };
    if (api.config.includeActorExtendedFields) {
        result.aliases = names(person.aliases);
        result.birthday = date(person.birthday, true);
        result.debutDate = date(person.debut_date, true);
        result.height = Number.isFinite(person.height) && person.height > 0 ? String(person.height) : undefined;
        result.measurements = text(person.measurements);
        result.nationality = text(person.nationality);
        result.skills = names([person.skill]);
        for (const [key, metaKey] of [["blood_type", "metatube_blood_type"], ["cup_size", "metatube_cup_size"], ["hobby", "metatube_hobby"]]) {
            if (text(person[key])) customFields.push(field("actor", metaKey, text(person[key])));
        }
    }
    return compact(result);
}

module.exports = {
    async test(ctx) {
        const api = client(ctx);
        const data = await api.get("db/version");
        if (!isObject(data) || !(text(data.version) || Number.isFinite(data.version))) api.fail("data");
        return { ok: true };
    },
    searchMedia(keyword, ctx) { return search("media", keyword, ctx); },
    getMediaDetail,
    searchActors(name, ctx) { return search("actor", name, ctx); },
    getActorDetail
};
