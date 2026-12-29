import sharp from "sharp";
import {PuHuiTi} from "../util/font.js";
import {exportPNG} from "../util/image.js";
import {readNetImage, resolveHttpPath} from "../util/util.js";

// Kotlin 的 6 MiB 二进制帧还包含消息 ID 和 JSON 元数据.
const maxBase64Bytes = 6 * 1024 * 1024 - 1024;
const maxHeight = 8192;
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
    if (text(value).length > 4096) throw new Error('Year text exceeds 4096 characters');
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

function coverUrl(score) {
    const beatmap = score?.beatmap ?? {};
    const setId = beatmap.beatmapset_id ?? beatmap.beatmapset?.id ?? score?.beatmapset_id ?? score?.beatmapset?.id;
    if (/^[1-9]\d*$/.test(String(setId))) {
        return `https://assets.ppy.sh/beatmaps/${setId}/covers/cover.jpg`;
    }
    try {
        const url = new URL(beatmap.cover_url);
        if (url.origin === 'https://assets.ppy.sh' && /^\/beatmaps\/[1-9]\d*\/covers\/[\w@.-]+$/.test(url.pathname)) {
            return url.href;
        }
    } catch {}
    return '';
}

async function loadImage(url, width, height, useCache = false) {
    if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) return '';
    try {
        let source;
        if (useCache) {
            source = resolveHttpPath(await readNetImage(url, true));
        } else {
            const response = await fetch(url, {signal: AbortSignal.timeout(4000)});
            if (!response.ok) {
                await response.body?.cancel();
                return '';
            }
            const chunks = [];
            let size = 0;
            for await (const chunk of response.body) {
                size += chunk.length;
                if (size > 4 * 1024 * 1024) throw new Error('Year avatar exceeds 4 MB');
                chunks.push(Buffer.from(chunk));
            }
            source = Buffer.concat(chunks);
        }
        const image = await sharp(source, {limitInputPixels: 4 * 1024 * 1024})
            .resize(width, height, {fit: 'cover'}).png().toBuffer();
        return `data:image/png;base64,${image.toString('base64')}`;
    } catch {
        return '';
    }
}

function repeatsFacts(comment, facts) {
    const numbers = value => (value.replace(/,/g, '').match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
    const existing = new Set(numbers(facts));
    return numbers(comment).some(value => existing.has(value)) || facts.includes(comment.trim());
}

async function avatar(url) {
    const image = await loadImage(url, 112, 112);
    return image ? `<image x="48" y="132" width="112" height="112" clip-path="url(#avatar)" href="${image}"/>` : '';
}

function renderMode(data, mode, avatarImage, scores, covers) {
    let y = 48;
    const parts = [];
    const facts = [];
    let textLength = 0;
    const rect = (x, top, width, height, fill, radius = 20) => `<rect x="${x}" y="${top}" width="${width}" height="${height}" rx="${radius}" fill="${fill}"/>`;
    function paragraph(value, size = 24, color = '#eee7eb', x = 76, width = 808) {
        if (!text(value)) return;
        textLength += text(value).length;
        if (textLength > 24000) throw new Error('Year mode text exceeds 24000 characters');
        facts.push(text(value));
        for (const line of wrap(value, size, width)) {
            y += size * 1.45;
            if (y + 40 > maxHeight) throw new Error('Year image exceeds maximum height');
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
    const activity = mode.activity;
    const counts = activity?.monthly_counts;
    if (Array.isArray(counts) && counts.length > 0 && counts.length <= 12 && counts.every(n => Number.isInteger(n) && n >= 0)) {
        const peak = Math.max(1, ...counts);
        y += 16;
        paragraph('每月成绩数', 22, '#c4b6c1');
        y += 152;
        counts.forEach((count, i) => {
            const x = 76 + (i + 0.5) * 808 / counts.length;
            const height = count ? Math.max(2, Math.round(count / peak * 108)) : 0;
            const color = count === peak ? '#f4a9c5' : '#92c9ea';
            if (count) parts.push(rect(x - 22, y - height, 44, height, color, 5));
            parts.push(PuHuiTi.getTextPath(String(count), x, y - height - 8, 17, 'center baseline', color));
            parts.push(PuHuiTi.getTextPath(`${i + 1}月`, x, y + 25, 18, 'center baseline', '#c4b6c1'));
        });
        y += 44;
        paragraph(`单日最多: ${activity.busiest_day}, ${activity.busiest_day_count} 条成绩`, 22);
        const range = activity.streak_days > 1 ? ` (${activity.streak_start} 至 ${activity.streak_end})` : '';
        paragraph(`最长连续活跃: ${activity.streak_days} 天${range}`, 22);
    }
    y += 28;
    parts.unshift(rect(48, overviewStart, 864, y - overviewStart, '#382e38'));
    y += 24;
    const notes = Array.isArray(mode.notes) ? [...mode.notes] : [];
    for (const story of mode.selected_stories) {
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
        for (const id of story.evidence_score_ids) {
            const score = scores.get(String(id));
            if (!score) continue;
            const beatmap = score.beatmap ?? {};
            const rowTop = y + 20;
            const rowStart = parts.length;
            y = rowTop + 12;
            const bid = beatmap.beatmap_id ?? score.beatmap_id ?? story.beatmap_id;
            const cover = covers.get(coverUrl(score));
            const x = cover ? 244 : 92;
            const width = cover ? 624 : 776;
            if (cover) parts.push(`<image x="92" y="${rowTop + 18}" width="132" height="96" href="${cover}"/>`);
            if (bid != null) paragraph(`BID ${text(bid)}`, 20, '#c4b6c1', x, width);
            const name = [beatmap.artist, beatmap.title].filter(value => text(value)).join(' - ');
            const heading = [name, beatmap.version ? `[${text(beatmap.version)}]` : ''].filter(Boolean).join(' ');
            paragraph(PuHuiTi.cutStringTail(heading.replace(/\s+/g, ' '), 23, width * 2 - 24), 23, '#fff', x, width);
            const metadata = [
                beatmap.creator ? `谱师 ${text(beatmap.creator)}` : '',
                Number.isFinite(beatmap.star_rating) ? `${beatmap.star_rating.toFixed(2)} 星` : '',
            ].filter(Boolean);
            paragraph(metadata.join(' / '), 18, '#b7a8b4', x, width);
            const values = [];
            if (score.passed === false) values.push('未通关');
            else if (score.perfect === true) values.push('FC');
            if (Array.isArray(score.mods)) values.push(`Mods ${score.mods.length ? score.mods.map(text).join(' ') : 'NM'}`);
            if (Number.isFinite(score.pp)) values.push(`${score.pp.toFixed(2)} PP`);
            if (Number.isFinite(score.accuracy)) values.push(`${(score.accuracy * 100).toFixed(2)}% 准确率`);
            if (Number.isFinite(score.combo)) values.push(`${Math.round(score.combo)}x Combo`);
            if (Number.isFinite(score.misses)) values.push(`${Math.round(score.misses)} Miss`);
            paragraph(values.join(' / '), 21, '#eee7eb', x, width);
            const ended = date(score.ended_at);
            if (ended) paragraph(`成绩结束: ${ended}`, 18, '#b7a8b4', x, width);
            y = Math.max(y + 20, rowTop + (cover ? 132 : 40));
            parts.splice(rowStart, 0, rect(76, rowTop, 808, y - rowTop, '#2c252e', 12));
        }
        if (story.type === 'BEST_PP_DAY') notes.push('单日谱面纪录 pp 提升为未加权值, 不是账户 pp 净增.');
        y += 28;
        parts.splice(start, 0, rect(48, top, 864, y - top, '#382e38'), rect(48, top + 24, 5, 42, color, 2));
        if (Array.isArray(story.notes)) notes.push(...story.notes);
        y += 20;
    }
    if (text(mode.comment).trim() && !repeatsFacts(text(mode.comment), facts.join('\n'))) {
        const top = y;
        const start = parts.length;
        y += 18;
        paragraph('统计概况', 28, '#f4a9c5');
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
    if (height > maxHeight) throw new Error('Year image exceeds maximum height');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="${height}" viewBox="0 0 960 ${height}"><defs><clipPath id="avatar"><rect x="48" y="132" width="112" height="112" rx="24"/></clipPath></defs>${rect(0, 0, 960, height, '#241e24', 0)}${parts.join('')}</svg>`;
}

export async function panel_Year(data = {}) {
    if (!Array.isArray(data.modes) || data.modes.length === 0) return [];
    if (data.modes.length > 4) throw new Error('Year supports at most 4 modes');
    if (Array.isArray(data.scores) && data.scores.length > 10000) throw new Error('Too many Year scores');
    const modes = data.modes.map(mode => {
        if (!Number.isInteger(mode?.mode) || mode.mode < 0 || mode.mode > 3) throw new Error('Invalid Year mode');
        const stories = Array.isArray(mode.selected_stories) ? mode.selected_stories : [];
        if (stories.length > 6) throw new Error('Too many Year stories');
        if (Array.isArray(mode.notes) && mode.notes.length > 64) throw new Error('Too many Year notes');
        const selected = stories.map(story => {
            if (!story || typeof story !== 'object') throw new Error('Invalid Year story');
            if (Array.isArray(story.notes) && story.notes.length > 32) throw new Error('Too many Year story notes');
            const ids = Array.isArray(story.evidence_score_ids) ? story.evidence_score_ids : [];
            return {...story, evidence_score_ids: ids.length > 2 ? [ids[0], ids.at(-1)] : ids};
        });
        return {...mode, selected_stories: selected};
    });
    const scores = new Map();
    for (const score of Array.isArray(data.scores) ? data.scores : []) {
        if (score?.score_id != null) scores.set(String(score.score_id), score);
    }
    const covers = new Map();
    for (const mode of modes) {
        for (const story of mode.selected_stories) {
            for (const id of story.evidence_score_ids) {
                const url = coverUrl(scores.get(String(id)));
                if (url && !covers.has(url)) covers.set(url, null);
            }
        }
    }
    const avatarImage = avatar(data.avatar_url);
    const urls = [...covers.keys()];
    const deadline = Date.now() + 4000;
    for (let offset = 0; offset < urls.length && Date.now() < deadline; offset += 4) {
        await Promise.all(urls.slice(offset, offset + 4).map(async url => {
            covers.set(url, await loadImage(url, 132, 96, true));
        }));
    }
    const avatarSvg = await avatarImage;
    let svgBytes = 0;
    return modes.map(mode => {
        const svg = renderMode(data, mode, avatarSvg, scores, covers);
        svgBytes += Buffer.byteLength(svg);
        if (svgBytes > 8 * 1024 * 1024) throw new Error('Year SVG exceeds 8 MB');
        return {mode: mode.mode, svg};
    });
}

async function respond(req, res, svgOnly) {
    try {
        const panels = await panel_Year(req.fields ?? req.body ?? {});
        const images = [];
        let imageBytes = 0;
        for (const panel of panels) {
            const buffer = svgOnly ? Buffer.from(panel.svg) : await exportPNG(panel.svg);
            imageBytes += Math.ceil(buffer.length / 3) * 4;
            if (imageBytes > maxBase64Bytes) throw new Error('Year images exceed WebSocket message limit');
            images.push({mode: panel.mode, mime: svgOnly ? 'image/svg+xml' : 'image/png', base64: buffer.toString('base64')});
        }
        res.json({status: 'ok', images});
    } catch (error) {
        res.status(500).send(error.stack);
    }
}

export const router = (req, res) => respond(req, res, false);
export const router_svg = (req, res) => respond(req, res, true);
