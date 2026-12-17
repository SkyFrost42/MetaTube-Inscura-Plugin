// MetaTube v1.4.1. QuickJS では URL や Node の標準ライブラリを利用できない。
const messages = {
    url: ["Check the HTTP(S) server URL", "请检查 HTTP(S) 服务地址", "請檢查 HTTP(S) 服務位址", "HTTP(S) のサーバー URL を確認してください", "HTTP(S) 서버 주소를 확인하세요"],
    config: ["Invalid setting", "设置无效", "設定無效", "設定が無効です", "잘못된 설정입니다"],
    provider: ["Unsupported source", "不支持此来源", "不支援此來源", "未対応の提供元です", "지원하지 않는 출처입니다"],
    identity: ["Source or ID mismatch", "来源或 ID 不匹配", "來源或 ID 不符", "提供元または ID が一致しません", "출처 또는 ID가 일치하지 않습니다"],
    data: ["Invalid response", "返回数据无效", "回傳資料無效", "応答が不正です", "응답이 올바르지 않습니다"],
    network: ["Cannot connect to the server", "无法连接服务器", "無法連線至伺服器", "サーバーに接続できません", "서버에 연결할 수 없습니다"],
    auth: ["Check the access token", "请检查访问令牌", "請檢查存取權杖", "アクセストークンを確認してください", "액세스 토큰을 확인하세요"],
    limit: ["Rate limit reached. Try again later", "请求过于频繁，请稍后重试", "請求過於頻繁，請稍後重試", "時間を置いて再試行してください", "요청 한도에 도달했습니다. 나중에 다시 시도하세요"],
    region: ["Source unavailable in this region", "当前地区无法使用此来源", "目前地區無法使用此來源", "この地域では利用できない提供元です", "이 지역에서는 해당 출처를 이용할 수 없습니다"],
    http: ["Request failed", "请求失败", "請求失敗", "リクエストに失敗しました", "요청이 실패했습니다"]
};

function text(value) {
    return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

// MetaTube の id は常に 1 パス区間。"." と ".." は URL 解決時に別の経路になる。
function sourceId(value) {
    if (Number.isSafeInteger(value) && value >= 0) return String(value);
    const id = text(value);
    if (id && !/^\.{1,2}$|[\/\\\x00-\x1f]/.test(id)) return id;
}

function queryString(params) {
    const parts = Object.keys(params).filter(k => params[k] !== undefined)
        .map(k => k + "=" + encodeURIComponent(params[k]));
    return parts.length ? "?" + parts.join("&") : "";
}

function client(ctx) {
    const locale = ["en", "zh-CN", "zh-TW", "ja", "ko"].indexOf(ctx.app && ctx.app.locale);
    function fail(key, detail, sourceUnavailable = false) {
        // 上流の本文、URL、例外の原文（認証情報を含み得る）は出力しない。
        const error = new Error("MetaTube: " + messages[key][Math.max(0, locale)] + (detail ? " (" + detail + ")" : ""));
        error.sourceUnavailable = sourceUnavailable;
        throw error;
    }
    const config = {};
    for (const key of Object.keys(DEFAULTS)) {
        // Inscura の数値入力をクリアすると null が保存される。0 と false は有効。
        config[key] = ctx.config?.[key] ?? DEFAULTS[key];
        if (typeof DEFAULTS[key] === "boolean" && typeof config[key] !== "boolean") fail("config", key);
    }
    const url = text(config.apiUrl);
    if (!url || !/^https?:\/\/[^\s\/?#@\\]+(?:\/[^\s?#\\]*)?$/i.test(url)) fail("url");
    const base = url.replace(/\/+$/, "").replace(/\/v1$/, "");
    const headers = { Accept: "application/json", "User-Agent": USER_AGENT };
    const token = text(config.apiToken);
    if (token) headers.Authorization = "Bearer " + token;
    for (const [key, choices] of Object.entries({
        imageMode: ["direct", "proxy"], detailMode: ["full", "lazy"], previewVideoMode: ["auto", "mp4", "hls", "off"]
    })) {
        if (!choices.includes(config[key])) fail("config", key);
    }
    function limit(key, min, max) {
        if (!Number.isFinite(config[key])) fail("config", key);
        return Math.min(max, Math.max(min, Math.floor(config[key])));
    }
    const timeoutMs = limit("requestTimeout", 5, 180) * 1000;
    config.maxPreviewImages = limit("maxPreviewImages", 0, 100);

    async function get(path, params = {}, { search = false, retryDetail = false } = {}) {
        let response;
        try {
            response = await ctx.fetch(base + "/v1/" + path + queryString(params), { headers, timeoutMs });
        } catch (_) {
            fail("network", undefined, true);
        }
        if (!response || !Number.isInteger(response.status)) fail("data");
        const status = response.status;
        let body;
        try { body = await response.json(); } catch (_) {
            if (response.ok) fail("data");
        }
        if (!response.ok) {
            const message = body && body.error && body.error.message;
            const detail = (params.provider ? params.provider + ", " : "") + "HTTP " + status;
            if (status === 401 || status === 403) fail("auth", detail);
            if (status === 429) fail("limit", detail);
            if (message === "not-available-in-your-region") fail("region", detail, true);
            // 集約検索で選んだ候補は固定し、一時障害のみ同一の詳細を一度再取得する。
            if (retryDetail && [500, 502, 503, 504].includes(status)) return get(path, params);
            if (search && status === 404) {
                if (message === "provider not found") fail("provider", detail, true);
                return [];
            }
            // 番号の形式が合わない提供元は検索対象外。その他の 400 は設定・通信エラー。
            if (search && params.provider && status === 400 && (message === "invalid keyword" || message === "invalid id")) return [];
            fail("http", detail, status >= 500);
        }
        if (!isObject(body) || body.error || !Object.prototype.hasOwnProperty.call(body, "data")) fail("data");
        return body.data;
    }

    function sources(cap, selected) {
        if (!PROVIDERS[cap].includes(selected)) fail("provider");
        if (selected !== "MetaTube") return [selected];
        const values = cap === "media" ? config.movieProviders : config.actorProviders;
        if (!Array.isArray(values)) fail("config");
        if (!values.length || values.includes("default")) return [undefined];
        if (values.some(p => p === "MetaTube" || !PROVIDERS[cap].includes(p))) fail("provider");
        return [...new Set(values)];
    }

    return { base, get, fail, config, sources, lazy: config.detailMode === "lazy" };
}
