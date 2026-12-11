import sharp from "sharp";
import {PuHuiTi} from "../util/font.js";
import {exportPNG} from "../util/image.js";

const modeNames = ['osu!', 'osu!taiko', 'osu!catch', 'osu!mania'];
const colors = {PERSISTENCE: '#f4a9c5', BREAKTHROUGH: '#96d9c4', REGRET: '#e9bd81', TIME: '#b3b1ed', RECORD: '#92c9ea'};
const metricTypes = {
    MOST_PLAYED: [['attempts', '次挑战', 'int'], ['days', '个不同的日子', 'int']],
    MOST_RETRIES: [['attempts', '次连续挑战', 'int'], ['elapsedMinutes', '分钟', 'decimal']],
    LATEST_PLAY: [['localSecondOfDay', '成绩结束时间', 'clock']],
    MOST_REGRETFUL: [['pp', 'pp', 'decimal'], ['accuracy', '准确率', 'accuracy'], ['misses', '个 Miss', 'int']],
    BEST_PP_DAY: [['unweightedRecordPpGain', 'pp 未加权谱面纪录提升', 'decimal']],
    CLOCK_OUT: [['recordPpGain', 'pp 同图同 Mod 纪录提升', 'decimal']],
    IMMEDIATE_RETRY: [['estimatedRestartSeconds', '秒 估算重开间隔', 'decimal']],
    COMEBACK: [['accuracyGain', '准确率提升', 'gain']],
    LAST_TRY_BEST: [['attempts', '次挑战', 'int']],
    REVENGE: [['daysAway', '天后回访', 'int']],
    FORMER_LIMIT: [['accuracyGain', '准确率提升', 'gain']],
    PP_STREAK: [['recordCount', '张连续刷新纪录的谱面', 'int']],
    FINAL_STEP: [['attemptsAfterNear', '次后达成 FC', 'int'], ['passedAttemptsAfterNear', '次有效 pp 通关', 'int']],
    BARELY_CROSSED: [['targetPp', 'pp 档位', 'decimal']],
    TWO_SELVES: [['accuracyGain', '准确率提升', 'gain']],
    UNBROKEN_RECORD: [['daysUnbroken', '天未打破', 'int']],
    SHORTEST_RECORD: [['ppGain', 'pp 纪录提升', 'decimal']],
    INVISIBLE_PROGRESS: [['accuracyGain', '准确率提升', 'gain']],
    REPEATED_MISS: [['repetitions', '次相同 Miss 数', 'int']],
};

function text(value) {
    return value == null ? '' : String(value);
}

function wrap(value, size, width) {
    const lines = [];
    for (const paragraph of text(value).replace(/\r\n?/g, '\n').split('\n')) {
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

function formatMetric(value, kind) {
    if (kind === 'int') return Math.round(value).toLocaleString('en-US');
    if (kind === 'accuracy') return `${(value * 100).toFixed(2)}%`;
    if (kind === 'gain') return `${(value * 100).toFixed(2)} 个百分点`;
    if (kind === 'clock') {
        return [Math.floor(value / 3600), Math.floor(value / 60) % 60, Math.floor(value) % 60]
            .map(part => String(part).padStart(2, '0')).join(':');
    }
    return value.toFixed(2);
}

function date(value) {
    if (!value) return '';
    const instant = new Date(value);
    if (!Number.isFinite(instant.getTime())) return '';
    return new Intl.DateTimeFormat('sv-SE', {
        timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    }).format(instant);
}

async function avatar(url) {
    if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) return '';
    try {
        const response = await fetch(url, {signal: AbortSignal.timeout(4000)});
        if (!response.ok) return '';
        const image = await sharp(Buffer.from(await response.arrayBuffer()))
            .resize(112, 112, {fit: 'cover'}).png().toBuffer();
        return `<image x="48" y="132" width="112" height="112" clip-path="url(#avatar)" href="data:image/png;base64,${image.toString('base64')}"/>`;
    } catch {
        return '';
    }
}

function renderMode(data, mode, avatarImage) {
    let y = 48;
    const parts = [];
    const rect = (x, top, width, height, fill, radius = 20) => `<rect x="${x}" y="${top}" width="${width}" height="${height}" rx="${radius}" fill="${fill}"/>`;
    function paragraph(value, size = 24, color = '#eee7eb', x = 76, width = 808) {
        if (!text(value)) return;
        for (const line of wrap(value, size, width)) {
            y += size * 1.45;
            parts.push(PuHuiTi.getTextPath(line, x, y, size, 'left baseline', color));
        }
    }
    paragraph(`${text(data.year)} 年度总结`, 42, '#f4a9c5', 48, 864);
    y = 132;
    parts.push(rect(48, 132, 112, 112, '#514751', 24));
    parts.push('<circle cx="104" cy="172" r="19" fill="#aaa0aa"/><path d="M69 226 Q69 194 104 194 Q139 194 139 226" fill="#aaa0aa"/>');
    parts.push(avatarImage);
    paragraph(data.username, 34, '#fff', 184, 728);
    paragraph(`ID ${text(data.user_id)} / ${modeNames[mode.mode] ?? text(mode.mode)}`, 22, '#c4b6c1', 184, 728);
    y = Math.max(y + 18, 276);
    const overview = [
        ['score_count', '条成绩'], ['beatmap_count', '张谱面'], ['active_days', '个活跃日'],
        ['passed_count', '次通关'], ['session_count', '段游玩'], ['retry_session_count', '段 RE'],
    ].filter(([key]) => Number.isFinite(mode[key]));
    const overviewStart = y;
    y += 18;
    paragraph(overview.map(([key, unit]) => `${Math.round(mode[key]).toLocaleString('en-US')} ${unit}`).join('   /   '), 24);
    y += 28;
    parts.unshift(rect(48, overviewStart, 864, y - overviewStart, '#382e38'));
    y += 24;
    const notes = Array.isArray(mode.notes) ? [...mode.notes] : [];
    for (const story of Array.isArray(mode.selected_stories) ? mode.selected_stories : []) {
        const top = y;
        const start = parts.length;
        const color = colors[story.category] ?? '#f4a9c5';
        y += 18;
        paragraph(story.title, 30, color);
        const description = text(story.description);
        const metrics = story.metrics ?? {};
        const prominent = [];
        for (const [key, label, kind] of metricTypes[story.type] ?? []) {
            const value = metrics[key];
            if (!Number.isFinite(value)) continue;
            const formatted = formatMetric(value, kind);
            // Keep facts in the original description instead of repeating its numbers.
            const tokens = [String(value), value.toFixed(2), formatted.split(' ')[0]];
            if (tokens.some(token => new RegExp(`(^|[^0-9.])${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^0-9.]|$)`).test(description))) continue;
            prominent.push(`${formatted} ${label}`);
        }
        if (prominent.length) paragraph(prominent.join(' / '), 32, '#fff');
        paragraph(description, 25);
        const ended = date(story.last_score_ended_at);
        if (ended && story.type !== 'LATEST_PLAY') paragraph(`成绩结束: ${ended}`, 19, '#b7a8b4');
        if (story.type === 'BEST_PP_DAY') paragraph('未加权谱面纪录 pp 提升, 不是账户 pp 净增', 20, color);
        y += 28;
        parts.splice(start, 0, rect(48, top, 864, y - top, '#382e38'), rect(48, top + 24, 5, 42, color, 2));
        if (Array.isArray(story.notes)) notes.push(...story.notes);
        y += 20;
    }
    if (text(mode.comment)) {
        const top = y;
        const start = parts.length;
        y += 18;
        paragraph('年度评语', 28, '#f4a9c5');
        paragraph(mode.comment, 25);
        y += 30;
        parts.splice(start, 0, rect(48, top, 864, y - top, '#433341'));
        y += 24;
    }
    const cutoff = date(data.cutoff);
    const footnotes = [
        '用户名和头像为当前资料, 不代表目标年份的历史资料. 时间统一为北京时间 (Asia/Shanghai).',
        ...(cutoff ? [`统计截止: ${cutoff}`] : []),
        ...new Set(notes.filter(note => typeof note === 'string' && note.trim())),
    ];
    paragraph('统计口径', 23, '#cbbbc7');
    for (const note of footnotes) {
        paragraph(note, 18, '#b7a8b4');
        y += 8;
    }
    const height = Math.ceil(y + 40);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="${height}" viewBox="0 0 960 ${height}"><defs><clipPath id="avatar"><rect x="48" y="132" width="112" height="112" rx="24"/></clipPath></defs>${rect(0, 0, 960, height, '#241e24', 0)}${parts.join('')}</svg>`;
}

export async function panel_Year(data = {}) {
    if (!Array.isArray(data.modes) || data.modes.length === 0) return [];
    const avatarImage = await avatar(data.avatar_url);
    return data.modes.map(mode => ({mode: mode.mode, svg: renderMode(data, mode, avatarImage)}));
}

async function respond(req, res, svgOnly) {
    try {
        const panels = await panel_Year(req.fields ?? req.body ?? {});
        const images = [];
        for (const panel of panels) {
            const buffer = svgOnly ? Buffer.from(panel.svg) : await exportPNG(panel.svg);
            images.push({mode: panel.mode, mime: svgOnly ? 'image/svg+xml' : 'image/png', base64: buffer.toString('base64')});
        }
        res.json({status: 'ok', images});
    } catch (error) {
        res.status(500).send(error.stack);
    }
}

export const router = (req, res) => respond(req, res, false);
export const router_svg = (req, res) => respond(req, res, true);
