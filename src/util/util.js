import fs from 'fs';
import os from "os";
import crypto from 'crypto';
import axios from "axios";
import https from "https";
import * as http from "node:http";
import path from "path";
import moment from "moment";
import {cutStringTail, getTextPath, PuHuiTi, torus} from "./font.js";
import {getBannerLocal, getRandomBannerPath} from "./mascotBanner.js";
import {matchAnyMods} from "./mod.js";
import {hasLeaderBoard} from "./star.js";
import {PanelDraw} from "./panelDraw.js";
import {EventEmitter} from 'events';
import dns from "node:dns";
import net from "node:net";
import {cacheManager, templateManager} from "./cacheManager.js";
import {HttpsProxyAgent} from "https-proxy-agent";
import {binary2Base64Text, compressLargePicture2Webp} from "./image.js";
import {isEmptyString, isNotBlankString, isNotNumber, isNumber} from "./text.js";

let VERSION = 'v0.0.0'
let VERSION_CODE = 'UN'

const pkgPath = path.resolve(process.cwd(), 'package.json');

try {
    let pack = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));

    VERSION = 'v' + (pack.version ?? '0.0.0');
    VERSION_CODE = pack?.["version-code"] ?? 'UN'

    console.log(`当前版本号：${VERSION} ${VERSION_CODE}`);
} catch (error) {
    console.warn("没有找到版本号。");
}


const path_util = path;
const MD5 = crypto.createHash("md5");
/**
 * 文件路径初始化
 */
export const CACHE_PATH = path_util.join(os.tmpdir(), "n-bot");
export const EXPORT_FILE_V3 = process.env.EXPORT_FILE || "";
export const DIFF_SCHEME = process.env.DIFF_SCHEME || 'http';
export const DIFF_HOST = process.env.DIFF_HOST || '';
export const DIFF_PORT = process.env.DIFF_PORT || '';
export const DIFF_AUTH = process.env.DIFF_AUTH || '';
export const OSU_BUFFER_PATH = process.env.OSU_BUFFER_PATH || process.env.OSU_FILE_PATH || path_util.join(CACHE_PATH, "osufile");
export const IMG_BUFFER_PATH = process.env.BUFFER_PATH || path_util.join(CACHE_PATH, "buffer");

export const HTTP_EXPORT_FILE_V3 = "/EXPORT_FILE_V3";
export const HTTP_IMG_BUFFER_PATH = "/IMG_BUFFER_PATH";
export const HTTP_OTHER_PATH = "/OTHER_PATH";

export const USE_PROXY = process.env.USE_PROXY === 'true';
export const OSUFILE_NO_PROXY = process.env.OSUFILE_NO_PROXY === 'true';

export const PROXY_SCHEME = process.env.PROXY_SCHEME || 'http';
export const PROXY_HOST = process.env.PROXY_HOST || '127.0.0.1';
export const PROXY_PORT = Number(process.env.PROXY_PORT) || 7890

/**
 * 强制出站连接只使用 IPv4。
 * 部分代理节点/中转没有 IPv6 出口：当目标域名同时有 A/AAAA 记录时，
 * 代理侧的 DNS 可能优先返回 AAAA，导致 CONNECT 一直超时。
 * 开启后：
 * 1. 本进程 DNS 结果改为 IPv4 优先（影响 fetch / 直连）；
 * 2. 通过代理的请求会先在本地把域名解析成 IPv4，再让代理 CONNECT 该 IP，
 *    并保留原始 SNI/Host，避免代理自己解析到 IPv6。
 * 可用 FORCE_IPV4=false 关闭。
 */
export const FORCE_IPV4 = process.env.FORCE_IPV4 !== 'false';

if (FORCE_IPV4) {
    try {
        dns.setDefaultResultOrder('ipv4first');
    } catch (err) {
        console.warn("设置 IPv4 优先解析失败:", err?.message || err);
    }
}

const IPV4_CACHE_TTL_MS = 5 * 60 * 1000;
const IPV4_CACHE_MAX = 256;
const ipv4Cache = new Map();

async function resolveIPv4(hostname) {
    const cached = ipv4Cache.get(hostname);
    if (cached && cached.expires > Date.now()) {
        return cached.address;
    }

    const {address, family} = await dns.promises.lookup(hostname, {family: 4});
    if (family !== 4) {
        throw new Error(`没有解析到 IPv4 地址: ${hostname}`);
    }

    if (ipv4Cache.size >= IPV4_CACHE_MAX) {
        ipv4Cache.delete(ipv4Cache.keys().next().value);
    }
    ipv4Cache.set(hostname, {address, expires: Date.now() + IPV4_CACHE_TTL_MS});

    return address;
}

/**
 * 在交给代理前先本地解析目标域名的 IPv4 地址。
 * HttpsProxyAgent 默认把域名原样放进 CONNECT，由代理侧解析；
 * 这里改成 CONNECT IPv4 地址，同时保留 servername（SNI）和请求的 Host 头。
 */
class IPv4HttpsProxyAgent extends HttpsProxyAgent {
    async connect(req, opts) {
        if (FORCE_IPV4 && opts?.host && net.isIP(opts.host) === 0) {
            const hostname = opts.host;
            try {
                opts = {
                    ...opts,
                    host: await resolveIPv4(hostname),
                    servername: opts.servername ?? hostname,
                };
            } catch (err) {
                // 解析失败时退回让代理解析，避免直接断网
                console.warn(`IPv4 解析失败，交由代理处理: ${hostname}`, err?.message || err);
            }
        }

        return super.connect(req, opts);
    }
}

const directHttpsAgent = new https.Agent({keepAlive: true, ...(FORCE_IPV4 ? {family: 4} : {})});
const directHttpAgent = new http.Agent({keepAlive: true, ...(FORCE_IPV4 ? {family: 4} : {})});

let cachedAgent = undefined;

export function getProxyAgent() {
    if (!USE_PROXY) {
        return undefined;
    }

    if (!cachedAgent) {
        cachedAgent = new IPv4HttpsProxyAgent(
            `${PROXY_SCHEME}://${PROXY_HOST}:${PROXY_PORT}`,
            FORCE_IPV4 ? {family: 4} : undefined
        );
    }

    return cachedAgent;
}

/**
 * 获取 agent
 * @param protocol 协议
 * @param forceNoProxy 是否一定要直连，默认为真
 * @return {module:node:https.Agent|module:node:http.Agent|*}
 */
export function getAgent(protocol = 'https', forceNoProxy = true) {
    const isHttps = protocol.toLowerCase() === 'https';

    // 情况 A：明确要求直连，或者全局配置了关闭代理
    if (forceNoProxy || typeof USE_PROXY === 'undefined' || !USE_PROXY) {
        return isHttps ? directHttpsAgent : directHttpAgent;
    }

    return getProxyAgent()
}

const localAxios = axios.create({
    responseType: 'arraybuffer',
    timeout: 10000,

    proxy: false,
    httpsAgent: getAgent('https'),
    httpAgent: getAgent('http')

});

export const osuAxios = axios.create({
    responseType: 'arraybuffer',
    timeout: 10000,

    proxy: false,
    httpsAgent: OSUFILE_NO_PROXY ? getAgent('https') : getProxyAgent(),
    httpAgent: OSUFILE_NO_PROXY ? getAgent('http') : getProxyAgent()

});

let FLAG_PATH

if (process.env.FLAG_PATH != null) {
    FLAG_PATH = process.env.FLAG_PATH
} else if (EXPORT_FILE_V3 != null) {
    FLAG_PATH = path_util.join(EXPORT_FILE_V3, "Flags")
} else {
    FLAG_PATH = path_util.join(CACHE_PATH, "flag");
}

EventEmitter.defaultMaxListeners = 50;

export function initPath() {
    // axios.defaults.proxy = {
    //     host: '127.0.0.1',
    //     port: PROXY_PORT,
    //     protocol: "http",
    // }

    axios.defaults.timeout = 4000;
    axios.defaults.retry = 5;
    axios.defaults.retryDelay = 2000;

    if (typeof USE_PROXY !== 'undefined' && USE_PROXY) {
        axios.defaults.httpAgent = getProxyAgent();
        axios.defaults.httpsAgent = getProxyAgent();
    }

    // axios 重试策略
    axios.interceptors.response.use((response) => response, (error) => {
        const {config, response} = error;

        config.__errTime = config.__errTime || 0;
        config.__retryCount = config.__retryCount || 1;

        if (response?.status === 429) {
            let backoff = new Promise(function (resolve) {
                setTimeout(function () {
                    resolve();
                }, (Math.pow(2, config.__retryCount) * 1000) || config.retryDelay || 1);  // 指数退避
            });
            return backoff.then(function () {
                return axios(config);
            })
        } else if (error.code === 'ECONNABORTED' && !config.__no_wait && config.__errTime <= config.retry) {
            let method
            switch (config.method?.toUpperCase()) {
                case 'GET':
                    method = "获取";
                    break
                case 'POST':
                    method = "发布";
                    break
                case 'DEL':
                    method = "删除";
                    break
                case 'PUT':
                    method = "修改";
                    break
                default:
                    method = "操作";
                    break
            }

            console.log(`${method} ${config.url} 超时，重试次数：${config.__errTime}`);
            config.__errTime += 1;
            let backoff = new Promise(function (resolve) {
                setTimeout(function () {
                    resolve();
                }, config.retryDelay || 1);
            });
            if (config.__errTime >= 2) {
                config.timeout += config.__errTime * 2000;
            }
            return backoff.then(function () {
                return axios(config);
            });
        }
        //console.error("request err", config);
        return Promise.reject(error);
    })
    fs.access(CACHE_PATH, fs.constants.F_OK, (e) => !e || fs.mkdirSync(e.path, {recursive: true}));
    fs.access(OSU_BUFFER_PATH, fs.constants.F_OK, (e) => !e || fs.mkdirSync(e.path, {recursive: true}));
    fs.access(IMG_BUFFER_PATH, fs.constants.F_OK, (e) => !e || fs.mkdirSync(e.path, {recursive: true}));
    fs.access(FLAG_PATH, fs.constants.F_OK, (e) => !e || fs.mkdirSync(e.path, {recursive: true}));

    return path;
}

// pippi、Mocha, Aiko, Alisa, Chirou, Tama, Taikonator, Yuzu, Mani, Mari

/**
 * @return boolean
 */
export function isEmptyArray(arr) {
    return !Array.isArray(arr) || arr.length === 0;
}

// {} 和 [] 不为空
/**
 * @return boolean
 */
export function isNull(object) {
    return object == null;
}

/**
 * @return boolean
 */
export function isNullOrEmptyObject(object) {
    return isNull(object) || isEmptyObject(object)
}

/**
 * @return boolean
 */
export function isEmptyObject(obj) {
    return obj != null &&
        typeof obj === 'object' &&
        Object.keys(obj).length === 0;
}

// {} 和 [] 不为空
/**
 * @return boolean
 */
export function isNotNull(object) {
    return !isNull(object)
}

/**
 * @return boolean
 */
export function isNotNullOrEmptyObject(object) {
    return !isNullOrEmptyObject(object)
}

/**
 * @return boolean
 */
export function isNotEmptyArray(arr = []) {
    return !isEmptyArray(arr)
}

/**
 * 将数值限制在 [min, max] 范围内，若原始值 <= 0 则直接返回 0
 * @param {number|string} val - 原始数值 (如 raw_width)
 * @param {number} max - 最大值限制
 * @param {number} min - 最小值限制
 * @returns {number}
 */
export function clamp(val, max = 1, min = 0) {
    const num = Number(val);
    if (isNaN(num) || num < 1e-4 && num > -1e-4) return 0;

    // 自动矫正最大值和最小值（确保 min <= max）
    const real_min = Math.min(max, min);
    const real_max = Math.max(max, min);

    return Math.min(real_max, Math.max(real_min, num));
}

/**
 * 将数值限制在 [min, max] 范围内并取整，若原始值 <= 0 则直接返回 0
 * @param {number|string} val - 原始数值 (如 raw_width)
 * @param {number} max - 最大值限制
 * @param {number} min - 最小值限制
 * @returns {number}
 */
export function clampToInteger(val, max = 1, min = 0) {
    return Math.round(clamp(val, max, min));
}

/**
 * 规范化
 * @param {number} val 当前数值
 * @param {number} max 最大值/上限
 * @param {number} min 最小值/下限
 * @param {number} range 需要映射的范围（默认1，就是0-1）
 * @param {number} bottom 保底最小 (默认 0)
 */
export function normalize(val, max, min, range = 1, bottom = 0) {
    if (max < min) {
        [min, max] = [max, min];
    }

    if (val <= min || min === max) return 0;

    // 2. 限制最大值不越界，并乘以 range
    const clamped = Math.min(val, max);
    const progress = ((clamped - min) / (max - min)) * range;

    return Math.max(progress, bottom);
}

/**
 * @param obj {null|Object}
 * @param obj2 {Object}
 * @return {Object}
 */
export function requireNonNullElse(obj, obj2) {
    if (isNull(obj)) {
        if (isNull(obj2)) {
            throw Error("保底输入了空值！")
        } else return obj2
    } else return obj
}

export const toPromise = (source, promise = () => readNetImage(source)) => {
    if (isNotBlankString(source)) {
        const isBase64 = source.startsWith('data:image');
        const isRemote = /^(https?:)?\/\//.test(source);

        if (isBase64 || !isRemote) {
            return Promise.resolve(source);
        }

        //Promise.resolve(binary2Base64Text(readFile(source, 'binary')));
    }

    return promise();
};

/**
 * 获取结果，如果失败则返回默认图片
 * @param {PromiseSettledResult<string>} result
 * @param {string} default_image
 * @returns {string}
 */
export const getImageOrElse = (result, default_image = getImageFromV3('error.png')) => {
    return getOrNull(result) ?? default_image;
}

/**
 * 获取 fulfilled 的值，否则返回 null
 * @param {PromiseSettledResult<*>} result
 * @returns {*|null}
 */
export const getOrNull = (result) => {
    return result?.status === 'fulfilled' ? result.value : null;
}

/**
 * 获取 fulfilled 的值，否则返回 null
 * @param {PromiseSettledResult<*>[]} result
 * @param index
 * @returns {*|null}
 */
export const getIndexOrNull = (result, index = 0) => {
    return result?.[index]?.status === 'fulfilled' ? result?.[index].value : null;
}

/**
 * 批量渲染工具函数
 * @template T, U, R, S
 * @param {T} first - 第一项的数据参数
 * @param {U[]} remains - 剩余项的数据参数数组
 * @param {(data: T) => Promise<R>} renderFn - 渲染函数
 * @param {(data: U) => Promise<S>} [renderFn2=renderFn] - 渲染函数2
 * @param {R} [firstFallback] - 第一项失败时的默认值
 * @param {S} [remainFallback] - 剩余项失败时的默认值
 * @returns {Promise<[R, S[]]>} 返回一个元组：[第一项结果, 剩余项结果数组]
 */
export const renderInBatch = async (
    first,
    remains = [],
    renderFn = (str) => readNetImage(str),
    renderFn2 = renderFn,
    firstFallback = getImageFromV3('error.png'),
    remainFallback = getImageFromV3('error.png')
) => {
    // 1. 构建任务队列
    const tasks = [
        // 只有当 first 存在时才启动任务，否则直接 resolve 为 null
        first ? renderFn(first) : Promise.resolve(null),
        ...remains.map(item => renderFn2(item))
    ];

    // 2. 并发执行
    const results = await Promise.allSettled(tasks);

    // 3. 提取结果
    // 使用你之前定义的 getImageOrElse，并允许传入不同的默认图
    const firstResult = first
        ? getImageOrElse(results[0], firstFallback)
        : '';

    const remainResults = remains.map((_, i) =>
        getImageOrElse(results[i + 1], remainFallback)
    );

    return [firstResult, remainResults];
};

/**
 * 根据谱面罗马音和原文，返回方便展示的字形
 * @param font
 * @param font2
 * @param title
 * @param title_unicode
 * @param artist
 * @param x
 * @param y
 * @param y2
 * @param size
 * @param size2
 * @param maximum_width
 * @param anchor
 * @param color
 * @param color2
 * @param x2
 * @return
 */
export function getBeatMapTitlePath(font = "torus", font2 = "PuHuiTi", title = '', title_unicode = '', artist = null, x = 0, y = 0, y2 = 0, size = 36, size2 = 24, maximum_width = 780, anchor = "center baseline", color = "#fff", color2 = color, x2 = x) {

    let title_text;
    let title_unicode_text;

    //如果相等，第二段不显示
    if (title === title_unicode) {
        let title_cut = cutStringTail(font, title, size, maximum_width, false);
        let title_exceed;

        if (title_cut.length === title.toString().length) {
            if (typeof artist === "string") {
                title_exceed = artist;
            } else {
                title_exceed = '';
            }
        } else {
            title_exceed = title.toString().substring(title_cut.length);
        }

        title_text = getTextPath(font, title_cut, x, y, size, anchor, color);
        title_unicode_text = getTextPath(font,
            cutStringTail(font, title_exceed, size2, maximum_width, true),
            x2, y2, size2, anchor, color2);
    } else {
        const title_str = cutStringTail(font, title, size, maximum_width, true);
        title_text = getTextPath(font, title_str, x, y, size, anchor, color);

        const title_unicode_str = cutStringTail(font2, title_unicode, size2, maximum_width, true)
        title_unicode_text = getTextPath(font2, title_unicode_str, x2, y2, size2, anchor, color2);
    }

    return {
        title: title_text,
        title_unicode: title_unicode_text,
    }
}

/**
 * @param local_path
 * @return {Promise<boolean>}
 */
export async function accessAsync(local_path) {
    try {
        await fs.promises.access(local_path, fs.constants.F_OK);
        return true;
    } catch (e) {
        return false;
    }
}

/**
 * 优化读取模板的方法：存入缓存，读写更高效
 * @param file_path
 * @param options
 * @return {*|string}
 */
export function readTemplate(file_path, options = 'binary') {
    return templateManager.fetch(file_path, () => readFile(file_path, options))
}

/**
 * 将 HTTP_ 前缀的 web 路径还原为本地文件路径(toHttpImagePath 的反向映射)。
 * @param path
 * @return {string}
 */
export function resolveHttpPath(path) {
    if (typeof path !== 'string' || path.length === 0) {
        return path;
    }
    if (path.startsWith(HTTP_EXPORT_FILE_V3)) {
        return path_util.join(EXPORT_FILE_V3, path.slice(HTTP_EXPORT_FILE_V3.length+1));
    }
    if (path.startsWith(HTTP_IMG_BUFFER_PATH)) {
        return path_util.join(IMG_BUFFER_PATH, path.slice(HTTP_IMG_BUFFER_PATH.length).replace(/^\/+/, ''));
    }
    if (path.startsWith(HTTP_OTHER_PATH)) {
        return path.slice(HTTP_OTHER_PATH.length);
    }
    return path;
}

/**
 *
 * @param path
 * @param options 可输入 binary, utf8
 * @returns {string}
 */
export function readFile(path = '', options = 'binary') {
    try {
        return fs.readFileSync(resolveHttpPath(path), options);
    } catch (e) {
        return '';
    }
}

/**
 *
 * @param pathOrBufferLike {String | Buffer}
 */
export function getBuffer(pathOrBufferLike) {
    if (Buffer.isBuffer(pathOrBufferLike)) {
        return pathOrBufferLike;
    }

    if (typeof pathOrBufferLike === 'string') {
        if (pathOrBufferLike.startsWith('data:')) {
            const base64Data = pathOrBufferLike.split(',')[1];
            if (base64Data) {
                return Buffer.from(base64Data, 'base64');
            }
            throw new Error('Invalid base64 data URL');
        }

        return readFile(pathOrBufferLike, 'binary');
    }

    throw new Error('参数必须是 Buffer 或字符串');
}

/**
 * 获取来自 v3 的图片流，会缓存
 * 可以用于读取 svg 图片
 * @param paths
 * @return {string} 二进制图片流
 */
export function readBinaryFromV3Cache(...paths) {
    const file_path = path_util.join(EXPORT_FILE_V3, ...paths).trim()

    return templateManager.fetch(file_path, () => readFile(file_path, 'binary'))
}

export function readBinaryFromV3(...paths) {
    const file_path = path_util.join(EXPORT_FILE_V3, ...paths).trim()

    return readFile(file_path, 'binary')
}

/**
 * 获取来自 v3 的图片链接，可用于 SVG 图片插入, 服务器通过路由来响应正确的图片
 * @param paths
 * @return {string} 图片链接
 */
export function getImageFromV3(...paths) {
    return path_util.join(HTTP_EXPORT_FILE_V3, ...paths);
}

export function getLocalPathFromV3(...paths) {
    return path_util.join(EXPORT_FILE_V3, ...paths);
}

export function testImageFromV3(...paths) {
    const path = getLocalPathFromV3(...paths);
    try {
        fs.accessSync(path);
        return true;
    } catch {
        return false;
    }
}

/**
 * 获取谱面背景 v5
 * @param obj 也可以是 score，这两个类结构刚好一样，也可以是 beatmapset，会自动识别
 * @param cover_type 封面种类，一般用 cover 和 list，全图用 fullsize
 * @returns {Promise<string>} 返回位于文件系统的绝对路径
 */
export async function getMapBackground(obj = {}, cover_type = 'cover') {
    const beatmapset = obj?.beatmapset ? obj.beatmapset : obj;

    const covers = beatmapset?.covers

    const default_image_path = getImageFromV3('card-default.webp')

    let use_cache = hasLeaderBoard(beatmapset?.ranked)

    const cl = cover_type.toString().toLowerCase().trim();

    const valid_types = [
        'cover', 'cover@2x', 'silmcover', 'silmcover@2x',
        'list', 'list@2x', 'card', 'card@2x', 'raw', 'fullsize'
    ];

    const type = valid_types.includes(cl) ? cl : 'cover';

    let url = ""

    if (covers != null) {
        switch (type) {
            case 'cover':
                url = covers.cover;
                break;
            case 'cover@2x':
                url = covers['cover@2x'];
                break;
            case 'silmcover':
                url = covers.cover;
                break;
            case 'silmcover@2x':
                url = covers['silmcover@2x'];
                break;
            case 'list':
                url = covers.list;
                break;
            case 'list@2x':
                url = covers['list@2x'];
                break;
            case 'card':
                url = covers.card;
                break;
            case 'card@2x':
                url = covers['card@2x'];
                break;
            case 'raw':
            case 'fullsize': {
                if (covers.fullsize != null) {
                    url = covers.fullsize
                } else if (covers?.list != null) {
                    url = covers.list
                        .replaceAll('@2x', '')
                        .replaceAll('list', 'fullsize');
                    break;
                } else {
                    url = 'https://assets.ppy.sh/beatmaps/' + obj?.beatmapset?.id + '/covers/fullsize.jpg'
                    use_cache = false
                }
                break;
            }

            default:
                return default_image_path
        }
    } else if (isNumber(beatmapset?.id)) {
        url = 'https://assets.ppy.sh/beatmaps/' + beatmapset?.id + '/covers/' + type + '.jpg'
        use_cache = true
    } else {
        return default_image_path
    }

    // https://assets.ppy.sh/beatmaps/2436581/covers/list.jpg?1766251529
    // 这样的结构可以缓存
    if (url && /\?\d+/.test(url)) {
        use_cache = true;
    }
    if (url === "") url = 'https://assets.ppy.sh/beatmaps/' + beatmapset?.id + '/covers/' + type + '.jpg'
    return await readNetImage(url, use_cache, default_image_path)
}


/**
 * 获得难度背景 v5
 * @param obj 成绩，也可以是 beatmap，这两个类结构刚好一样
 * @param must_full 如果为真，则会在失败时，尝试获取 fullsize 的图片
 * @returns {Promise<string>}
 */
export async function getDiffBackground(obj = {}, must_full = false) {
    const default_image_path = getImageFromV3('card-default.webp'); // 应该作为最后的兜底

    const bid = obj?.beatmap?.id ?? obj?.beatmap_id;
    const cover_type = must_full ? 'fullsize' : 'cover';

    // 通过环境变量配置的独立背景服务
    if (bid != null && isDiffServiceConfigured()) {
        try {
            const service_path = await getDiffBackgroundFromService(bid, must_full, default_image_path);
            if (service_path) {
                return service_path;
            }
        } catch (e) {
            if (e.response?.status == null) {
                console.warn("背景服务超时", e.message);
            } else if (e.response?.status !== 404) {
                console.warn("背景服务异常", e.response?.status, e.message);
            }
        }
    }

    // 未配置背景服务，或服务不可用/没有获取到背景时，回退到 osu 直连
    try {
        const fallback = await getMapBackground(obj, cover_type);
        return fallback || default_image_path;
    } catch (e) {
        return default_image_path;
    }
}

/**
 * 是否配置了通过环境变量传入的独立背景服务
 * @return {boolean}
 */
function isDiffServiceConfigured() {
    return !isEmptyString(DIFF_HOST) && !isEmptyString(String(DIFF_PORT));
}

/**
 * 独立背景服务的请求地址
 * @param bid
 * @return {string}
 */
function getDiffBackgroundUrl(bid) {
    return `${getDiffBackgroundServiceBaseUrl()}/api/beatmaps/${bid}/background`;
}

/**
 * 独立背景服务的基础地址
 * @return {string}
 */
export function getDiffBackgroundServiceBaseUrl() {
    if (!isDiffServiceConfigured()) {
        return '';
    }
    const port = String(DIFF_PORT).trim();
    return `${DIFF_SCHEME}://${String(DIFF_HOST).trim()}${port ? `:${port}` : ''}`;
}

/**
 * 独立背景服务完整路径模板（不包含鉴权信息）
 * @return {string}
 */
export function getDiffBackgroundUrlTemplate() {
    const base = getDiffBackgroundServiceBaseUrl();
    return base ? `${base}/api/beatmaps/{bid}/background` : '';
}

/**
 * 构造背景服务的请求头。
 * DIFF_AUTH 可填 `admin xxx`（自动补全 Bearer）或完整的 `Bearer admin xxx`。
 * @return {Object}
 */
function getDiffAuthHeaders() {
    if (isEmptyString(DIFF_AUTH)) {
        return {};
    }

    let auth = String(DIFF_AUTH).trim();
    if (/^authentication\s*:/i.test(auth)) {
        auth = auth.slice(auth.indexOf(':') + 1).trim();
    }

    if (!/^bearer\s+/i.test(auth)) {
        if (/^admin(?:\s|:|\.|$)/i.test(auth)) {
            auth = `Bearer ${auth}`;
        } else {
            auth = `Bearer admin ${auth}`;
        }
    }

    return {
        "Authentication": auth,
    };
}

/**
 * 判断响应内容是否为图片
 * @param content_type
 * @param buffer
 * @return {boolean}
 */
function isImageResponse(content_type = '', buffer = Buffer.alloc(0)) {
    if (content_type.includes('image/')) {
        return true;
    }
    if (!buffer || buffer.length < 4) {
        return false;
    }

    return (
        (buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) ||
        (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47) ||
        (buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
            buffer.subarray(8, 12).toString('ascii') === 'WEBP') ||
        buffer.subarray(0, 3).toString('ascii') === 'GIF'
    );
}

/**
 * 从背景服务的文本/JSON 响应中提取背景路径或地址
 * @param value
 * @param depth
 * @return {string|null}
 */
function findDiffBackgroundPath(value, depth = 0) {
    if (typeof value === 'string') {
        const text = value.trim();
        if (!text) {
            return null;
        }
        if (/^(https?:\/\/|data:|HTTP_)/i.test(text)) {
            return text;
        }
        if (text.startsWith('/') || /^[A-Za-z]:[\\/]/.test(text)) {
            return text;
        }
        if (/[\\/].+\.(png|jpe?g|webp|gif|bmp)(\?.*)?$/i.test(text)) {
            return text;
        }
        if (/^[^/\s]+\.(png|jpe?g|webp|gif|bmp)(\?.*)?$/i.test(text)) {
            return text;
        }
        return null;
    }

    if (!value || typeof value !== 'object' || depth > 4) {
        return null;
    }

    const keys = [
        'background', 'background_url', 'bg', 'bg_url',
        'url', 'path', 'image', 'image_url',
        'cover', 'fullsize', 'data', 'result'
    ];

    for (const key of keys) {
        if (value[key] != null) {
            const found = findDiffBackgroundPath(value[key], depth + 1);
            if (found) {
                return found;
            }
        }
    }

    for (const child of Object.values(value)) {
        const found = findDiffBackgroundPath(child, depth + 1);
        if (found) {
            return found;
        }
    }

    return null;
}

/**
 * 从配置的背景服务获取单图背景
 * @param bid
 * @param must_full
 * @param default_image_path
 * @return {Promise<string|null>}
 */
async function getDiffBackgroundFromService(bid, must_full = false, default_image_path = getImageFromV3('card-default.webp')) {
    const cache_key = `diff-bg:${bid}:${must_full ? 'full' : 'cover'}`;
    const cached = await cacheManager.get(cache_key);
    if (cached) {
        if (/^(https?:\/\/|data:)/i.test(cached)) {
            return await readNetImage(cached, true, default_image_path);
        }
        if (await accessAsync(resolveHttpPath(cached))) {
            return cached;
        }
    }

    const res = await getBackgroundFromDatabase(bid);

    const buffer = Buffer.isBuffer(res.data) ? res.data : Buffer.from(res.data ?? '');
    const content_type = String(res.headers?.['content-type'] ?? '').toLowerCase();

    let result = null;

    if (isImageResponse(content_type, buffer)) {
        const file_path = path_util.join(IMG_BUFFER_PATH, `diff-bg-${bid}-${must_full ? 'full' : 'cover'}.webp`);
        try {
            fs.mkdirSync(IMG_BUFFER_PATH, {recursive: true});
            const saved = await saveNetImage(file_path, buffer);
            if (saved) {
                result = toHttpImagePath(file_path);
            }
        } catch (e) {
            console.warn("背景服务：保存图片失败", e.message);
        }
    } else {
        const text = buffer.toString('utf8').trim();
        if (text) {
            let parsed = text;
            if (text.startsWith('{') || text.startsWith('[') || text.startsWith('"')) {
                try {
                    parsed = JSON.parse(text);
                } catch (_) {
                }
            }

            const found = findDiffBackgroundPath(parsed);
            if (found) {
                if (/^https?:\/\//i.test(found)) {
                    result = await readNetImage(found, true, default_image_path);
                } else {
                    result = found;
                }
            }
        }
    }

    if (result) {
        await cacheManager.set(cache_key, result);
    }

    return result;
}

/**
 * 从环境变量配置的背景服务获取谱面背景
 * @return Promise<string>
 */
export async function getBackgroundFromDatabase(bid) {
    const url = getDiffBackgroundUrl(bid);
    console.log(loggerTime(`背景服务请求: ${url}`));
    return await localAxios.get(url, {
        headers: getDiffAuthHeaders(),
        timeout: 2000,
        __no_wait: true,
    });
}

/**
 * 获取玩家头像。如果为空返回 avatar-guest.png
 * @param any 可以是数字，可以是链接，可以是 user 类
 * @param default_image_path
 * @return {Promise<string>}
 */
export async function getAvatar(any, default_image_path = getImageFromV3('avatar-guest.png')) {
    let avatar_url

    if (!any || any === '' ) {
        return default_image_path;
    }

    if (any === "https://a.ppy.sh/") {
        return default_image_path;
    }

    if (any?.avatar_url != null && typeof any.avatar_url === 'string') {
        avatar_url = any.avatar_url
        // 移除原有的 assume_cache = true
    } else if (isNumber(any)) {
        avatar_url = `https://a.ppy.sh/${any}`
    } else if (isNumber(any?.user_id ?? any?.id)) {
        avatar_url = `https://a.ppy.sh/${any?.user_id ?? any?.id}`
    } else if (typeof any === 'string' && !any.startsWith("http")) {
        return any;
    } else {
        avatar_url = String(any)
    }

    // 只要 URL 中包含 "?" 后紧跟至少一位数字即可缓存
    const use_cache = avatar_url != null && /\?\d+/.test(avatar_url);

    return await readNetImage(avatar_url, use_cache, default_image_path);
}

/**
 * 获取玩家横幅。如果为空返回 Banner/c1-c9.webp
 * @param any
 * @param default_image_path
 * @return {Promise<string>}
 */
export async function getBanner(any, default_image_path = getBannerLocal()) {
    const cover_url = any?.cover_url ?? any.cover?.url ?? String(any)

    if (!cover_url.startsWith('http')) {
        return cover_url
    }

    const assume_cache = any?.cover_url != null || any?.cover?.url != null
    const use_cache = assume_cache || /\?\d+/.test(cover_url)

    return await readNetImage(cover_url, use_cache, default_image_path);
}

export async function downloadByFetch(url, buffer_path, default_image_path) {
    try {
        const response = await fetch(url);
        if (!response.ok) {
            console.error(`download error: HTTP ${response.status}: ${response.statusText}`);
            return default_image_path;
        }
        const arrayBuffer = await response.arrayBuffer();
        await fs.promises.writeFile(buffer_path, Buffer.from(arrayBuffer));
        return buffer_path;
    } catch (error) {
        console.error('download error:', error.message);

        return default_image_path;
    }
}

/**
 * 保存并压缩图片
 * @return {Promise<boolean>} 返回最终保存好的本地绝对路径
 */
export async function saveNetImage(buffer_path, buffer, max_width = 1920, max_height = null) {
    if (!buffer) return false
    const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer, 'binary');

    const buffer_processed = await compressLargePicture2Webp(buf, max_width, max_height)

    try {
        await fs.promises.writeFile(buffer_path, buffer_processed);
    } catch (e) {
        console.warn("保存网络图片：写入文件失败：", e);
        return false
    }

    return true;
}

/**
 * 把本地绝对路径转换为 HTTP_ 前缀路径(SVG 渲染服务据此解析回本地文件)。
 * - 已是 data:/http(s):/HTTP_ 前缀的资源直接返回,避免二次加前缀;
 * - 去掉 base 末尾斜杠后再切片,确保相对路径保留前导 /,修正"缺斜杠"问题。
 */
function toHttpImagePath(path) {
    if (typeof path !== 'string' || path.length === 0) {
        return path;
    }

    // 已可直接嵌入 SVG 的资源(数据 URI / 网络地址 / HTTP_ 前缀)原样返回
    if (
        path.startsWith('data:') ||
        path.startsWith('http://') ||
        path.startsWith('https://') ||
        path.startsWith(HTTP_EXPORT_FILE_V3) ||
        path.startsWith(HTTP_IMG_BUFFER_PATH) ||
        path.startsWith(HTTP_OTHER_PATH)
    ) {
        return path;
    }

    const exportBase = EXPORT_FILE_V3 && EXPORT_FILE_V3.replace(/\/+$/, '');
    if (exportBase && path.startsWith(exportBase + '/')) {
        return HTTP_EXPORT_FILE_V3 + path.slice(exportBase.length);
    }

    const imgBase = IMG_BUFFER_PATH && IMG_BUFFER_PATH.replace(/\/+$/, '');
    if (imgBase && path.startsWith(imgBase + '/')) {
        return HTTP_IMG_BUFFER_PATH + path.slice(imgBase.length);
    }

    return HTTP_OTHER_PATH + path;
}

export function getProfileImagePath(source) {
    if (typeof source !== 'string' || !source.trim()) return null;
    if (!path_util.isAbsolute(source) || source.startsWith('//')) return source;
    if (path_util.basename(path_util.dirname(source)) !== 'user-profile') return source;

    const url = toHttpImagePath(source);
    if (url === source) return url;
    return fs.existsSync(source) ? url : null;
}

/**
 * 下载网图或读取本地缓存，统一返回可直接嵌入 SVG 的图片地址。
 * 本地文件映射为 HTTP_ 前缀路径(由 SVG 渲染服务解析回本地文件),
 * 网络地址 / data URI 原样返回。
 * @return {Promise<string>} 图片地址(data: / http(s): / HTTP_ 前缀路径)
 */
export async function readNetImage(
    path = '',
    use_cache = true,
    default_image_path = getImageFromV3('beatmap-DLfailBG.webp'),
    max_width = 1920,
    max_height = null
) {
    path = await readNetImageWrapper(path, use_cache, default_image_path, max_width, max_height);
    return toHttpImagePath(path);
}

async function readNetImageWrapper(
    path,
    use_cache,
    default_image_path,
    max_width,
    max_height
) {
    const error_path = getImageFromV3('error.png');
    const loadDefault = () => default_image_path || error_path;

    if (path == null) return loadDefault();

    // 如果本身就是本地路径，直接返回原路径
    if (!path.startsWith("http")) {
        return path;
    }

    if (path.endsWith('avatar-guest.png')) {
        return getImageFromV3('avatar-guest.png');
    }

    const buffer_name = MD5.copy().update(path).digest('hex');
    const buffer_path = path_util.join(IMG_BUFFER_PATH, buffer_name);

    if (use_cache === true) {
        const cached = await cacheManager.fetch(buffer_name, async () => {

            if (await accessAsync(buffer_path)) {
                return buffer_path;
            }

            let req;
            try {
                req = await axios.get(path, {
                    responseType: 'arraybuffer',
                    timeout: 10000,
                    proxy: false,
                    httpsAgent: getProxyAgent(),
                    httpAgent: getProxyAgent()
                });
            } catch (e) {
                console.error("网图：下载失败", e.message);
            }

            if (req && req.status === 200 && req.data) {
                await saveNetImage(buffer_path, req.data, max_width, max_height);
                return buffer_path;
            }

            return null;
        });

        if (cached) {
            return cached;
        }
    } else {
        let req;
        try {
            req = await axios.get(path, {
                responseType: 'arraybuffer',
                timeout: 10000,
                proxy: false,
                httpsAgent: getProxyAgent(),
                httpAgent: getProxyAgent()
            });
        } catch (e) {
            console.error("网图：下载失败", e.message);
        }

        if (req && req.status === 200 && req.data) {
            return binary2Base64Text(req.data);
        }
    }

    return loadDefault();
}

/**
 * 在搜索字符串的末尾位置插入
 * @param {string} base 模板
 * @param {string} insert 要插入的内容
 * @param {string} search 要查找的内容
 * @return {string}
 */
function insertAfter(base, insert, search) {
    const index = base.indexOf(search);
    if (index === -1) return base;

    const insertPosition = index + search.length;
    return base.substring(0, insertPosition) + insert + base.substring(insertPosition);
}

/**
 * 升级后的 replace 方法
 * - 这样能尽量少地使用正则匹配大量字符
 * - 这里是插入在“要查找的内容”之后（如果输入的正则是零宽正向回顾断言，(?<=）
 * @param {string} base 模板
 * @param {string | number} insert 要插入的内容
 * @param {string | RegExp} search 要查找的内容
 * @return {string}
 */
function replaceAfter(base = '', insert, search) {
    const ins = insert?.toString()
    const sea = search.toString()
    const reg_has_assert = /\(\?<=(.+)\)/

    if (search instanceof RegExp) {
        // 处理正则表达式的情况
        if (sea.includes('(?<=')) {
            // 提取回顾断言中的实际内容
            const match = sea.match(reg_has_assert);

            if (match) {
                const real_search_content = match[1];
                const real_search = real_search_content
                    .replace(/\\"/g, '"')        // 还原双引号
                    .replace(/\\\(/g, '(')       // 还原左括号
                    .replace(/\\\)/g, ')')       // 还原右括号
                    .replace(/\\\\/g, '\\');     // 还原反斜杠

                return insertAfter(base, ins, real_search);
            }
        }
        // 其他正则情况使用原生的 replace
        return base.replace(search, ins);
    } else if (sea.startsWith('${')) {
        // 需要替换的字符串情况
        return base.replace(search, ins);
    } else {
        // 字符串情况
        return insertAfter(base, ins, search);
    }
}

/**
 * 注意，后放的在前面渲染，显示上会靠后
 * @param texts
 * @return {string}
 */
export function getTexts(texts = []) {
    let t = ''

    for (const text of texts.reverse()) {
        t += text
    }

    return t
}

/**
 * 设置文字。注意这个方法有性能损失，请尽量避免大量操作，尽量一次完成
 * @param {string} base
 * @param {string | number} replace
 * @param {string | RegExp} regex
 * @return {string}
 */
export function setText(base = '', replace = '', regex = /.*/) {
    return replaceAfter(base, replace, regex);
}


/**
 * 设置文字。注意这个方法有性能损失，请尽量避免大量操作，尽量一次完成
 * @param {string} base
 * @param {number[] | string[]} replaces 注意，越靠后图层越靠下
 * @param {string | RegExp} regex
 * @return {string}
 */
export function setTexts(base = '', replaces = [''], regex = /.*/) {
    if (Array.isArray(replaces)) {
        let rep = ''

        for (const i in replaces) {
            const v = replaces[replaces?.length - 1 - i]

            rep += (v?.toString() + '\n')
        }

        return replaceAfter(base, rep, regex);
    } else if (typeof replaces == "string") {
        return replaceAfter(base, replaces, regex);
    }
    return base;
}

/**
 * 设置图像。注意这个方法有性能损失，请尽量避免大量操作，尽量一次完成
 * @param base 要被放入的 svg
 * @param x 宽度
 * @param y 宽度
 * @param w 宽度
 * @param h 宽度
 * @param image 图像链接，必填。如果是网络 URI，则需要在父类 await 一下（别这么做
 * @param regex 正则，确定插入位置
 * @param opacity 不透明度，一般为 1
 * @param ratio 贴合的逻辑。一般为 xMidYMid slice/meet，前者是尽量裁切来填充空白，后者是达到要求即可
 * @param rotate90 是否顺时针旋转 90 度
 */
export function setImage(base = '', x = 0, y = 0, w = 100, h = 100, image = '', regex = /.*/, opacity = 1, ratio = "xMidYMid slice", rotate90 = false) {
    let replace

    if (image != null) {
        if (x === 0 && y === 0) {
            replace = `<image width="${w}" height="${h}" xlink:href="${image}" style="opacity: ${opacity}" preserveAspectRatio="${ratio}" vector-effect="non-scaling-stroke"/>`
        } else if (!rotate90) {
            replace = `<image width="${w}" height="${h}" transform="translate(${x} ${y})" xlink:href="${image}" style="opacity: ${opacity}" preserveAspectRatio="${ratio}" vector-effect="non-scaling-stroke"/>`
        } else {
            // 注意这里 h w 是反的，因为转了 90 度
            replace = `<g transform="translate(${x} ${y}) rotate(270)"> <image width="${h}" height="${w}" xlink:href="${image}"  style="opacity: ${opacity}" preserveAspectRatio="${ratio}" vector-effect="non-scaling-stroke"/> </g>`
        }
    } else {
        return base;
    }

    return replaceAfter(base, replace, regex);
}

/**
 * 也可以用 PanelDraw 的 Image
 * @param x
 * @param y
 * @param w
 * @param h
 * @param image
 * @param opacity
 * @param ratio
 * @return {string}
 */
export function getImage(x = 0, y = 0, w = 100, h = 100, image = '', opacity = 1, ratio = "xMidYMid slice") {
    if (!image) return '';

    return PanelDraw.Image(x, y, w, h, image, opacity, ratio);
}

/**
 * 设置 svg 块。注意这个方法有性能损失，请尽量避免大量操作，尽量一次完成
 * 如果不需要修改位置，用 setText 就行
 */
export function setSvgBody(base = '', x = 0, y = 0, replace = '', reg = /.*/) {
    if (x !== 0 || y !== 0) {
        return base.replace(reg, `<g transform="translate(${x} ${y})">` + replace + '</g>');
    } else {
        return setText(base, replace, reg)
    }
}

/**
 * 设置 svg 块。
 */
export function getSvgBody(x = 0, y = 0, body = '') {
    return `<g transform="translate(${x} ${y})">${body}</g>`;
}

export function getSvg(body = '', x = 0, y = 0, w = 1920, h = 1080, fill = 'white', viewbox_w = w, viewbox_h = h) {
    if (isEmptyString(body)) {
        return ''
    }

    return `<svg x="${x}" y="${y}" width="${w}" height="${h}" style="fill: ${fill};" viewBox="0 0 ${viewbox_w} ${viewbox_h}">
${body}
</svg>`;
}

/**
 * 旋转中心通常是 body 的一半宽高
 * @param body
 * @param cx
 * @param cy
 * @param angle 角度制
 * @return {string}
 */
export function rotateSvgBody(body = '', cx = 0, cy = 0, angle = 0) {
    return `<g transform="translate(${cx}, ${cy}) rotate(${angle}) translate(${-cx}, ${-cy})">
        ${body}
  </g>`
}

/**
 * @param {null|string} svg
 * @return {string}
 */
export function getBody(svg = '') {
    const contentMatch = svg.match(/<svg[^>]*>([\s\S]*?)<\/svg>/i);

    return contentMatch ? contentMatch[1].toString() : '<path d=";"></path>';
}

// 数字处理并显示

/**
 * 第二版处理数字。如果要分开，请使用 floors
 * @param number 数字
 * @param level 保留的位数，如果是负数，则是按多少位分割。正数用于小数，负数用于特别大的数
 * @param sub_level 不同的分支等级
 * - 0 无变化，
 * - -1 尽可能缩短，
 * - -2 在 0-1 区间时，不显示整数的 0
 * - 1 补足 7 位
 * - 2 留空格
 * - 3 附加输出分好的整数部分和小数部分，
 * @returns {string}
 */
export function floor(number = 0, level = 0, sub_level = 0) {
    const r = floors(number, level, sub_level)
    return r.integer + r.decimal
}

/**
 * 第二版处理数字
 * @param number 数字
 * @param level 保留的位数，如果是负数，则是按多少位分割。正数用于小数，decimal
 * @param sub_level 不同的分支等级
 * - 0 无变化，
 * - -1 尽可能缩短，
 * - -2 在 0-1 区间时，不显示整数的 0
 * - 1 补足 7 位
 * - 2 留空格
 * - 3 附加输出分好的整数部分和小数部分，
 * @returns {{integer: string, decimal: string, int: number, dec: number} | {integer: string, decimal: string}}
 */
export function floors(number = 0, level = 0, sub_level = 0) {
    return floorOrRound(number, level, sub_level, false)
}

/**
 * 第二版处理数字。如果要分开，请使用 rounds
 * @param number 数字
 * @param level 保留的位数，如果是负数，则是按多少位分割。正数用于小数，负数用于特别大的数
 * @param sub_level 不同的分支等级
 * - 0 无变化，
 * - -1 尽可能缩短，
 * - -2 在 0-1 区间时，不显示整数的 0
 * - 1 补足 7 位
 * - 2 留空格
 * - 3 附加输出分好的整数部分和小数部分，
 * @returns {string}
 */
export function round(number = 0, level = 0, sub_level = 0) {
    const r = rounds(number, level, sub_level)
    return r.integer + r.decimal
}

/**
 * 第二版处理数字
 * @param number 数字
 * @param level 保留的位数，如果是负数，则是按多少位分割。正数用于小数，decimal
 * @param sub_level 不同的分支等级
 * - 0 无变化，
 * - -1 尽可能缩短，
 * - -2 在 0-1 区间时，不显示整数的 0
 * - 1 补足 7 位
 * - 2 留空格
 * - 3 附加输出分好的整数部分和小数部分，
 * @returns {{integer: string, decimal: string, int: number, dec: number} | {integer: string, decimal: string}}
 */
export function rounds(number = 0, level = 0, sub_level = 0) {
    return floorOrRound(number, level, sub_level, true)
}

function floorOrRound(input = 0, level = 0, sub_level = 0, is_round = false) {
    if (isNotNumber(input)) return {
        integer: (input || '') + '',
        decimal: '',
        int: 0,
        dec: 0,
    }

    // 1. 提取符号
    const sign = input < 0 ? '-' : '';
    let number = Math.abs(input);

    let int_str;
    let dec_str;

    // 尽可能缩短
    if (sub_level === -1) {
        {
            const s0 = '0.';
            const s1 = number.toString().slice(0, 1) + '.';
            const s2 = number.toString().slice(0, 2);

            if (number < Math.pow(10, 3)) {
                int_str = Math.floor(number).toString();
            } else if (number < Math.pow(10, 4)) {
                int_str = s1;
            } else if (number < Math.pow(10, 5)) {
                int_str = s2;
            } else if (number < Math.pow(10, 6)) {
                int_str = s0;
            } else if (number < Math.pow(10, 7)) {
                int_str = s1;
            } else if (number < Math.pow(10, 8)) {
                int_str = s2;
            } else if (number < Math.pow(10, 9)) {
                int_str = s0;
            } else if (number < Math.pow(10, 10)) {
                int_str = s1;
            } else if (number < Math.pow(10, 11)) {
                int_str = s2;
            } else if (number < Math.pow(10, 12)) {
                int_str = s0;
            } else if (number < Math.pow(10, 13)) {
                int_str = s1;
            } else if (number < Math.pow(10, 14)) {
                int_str = s2;
            } else if (number < Math.pow(10, 15)) {
                int_str = s0;
            } else if (number < Math.pow(10, 16)) {
                int_str = s1;
            } else {
                int_str = Math.floor(number).toString()
            }
        }

        {
            const u = unit(number, -1);
            const s0 = Math.floor(number).toString().slice(0, 1);
            const s1 = Math.floor(number).toString().slice(1, 2);

            if (number < Math.pow(10, 3)) {
                dec_str = u;
            } else if (number < Math.pow(10, 4)) {
                dec_str = s1 + u;
            } else if (number < Math.pow(10, 5)) {
                dec_str = u;
            } else if (number < Math.pow(10, 6)) {
                dec_str = s0 + u;
            } else if (number < Math.pow(10, 7)) {
                dec_str = s1 + u;
            } else if (number < Math.pow(10, 8)) {
                dec_str = u;
            } else if (number < Math.pow(10, 9)) {
                dec_str = s0 + u;
            } else if (number < Math.pow(10, 10)) {
                dec_str = s1 + u;
            } else if (number < Math.pow(10, 11)) {
                dec_str = u;
            } else if (number < Math.pow(10, 12)) {
                dec_str = s0 + u;
            } else if (number < Math.pow(10, 13)) {
                dec_str = s1 + u;
            } else if (number < Math.pow(10, 14)) {
                dec_str = u;
            } else if (number < Math.pow(10, 15)) {
                dec_str = s0 + u;
            } else if (number < Math.pow(10, 16)) {
                dec_str = s1 + u;
            } else {
                dec_str = '';
            }
        }
    } else if (level >= 0) {
        // 3.02 -> 3 / 0.02000000004

        const u = unit(number, 0)

        while (number >= 1000 || number <= -1000) {
            number /= 1000;
        }

        let int = Math.trunc(number)

        let dec

        if (is_round) {
            dec = Math.round(Math.abs(number - int) * Math.pow(10, level)) / Math.pow(10, level)

            // 1.95 ->lv.1-> 1 / 1, 因此需要进位
            if (Math.abs(dec) >= 1 - Math.pow(10, -level)) {
                if (int < 0) {
                    int--
                } else {
                    int++
                }
                dec = 0
            }
        } else {
            dec = Math.floor(Math.abs(number - int) * Math.pow(10, level)) / Math.pow(10, level)

            // floor 不需要进位
        }

        if (int !== 0 || sub_level !== -2) {
            int_str = int.toString()
            dec_str = dec.toString().slice(2, 2 + level)

            // 修复：必须重新赋值 dec_str 否则遇到 0 结尾会死循环
            while (dec_str.length > 0 && dec_str.charAt(dec_str.length - 1) === '0') {
                dec_str = dec_str.slice(0, dec_str.length - 1)
            }

            if (dec_str.length > 0) {
                int_str += '.'
                dec_str += u
            } else {
                dec_str = u
            }
        } else {
            // sub_level === -2 且 整数部分为 0 的情况
            let dec_val = dec.toString().slice(2, 2 + level)

            // 修复：必须重新赋值，避免死循环
            while (dec_val.length > 0 && dec_val.charAt(dec_val.length - 1) === '0') {
                dec_val = dec_val.slice(0, dec_val.length - 1)
            }

            // 修复：正确处理小数点和负号
            if (dec_val.length > 0) {
                int_str = sign + '.' + dec_val
            } else {
                int_str = sign + '0'
            }

            dec_str = u
        }
    } else {
        const str = (sub_level === 1) ? Math.floor(number).toString().padStart(7, '0') : Math.floor(number).toString()
        const times = Math.abs(level)

        let s = 0;

        if (number < Math.pow(10, times)) {
            s = Math.floor(number).toString().length
        } else if (number < Math.pow(10, 2 * times)) {
            s = -times; //5671 1234 -> 1234
        } else if (number < Math.pow(10, 3 * times)) {
            s = -2 * times; //794 5671 1234 -> 5671 1234
        } else if (number < Math.pow(10, 4 * times)) {
            s = -3 * times; //794 5671 1234 0000 -> 5671 1234 0000
        } else if (number < Math.pow(10, 5 * times)) {
            s = -4 * times;
        }

        int_str = str.slice(0, s)
        dec_str = str.slice(s)

        // 加空格
        if (sub_level === 2) {
            let space_str = "";

            for (const i in dec_str) {
                if (i % 4 === 0) {
                    space_str += " ";
                }

                space_str += dec_str.charAt(i);
            }

            dec_str = space_str
        }
    }

    const final_sign = (int_str === '0' && (dec_str === '' || /^0+$/.test(dec_str))) ? '' : sign;

    if (sub_level === 3) {
        return {
            integer: final_sign + int_str,
            decimal: dec_str,
            int: parseInt(final_sign + int_str, 10),
            dec: parseFloat('0.' + dec_str), // 小数部分通常不带符号
        }
    } else {
        return {
            integer: final_sign + int_str,
            decimal: dec_str,
        }
    }
}

/**
 * 重写了获取单位的逻辑
 * @param number 数字
 * @param pattern 种类，0 常规，-1 缩短，1 中文语境
 * @returns {string}
 */
function unit(number = 0, pattern = 0) {
    const num = Math.abs(number)

    switch (pattern) {
        case 0: {
            if (num < Math.pow(10, 3)) {
                return '';
            } else if (num < Math.pow(10, 6)) {
                return 'K';
            } else if (num < Math.pow(10, 9)) {
                return 'M'; //Million
            } else if (num < Math.pow(10, 12)) {
                return 'B'; //Billion
            } else if (num < Math.pow(10, 15)) {
                return 'T'; //Trillion
            } else if (num < Math.pow(10, 18)) {
                return 'Q'; //Quadrillion
            } else if (num < Math.pow(10, 21)) {
                return 'U'; //Quintillion
            } else if (num < Math.pow(10, 24)) {
                return 'S'; //Sextillion
            } else {
                return 'Z' //Zillion 反正很多
            }
        }

        case -1: {
            if (num < Math.pow(10, 3)) { //0.1K，但是数据还没到1K的位置，就给100了
                return '';
            } else if (num < Math.pow(10, 5)) { // 1000 -> 1.0K 99 000 -> 99K 从这开始，和上面相比就要减一了
                return 'K';
            } else if (num < Math.pow(10, 8)) {
                return 'M';
            } else if (num < Math.pow(10, 11)) {
                return 'B';
            } else if (num < Math.pow(10, 14)) {
                return 'T';
            } else if (num < Math.pow(10, 17)) {
                return 'Q';
            } else if (num < Math.pow(10, 20)) {
                return 'U';
            } else if (num < Math.pow(10, 23)) {
                return 'S';
            } else {
                return 'Z'
            }
        }

        case 1: {
            if (num < Math.pow(10, 4)) {  //level==1->100 level==2->1000
                return '';
            } else if (num < Math.pow(10, 8)) {
                return 'w'; //万
            } else if (num < Math.pow(10, 12)) {
                return 'e'; //亿
            } else if (num < Math.pow(10, 16)) {
                return 'ew'; //亿万
            } else if (num < Math.pow(10, 20)) {
                return 'ee'; //亿亿
            } else {
                return ''
            }
        }

        default:
            return ''
    }
}

export function getRatioString(ratio = 0) {
    // Handle non-numeric or special cases first
    if (typeof ratio !== 'number' || Number.isNaN(ratio) || ratio === 0) {
        return '0';
    }

    if (!Number.isFinite(ratio)) {
        return 'Infinity';
    }

    // Ensure positive ratio for consistent formatting
    const isNegative = ratio < 0;
    const absRatio = Math.abs(ratio);

    let ratioText;

    if (absRatio < 0.9) {
        ratioText = `1 : ${floor(1 / absRatio, 1)}`;
    } else if (absRatio <= 1) {
        ratioText = `1 : ${floor(1 / absRatio, 2)}`;
    } else if (absRatio <= 1.1) {
        ratioText = `${floor(absRatio, 2)} : 1`;
    } else {
        ratioText = `${floor(absRatio, 1)} : 1`;
    }

    // Add minus sign for negative ratios
    return isNegative ? `-${ratioText}` : ratioText;
}

/**
 * @function 修整数组，太短则在前面补0，太长则卡掉前面的
 * @return {[]} 返回裁剪好的数组
 * @param arr 需要裁剪的数组
 * @param target_length 需要的数组长度
 * @param direction 如果是真，则在前面补，如果是假，则在后面补
 * @param empty_object {Object}
 */
export function modifyArrayToFixedLength(arr = [0], target_length = 0, direction = true, empty_object = 0) {
    if (arr.length < target_length) {
        for (let i = (target_length - arr.length); i > 0; i--) {
            if (direction) arr.unshift(empty_object);
            else arr.push(empty_object);
        }
        return arr;

    } else {
        if (direction) return arr.slice(arr.length - target_length);
        else return arr.slice(-target_length);
    }
}

/**
 * @function 取最大值数组，太短则在前面 (false是后面) 补0，太长则取最大值，继承于DataUtil: get group 26方法
 * @return {Number[]} 返回处理好的数组
 * @param arr 需要处理的数组
 * @param target_length 需要的数组长度
 * @param direction 方向，如果是真截断前面的
 */
export function maximumArrayToFixedLength(arr = [0], target_length = 0, direction = true) {
    if (arr.length < target_length) {
        for (let i = target_length - arr.length; i > 0; i--) {
            direction ? arr.unshift(0) : arr.push(0);
        }
        return arr;

    } else {
        const steps = (arr.length - 1) / (target_length - 1);
        let out = [arr[0]];
        let stepSum = steps;
        let maxItem = 0;
        arr.forEach((item, i) => {
            if (i < stepSum) {
                maxItem = Math.max(maxItem, item);
            } else {
                out.push(Math.max(maxItem, arr[i]));
                maxItem = 0;
                stepSum += steps;
            }
        })

        //有时候最后一位取不到，只能靠这个方法来解决了
        if (out.length < target_length) out.push(arr[arr.length - 1])

        return out;
    }
}

export const averageArrayToFixedLength = (data, length = 1) => {
    const result = [];
    const bucketSize = data.length / length;

    for (let i = 0; i < length; i++) {
        const start = Math.floor(i * bucketSize);
        const end = Math.floor((i + 1) * bucketSize);

        // 提取当前桶的数据
        const bucket = data.slice(start, end);
        // 计算平均值
        const avg = bucket.reduce((sum, val) => sum + val, 0) / bucket.length;
        result.push(avg);
    }
    return result;
};

const MODE_TO_RULESET_ID = {
    'osu': 0,
    'o': 0,
    '0': 0,
    'taiko': 1,
    't': 1,
    '1': 1,
    'catch': 2,
    'fruits': 2,  // catch 的别名
    'c': 2,
    'f': 2,
    '2': 2,
    'mania': 3,
    'm': 3,
    '3': 3,
};

const NUM_TO_MODE = {
    '-1': 'default',
    '0': 'osu',
    '1': 'taiko',
    '2': 'catch',
    '3': 'mania'
};

const MAPPING_BY_LEVEL = {
    '-2': { osu: 0, taiko: 1, fruits: 2, catch: 2, mania: 3, _default: 0 },
    '-1': { osu: '\uE800', taiko: '\uE803', fruits: '\uE801', catch: '\uE801', mania: '\uE802', _default: '' },
    '1':  { osu: 'o', taiko: 't', fruits: 'c', catch: 'c', mania: 'm', _default: '?' },
    '2':  { osu: 'osu!standard', taiko: 'osu!taiko', fruits: 'osu!catch', catch: 'osu!catch', mania: 'osu!mania', _default: 'default' }
};

/**
 * @function 格式化游戏模式
 * @return {number|string} 游戏模式
 * @param {number|string} mode 将被格式化的游戏模式，osu taiko catch mania
 * @param level 等级，0为不变，2为全写 osu!standard，-1为获取他们的unicode字符 \uE801，1为简写 o t m c，-2 获取他们的 mode int
 * @param default_mode
 */
export function getGameMode(mode = '', level = 0, default_mode = 'default') {
    let mode_str;

    if (typeof mode === 'number') {
        if (level === -2) return mode;
        mode_str = NUM_TO_MODE[mode] || 'osu';
    } else if (typeof mode === 'string') {
        const ruleset_id = (MODE_TO_RULESET_ID[mode] ?? -1)

        mode_str = NUM_TO_MODE[ruleset_id] ?? mode.toLowerCase();
    } else {
        return default_mode;
    }

    if (mode_str === 'default') return default_mode;

    const level_map = MAPPING_BY_LEVEL[level];

    if (level_map) {
        return level_map[mode_str] ?? level_map._default;
    }

    return mode_str;
}

export function getConvertedMode(mode = '', beatmap_mode = '') {
    const cm = MODE_TO_RULESET_ID?.[mode] ?? 0

    const bm = MODE_TO_RULESET_ID?.[beatmap_mode] ?? 0

    if (bm === 0) {
        return cm
    } else {
        return bm
    }
}

/**
 * @function 拆分svg头尾，只保留身体，方便插入
 */
export function removeSvgHeader(V3Path = '') {
    let reg1 = '<?xml version="1.0" encoding="UTF-8"?>';
    let reg2 = /<svg?[A-Za-z0-9"=:.\/ ]*>?/;
    let reg3 = '</svg>'

    return fs.readFileSync(V3Path, "utf-8")
        .replace(reg1, '')
        .replace(reg2, '')
        .replace(reg3, '');
}

/**
 * 获取谱面状态的英文
 * @param ranked
 * @param {number} ranked 谱面状态，是那个数字
 */

export function getMapStatus(ranked = 0) {
    switch (ranked) {
        case -2:
            return 'Graveyard';
        case -1:
            return 'WIP';
        case 0:
            return 'Pending';
        case 1:
            return 'Ranked';
        case 2:
            return 'Approved';
        case 3:
            return 'Qualified';
        case 4:
            return 'Loved';
        default:
            return '';
    }
}

/**
 * @function 获取谱面状态的路径
 * @param {number, String} status 谱面状态，可以是数字可以是字符串
 */
export function getMapStatusImage(status = 0) {
    // 1. 统一转换为小写字符串或保留原数字
    const key = typeof status === 'string' ? status.toLowerCase().trim() : status;

    // 2. 建立状态与图片名称的映射关系
    const statusMap = {
        // 数字状态
        '-2': 'object-beatmap-unranked.png', // graveyarded
        '-1': 'object-beatmap-unranked.png', // wip
        '0': 'object-beatmap-unranked.png', // pending
        '1': 'object-beatmap-ranked.png',
        '2': 'object-beatmap-ranked.png',   // approved
        '3': 'object-beatmap-qualified.png',
        '4': 'object-beatmap-loved.png',

        // 字符串状态
        'ranked': 'object-beatmap-ranked.png',
        'approved': 'object-beatmap-ranked.png',
        'qualified': 'object-beatmap-qualified.png',
        'loved': 'object-beatmap-loved.png',
        '': 'error.png'
    };

    // 3. 检查是否存在精确映射，否则走兜底逻辑
    let path = statusMap[key];

    if (path === undefined) {
        path = typeof status === 'string' ? 'object-beatmap-unranked.png' : 'error.png';
    }

    return getImageFromV3(path);
}

//获取现在的时间 (UTC+8)
export function getNowTimeStamp() {
    return moment().format("YYYY-MM-DD HH:mm:ss[ +8]");
}

/**
 * 如果传入 XX，会返回 XX 对应的路径
 * @param code
 * @return {Promise<string|null>}
 */
export async function getFlagFile(code = "CN") {
    let flag_path = `${FLAG_PATH}/${code}`;
    const is_svg = code !== 'XX'

    const cached = await cacheManager.fetch(`flag_${code}`, async () => {

        if (await accessAsync(flag_path)) {
            return is_svg ? await fs.promises.readFile(flag_path, 'utf-8') : flag_path;
        }

        const extension = is_svg ? 'svg' : 'png';

        const bit_flag = 0x1f1e6;
        const char_code_A = 65;
        const n_1 = bit_flag + code.charCodeAt(0) - char_code_A;
        const n_2 = bit_flag + code.charCodeAt(1) - char_code_A;
        const url = `https://osu.ppy.sh/assets/images/flags/${n_1.toString(16)}-${n_2.toString(16)}.${extension}`;
        let req;
        try {
            req = await osuAxios.get(url, {responseType: 'arraybuffer'});
        } catch (e) {
            console.error(`国旗：下载失败 [${code}]`, e.message);
        }

        if (req && req.status === 200 && req.data) {
            await saveNetImage(flag_path, req.data);

            return is_svg ? req.data.toString('utf-8') : flag_path;
        }

        return null;
    });

    return cached || null;
}

const HAS_TW_IMAGE = testImageFromV3('flag-TW.png');

if (!HAS_TW_IMAGE) {
    console.info(`[util] 没有找到默认的台湾地区旗: ${getLocalPathFromV3('flag-TW.png')}，将默认使用五星红旗`);
}

/**
 * @param code {string|null}
 * @param x
 * @param y
 * @param h
 * @return {Promise<string>}
 */
export async function getFlagPath(code = "CN", x, y, h = 30) {
    if (typeof code != 'string' || isEmptyString(code)) return '';

    let c = code.toUpperCase();

    //避免腾讯封掉青天白日旗
    if (c === "TW") {
        const image = getImageFromV3('flag-TW.png')

        if (HAS_TW_IMAGE) {
            return getImage(x - 2, y + 4 + 2, (h - 4) * 1.5, h - 4, image, 1, "xMidYMid slice")
        } else {
            c = "CN"
        }
    }

    if (c === 'XX') {
        const xx_path = await getFlagFile('XX');
        if (!xx_path) return '';

        return getImage(x - 2, y + 4 + 2, (h - 4) * 1.5, h - 4, xx_path, 1, "xMidYMid slice");
    } else {
        const flag_file = await getFlagFile(code);
        if (!flag_file) return '';

        const len = flag_file.length;
        const scale = h / 30;
        return `<g transform="translate(${x} ${y}) scale(${scale})">${flag_file.substring(60, len - 6)}</g>`;
    }
}

/**
 * 获取格式化的时间，并按东八区的形式输出
 * @param time
 * @param format_from
 * @param format_to
 * @param delta_hours
 * @returns {string}
 */
export function getFormattedTime(time = '', format_to = 'YYYY-MM-DD HH:mm:ss [+8]', format_from = 'YYYY-MM-DD[T]HH:mm:ss[Z]', delta_hours = 8) {
    return moment(time, format_from).add(delta_hours, 'hours').format(format_to);
}


/**
 * 获取短版时间差
 * @param compare 需要与 now 对比的时间
 * @param is_short 采用短版输出的等级，0-两字母，1-稍微缩短，2-完整
 * @return {string} 时间差
 */
export function getTimeDifferenceShort(compare = '', is_short = 1) {
    return getTimeDifference(compare, 'YYYY-MM-DD[T]HH:mm:ss[Z]', moment().subtract(8, "hours"), is_short);
}

/**
 * 获取时间差
 * @param compare 需要与 now 对比的时间
 * @param format 格式
 * @param now 这个时间是 UTC 时间。如果你输入的时间已经是本地时间（北京时间），这里需要输入 moment();
 * @param is_short 采用短版输出的等级，0-两字母，1-稍微缩短，2-完整
 * @return {string} 时间差
 */
export function getTimeDifference(compare = '', format = 'YYYY-MM-DD[T]HH:mm:ss[Z]', now = moment().subtract(8, "hours"), is_short = 0) {
    const compare_moment = moment(compare, format);

    if (compare_moment == null) return '-';

    const years = compare_moment.diff(now, "years");
    const months = compare_moment.diff(now, "months");
    const days = compare_moment.diff(now, "days");
    const hours = compare_moment.diff(now, "hours");
    const minutes = compare_moment.diff(now, "minutes");

    if (is_short === 2) {
        if (Math.abs(years) > 0) {
            if (Math.abs(years) > 1) {
                return years + 'years';
            } else {
                return years + 'year';
            }
        } else if (Math.abs(months) > 0) {
            if (Math.abs(months) > 1) {
                return months + 'months';
            } else {
                return months + 'month';
            }
        } else if (Math.abs(days) > 0) {
            if (Math.abs(days) > 1) {
                return days + 'days';
            } else {
                return days + 'day';
            }
        } else if (Math.abs(hours) > 0) {
            if (Math.abs(hours) > 1) {
                return hours + 'hours';
            } else {
                return hours + 'hour';
            }
        } else if (Math.abs(minutes) > 0) {
            if (Math.abs(minutes) > 1) {
                return minutes + 'minutes';
            } else {
                return minutes + 'minute';
            }
        } else {
            return 'now';
        }
    } else if (is_short === 1) {
        if (Math.abs(years) > 0) {
            if (Math.abs(years) > 1) {
                return years + 'yrs';
            } else {
                return years + 'yr';
            }
        } else if (Math.abs(months) > 0) {
            if (Math.abs(months) > 1) {
                return months + 'mos';
            } else {
                return months + 'mo';
            }
        } else if (Math.abs(days) > 0) {
            if (Math.abs(days) > 1) {
                return days + 'dys';
            } else {
                return days + 'dy';
            }
        } else if (Math.abs(hours) > 0) {
            if (Math.abs(hours) > 1) {
                return hours + 'hrs';
            } else {
                return hours + 'hr';
            }
        } else if (Math.abs(minutes) > 0) {
            if (Math.abs(minutes) > 1) {
                return minutes + 'mins';
            } else {
                return minutes + 'min';
            }
        } else {
            return 'now';
        }
    } else {
        if (Math.abs(years) > 0) {
            return years + 'y';
        } else if (Math.abs(months) > 0) {
            return months + 'mo';
        } else if (Math.abs(days) > 0) {
            return days + 'd';
        } else if (Math.abs(hours) > 0) {
            return hours + 'h';
        } else if (Math.abs(minutes) > 0) {
            return minutes + 'm';
        } else {
            return 'now';
        }
    }
}

/**
 *
 * @param seconds
 * @returns {{minute: string, seconds: string}}
 */
export const getTime = (seconds = 0) => {
    const m = Math.floor(seconds / 60).toString()
    const s = (seconds % 60).toString().padStart(2, '0')
    return {
        minute: m,
        seconds: s,
    }
}

/**
 * 获取从秒转换成dhms的时间，如果要获取 分:秒 的格式，请使用 getTime
 * @param seconds 秒
 * @param has_whitespace
 * @return {string} 时间字符串，比如 3d5h20m 只有到 minute 的等级时才会有 s
 */
export const getTimeByDHMS = (seconds = 0, has_whitespace = false) => {
    return _getTimeByDHMS(seconds, has_whitespace).b + _getTimeByDHMS(seconds, has_whitespace).m
}

//获取从秒转换成dhms的时间
export const getTimeByDHMSLarge = (seconds = 0, has_whitespace) => {
    return _getTimeByDHMS(seconds, has_whitespace).b
}

//获取从秒转换成dhms的时间
export const getTimeByDHMSSmall = (seconds = 0, has_whitespace) => {
    return _getTimeByDHMS(seconds, has_whitespace).m
}

//获取从秒转换成dhms的时间
const _getTimeByDHMS = (seconds = 0, has_whitespace = false) => {
    let pt_b = '-';
    let pt_m = '';
    if (seconds != null && seconds > 0) {
        const s = Math.abs(seconds);

        const days = Math.floor(s / 86400);
        const hours = Math.floor((s % 86400) / 3600);
        const minutes = Math.floor((s % 3600) / 60);
        const sec = s % 60;

        if (has_whitespace) {
            if (days > 0) {
                pt_b = days.toString();
                pt_m = 'd ' + hours + 'h ' + minutes + 'm';
            } else if (hours > 0) {
                pt_b = hours.toString();
                pt_m = 'h ' + minutes + 'm';
            } else if (minutes > 0) {
                pt_b = minutes.toString();
                pt_m = 'm ' + sec + 's';
            } else if (sec > 0) {
                pt_b = sec.toString();
                pt_m = 's';
            } else if (hours > -1) {
                pt_b = '0';
                pt_m = 's';
            } else {
                pt_b = '-';
                pt_m = '';
            }
        } else {
            if (days > 0) {
                pt_b = days.toString();
                pt_m = 'd' + hours + 'h' + minutes + 'm';
            } else if (hours > 0) {
                pt_b = hours.toString();
                pt_m = 'h' + minutes + 'm';
            } else if (minutes > 0) {
                pt_b = minutes.toString();
                pt_m = 'm' + sec + 's';
            } else if (sec > 0) {
                pt_b = sec.toString();
                pt_m = 's';
            } else if (hours > -1) {
                pt_b = '0';
                pt_m = 's';
            } else {
                pt_b = '-';
                pt_m = '';
            }
        }

    }

    return {
        b: pt_b,
        m: pt_m,
    }
}

const iidx = ["Black Another", "Beginner", "Normal", "Hyper", "Another", "Leggendaria"]
const sdvx = ["Basic", "Novice", "Advanced", "Exhaust", "Infinite", "Maximum", "Ultimate", "Gravity", "Heavenly", "Vivid", "Exceed", "Nabla"]
const sdvx_short = ["BSC", "NOV", "ADV", "EXH", "INF", "MXM", "ULT", "GRV", "HVN", "VVD", "XCD", "NBL"]

const standard = ["Easy", "Normal", "Hard", "Insane", "Lunatic", "Extra", "Extreme", "Expert", "Master", "Ultra"]

const taiko = ["Inner Oni", "Ura Oni", "RASHOMON", "Hell Oni", "Kantan", "Futsuu", "Muzukashii", "Oni"]
const fruits = ["Cup", "Salad", "Platter", "Rain", "Overdose", "Deluge", "Cataclysm"]
const mania = ["EZ", "NM", "HD", "MX", "SC", "SHD"]

/**
 * 获取难度指引
 * @param difficulty_name
 * @param star_rating
 * @param ruleset_id
 * @param mods
 * @return {*|string}
 */
export function getDifficultyIndex(difficulty_name = '', star_rating = 0, ruleset_id = 0, mods = []) {
    const ruleset = getGameMode(ruleset_id, -2)

    let name

    const difficulties = (difficulty_name || "")
        .replaceAll("0", "o")
        .replaceAll("1", "i")
        .replaceAll("3", "e")
        .replaceAll("4", "a")
        .replaceAll("5", "s")
        .replaceAll("6", "b")
        .replaceAll("7", "t")
        .replaceAll("9", "g")
        .toUpperCase()
        .trim()
        .split(/\s+/)

    // 2. 抽取一个通用的数组匹配函数，支持多单词难度
    function findMatch(diffList, wordsArray) {
        for (const d of diffList) {
            const du = d.toUpperCase()
            const dWords = du.split(' ') // 看看这个难度自己由几个词组成，比如 "INNER ONI" 拆成 ["INNER", "ONI"]

            // 在切分好的输入数组里寻找这个片段
            for (let i = 0; i <= wordsArray.length - dWords.length; i++) {
                // 截取和目标难度相同长度的连续单词，拼起来对比
                const segment = wordsArray.slice(i, i + dWords.length).join(' ')
                if (segment === du) {
                    return du
                }
            }
        }
        return null
    }

    if (matchAnyMods(mods, ['DT', 'NC', 'HT', 'DC']) === false) {
        // 1. IIDX 匹配
        const iidxRes = findMatch(iidx, difficulties)
        if (iidxRes) return iidxRes

        // 2. SDVX 匹配 - 直接使用 findMatch
        const sdvxRes = findMatch(sdvx, difficulties)

        if (sdvxRes) {
            // 找到对应的短名称
            const index = sdvx.findIndex(d => d.toUpperCase() === sdvxRes)
            if (index !== -1) {
                return sdvx_short[index].toUpperCase()
            }
            return sdvxRes
        }

        // 3. 各模式专属匹配
        const ruleset_map = [standard, taiko, fruits, mania];
        const res = findMatch(ruleset_map[ruleset], difficulties);
        if (res) return res;
    }

    name = getRatingName(ruleset, star_rating);

    return name
}

const RULESETS = {
    // case 1: Taiko 难度
    1: {
        thresholds: [0.1, 1.2, 2.0, 2.8, 4.0, 5.3, 6.5, 8.0],
        names: ['-', 'SHOKYUU', 'KANTAN', 'FUTSUU', 'MUZUKASHII', 'ONI', 'INNER ONI', 'HELL ONI', 'RASHOMON']
    },
    // case 2: Catch 难度 (区间阈值不同)
    2: {
        thresholds: [0.1, 1.0, 1.8, 2.5, 3.5, 4.6, 6.0, 8.0],
        names: ['-', 'SEED', 'CUP', 'SALAD', 'PLATTER', 'RAIN', 'OVERDOSE', 'DELUGE', 'CATACLYSM']
    },
    // case 3: Mania 难度
    3: {
        thresholds: [0.1, 1.2, 2.0, 2.8, 4.0, 5.3, 6.5, 8.0],
        names: ['-', 'BG', 'EZ', 'NM', 'HD', 'MX', 'SC', 'SHD', 'EX']
    },
    // default: Standard 难度
    default: {
        thresholds: [0.1, 1.2, 2.0, 2.8, 4.0, 5.3, 6.5, 8.0],
        names: ['-', 'BEGINNER', 'EASY', 'NORMAL', 'HARD', 'INSANE', 'EXPERT', 'EXTREME', 'ULTIMATE']
    }
};

function getRatingName(ruleset_id = 0, star_rating = 0) {
    if (isNaN(star_rating)) return 'UNKNOWN';

    const config = RULESETS[ruleset_id] || RULESETS.default;
    const {thresholds, names} = config;

    const index = thresholds.findIndex(t => star_rating < t);

    return index === -1 ? names[names.length - 1] : names[index];
}

/**
 * 公用方法：获取面板高度
 * @param cardCount 卡片数量
 * @param cardHeight 卡片高度
 * @param cardPerRow 每行卡片数量，2，4
 * @param bannerHeight banner 高度 290
 * @param interval 卡片之间的距离，一般是 40
 * @param spacing 卡片区域上下的距离，一般是 40
 * @return {number}
 */
export const getPanelHeight = (cardCount = 0, cardHeight = 110, cardPerRow = 2, bannerHeight = 290, interval = 40, spacing = 40) => {
    if (cardPerRow === 0) return (bannerHeight + spacing);
    const row = Math.ceil((cardCount || 0) / cardPerRow);

    if (row >= 0) {
        return (bannerHeight + 2 * spacing) + (cardHeight + interval) * row - interval;
    } else {
        return 1080;
    }
}

/**
 * 公用方法：给面板上名字
 */
export function getPanelNameSVG(name = '?? (!test)', index = '?', request_time = 'request time: ' + getNowTimeStamp(), version = VERSION + ' ' + VERSION_CODE, color = '#fff', powered = 'Yumubot') {

    const powered_text = torus.getTextPath(
        "powered by " + powered.toString() + " " + version.toString() + " \/\/ " + name.toString(),
        20, 26.84, 24, "left baseline", color);
    const request_time_text = torus.getTextPath(request_time.toString(),
        1900, 26.84, 24, "right baseline", color);
    const index_text = torus.getTextPath(index.toString(),
        607.5, 83.67, 48, "center baseline", color);

    //导入文字
    return (powered_text + '\n' + request_time_text + '\n' + index_text);
}

// 公用方法：获取比赛的时间和状态，用于右上角。这里的时间戳不需要 .add(8, 'hours')
export function getMatchDuration(match) {
    const start = moment(match?.match?.start_time, 'YYYY-MM-DD[T]HH:mm:ss[Z]').add(8, 'hours');
    const end = moment(match?.match?.end_time, 'YYYY-MM-DD[T]HH:mm:ss[Z]').add(8, 'hours');

    let str;

    if (match?.is_match_end) {
        const delta = getTimeDifference(match?.match?.end_time, true)

        str = start.format('YYYY/MM/DD HH:mm') + ' - ' + end.format('HH:mm') + ' (' + delta + ')';
    } else {
        str = start.format('YYYY/MM/DD HH:mm') + ' - in progress';
    }

    return str;
}

/**
 * @param svg
 * @param {string | null} custom
 * @param reg_banner
 * @param custom_opacity
 */
export function setCustomBanner(svg, custom = null, reg_banner, custom_opacity = 0.7) {
    const banner = getProfileImagePath(custom);
    if (banner) {
        return setImage(svg, 0, 0, 1920, 320, banner, reg_banner, custom_opacity);
    } else {
        return setImage(svg, 0, 0, 1920, 320, getRandomBannerPath(), reg_banner, 0.7);
    }
}

export const cs2px = (cs, ruleset_id = 0) => {
    let mode

    if (typeof ruleset_id === 'number') {
        mode = ruleset_id
    } else {
        mode = getGameMode(ruleset_id, -2)
    }

    switch (mode) {
        case 0:
        case 2: {
            const osupixel = round(54.4 - 4.48 * cs, 2);
            return osupixel + 'px';
        }
        default: {
            return '-';
        }
    }
}

export const ar2ms = (ar, ruleset_id = 0) => {
    let mode

    if (typeof ruleset_id === 'number') {
        mode = ruleset_id
    } else {
        mode = getGameMode(ruleset_id, -2)
    }

    switch (mode) {
        case 0:
        case 2: {
            if (ar > 5) {
                if (ar > 11) return '300ms';
                else return Math.round(1200 - (150 * (ar - 5))) + 'ms';
            } else {
                return Math.round(1800 - (120 * ar)) + 'ms';
            }
        }
        default: {
            return '-'
        }
    }
}

export const od2ms = (od, ruleset_id = 0) => {
    let mode

    if (typeof ruleset_id === 'number') {
        mode = ruleset_id
    } else {
        mode = getGameMode(ruleset_id, -2)
    }

    let ms;
    switch (mode) {
        case 0: {
            if (od > 11) return '14ms';
            ms = Math.round(80 - (6 * od)).toString();
            break;
        }

        case 1: {
            if (od > 10) return '17ms';
            ms = Math.round(50 - (3 * od)).toString();
            break;
        }

        case 2: {
            return '-';
        }

        case 3: {
            if (od > 11) return '31ms';
            if (od < 0) return '64ms';
            ms = Math.round(64 - (3 * od)).toString();
            break;
        }
        default: {
            ms = '0';
        }
    }
    if (ms.substr(-3) === '.00') return ms.slice(0, -3) + 'ms';
    if (ms.substr(-2) === '.0') return ms.slice(0, -2) + 'ms';
    else return ms + 'ms';
}

// 添加 key 数
export function getKeyDifficulty(beatmap) {
    let difficulty_text = (beatmap?.version || '').toString()

    if (beatmap?.mode_int === 3) {
        const start_pattern = /^[\s\[/\\_\-]*(\d+\s?k)(ey)?[\s\]/\\_\-]*.*/gi

        if (start_pattern.test(difficulty_text) === false) {
            const key = Math.round(beatmap.cs)
            const remove_pattern =
                new RegExp("[\\s\\[/\\\\_-]*" + key + "k\\s?(ey)?[\\s\]/\\\\_-]*", "gi");

            difficulty_text = '[' + key + 'K] ' + difficulty_text.replace(remove_pattern, ' ').trim()
        }
    }

    return difficulty_text
}

export function removeGuest(difficulty_name = '') {
    return (difficulty_name || '').replace(/(\[[0-9]+K]\s*)?[^'\]]+('s?)/i, "$1...$2");
}

export function compileTemplate(path) {
    const template = readTemplate(path);
    const fnBody = "return `" + template.replace(/`/g, '\\`') + "`;";
    return new Function("obj", fnBody);
}

/**
 * promise then 方法，将结果压入数组
 * @param {Array<PromiseSettledResult<Awaited<Promise<Object>>>>} results
 * @param {Array<Object>} array
 * @param default_value
 */
export function thenPush(results, array, default_value = {}) {
    results.forEach((result) => {
        if (result.status === "fulfilled") {
            array.push(result.value);
        } else {
            array.push(default_value);
        }
    })
}

//获取 Mania 的目标 Acc，用于计算目标 PP
export function getManiaAimingAccuracy(acc = 1) {
    const accArr = [1, 0.998, 0.995, 0.99, 0.98, 0.97, 0.96, 0.95, 0.9, 0.8, 0.7, 0.6, 0]

    for (const i in accArr) {
        const v = accArr[i];

        if (v <= acc && v !== 1) {
            return accArr[i - 1];
        }
    }

    return 1;
}

//根据准确率构建一个合适的目标判定组合
export function ManiaAimingAccuracy2Stats(aimingAcc = 1, stat = {
    count_50: 0,
    count_100: 0,
    count_300: 0,
    count_geki: 0,
    count_katu: 0,
    count_miss: 0,
}) {

    let n50 = stat.count_50;
    let n100 = stat.count_100;
    let n300 = stat.count_300;
    let nGeki = stat.count_geki;
    let nKatu = stat.count_katu;
    let nMisses = stat.count_miss;

    const countTotal = (n50 + n100 + n300 + nGeki + nKatu + nMisses);

    //一个物件所占的 Acc 权重
    if (countTotal <= 0) return stat;
    const weight = 1 / countTotal;
    //彩黄比
    const pgRatio = (n300 + nGeki === 0) ? 0 : nGeki / (n300 + nGeki);

    let currentAcc = getAcc(nGeki, n300, nKatu, n100, n50, nMisses, countTotal);
    if (currentAcc >= aimingAcc) return stat;

    //交换评级
    if (nMisses > 0 && currentAcc < aimingAcc) {
        const ex = exchangeJudge(n300, nMisses, 1, 0, currentAcc, aimingAcc, weight);
        n300 = ex.nGreat;
        nMisses = ex.nBad;
        currentAcc = ex.currentAcc;
    }

    if (n50 > 0 && currentAcc < aimingAcc) {
        const ex = exchangeJudge(n300, n50, 1, 1 / 6, currentAcc, aimingAcc, weight);
        n300 = ex.nGreat;
        n50 = ex.nBad;
        currentAcc = ex.currentAcc;
    }

    if (n100 > 0 && currentAcc < aimingAcc) {
        const ex = exchangeJudge(n300, n100, 1, 1 / 3, currentAcc, aimingAcc, weight);
        n300 = ex.nGreat;
        n100 = ex.nBad;
        currentAcc = ex.currentAcc;
    }

    if (nKatu > 0 && currentAcc < aimingAcc) {
        const ex = exchangeJudge(n300, nKatu, 1, 2 / 3, currentAcc, aimingAcc, weight);
        n300 = ex.nGreat;
        nKatu = ex.nBad;
        //currentAcc = ex.currentAcc;
    }

    const nGreat = n300 + nGeki;
    nGeki = Math.floor(nGreat * pgRatio);
    n300 = Math.max((nGreat - nGeki), 0);

    return {
        count_50: n50,
        count_100: n100,
        count_300: n300,
        count_geki: nGeki,
        count_katu: nKatu,
        count_miss: nMisses,
    }

    //交换评级
    function exchangeJudge(nGreat, nBad, wGreat = 1, wBad = 0, currentAcc, aimingAcc, weight) {
        for (let i = 0; i < nBad; i++) {
            const gainAcc = weight * (wGreat - wBad);

            nGreat++;
            nBad--;
            currentAcc += gainAcc;

            if (currentAcc >= aimingAcc) break;
        }

        return {
            nGreat: nGreat,
            nBad: nBad,
            currentAcc: currentAcc
        }
    }


    function getAcc(nGeki, n300, nKatu, n100, n50, nMisses, total) {
        return (n50 / 6 + n100 / 3 + n300 + nGeki + nKatu * 2 / 3) / total;
    }

}

export function getSignNumber(number = 0, number_fn = (num) => { return String(Math.abs(num)) }, interval = '') {
    if (typeof number !== 'number') {
        return ''
    }

    return getSign(number) + interval + number_fn(number)
}

function getSign(number = 0) {
    if (typeof number !== 'number') {
        return ''
    }

    if (number === -0) return ''

    if (number > 0) return '+'
    else if (number < 0) return '-'
    else return ''
}

/**
 *
 * 用于绘制上下表格
 * @param arr
 * @return {{lower: number, upper: number, lower_index: number, upper_index: number}}
 */
export function findClosestHundredsWithinBounds(arr) {
    if (!Array.isArray(arr) || !arr.length) return {
        lower: 0,
        upper: 100,
        lower_index: 0,
        upper_index: 1
    };

    const min = Math.min(...arr);
    const max = Math.max(...arr);
    const delta = max - min;

    const lower = Math.ceil(min / 100) * 100;

    let upper = Math.floor(max / 100) * 100;

    // 确保 upper >= lower + 100
    if (upper <= lower) {
        upper = lower + 100;
    }

    // 计算归一化索引 (0-1 范围)
    const lower_index = delta > 0 ? Math.max(0, (lower - min) / delta) : 0;
    const upper_index = delta > 0 ? Math.min(1, (upper - min) / delta) : 1;

    return {
        lower: lower,
        upper: upper,
        lower_index: lower_index,
        upper_index: upper_index,
    };
}

export function getGenre(genre_id = 0) {
    const genres = {
        2: "video game", 3: "anime", 4: "rock", 5: "pop",
        6: "other", 7: "novelty", 9: "hip hop", 10: "electronic",
        11: "metal", 12: "classical", 13: "folk", 14: "jazz"
    };
    return genres[genre_id] || "unspecified"
}

export function getLanguage(language_id = 0) {
    const languages = {
        2: "english", 3: "japanese", 4: "chinese", 5: "instrumental",
        6: "korean", 7: "french", 8: "german", 9: "swedish",
        10: "spanish", 11: "italian", 12: "russian", 13: "polish", 14: "other"
    };
    return languages[language_id] || "unspecified"
}

export const loggerTime = (message) => {
    const timestamp = moment().format('YYYY-MM-DD HH:mm:ss.SSS'); // 包含毫秒
    const pid = process.pid; // 获取当前进程 ID

    return `[${timestamp}] [P${pid}] ${message}`
};


/**
 * 计算矩形宽度
 * @param {number[]} data - 数据数组
 * @param {number} max_length - 总最大长度
 * @param {number} min_length - 单个矩形最小长度保底
 * @param {boolean} is_cumulative - 是否为累积长度（true: 逐个累加，false: 各自独立宽度）
 * @param {number} gap - 矩形之间的间距
 */
export const getRectWidth = (
    data = [0],
    max_length = 100,
    min_length = 10,
    is_cumulative = false,
    gap = 0
) => {
    // 小于等于 0 的值视作 0
    const safe_data = (data ?? [0]).map((item) => {
        const value = Number(item)
        return Number.isFinite(value) && value > 0 ? value : 0
    })

    const sum = safe_data.reduce((prev, curr) => prev + curr, 0)

    if (sum <= 0) return []

    const valid_indexes = safe_data
        .map((value, index) => (value > 0 ? index : -1))
        .filter((index) => index !== -1)

    const valid_count = valid_indexes.length
    if (valid_count === 0) return safe_data.map(() => 0)

    // 计算总间距（n 个有效矩形之间有 n - 1 个间距）
    const total_gap = valid_count > 1 ? (valid_count - 1) * gap : 0
    // 扣除间距后的总可用长度
    const available_length = Math.max(0, max_length - total_gap)

    // 如果可用长度为 0 或负数，直接返回全 0
    if (available_length <= 0) {
        return safe_data.map(() => 0)
    }

    let raw_lengths = []

    // 如果总长度连每个有效项的最小长度都保证不了，只能让有效项均分 available_length
    if (valid_count * min_length > available_length) {
        const avg = available_length / valid_count
        raw_lengths = safe_data.map((value) => (value > 0 ? avg : 0))
    } else {
        // 先按 data 占比计算理论长度（基于扣除间距后的 available_length）
        const calculated_lengths = safe_data.map((value) =>
            value > 0 ? (value / sum) * available_length : 0
        )

        /** @type {number[]} */
        const short_indexes = []
        /** @type {number[]} */
        const long_indexes = []

        valid_indexes.forEach((index) => {
            if (calculated_lengths[index] < min_length) {
                short_indexes.push(index)
            } else {
                long_indexes.push(index)
            }
        })

        // 没有低于 min 的项，直接使用计算结果
        if (short_indexes.length === 0) {
            raw_lengths = calculated_lengths
        } else {
            raw_lengths = safe_data.map(() => 0)

            // 低于 min 的有效项，保底为 min
            short_indexes.forEach((index) => {
                raw_lengths[index] = min_length
            })

            // 剩余长度平分给理论长度不低于 min 的“长项”
            const remaining = available_length - short_indexes.length * min_length
            const avg = long_indexes.length > 0 ? remaining / long_indexes.length : 0

            long_indexes.forEach((index) => {
                raw_lengths[index] = avg
            })
        }
    }

    // 如果不需要累积，直接返回各自的独立宽度
    if (!is_cumulative) {
        return raw_lengths
    }

    // 如果需要累积（逐个增加，并把 gap 计算在内）
    const result = [...raw_lengths]
    let cumulative = 0
    let valid_so_far = 0

    return result.map((width, index) => {
        if (safe_data[index] <= 0) return 0

        valid_so_far++
        cumulative += width
        // 如果不是第一项，累加时需要把前面累积的 gap 也加上
        if (valid_so_far > 1) {
            cumulative += gap
        }
        return cumulative
    })
}

/**
 * @returns {number}
 */
export const calculateTan = (height = 0, angle = 0) => {
    return Math.round(height * Math.tan((angle * Math.PI) / 180));
};
