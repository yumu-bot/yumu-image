import {
    getPanelNameSVG,
    getSvgBody,
    readTemplate,
    rounds,
    setCustomBanner,
    setSvgBody,
    setText,
} from "../util/util.js";
import {card_A1} from "../card/card_A1.js";
import {card_C} from "../card/card_C.js";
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
const CARD_TOP_GAP = 20;
const CARD_WIDTH = 900;
const CARD_HEIGHT = 110;
const CARD_GAP_X = 40;
const CARD_GAP_Y = 40;
const CARD_PER_ROW = 2;
const MAX_HEIGHT = 8192;
const MAX_SCORES = 10000;
const MAX_STORIES = 6;
const MAX_EVIDENCE_SCORES = 2;
const MAX_SVG_BYTES = 8 * 1024 * 1024;

const CATEGORY_COLORS = {
    PERSISTENCE: '#f4a9c5',
    BREAKTHROUGH: '#96d9c4',
    REGRET: '#e9bd81',
    TIME: '#b3b1ed',
    RECORD: '#92c9ea',
};

const STORY_METRICS = {
    MOST_PLAYED: [
        {key: 'attempts', label: '游玩次数（次）', format: 'int'},
        {key: 'days', label: '游玩天数（天）', format: 'int'},
    ],
    MOST_RETRIES: [
        {key: 'attempts', label: '连续重试次数（次）', format: 'int'},
        {key: 'elapsedMinutes', label: '连续重试时长（分钟）', format: 'decimal'},
    ],
    LATEST_PLAY: [
        {key: 'localSecondOfDay', label: '成绩结束时间', format: 'clock'},
    ],
    MOST_REGRETFUL: [
        {key: 'pp', label: '谱面 PP', format: 'decimal'},
        {key: 'accuracy', label: '准确率', format: 'accuracy'},
        {key: 'misses', label: 'Miss 数', format: 'int'},
    ],
    BEST_PP_DAY: [
        {key: 'unweightedRecordPpGain', label: '单日未加权 PP 提升', format: 'decimal'},
    ],
    CLOCK_OUT: [
        {key: 'recordPpGain', label: '同图同 Mod PP 提升', format: 'decimal'},
    ],
    IMMEDIATE_RETRY: [
        {key: 'estimatedRestartSeconds', label: '估算重开间隔（秒）', format: 'decimal'},
    ],
    COMEBACK: [
        {key: 'accuracyGain', label: '准确率提升（百分点）', format: 'gain'},
    ],
    LAST_TRY_BEST: [
        {key: 'attempts', label: '挑战次数（次）', format: 'int'},
    ],
    REVENGE: [
        {key: 'daysAway', label: '回访间隔（天）', format: 'int'},
    ],
    FORMER_LIMIT: [
        {key: 'accuracyGain', label: '准确率提升（百分点）', format: 'gain'},
    ],
    PP_STREAK: [
        {key: 'recordCount', label: '连续刷新纪录谱面数（张）', format: 'int'},
    ],
    FINAL_STEP: [
        {key: 'attemptsAfterNear', label: '达成 FC 所需次数（次）', format: 'int'},
        {key: 'passedAttemptsAfterNear', label: '有效 PP 通关次数（次）', format: 'int'},
    ],
    BARELY_CROSSED: [
        {key: 'targetPp', label: 'PP 档位', format: 'decimal'},
    ],
    TWO_SELVES: [
        {key: 'accuracyGain', label: '准确率提升（百分点）', format: 'gain'},
    ],
    UNBROKEN_RECORD: [
        {key: 'daysUnbroken', label: '纪录保持天数（天）', format: 'int'},
    ],
    SHORTEST_RECORD: [
        {key: 'ppGain', label: 'PP 纪录提升', format: 'decimal'},
    ],
    INVISIBLE_PROGRESS: [
        {key: 'accuracyGain', label: '准确率提升（百分点）', format: 'gain'},
    ],
    REPEATED_MISS: [
        {key: 'repetitions', label: '相同 Miss 数', format: 'int'},
    ],
    MOST_USED_SERVICE: [
        {key: 'calls', label: '全年调用（次）', format: 'int'},
        {key: 'share', label: '调用占比', format: 'accuracy'},
    ],
    BUSIEST_BOT_DAY: [
        {key: 'calls', label: '单日调用（次）', format: 'int'},
    ],
    BOT_STREAK: [
        {key: 'days', label: '连续使用（天）', format: 'int'},
    ],
    BOT_PEAK_HOUR: [
        {key: 'hour', label: '最常用时段（时）', format: 'int'},
        {key: 'calls', label: '该时段调用（次）', format: 'int'},
        {key: 'share', label: '该时段占比', format: 'accuracy'},
    ],
    BOT_NIGHT_OWL: [
        {key: 'calls', label: '凌晨调用（次）', format: 'int'},
        {key: 'share', label: '凌晨占比', format: 'accuracy'},
    ],
    BOT_SERVICE_EXPLORER: [
        {key: 'services', label: '使用功能（种）', format: 'int'},
        {key: 'oneTimeServices', label: '只使用一次（种）', format: 'int'},
    ],
    BOT_SESSION_COMPANION: [
        {key: 'sessions', label: '使用会话（个）', format: 'int'},
        {key: 'callsInTopSession', label: '最活跃会话调用（次）', format: 'int'},
    ],
    BOT_RETURN_AFTER_GAP: [
        {key: 'gapDays', label: '停用间隔（天）', format: 'int'},
    ],
    BOT_MONTHLY_CHAMPION: [
        {key: 'month', label: '最活跃月份（月）', format: 'int'},
        {key: 'calls', label: '当月调用（次）', format: 'int'},
        {key: 'share', label: '当月占比', format: 'accuracy'},
    ],
    BOT_USAGE: [
        {key: 'total_calls', label: '全年调用（次）', format: 'int'},
    ],
};

const STORY_CARD_METRICS = {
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
        return {big: parts.integer, small: parts.decimal + '%'};
    }
    if (format === 'gain') {
        const parts = rounds(value * 100, 2);
        return {big: parts.integer, small: parts.decimal};
    }
    if (format === 'clock') {
        return {
            big: [Math.floor(value / 3600), Math.floor(value / 60) % 60, Math.floor(value) % 60]
                .map(part => String(part).padStart(2, '0')).join(':'),
            small: '',
        };
    }
    const parts = rounds(value, 2);
    return {big: parts.integer, small: parts.decimal};
}

function mainMetric(story = {}) {
    const metrics = story.metrics ?? {};
    for (const metric of STORY_METRICS[story.type] ?? []) {
        const value = metrics[metric.key];
        if (Number.isFinite(value)) return {...metric, value};
    }
    for (const [key, value] of Object.entries(metrics)) {
        if (Number.isFinite(value)) return {key, label: key, format: 'decimal', value};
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
    if (['pp', 'accuracy', 'misses', 'combo'].includes(explicit)) return explicit;
    if (STORY_CARD_METRICS[story.type]) return STORY_CARD_METRICS[story.type];

    const primary = mainMetric(story);
    const key = primary?.key ?? '';
    if (/accuracy/i.test(key)) return 'accuracy';
    if (/miss|repetition/i.test(key)) return 'misses';
    if (/combo/i.test(key)) return 'combo';
    return 'pp';
}

function cardMetricValue(score, metric) {
    if (metric === 'accuracy') {
        const parts = rounds(accuracyPercent(score), 2);
        return {value: parts.integer, unit: parts.decimal + '%'};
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
        return {value: parts.integer, unit: parts.decimal + 'PP'};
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

    const normalize = (story, source) => ({
        ...story,
        title: botStoryTitle(story),
        category: botStoryCategory(story),
        source,
    });

    return {
        modeStories: modeStories.map(story => normalize(story, 'mode')),
        botStories: (Array.isArray(data.bot_stories) ? data.bot_stories : []).map(story => normalize(story, 'bot')),
    };
}

function botSummaryStory(data = {}) {
    const summary = data.bot_summary;
    if (!summary) return null;
    return {
        ...summary,
        type: summary.type ?? 'BOT_USAGE',
        title: botStoryTitle(summary),
        category: botStoryCategory(summary),
        source: 'bot',
        evidence_score_ids: summary.evidence_score_ids ?? summary.evidenceScoreIds ?? [],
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

// Bot 故事右上角指标后面的小字分母，用于和全 Bot 年度总计对照。
// 调用类指标统一对照全年调用；其他指标对照 bot_totals 中同名或最接近的字段。
function metricTotalSuffix(story, metric, botTotals) {
    if (story.source !== 'bot' || !metric || !botTotals) return null;
    const key = metric.key;
    let total;
    if (['total_calls', 'calls', 'callsInTopSession'].includes(key)) {
        total = botTotals.total_calls;
    } else if (key === 'days' || key === 'gapDays') {
        total = botTotals.active_days;
    } else if (key === 'services' || key === 'oneTimeServices') {
        total = botTotals.distinct_services;
    } else if (key === 'sessions') {
        total = botTotals.distinct_sessions;
    } else if (key === 'hour') {
        total = Array.isArray(botTotals.hourly_counts) && botTotals.hourly_counts.length
            ? botTotals.hourly_counts.length
            : 24;
    } else if (key === 'month') {
        total = Array.isArray(botTotals.monthly_counts) && botTotals.monthly_counts.length
            ? botTotals.monthly_counts.length
            : 12;
    }
    if (!Number.isFinite(total) || total <= 0) return null;
    // 自身就是年度总计（或与总计相同）时不再重复显示。
    if (Math.abs(total - metric.value) < 0.005) return null;
    return ` / ${Math.round(total).toLocaleString('en-US')}`;
}

function renderStory(story, cards, top, botTotals = null) {
    const parts = [];
    const title = text(story.title).replace(/\s+/g, ' ').trim();
    const primary = displayMetric(story);
    const metricLabel = primary?.label ?? '';
    const metricParts = primary ? formatMetricValue(primary.value, primary.format) : {big: '', small: ''};
    const suffix = metricTotalSuffix(story, primary, botTotals) ?? '';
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
    const description = text(story.description).trim();
    if (description) {
        cursor += DESCRIPTION_TOP_GAP;
        for (const line of wrapText(description, DESCRIPTION_SIZE, CONTENT_WIDTH)) {
            cursor += DESCRIPTION_SIZE * 1.45;
            parts.push(PuHuiTi.getTextPath(line, MARGIN, cursor, DESCRIPTION_SIZE, 'left baseline', '#c4b6c1'));
        }
    }

    let storyBottom = cursor;
    if (cards.length > 0) {
        cursor += description ? DESCRIPTION_BOTTOM_GAP : CARD_TOP_GAP;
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

function renderActivity(activity, top) {
    const counts = activity?.monthly_counts;
    if (!Array.isArray(counts) || counts.length === 0 || counts.length > 12
        || !counts.every(count => Number.isInteger(count) && count >= 0)) return null;

    const parts = [];
    const titleBaseline = top + 48;
    parts.push(PuHuiTi.getTextPath('每月成绩数', MARGIN, titleBaseline, TITLE_SIZE, 'left baseline', '#f4a9c5'));

    const lines = [];
    if (activity.busiest_day) {
        const count = Math.round(Number(activity.busiest_day_count) || 0).toLocaleString('en-US');
        lines.push(`单日最多：${activity.busiest_day}，${count} 条成绩。`);
    }
    if (Number.isFinite(activity.streak_days)) {
        const range = activity.streak_days > 1 && activity.streak_start && activity.streak_end
            ? `（${activity.streak_start} 至 ${activity.streak_end}）`
            : '';
        lines.push(`最长连续活跃：${Math.round(activity.streak_days)} 天${range}。`);
    }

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
    if (Array.isArray(data.bot_stories) && data.bot_stories.length > MAX_STORIES) {
        throw new Error('Too many Year bot stories');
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
    const botStory = botSummaryStory(data);
    const botTotals = data.bot_totals ?? data.botTotals ?? null;
    const scoreMap = buildScoreMap(data);
    const botSectionIndex = modeStories.length;
    const stories = [
        ...modeStories,
        ...(botStory ? [botStory] : []),
        ...botStories,
    ].map(story => ({
        ...story,
        evidence: resolveStoryScores(story, scoreMap).map(normalizeScore),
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
            flatCards.push({storyIndex, evidenceIndex, score, metric: cardMetricType(story)});
        });
    });

    const settled = await Promise.allSettled(flatCards.map(async item => {
        const setId = item.score?.beatmapset_id ?? item.score?.beatmapset?.id;
        const list = images.get(`list@2x_${setId}`) ?? null;
        const cover = images.get(`cover_${setId}`) ?? null;
        const param = await PanelGenerate.score2CardC(item.score, item.evidenceIndex + 1, list, cover);
        const metric = cardMetricValue(item.score, item.metric);
        param.index_b = metric.value;
        param.index_m = metric.unit;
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
    stories.forEach((story, index) => {
        if (index === botSectionIndex && index > 0 && previousBottom != null) {
            storySvgs.push(`<rect x="${MARGIN}" y="${previousBottom + 39}" width="${CONTENT_WIDTH}" height="2" fill="#fff" opacity="0.2"/>`);
            cursor = previousBottom + 80;
        }
        let cards = storyCards[index];
        let storyTop = cursor;
        if (story.evidence.length === 0) cards = [];
        const result = renderStory(story, cards, storyTop, botTotals);
        storySvgs.push(result.svg);
        previousBottom = result.bottom;
        cursor = result.bottom + STORY_GAP;
    });

    const panelHeight = Math.max(330, Math.ceil(cursor));
    if (panelHeight > MAX_HEIGHT) throw new Error('Year image exceeds maximum height');
    const cardHeight = panelHeight - 290;

    svg = svg.replaceAll('${panelheight}', String(panelHeight));
    svg = svg.replaceAll('${cardheight}', String(cardHeight));
    svg = setText(svg, getPanelNameSVG(`Year Summary${data.year ? ` ${data.year}` : ''}`, 'Z'), reg_index);
    svg = setSvgBody(svg, 40, 40, cardA1, reg_me);
    const panelBanner = images.get(`banner_${uid}`)
        ?? data?.user?.profile?.banner
        ?? data?.user?.banner
        ?? null;
    svg = setCustomBanner(svg, panelBanner, reg_banner);
    svg = setText(svg, storySvgs.join('\n'), reg_list);
    if (Buffer.byteLength(svg) > MAX_SVG_BYTES) throw new Error('Year SVG exceeds 8 MB');

    return svg;
}
