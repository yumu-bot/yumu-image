import {
    getPanelNameSVG,
    getMapBackground,
    getProfileImagePath,
    getSvgBody,
    readTemplate,
    rounds,
    setCustomBanner,
    setSvgBody,
    setText,
} from "../util/util.js";
import {card_A1} from "../card/card_A1.js";
import {card_C} from "../card/card_C.js";
import {card_D2} from "../card/card_D2.js";
import {PanelGenerate} from "../util/panelGenerate.js";
import {imageDownloader, scores2Task, user2Task} from "../util/download.js";
import {PuHuiTi, torusBold} from "../util/font.js";
import {createImageRouter, createSvgRouter} from "../util/image.js";
import {botStoryCategory, botStoryTitle} from "../util/yearBot.js";

export const router = createImageRouter(panel_Z);
export const router_svg = createSvgRouter(panel_Z);

const PANEL_WIDTH = 1920;
const MARGIN = 40;
const CONTENT_WIDTH = PANEL_WIDTH - MARGIN * 2;
const STORY_START_Y = 330;
const STORY_GAP = 40;

const TITLE_SIZE = 40;
const TITLE_ROW_HEIGHT = 60;
const TITLE_VALUE_GAP = 40;
const VALUE_SIZE = 52;
const VALUE_SMALL_SIZE = 32;
const VALUE_SUFFIX_SIZE = 24;
const METRIC_LABEL_SIZE = 24;
const METRIC_LABEL_VALUE_GAP = 12;
const DESCRIPTION_SIZE = 24;
const DESCRIPTION_TOP_GAP = 12;
const DESCRIPTION_BOTTOM_GAP = 28;
const PILL_TOP_GAP = 24;
const CARD_TOP_GAP = 20;
const CARD_WIDTH = 900;
const CARD_HEIGHT = 110;
const CARD_GAP_X = 40;
const CARD_GAP_Y = 40;
const CARD_PER_ROW = 2;
const MAX_HEIGHT = 8192;
const MAX_SCORES = 10000;
const MAX_STORIES = 6;
const MAX_BOT_STORIES = 7;
const MAX_EVIDENCE_SCORES = 2;
const MAX_BEST_SCORES = 20;
const BEST_SECTION_TITLE = '今年新增最佳成绩';
const MAX_BID_CARDS = 5;
const BID_CARD_WIDTH = 150;
const BID_CARD_HEIGHT = 120;
const BID_CARD_GAP_X = 24;
const BID_CARD_GAP_Y = 20;
const BID_CARDS_PER_ROW = 5;
const MAX_SVG_BYTES = 8 * 1024 * 1024;
const MODE_NAMES = ['osu!', 'osu!taiko', 'osu!catch', 'osu!mania'];
const MODE_COLORS = ['#f4a9c5', '#92c9ea', '#96d9c4', '#e9bd81'];
const DAILY_CARD_HEIGHT = 300;
const DAILY_CHART_HEIGHT = 160;
const DAILY_CHART_BOTTOM = 250;

const CATEGORY_COLORS = {
    PERSISTENCE: '#f4a9c5',
    BREAKTHROUGH: '#96d9c4',
    REGRET: '#e9bd81',
    TIME: '#b3b1ed',
    RECORD: '#92c9ea',
};

const STORY_METRICS = {
    MOST_PLAYED: [
        {key: 'attempts', format: 'int'},
        {key: 'days', format: 'int'},
    ],
    MOST_RETRIES: [
        {key: 'attempts', format: 'int'},
        {key: 'elapsedMinutes', format: 'decimal'},
    ],
    LATEST_PLAY: [
        {key: 'localSecondOfDay', format: 'clock'},
    ],
    MOST_REGRETFUL: [
        {key: 'pp', format: 'decimal'},
        {key: 'accuracy', format: 'accuracy'},
        {key: 'misses', format: 'int'},
    ],
    CLOCK_OUT: [
        {key: 'recordPpGain', format: 'decimal'},
    ],
    IMMEDIATE_RETRY: [
        {key: 'estimatedRestartSeconds', format: 'decimal'},
    ],
    COMEBACK: [
        {key: 'accuracyGain', format: 'gain'},
    ],
    LAST_TRY_BEST: [
        {key: 'attempts', format: 'int'},
    ],
    REVENGE: [
        {key: 'daysAway', format: 'int'},
    ],
    FORMER_LIMIT: [
        {key: 'accuracyGain', format: 'gain'},
    ],
    PP_STREAK: [
        {key: 'recordCount', format: 'int'},
    ],
    FINAL_STEP: [
        {key: 'attemptsAfterNear', format: 'int'},
        {key: 'passedAttemptsAfterNear', format: 'int'},
    ],
    BARELY_CROSSED: [
        {key: 'targetPp', format: 'decimal'},
    ],
    TWO_SELVES: [
        {key: 'accuracyGain', format: 'gain'},
    ],
    UNBROKEN_RECORD: [
        {key: 'daysUnbroken', format: 'int'},
    ],
    SHORTEST_RECORD: [
        {key: 'ppGain', format: 'decimal'},
    ],
    INVISIBLE_PROGRESS: [
        {key: 'accuracyGain', format: 'gain'},
    ],
    REPEATED_MISS: [
        {key: 'repetitions', format: 'int'},
    ],
    MOST_USED_SERVICE: [
        {key: 'calls', format: 'int'},
        {key: 'share', format: 'accuracy'},
    ],
    BUSIEST_BOT_DAY: [
        {key: 'calls', format: 'int'},
    ],
    BOT_STREAK: [
        {key: 'days', format: 'int'},
    ],
    BOT_ACTIVE_DAYS: [
        {key: 'days', format: 'int'},
    ],
    BOT_PEAK_HOUR: [
        {key: 'hour', format: 'int'},
        {key: 'calls', format: 'int'},
        {key: 'share', format: 'accuracy'},
    ],
    BOT_NIGHT_OWL: [
        {key: 'calls', format: 'int'},
        {key: 'share', format: 'accuracy'},
    ],
    BOT_SERVICE_EXPLORER: [
        {key: 'services', format: 'int'},
        {key: 'oneTimeServices', format: 'int'},
    ],
    BOT_SESSION_COMPANION: [
        {key: 'callsInTopSession', format: 'int'},
        {key: 'sessions', format: 'int'},
    ],
    BOT_RETURN_AFTER_GAP: [
        {key: 'gapDays', format: 'int'},
    ],
    BOT_MONTHLY_CHAMPION: [
        {key: 'month', format: 'int'},
        {key: 'calls', format: 'int'},
        {key: 'share', format: 'accuracy'},
    ],
    BOT_USAGE: [
        {key: 'total_calls', format: 'int'},
    ],
    BOT_BIDS: [
        {key: 'distinctBids', format: 'int'},
    ],
    ANNUAL_BEST_SCORES: [
        {key: 'count', format: 'int'},
    ],
};

const STORY_CARD_METRICS = {
    MOST_PLAYED: 'playcount',
    COMEBACK: 'accuracy',
    FORMER_LIMIT: 'accuracy',
    TWO_SELVES: 'accuracy',
    INVISIBLE_PROGRESS: 'accuracy',
    FINAL_STEP: 'misses',
    REPEATED_MISS: 'misses',
};

const normalizedScores = new WeakMap();

function text(value) {
    return value == null ? '' : String(value);
}

function sessionWording(value) {
    return text(value).replaceAll('会话', '群聊/单聊');
}

function wrapText(value, size, width) {
    const lines = [];
    const source = text(value).replace(/\r\n?/g, '\n');
    for (const paragraph of source.split('\n')) {
        let line = '';
        let used = 0;
        for (const char of paragraph) {
            const advance = PuHuiTi.getTextWidth(char, size);
            if (line && used + advance > width) {
                lines.push(line);
                line = '';
                used = 0;
            }
            line += char;
            used += advance;
        }
        lines.push(line);
    }
    return lines;
}

function formatMetricValue(value, format) {
    if (format === 'int') return {big: Math.round(value).toLocaleString('en-US'), small: ''};
    if (format === 'accuracy') {
        const parts = rounds(value * 100, 2);
        const split = splitRounded(parts);
        return {big: split.integer, small: split.decimal + '%'};
    }
    if (format === 'gain') {
        const parts = rounds(value * 100, 2);
        const split = splitRounded(parts);
        return {big: split.integer, small: split.decimal + '%'};
    }
    if (format === 'clock') {
        const hour = String(Math.floor(value / 3600)).padStart(2, '0');
        const minute = String(Math.floor(value / 60) % 60).padStart(2, '0');
        const second = String(Math.floor(value) % 60).padStart(2, '0');
        return {big: `${hour}:${minute}`, small: `:${second}`};
    }
    const parts = rounds(value, 2);
    const split = splitRounded(parts);
    return {big: split.integer, small: split.decimal};
}

// rounds() 会把小数点放进 integer 部分, 这里把小数点和后面的数字一起划到小字部分.
function splitRounded(parts) {
    const integer = String(parts?.integer ?? '');
    const decimal = String(parts?.decimal ?? '');
    if (!integer.endsWith('.')) return {integer, decimal};
    return {integer: integer.slice(0, -1), decimal: '.' + decimal};
}

function mainMetric(story = {}) {
    const metrics = story.metrics ?? {};
    for (const metric of STORY_METRICS[story.type] ?? []) {
        const value = metrics[metric.key];
        if (Number.isFinite(value)) {
            return {...metric, label: text(story.metricLabel ?? story.metric_label), value};
        }
    }
    for (const [key, value] of Object.entries(metrics)) {
        if (Number.isFinite(value)) {
            return {key, label: text(story.metricLabel ?? story.metric_label), format: 'decimal', value};
        }
    }
    return null;
}

function accuracyPercent(score) {
    const raw = Number(score?.legacy_accuracy ?? score?.accuracy ?? 0) || 0;
    return raw <= 1 ? raw * 100 : raw;
}

function accuracyGainFromEvidence(story = {}) {
    const scores = story.evidence ?? [];
    if (scores.length < 2) return null;
    const gainPp = accuracyPercent(scores[scores.length - 1]) - accuracyPercent(scores[0]);
    if (!Number.isFinite(gainPp) || Math.abs(gainPp) < 0.005) return null;
    return gainPp / 100;
}

function displayMetric(story = {}) {
    const metric = mainMetric(story);
    if (metric?.format !== 'gain') return metric;
    // accuracyGain 约定为小数比例；若上游传成 0 或数量级小 100 倍，
    // 会被格式化成 0。此时用两张证据成绩的准确率差兜底。
    if (Math.abs(metric.value * 100) >= 0.005) return metric;
    const derived = accuracyGainFromEvidence(story);
    return derived == null ? metric : {...metric, value: derived};
}

function cardMetricType(story = {}) {
    const explicit = story.card_metric ?? story.score_metric ?? story.scoreMetric;
    if (['pp', 'accuracy', 'misses', 'combo', 'playcount'].includes(explicit)) return explicit;
    // FINAL_STEP 有两种: 冲 FC 的故事看 miss, 冲 PP 档位的故事看成绩 PP.
    if (story.type === 'FINAL_STEP' && Number.isFinite(story.metrics?.targetPp)) return 'pp';
    if (STORY_CARD_METRICS[story.type]) return STORY_CARD_METRICS[story.type];

    const primary = mainMetric(story);
    const key = primary?.key ?? '';
    if (/accuracy/i.test(key)) return 'accuracy';
    if (/miss|repetition/i.test(key)) return 'misses';
    if (/combo/i.test(key)) return 'combo';
    return 'pp';
}

function cardMetricValue(score, metric, story = {}) {
    if (metric === 'playcount') {
        const attempts = Number(story.metrics?.attempts ?? 0) || 0;
        return {value: String(Math.max(0, Math.round(attempts))), unit: 'PC'};
    }
    if (metric === 'accuracy') {
        const parts = rounds(accuracyPercent(score), 2);
        const split = splitRounded(parts);
        return {value: split.integer, unit: split.decimal + '%'};
    }
    if (metric === 'misses') {
        const misses = Number(score.statistics?.count_miss ?? score.misses ?? 0) || 0;
        return {value: String(Math.max(0, Math.round(misses))), unit: 'Miss'};
    }
    if (metric === 'combo') {
        const combo = Number(score.max_combo ?? score.combo ?? 0) || 0;
        return {value: String(Math.max(0, Math.round(combo))), unit: 'x'};
    }
    const pp = Number(score.pp ?? score.statistics?.pp ?? 0) || 0;
    if (pp >= 10000) {
        const parts = rounds(pp, -4);
        const split = splitRounded(parts);
        return {value: split.integer, unit: split.decimal + 'PP'};
    }
    return {value: String(Math.round(pp)), unit: 'PP'};
}

function normalizeScore(score = {}) {
    if (!score || typeof score !== 'object') return score;
    if (normalizedScores.has(score)) return normalizedScores.get(score);

    const beatmap = score.beatmap ?? {};
    const sourceSet = score.beatmapset ?? beatmap.beatmapset ?? {};
    const rawSetId = score.beatmapset_id
        ?? score.beatmapset?.id
        ?? beatmap.beatmapset_id
        ?? beatmap.beatmapset?.id
        ?? sourceSet.id;
    const setId = typeof rawSetId === 'string' && /^\d+$/.test(rawSetId) ? Number(rawSetId) : rawSetId;
    const coverUrl = beatmap.cover_url ?? score.cover_url;
    const covers = sourceSet.covers
        ?? score.covers
        ?? beatmap.covers
        ?? (coverUrl ? {list: coverUrl, 'list@2x': coverUrl, cover: coverUrl} : undefined);

    const beatmapset = {
        ...sourceSet,
        id: sourceSet.id ?? setId,
        beatmapset_id: sourceSet.beatmapset_id ?? setId,
        artist: sourceSet.artist ?? beatmap.artist ?? score.artist ?? '',
        creator: sourceSet.creator ?? beatmap.creator ?? score.creator ?? '',
        title: sourceSet.title ?? beatmap.title ?? score.title ?? '',
        title_unicode: sourceSet.title_unicode ?? sourceSet.title ?? beatmap.title_unicode ?? beatmap.title ?? score.title ?? '',
        aliases: sourceSet.aliases ?? beatmap.aliases,
        covers,
        ranked: sourceSet.ranked ?? score.ranked ?? beatmap.ranked,
    };

    const normalizedBeatmap = {
        ...beatmap,
        id: beatmap.id ?? beatmap.beatmap_id ?? score.beatmap_id,
        beatmap_id: beatmap.beatmap_id ?? beatmap.id ?? score.beatmap_id,
        version: beatmap.version ?? '',
        difficulty_rating: beatmap.difficulty_rating ?? beatmap.star_rating ?? score.star_rating ?? 0,
        beatmapset,
    };

    const rank = score.legacy_rank ?? score.rank ?? score.grade ?? (score.passed === false ? 'F' : 'S');
    const normalized = {
        ...score,
        beatmap: normalizedBeatmap,
        beatmapset,
        beatmapset_id: setId,
        legacy_accuracy: score.legacy_accuracy ?? score.accuracy ?? 0,
        max_combo: score.max_combo ?? score.combo ?? 0,
        legacy_rank: rank,
        passed: score.passed ?? (rank !== 'F'),
        pp: score.pp ?? score.statistics?.pp ?? 0,
        mods: Array.isArray(score.mods) ? score.mods : [],
    };

    normalizedScores.set(score, normalized);
    return normalized;
}

function collectStories(data = {}) {
    const modeStories = [];
    if (Array.isArray(data.stories)) {
        modeStories.push(...data.stories);
    } else if (Array.isArray(data.selected_stories)) {
        modeStories.push(...data.selected_stories);
    } else {
        const modes = Array.isArray(data.modes) ? data.modes : (data.mode && typeof data.mode === 'object' ? [data.mode] : []);
        modeStories.push(...modes.flatMap(mode => {
            if (Array.isArray(mode?.selected_stories)) return mode.selected_stories;
            if (Array.isArray(mode?.stories)) return mode.stories;
            return [];
        }));
    }

    const normalize = (story, source) => {
        const bot = source === 'bot';
        const normalized = {
            ...story,
            title: bot ? sessionWording(botStoryTitle(story)) : botStoryTitle(story),
            category: botStoryCategory(story),
            source,
        };
        if (bot && typeof story.description === 'string') {
            normalized.description = sessionWording(story.description);
        }
        if (story.type === 'BOT_SESSION_COMPANION' && Number.isFinite(story.metrics?.sessions)) {
            normalized.description = `总计群聊/单聊：${Math.round(story.metrics.sessions)} 个。`;
        }
        return normalized;
    };

    return {
        modeStories: modeStories.map(story => normalize(story, 'mode')),
        botStories: (Array.isArray(data.bot_stories) ? data.bot_stories : []).map(story => normalize(story, 'bot')),
    };
}

function removeRepeatedBotSummaryLines(summary, botStories, dropLine = null) {
    if (!summary || typeof summary.description !== 'string') return summary;
    const clean = line => text(line).trim().replace(/[。；;，,\s]+$/u, '');
    const repeated = botStories.flatMap(story => typeof story?.description === 'string'
        ? story.description.split(/\r?\n/).map(clean).filter(Boolean)
        : []);
    if (!repeated.length) return summary;
    const lines = summary.description.split(/\r?\n/);
    const kept = lines.filter(line => {
        if (dropLine?.(line)) return false;
        const value = clean(line);
        return !value || !repeated.some(other => other.includes(value));
    });
    if (kept.length === lines.length) return summary;
    return {...summary, description: kept.join('\n')};
}

function botSummaryStory(data = {}) {
    const summary = data.bot_summary;
    if (!summary) return null;
    return {
        ...summary,
        type: summary.type ?? 'BOT_USAGE',
        title: sessionWording(botStoryTitle(summary)),
        category: botStoryCategory(summary),
        source: 'bot',
        description: typeof summary.description === 'string'
            ? sessionWording(summary.description)
            : summary.description,
        evidence_score_ids: summary.evidence_score_ids ?? summary.evidenceScoreIds ?? [],
    };
}

// 年度总结「今年新增最佳成绩」章节: 上游传入目标年内的个人最佳 (最多 20 条).
function bestScoresStory(data = {}) {
    const section = data.best_scores ?? data.bestScores;
    if (!section) return null;
    const scores = Array.isArray(section) ? section : (Array.isArray(section.scores) ? section.scores : []);
    if (scores.length === 0) return null;
    const source = Array.isArray(section) ? {} : section;
    const count = [
        source.count,
        source.total,
        source.total_count,
        source.totalCount,
        source.actual_count,
        source.actualCount,
    ].map(Number).find(value => Number.isFinite(value) && value > 0) ?? scores.length;
    return {
        type: 'ANNUAL_BEST_SCORES',
        title: text(section.title).trim() || BEST_SECTION_TITLE,
        description: text(section.description).trim(),
        metricLabel: text(source.metricLabel ?? source.metric_label).trim(),
        category: 'BREAKTHROUGH',
        source: 'mode',
        fixedEvidence: true,
        evidence: scores.slice(0, MAX_BEST_SCORES),
        metrics: {count},
    };
}

function buildScoreMap(data = {}) {
    const map = new Map();
    const source = data.scores;
    const list = Array.isArray(source) ? source : (source && typeof source === 'object' ? Object.values(source) : []);
    for (const score of list) {
        if (score?.score_id != null) map.set(String(score.score_id), score);
        if (score?.id != null) map.set(String(score.id), score);
    }
    return map;
}

function resolveStoryScores(story = {}, scoreMap) {
    const result = [];
    const seen = new Set();
    const add = (score) => {
        if (!score) return;
        const key = score?.score_id != null ? `id:${score.score_id}` : score;
        if (seen.has(key)) return;
        seen.add(key);
        result.push(score);
    };

    for (const score of story.evidence_scores ?? story.evidenceScores ?? story.scores ?? []) add(score);
    for (const id of story.evidence_score_ids ?? story.evidenceScoreIds ?? story.score_ids ?? []) {
        add(scoreMap.get(String(id)));
    }
    if (result.length <= MAX_EVIDENCE_SCORES) return result;
    return [result[0], result[result.length - 1]];
}

function daysInYear(year) {
    const value = Number(year);
    if (!Number.isInteger(value) || value <= 0) return null;
    return (value % 4 === 0 && value % 100 !== 0) || value % 400 === 0 ? 366 : 365;
}

// Bot 故事右上角指标后面的小字分母.
// 分母取 bot_totals 中「所有玩家该项数据的最高值」, 而不是全年总计或现实时间;
// 天数类指标再附上当年的现实天数作为括号参考.
// 「最常用的 Bot 功能」「最活跃的 Bot 使用日」「深夜还在使用 Bot」
// 「最常使用的群聊/单聊」分别对照单个玩家单个功能/单日/深夜/单个会话调用次数的最高值。
function metricTotalSuffix(story, metric, botTotals, year) {
    if (story.source !== 'bot' || !metric || !botTotals) return null;
    const key = metric.key;
    const totalCalls = botTotals.total_calls ?? botTotals.totalCalls;
    const yearDays = daysInYear(year);
    let total;
    let reference;

    if (story.type === 'MOST_USED_SERVICE' && ['total_calls', 'calls'].includes(key)) {
        total = botTotals.max_service_calls ?? botTotals.maxServiceCalls;
    } else if (story.type === 'BUSIEST_BOT_DAY' && ['total_calls', 'calls'].includes(key)) {
        total = botTotals.max_daily_calls ?? botTotals.maxDailyCalls;
    } else if (story.type === 'BOT_NIGHT_OWL' && ['total_calls', 'calls'].includes(key)) {
        total = botTotals.max_night_calls ?? botTotals.maxNightCalls;
    } else if (story.type === 'BOT_SESSION_COMPANION' && ['total_calls', 'callsInTopSession'].includes(key)) {
        total = botTotals.max_session_calls ?? botTotals.maxSessionCalls;
    } else if (story.type === 'BOT_SESSION_COMPANION' && key === 'sessions') {
        total = botTotals.max_sessions ?? botTotals.maxSessions;
        reference = botTotals.distinct_sessions ?? botTotals.distinctSessions;
    } else if (story.type === 'BOT_STREAK' && key === 'days') {
        total = botTotals.max_streak_days ?? botTotals.maxStreakDays;
        reference = yearDays;
    } else if (story.type === 'BOT_ACTIVE_DAYS' && key === 'days') {
        total = botTotals.max_active_days ?? botTotals.maxActiveDays;
        reference = yearDays;
    } else if (story.type === 'BOT_RETURN_AFTER_GAP' && key === 'gapDays') {
        total = botTotals.max_gap_days ?? botTotals.maxGapDays;
        reference = yearDays;
    } else if (story.type === 'BOT_SERVICE_EXPLORER' && key === 'services') {
        total = botTotals.max_services ?? botTotals.maxServices;
        reference = botTotals.distinct_services ?? botTotals.distinctServices;
    } else if (story.type === 'BOT_SERVICE_EXPLORER' && key === 'oneTimeServices') {
        total = botTotals.max_one_time_services ?? botTotals.maxOneTimeServices;
    } else if (story.type === 'BOT_USAGE' && ['total_calls', 'calls'].includes(key)) {
        total = botTotals.max_user_calls ?? botTotals.maxUserCalls;
        reference = totalCalls;
    } else if (story.type === 'BOT_MONTHLY_CHAMPION' && key === 'calls') {
        total = botTotals.max_monthly_calls ?? botTotals.maxMonthlyCalls;
    } else if (story.type === 'BOT_PEAK_HOUR' && key === 'calls') {
        total = botTotals.max_peak_hour_calls ?? botTotals.maxPeakHourCalls;
    } else if (key === 'hour' || key === 'month') {
        return null;
    } else if (['total_calls', 'calls'].includes(key)) {
        total = botTotals.max_user_calls ?? botTotals.maxUserCalls;
    }
    if (!Number.isFinite(total) || total <= 0) return null;
    // 自身就是最高值时不再重复显示.
    if (Math.abs(total - metric.value) < 0.005) return null;
    const suffix = ` / ${Math.round(total).toLocaleString('en-US')}`;
    const parenthetical = Number.isFinite(reference) && reference > 0
        ? ` (${Math.round(reference).toLocaleString('en-US')})`
        : '';
    return suffix + parenthetical;
}

function renderBotServicePills(services, top, color) {
    const fontSize = 22;
    const height = 44;
    const inset = 4;
    const innerHeight = height - inset * 2;
    const innerPadX = 12;
    const nameCountGap = 12;
    const rightPad = 16;
    const groupGap = 26;
    const rowGap = 12;
    const parts = [];
    let x = MARGIN;
    let y = top;
    for (const service of services) {
        const name = text(service?.name).trim();
        if (!name) continue;
        const count = Math.round(Number(service?.count) || 0).toLocaleString('en-US');
        const nameWidth = torusBold.getTextWidth(name, fontSize);
        const innerWidth = nameWidth + innerPadX * 2;
        const countWidth = torusBold.getTextWidth(count, fontSize);
        const pairWidth = inset + innerWidth + nameCountGap + countWidth + rightPad;
        if (x > MARGIN && x + pairWidth > MARGIN + CONTENT_WIDTH) {
            x = MARGIN;
            y += height + rowGap;
        }
        const baseline = y + height / 2 + fontSize * 0.36;
        const innerX = x + inset;
        const countX = innerX + innerWidth + nameCountGap;
        parts.push(`<rect x="${x}" y="${y}" width="${pairWidth}" height="${height}" rx="${height / 2}" fill="#382e38"/>`);
        parts.push(`<rect x="${innerX}" y="${y + inset}" width="${innerWidth}" height="${innerHeight}" rx="${innerHeight / 2}" fill="${color}" fill-opacity="0.22"/>`);
        parts.push(torusBold.getTextPath(name, innerX + innerWidth / 2, baseline, fontSize, 'center baseline', '#fff'));
        parts.push(torusBold.getTextPath(count, countX, baseline, fontSize, 'left baseline', color));
        x += pairWidth + groupGap;
    }
    return {svg: parts.join(''), bottom: y + height};
}

async function renderBotBidCard(bidUsage = {}) {
    const beatmap = bidUsage?.beatmap ?? {};
    const rawBeatmapsetID = beatmap.beatmapset_id ?? beatmap.beatmapsetID;
    const beatmapsetID = Number(rawBeatmapsetID) > 0 ? rawBeatmapsetID : undefined;
    const coverUrl = beatmap.cover_url ?? beatmap.coverUrl;
    const covers = coverUrl ? {list: coverUrl, 'list@2x': coverUrl} : undefined;
    const background = getMapBackground(
        {beatmapset: {id: beatmapsetID, covers}},
        'list@2x',
    ).catch(() => '');
    const bid = bidUsage?.beatmap_id ?? bidUsage?.beatmapID ?? beatmap.beatmap_id ?? beatmap.beatmapID ?? '';
    return card_D2({
        background,
        title: String(Math.round(Number(bidUsage?.count) || 0)),
        title_m: '',
        left: '',
        right: '',
        left_rrect_color: 'transparent',
        right_rrect_color: 'transparent',
        bottom_left: String(bid),
        bottom_right: '',
    });
}

function renderStory(story, cards, top, botTotals = null, year = null) {
    const parts = [];
    const title = text(story.title).replace(/\s+/g, ' ').trim();
    const primary = displayMetric(story);
    const metricLabel = primary?.label ?? '';
    const metricUnit = text(story.metricUnit ?? story.metric_unit).trim();
    const metricParts = primary ? formatMetricValue(primary.value, primary.format) : {big: '', small: ''};
    const denominatorSuffix = metricTotalSuffix(story, primary, botTotals, year) ?? '';
    if (metricUnit && !denominatorSuffix) metricParts.small += metricUnit;
    const suffix = denominatorSuffix + (denominatorSuffix ? metricUnit : '');
    const metricValue = metricParts.big + metricParts.small + suffix;
    const color = CATEGORY_COLORS[story.category] ?? '#f4a9c5';

    const bigValueWidth = metricParts.big ? torusBold.getTextWidth(metricParts.big, VALUE_SIZE) : 0;
    const smallValueWidth = metricParts.small ? torusBold.getTextWidth(metricParts.small, VALUE_SMALL_SIZE) : 0;
    const suffixWidth = suffix ? torusBold.getTextWidth(suffix, VALUE_SUFFIX_SIZE) : 0;
    const valueWidth = bigValueWidth + smallValueWidth + suffixWidth;
    const labelWidth = metricLabel ? PuHuiTi.getTextWidth(metricLabel, METRIC_LABEL_SIZE) : 0;
    const valueX = MARGIN + CONTENT_WIDTH - valueWidth;
    const smallValueX = valueX + bigValueWidth;
    const labelX = valueX - (labelWidth ? METRIC_LABEL_VALUE_GAP : 0) - labelWidth;
    const rightBlockLeft = metricLabel ? labelX : valueX;
    const titleMaxWidth = metricValue
        ? Math.max(0, rightBlockLeft - TITLE_VALUE_GAP - MARGIN)
        : CONTENT_WIDTH;
    const titleText = title && titleMaxWidth > 0
        ? PuHuiTi.cutStringTail(title, TITLE_SIZE, titleMaxWidth, true)
        : '';

    const hasTitleRow = Boolean(titleText || metricValue || metricLabel);
    const baseline = top + 48;
    if (titleText) {
        parts.push(PuHuiTi.getTextPath(titleText, MARGIN, baseline, TITLE_SIZE, 'left baseline', color));
    }
    if (metricLabel) {
        parts.push(PuHuiTi.getTextPath(metricLabel, labelX, baseline, METRIC_LABEL_SIZE, 'left baseline', '#b7a8b4'));
    }
    if (metricParts.big) {
        parts.push(torusBold.getTextPath(metricParts.big, valueX, baseline, VALUE_SIZE, 'left baseline', '#fff'));
    }
    if (metricParts.small) {
        parts.push(torusBold.getTextPath(metricParts.small, smallValueX, baseline, VALUE_SMALL_SIZE, 'left baseline', '#fff'));
    }
    if (suffix) {
        const suffixX = smallValueX + smallValueWidth;
        parts.push(torusBold.getTextPath(suffix, suffixX, baseline, VALUE_SUFFIX_SIZE, 'left baseline', '#fff'));
    }

    let cursor = top + (hasTitleRow ? TITLE_ROW_HEIGHT : 0);
    const topServices = Array.isArray(story.topServices) ? story.topServices : [];
    let description = text(story.description).trim();
    if (topServices.length) {
        description = description
            .split(/\r?\n/)
            .filter(line => !line.trim().startsWith('Top 功能：'))
            .join('\n')
            .trim();
    }
    if (description) {
        cursor += DESCRIPTION_TOP_GAP;
        for (const line of wrapText(description, DESCRIPTION_SIZE, CONTENT_WIDTH)) {
            cursor += DESCRIPTION_SIZE * 1.45;
            parts.push(PuHuiTi.getTextPath(line, MARGIN, cursor, DESCRIPTION_SIZE, 'left baseline', '#c4b6c1'));
        }
    }
    if (topServices.length) {
        cursor += description ? PILL_TOP_GAP : DESCRIPTION_TOP_GAP;
        const pills = renderBotServicePills(topServices, cursor, color);
        parts.push(pills.svg);
        cursor = pills.bottom;
    }

    const bidCards = Array.isArray(story.bidCards) ? story.bidCards : [];
    if (bidCards.length > 0) {
        cursor += description || topServices.length ? DESCRIPTION_BOTTOM_GAP : CARD_TOP_GAP;
        const bidCardsTop = cursor;
        const rows = Math.ceil(bidCards.length / BID_CARDS_PER_ROW);
        for (let i = 0; i < bidCards.length; i++) {
            const column = i % BID_CARDS_PER_ROW;
            const row = Math.floor(i / BID_CARDS_PER_ROW);
            const x = MARGIN + column * (BID_CARD_WIDTH + BID_CARD_GAP_X);
            const y = bidCardsTop + row * (BID_CARD_HEIGHT + BID_CARD_GAP_Y);
            parts.push(getSvgBody(x, y, bidCards[i]));
        }
        cursor = bidCardsTop + rows * BID_CARD_HEIGHT + (rows - 1) * BID_CARD_GAP_Y;
    }

    let storyBottom = cursor;
    if (cards.length > 0) {
        cursor += description || topServices.length || bidCards.length ? DESCRIPTION_BOTTOM_GAP : CARD_TOP_GAP;
        const cardsTop = cursor;
        const rows = Math.ceil(cards.length / CARD_PER_ROW);

        for (let i = 0; i < cards.length; i++) {
            const column = i % CARD_PER_ROW;
            const row = Math.floor(i / CARD_PER_ROW);
            const x = MARGIN + column * (CARD_WIDTH + CARD_GAP_X);
            const y = cardsTop + row * (CARD_HEIGHT + CARD_GAP_Y);
            parts.push(getSvgBody(x, y, cards[i].svg));
        }

        storyBottom = cardsTop + rows * CARD_HEIGHT + (rows - 1) * CARD_GAP_Y;
    }

    return {svg: parts.join(''), bottom: storyBottom};
}

function validMonthlyCounts(counts) {
    return Array.isArray(counts) && counts.length > 0 && counts.length <= 12
        && counts.every(count => Number.isInteger(count) && count >= 0);
}

function dailyNumber(value) {
    const number = Number(value);
    // 年度总结里 0 和 null 都表示该天数据不可用，不能当成真实的 0 画出来。
    return Number.isFinite(number) && number > 0 ? number : null;
}

function carryForwardDailyValues(values) {
    const result = new Array(values.length).fill(null);
    let previous = null;
    for (let index = 0; index < values.length; index++) {
        const value = dailyNumber(values[index]);
        if (value != null) {
            previous = value;
            result[index] = value;
        } else if (previous != null) {
            // 中间或末尾的 0/null 沿用前一个有效值，避免断线或掉到 0。
            result[index] = previous;
        }
        // 开头没有前值可用时保持 null（忽略该点）。
    }
    return result;
}

function buildDailyDays(daily, year) {
    if (!Array.isArray(daily) || daily.length === 0) return null;
    const byDate = new Map();
    for (const item of daily) {
        if (!item || typeof item !== 'object') continue;
        const date = text(item.date).slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
        byDate.set(date, item);
    }
    if (byDate.size === 0) return null;

    const parsedYear = Number.isInteger(year) ? year : Number([...byDate.keys()][0].slice(0, 4));
    if (!Number.isInteger(parsedYear)) return null;

    const days = [];
    const monthStarts = [];
    for (let month = 0; month < 12; month++) {
        const daysInMonth = new Date(Date.UTC(parsedYear, month + 1, 0)).getUTCDate();
        monthStarts.push(days.length);
        for (let day = 1; day <= daysInMonth; day++) {
            const date = `${parsedYear}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const item = byDate.get(date);
            days.push({
                date,
                pp: dailyNumber(item?.pp),
                play_count: dailyNumber(item?.play_count),
                play_time: dailyNumber(item?.play_time),
                global_rank: dailyNumber(item?.global_rank),
                country_rank: dailyNumber(item?.country_rank),
                global_rank_percent: dailyNumber(item?.global_rank_percent),
            });
        }
    }
    return {days, monthStarts};
}

function collectDailySeries(modeList, year) {
    const series = [];
    modeList.forEach((mode, index) => {
        const built = buildDailyDays(mode?.daily, year);
        if (!built) return;
        series.push({
            mode: mode.mode,
            name: MODE_NAMES[mode.mode] ?? `模式 ${mode.mode}`,
            color: MODE_COLORS[index % MODE_COLORS.length],
            days: built.days,
            monthStarts: built.monthStarts,
        });
    });
    return series;
}

function formatDailyAxisValue(value, kind) {
    if (!Number.isFinite(value)) return '0';
    if (kind === 'rank') return `#${Math.round(value).toLocaleString('en-US')}`;
    if (kind === 'count') return Math.round(value).toLocaleString('en-US');
    if (Math.abs(value) >= 1000) return Math.round(value).toLocaleString('en-US');
    if (Math.abs(value) >= 100) return value.toFixed(1).replace(/\.0$/, '');
    return value.toFixed(2).replace(/\.?0+$/, '') || '0';
}

function formatDailyPpGain(value) {
    return (Math.round(value * 100) / 100).toLocaleString('en-US', {maximumFractionDigits: 2});
}

function dailyDeltaFor(dailyMaxIncreases, key) {
    const raw = dailyMaxIncreases && typeof dailyMaxIncreases === 'object' ? dailyMaxIncreases[key] : null;
    if (!raw || typeof raw !== 'object' || raw.value == null || raw.value === '') return null;
    const value = Number(raw.value);
    if (!Number.isFinite(value)) return null;
    const date = text(raw.date).slice(0, 10);
    return {
        value,
        date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
    };
}

function dailyDeltaUnit(kind) {
    if (kind === 'pp') return ' PP';
    if (kind === 'count') return 'x';
    return '';
}

function formatDailyDeltaParts(section, value) {
    if (section.kind === 'rank') {
        // osu! 排名习惯用 # 前缀，这里把 # 作为小号前缀绘制。
        return {prefix: '#', big: Math.round(value).toLocaleString('en-US'), small: ''};
    }
    if (section.kind === 'hours') {
        const total = Math.max(0, Math.round(value * 3600));
        const hour = Math.floor(total / 3600);
        const minute = Math.floor(total / 60) % 60;
        const second = total % 60;
        return {
            big: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
            small: `:${String(second).padStart(2, '0')}`,
        };
    }
    if (section.kind === 'count') {
        return {big: Math.round(value).toLocaleString('en-US'), small: dailyDeltaUnit('count')};
    }
    const [integer, decimal] = formatDailyPpGain(value).split('.');
    return {big: integer, small: (decimal ? `.${decimal}` : '') + dailyDeltaUnit('pp')};
}

function dailyHeaderMetric(section) {
    if (!section.delta) return null;
    return {
        label: section.kind === 'rank' ? '最多提升：' : '最多增量：',
        ...formatDailyDeltaParts(section, section.delta.value),
    };
}

function dailySectionsFor(series, dailyMaxIncreases, dailyTips) {
    if (series.length === 0) return [];
    const tips = dailyTips && typeof dailyTips === 'object' ? dailyTips : {};
    const linesFor = key => Array.isArray(tips[key])
        ? tips[key].map(line => text(line)).filter(Boolean)
        : [];
    const sections = [
        {
            title: 'PP图表',
            kind: 'pp',
            deltaKey: 'pp',
            value: day => day.pp,
            lines: linesFor('pp'),
        },
        {
            title: '游玩次数图表',
            kind: 'count',
            deltaKey: 'play_count',
            value: day => day.play_count,
            lines: linesFor('play_count'),
        },
        {
            title: '游玩时长图表',
            kind: 'hours',
            deltaKey: 'play_time',
            value: day => day.play_time / 3600,
            lines: linesFor('play_time'),
        },
        {
            title: '排名图表',
            kind: 'rank',
            deltaKey: 'global_rank',
            value: day => day.global_rank,
            lines: linesFor('global_rank'),
        },
    ];
    sections.forEach(section => {
        section.delta = dailyDeltaFor(dailyMaxIncreases, section.deltaKey);
    });
    return sections;
}

function dividerLine(y) {
    return `<rect x="${MARGIN}" y="${y}" width="${CONTENT_WIDTH}" height="2" fill="#fff" opacity="0.2"/>`;
}

function renderDailyLine(values, lineMax, lineMin, chartX, chartBottom, chartWidth, chartHeight, color, areaOpacity) {
    const total = values.length;
    if (total === 0) return '';
    const span = lineMax - lineMin;
    const xAt = index => chartX + (total > 1 ? index / (total - 1) * chartWidth : 0);
    // 排名轴的 lineMax 是最小名次、lineMin 是最大名次，span 为负数，
    // 这里不能用 span > 0 判断，否则所有点都会落到图表中线。
    const yAt = value => chartBottom - (span !== 0 ? (value - lineMin) / span * chartHeight : chartHeight / 2);

    const runs = [];
    let run = [];
    values.forEach((value, index) => {
        if (Number.isFinite(value)) {
            run.push({index, value});
        } else if (run.length > 0) {
            runs.push(run);
            run = [];
        }
    });
    if (run.length > 0) runs.push(run);

    const parts = [];
    runs.forEach(points => {
        if (points.length === 1) {
            const point = points[0];
            parts.push(`<circle cx="${xAt(point.index)}" cy="${yAt(point.value)}" r="3.5" fill="${color}"/>`);
            return;
        }
        const commands = [`M ${xAt(points[0].index)} ${yAt(points[0].value)}`];
        for (let i = 1; i < points.length; i++) {
            const point = points[i];
            // 与 panel_Chart 一致使用直线段连接采样点，避免平滑曲线在大数据量/尖峰处过冲。
            commands.push(`L ${xAt(point.index)} ${yAt(point.value)}`);
        }
        const path = commands.join(' ');
        parts.push(`<path d="${path}" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`);
        if (areaOpacity > 0) {
            const startX = xAt(points[0].index);
            const endX = xAt(points[points.length - 1].index);
            parts.push(`<path d="${path} L ${endX} ${chartBottom} L ${startX} ${chartBottom} Z" fill="${color}" fill-opacity="${areaOpacity}" stroke="none"/>`);
        }
    });
    return parts.join('');
}

function renderDailySection(section, series, top) {
    if (series.length === 0) return null;

    const parts = [];
    parts.push(PuHuiTi.getTextPath(section.title, MARGIN, top + 48, TITLE_SIZE, 'left baseline', '#f4a9c5'));
    const headerMetric = dailyHeaderMetric(section);
    if (headerMetric) {
        const prefixWidth = headerMetric.prefix ? torusBold.getTextWidth(headerMetric.prefix, VALUE_SMALL_SIZE) : 0;
        const bigWidth = torusBold.getTextWidth(headerMetric.big, VALUE_SIZE);
        const smallWidth = headerMetric.small ? torusBold.getTextWidth(headerMetric.small, VALUE_SMALL_SIZE) : 0;
        const valueWidth = prefixWidth + bigWidth + smallWidth;
        const labelWidth = PuHuiTi.getTextWidth(headerMetric.label, METRIC_LABEL_SIZE);
        const valueX = MARGIN + CONTENT_WIDTH - valueWidth;
        const prefixX = valueX;
        const bigValueX = valueX + prefixWidth;
        const smallValueX = bigValueX + bigWidth;
        const labelX = valueX - METRIC_LABEL_VALUE_GAP - labelWidth;
        parts.push(PuHuiTi.getTextPath(headerMetric.label, labelX, top + 48, METRIC_LABEL_SIZE, 'left baseline', '#b7a8b4'));
        if (headerMetric.prefix) {
            parts.push(torusBold.getTextPath(headerMetric.prefix, prefixX, top + 48, VALUE_SMALL_SIZE, 'left baseline', '#fff'));
        }
        parts.push(torusBold.getTextPath(headerMetric.big, bigValueX, top + 48, VALUE_SIZE, 'left baseline', '#fff'));
        if (headerMetric.small) {
            parts.push(torusBold.getTextPath(headerMetric.small, smallValueX, top + 48, VALUE_SMALL_SIZE, 'left baseline', '#fff'));
        }
    }

    let cursor = top + TITLE_ROW_HEIGHT;
    if (section.lines.length) {
        cursor += DESCRIPTION_TOP_GAP;
        for (const line of section.lines) {
            for (const wrapped of wrapText(line, DESCRIPTION_SIZE, CONTENT_WIDTH)) {
                cursor += DESCRIPTION_SIZE * 1.45;
                parts.push(PuHuiTi.getTextPath(wrapped, MARGIN, cursor, DESCRIPTION_SIZE, 'left baseline', '#c4b6c1'));
            }
        }
    }

    const cardX = MARGIN;
    const cardWidth = CONTENT_WIDTH;
    const cardTop = cursor + CARD_TOP_GAP;
    const cardBottom = cardTop + DAILY_CARD_HEIGHT;
    const innerX = cardX + 40;
    const innerWidth = cardWidth - 80;
    parts.push(`<rect x="${cardX}" y="${cardTop}" width="${cardWidth}" height="${DAILY_CARD_HEIGHT}" rx="20" fill="#382e38"/>`);

    let legendX = innerX;
    const legendY = cardTop + 40;
    for (const item of series) {
        parts.push(`<rect x="${legendX}" y="${legendY - 6}" width="28" height="6" rx="3" fill="${item.color}"/>`);
        parts.push(PuHuiTi.getTextPath(item.name, legendX + 38, legendY, 22, 'left baseline', '#c4b6c1'));
        legendX += 38 + PuHuiTi.getTextWidth(item.name, 22) + 32;
    }

    const chartX = innerX + 84;
    const chartWidth = innerWidth - 100;
    const chartBottom = cardTop + DAILY_CHART_BOTTOM;
    const chartTop = chartBottom - DAILY_CHART_HEIGHT;
    const metrics = series.map(item => ({
        ...item,
        values: carryForwardDailyValues(item.days.map(day => section.value(day))),
    }));
    const allValues = metrics.flatMap(item => item.values).filter(value => Number.isFinite(value));
    const isRank = section.kind === 'rank';

    let lineMax;
    let lineMin;
    if (allValues.length === 0) {
        lineMax = 0;
        lineMin = 0;
    } else if (isRank) {
        lineMax = Math.min(...allValues);
        lineMin = Math.max(...allValues);
        if (lineMax === lineMin) lineMin = lineMax + Math.max(1, lineMax * 0.05);
    } else {
        lineMax = Math.max(...allValues);
        lineMin = Math.min(...allValues);
        if (lineMax === lineMin) {
            const padding = Math.max(lineMax * 0.05, 1);
            lineMax += padding;
            lineMin = Math.max(0, lineMin - padding);
        }
    }

    const axisValues = lineMax > 0 || lineMin > 0
        ? [lineMax, (lineMax + lineMin) / 2, lineMin]
        : [0, 0, 0];
    for (let i = 0; i < 3; i++) {
        const y = chartTop + DAILY_CHART_HEIGHT * i / 2;
        parts.push(`<line x1="${chartX}" y1="${y}" x2="${chartX + chartWidth}" y2="${y}" stroke="#fff" stroke-opacity="0.08" stroke-width="1" stroke-dasharray="6 8"/>`);
        parts.push(PuHuiTi.getTextPath(formatDailyAxisValue(axisValues[i], section.kind), chartX - 12, y + 6, 18, 'right baseline', '#b7a8b4'));
    }

    const pointCount = metrics[0].days.length;
    metrics[0].monthStarts.forEach((index, month) => {
        const x = chartX + (pointCount > 1 ? index / (pointCount - 1) * chartWidth : 0);
        parts.push(`<line x1="${x}" y1="${chartTop}" x2="${x}" y2="${chartBottom}" stroke="#fff" stroke-opacity="0.05" stroke-width="1"/>`);
        parts.push(PuHuiTi.getTextPath(`${month + 1} 月`, x, chartBottom + 28, 18, 'center baseline', '#c4b6c1'));
    });

    metrics.forEach(item => {
        parts.push(renderDailyLine(
            item.values, lineMax, lineMin, chartX, chartBottom, chartWidth, DAILY_CHART_HEIGHT,
            item.color, metrics.length === 1 ? 0.12 : 0,
        ));
    });

    return {svg: parts.join(''), bottom: cardBottom};
}

function renderMonthlyChart(title, counts, lines, top) {
    if (!validMonthlyCounts(counts)) return null;

    const parts = [];
    parts.push(PuHuiTi.getTextPath(title, MARGIN, top + 48, TITLE_SIZE, 'left baseline', '#f4a9c5'));

    let cursor = top + TITLE_ROW_HEIGHT;
    if (lines.length) {
        cursor += DESCRIPTION_TOP_GAP;
        for (const line of lines) {
            cursor += DESCRIPTION_SIZE * 1.45;
            parts.push(PuHuiTi.getTextPath(line, MARGIN, cursor, DESCRIPTION_SIZE, 'left baseline', '#c4b6c1'));
        }
    }

    const cardX = MARGIN;
    const cardWidth = CONTENT_WIDTH;
    const innerX = cardX + 40;
    const innerWidth = cardWidth - 80;
    const peak = Math.max(1, ...counts);
    const cardTop = cursor + CARD_TOP_GAP;
    const chartY = cardTop + 152;
    const cardBottom = chartY + 56;
    parts.push(`<rect x="${cardX}" y="${cardTop}" width="${cardWidth}" height="${cardBottom - cardTop}" rx="20" fill="#382e38"/>`);

    counts.forEach((count, index) => {
        const x = innerX + (index + 0.5) * innerWidth / counts.length;
        const height = count ? Math.max(2, Math.round(count / peak * 108)) : 0;
        const color = count === peak ? '#f4a9c5' : '#92c9ea';
        if (count) {
            parts.push(`<rect x="${x - 36}" y="${chartY - height}" width="72" height="${height}" rx="8" fill="${color}"/>`);
        }
        parts.push(PuHuiTi.getTextPath(String(count), x, chartY - height - 8, 20, 'center baseline', color));
        parts.push(PuHuiTi.getTextPath(`${index + 1} 月`, x, chartY + 30, 20, 'center baseline', '#c4b6c1'));
    });

    return {svg: parts.join(''), bottom: cardBottom};
}

function renderActivity(activity, top) {
    const lines = [];
    if (activity?.busiest_day) {
        const count = Math.round(Number(activity.busiest_day_count) || 0).toLocaleString('en-US');
        lines.push(`单日最多：${activity.busiest_day}，${count} 条成绩。`);
    }
    if (Number.isFinite(activity?.streak_days)) {
        const range = activity.streak_days > 1 && activity.streak_start && activity.streak_end
            ? `（${activity.streak_start} 至 ${activity.streak_end}）`
            : '';
        lines.push(`最长连续活跃：${Math.round(activity.streak_days)} 天${range}。`);
    }
    return renderMonthlyChart('每月成绩数', activity?.monthly_counts, lines, top);
}

/**
 * 年度总结故事面板
 * @param data
 * @return {Promise<string>}
 */
export async function panel_Z(data = {}) {
    const modeList = Array.isArray(data.modes)
        ? data.modes
        : (data.mode && typeof data.mode === 'object' ? [data.mode] : []);
    if (modeList.length > 4) throw new Error('Year supports at most 4 modes');
    if (Array.isArray(data.scores) && data.scores.length > MAX_SCORES) throw new Error('Too many Year scores');
    for (const mode of modeList) {
        if (!mode || typeof mode !== 'object') throw new Error('Invalid Year mode');
        if (!Number.isInteger(mode.mode) || mode.mode < 0 || mode.mode > 3) throw new Error('Invalid Year mode');
        if (Array.isArray(mode.selected_stories) && mode.selected_stories.length > MAX_STORIES) {
            throw new Error('Too many Year stories');
        }
    }
    if (Array.isArray(data.stories) && data.stories.length > MAX_STORIES) throw new Error('Too many Year stories');
    if (Array.isArray(data.bot_stories) && data.bot_stories.length > MAX_BOT_STORIES) {
        throw new Error('Too many Year bot stories');
    }
    const bestSectionData = data.best_scores ?? data.bestScores;
    if (bestSectionData) {
        const bestScores = Array.isArray(bestSectionData) ? bestSectionData : bestSectionData.scores;
        if (Array.isArray(bestScores) && bestScores.length > MAX_BEST_SCORES) {
            throw new Error('Too many Year best scores');
        }
    }

    let svg = readTemplate('template/Panel_A4.svg');

    const reg_index = /(?<=<g id="Index">)/;
    const reg_me = /(?<=<g id="Me_Card_A1">)/;
    const reg_list = /(?<=<g id="List_Card_H">)/;
    const reg_banner = /(?<=<g style="clip-path: url\(#clippath-PA4-1\);">)/;

    const user = data.user ?? {
        username: data.username,
        user_id: data.user_id,
        avatar_url: data.avatar_url,
    };
    const {modeStories, botStories} = collectStories(data);
    const bestStory = bestScoresStory(data);
    const botUsage = data.bot ?? data.bot_usage ?? data.botUsage ?? null;
    const botMonthlyCounts = botUsage?.monthly_counts;
    const hasBotMonthlyChart = validMonthlyCounts(botMonthlyCounts);
    const botStory = removeRepeatedBotSummaryLines(
        botSummaryStory(data),
        botStories,
        hasBotMonthlyChart ? line => line.trim().startsWith('月度分布：') : null,
    );
    const botTotals = data.bot_totals ?? data.botTotals ?? null;
    const botTopServices = Array.isArray(botUsage?.top_services)
        ? botUsage.top_services
        : (Array.isArray(botUsage?.topServices) ? botUsage.topServices : []);
    const botTopBids = Array.isArray(botUsage?.top_bids)
        ? botUsage.top_bids
        : (Array.isArray(botUsage?.topBids) ? botUsage.topBids : []);
    const botBidCards = botStories.some(story => story.type === 'BOT_BIDS')
        ? await Promise.all(botTopBids.slice(0, MAX_BID_CARDS).map(bid => renderBotBidCard(bid)))
        : [];
    const scoreMap = buildScoreMap(data);
    const botSectionIndex = modeStories.length + (bestStory ? 1 : 0);
    const stories = [
        ...modeStories,
        ...(bestStory ? [bestStory] : []),
        ...(botStory ? [botStory] : []),
        ...botStories,
    ].map(story => ({
        ...story,
        topServices: story.type === 'MOST_USED_SERVICE' ? botTopServices : null,
        bidCards: story.type === 'BOT_BIDS' ? botBidCards : null,
        evidence: story.fixedEvidence
            ? (story.evidence ?? []).map(normalizeScore)
            : resolveStoryScores(story, scoreMap).map(normalizeScore),
    }));

    const uniqueScores = [...new Set(stories.flatMap(story => story.evidence))];
    const tasks = [
        ...user2Task(user),
        ...scores2Task(uniqueScores, 'list@2x'),
        ...scores2Task(uniqueScores, 'cover'),
    ];
    const images = await imageDownloader(tasks);

    const uid = user?.user_id ?? user?.id;
    const cardA1 = await card_A1(PanelGenerate.user2CardA1(
        user,
        data.history_user ?? data.historyUser ?? null,
        images.get(`avatar_${uid}`),
        images.get(`banner_${uid}`),
    ));

    const flatCards = [];
    stories.forEach((story, storyIndex) => {
        story.evidence.forEach((score, evidenceIndex) => {
            flatCards.push({storyIndex, evidenceIndex, score, metric: cardMetricType(story), story});
        });
    });

    const settled = await Promise.allSettled(flatCards.map(async item => {
        const setId = item.score?.beatmapset_id ?? item.score?.beatmapset?.id;
        const list = images.get(`list@2x_${setId}`) ?? null;
        const cover = images.get(`cover_${setId}`) ?? null;
        const param = await PanelGenerate.score2CardC(item.score, item.evidenceIndex + 1, list, cover);
        const metric = cardMetricValue(item.score, item.metric, item.story);
        param.index_b = metric.value.replace(/\s+/g, '');
        param.index_m = metric.unit.replace(/\s+/g, '');
        if (item.metric !== 'pp') param.index_l = '';
        return card_C(param);
    }));

    const storyCards = stories.map(() => []);
    settled.forEach((result, index) => {
        if (result.status !== 'fulfilled') return;
        const item = flatCards[index];
        storyCards[item.storyIndex].push({
            evidenceIndex: item.evidenceIndex,
            svg: result.value,
        });
    });
    storyCards.forEach(cards => cards.sort((a, b) => a.evidenceIndex - b.evidenceIndex));

    const storySvgs = [];
    let cursor = STORY_START_Y;
    const activity = modeList.find(mode => mode?.activity)?.activity ?? data.activity ?? null;
    const activitySection = renderActivity(activity, cursor);
    if (activitySection) {
        storySvgs.push(activitySection.svg);
        cursor = activitySection.bottom + STORY_GAP;
    }
    let previousBottom = null;
    let botChartRendered = false;
    const parsedYear = Number(data.year);
    const dailySeries = collectDailySeries(
        modeList,
        Number.isInteger(parsedYear) && parsedYear > 0 ? parsedYear : null,
    );
    const dailySections = dailySectionsFor(
        dailySeries,
        data.daily_max_increases,
        data.daily_tips ?? data.dailyTips,
    );
    let dailyRendered = false;
    const renderDailySectionBlock = () => {
        if (dailyRendered || dailySections.length === 0) return;
        dailyRendered = true;
        for (const section of dailySections) {
            if (previousBottom != null) {
                storySvgs.push(dividerLine(previousBottom + 39));
                cursor = previousBottom + 80;
            }
            const result = renderDailySection(section, dailySeries, cursor);
            if (!result) continue;
            storySvgs.push(result.svg);
            previousBottom = result.bottom;
            cursor = result.bottom + STORY_GAP;
        }
    };
    const renderBotMonthlyChart = () => {
        if (!hasBotMonthlyChart || botChartRendered) return;
        const section = renderMonthlyChart('每月调用数', botMonthlyCounts, [], cursor);
        if (!section) return;
        storySvgs.push(section.svg);
        previousBottom = section.bottom;
        cursor = section.bottom + STORY_GAP;
        botChartRendered = true;
    };
    stories.forEach((story, index) => {
        if (index === botSectionIndex) renderDailySectionBlock();
        if (index === botSectionIndex && index > 0 && previousBottom != null) {
            storySvgs.push(dividerLine(previousBottom + 39));
            cursor = previousBottom + 80;
        }
        if (!botStory && index === botSectionIndex) renderBotMonthlyChart();
        let cards = storyCards[index];
        let storyTop = cursor;
        if (story.evidence.length === 0) cards = [];
        const result = renderStory(story, cards, storyTop, botTotals, data.year);
        storySvgs.push(result.svg);
        previousBottom = result.bottom;
        cursor = result.bottom + STORY_GAP;
        if (botStory && index === botSectionIndex) renderBotMonthlyChart();
    });
    renderBotMonthlyChart();
    renderDailySectionBlock();

    const panelHeight = Math.max(330, Math.ceil(cursor));
    if (panelHeight > MAX_HEIGHT) throw new Error('Year image exceeds maximum height');
    const cardHeight = panelHeight - 290;

    svg = svg.replaceAll('${panelheight}', String(panelHeight));
    svg = svg.replaceAll('${cardheight}', String(cardHeight));
    svg = setText(svg, getPanelNameSVG(`Year Summary${data.year ? ` ${data.year}` : ''}`, 'Z'), reg_index);
    svg = setSvgBody(svg, 40, 40, cardA1, reg_me);
    const panelBanner = getProfileImagePath(data?.user?.profile?.banner)
        ?? images.get(`banner_${uid}`)
        ?? data?.user?.banner
        ?? null;
    svg = setCustomBanner(svg, panelBanner, reg_banner);
    svg = setText(svg, storySvgs.join('\n'), reg_list);
    if (Buffer.byteLength(svg) > MAX_SVG_BYTES) throw new Error('Year SVG exceeds 8 MB');

    return svg;
}
