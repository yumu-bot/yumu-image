import {createImageRouter, createSvgRouter} from "../util/image.js";
import {
    floors,
    getFormattedTime,
    getMapBackground,
    getNowTimeStamp,
    getPanelNameSVG,
    getSvgBody,
    isNotNull,
    readTemplate,
    setImage,
    setText,
    setTexts,
} from "../util/util.js";
import {card_F4, CARD_F4_BBOX_WIDTH, CARD_F4_SKEW, CARD_F4_WIDTH} from "../card/card_F4.js";
import {card_F5, CARD_F5_BBOX_WIDTH, CARD_F5_SKEW, CARD_F5_WIDTH} from "../card/card_F5.js";
import {card_A2} from "../card/card_A2.js";
import {PanelGenerate} from "../util/panelGenerate.js";
import {avatars2Task, imageDownloader} from "../util/download.js";
import {getMultipleTextPath, poppinsBold} from "../util/font.js";
import {PanelDraw} from "../util/panelDraw.js";
import {colorArray} from "../util/color.js";

export const router = createImageRouter(panel_F4);

export const router_svg = createSvgRouter(panel_F4);

// 面板网格参数（与 PSD 对齐）
//
// 卡片是斜向平行四边形。这里说的「横向间距」是同一水平线上两条斜边之间的
// 距离（不是包围盒间距，也不是垂直于斜边的距离）：
//   小卡：底形 438 + 间距 20 = 列步长 458
//         4 列最右一张的包围盒右缘 = 3 * 458 + (438 + skew 28) = 1840
//   大卡：底形 879 + 间距 20 = 步长 899
//         2 张大卡最右一张的包围盒右缘 = 899 + (879 + skew 62) = 1840
// 两种排法都正好占满 40 → 1880；所有 x / y 都用四舍五入后的整数 px。
const F4_PANEL_WIDTH = 1920;
const F4_CARD_GAP = 20;
const F4_COL_STEP = CARD_F4_WIDTH + F4_CARD_GAP; // 458
const F4_BIG_STEP = CARD_F5_WIDTH + F4_CARD_GAP; // 899
const F4_CONTENT_WIDTH = CARD_F4_BBOX_WIDTH + F4_COL_STEP * 3; // 466 + 1374 = 1840
const F4_START_X = (F4_PANEL_WIDTH - F4_CONTENT_WIDTH) / 2; // 40
// 大卡排法（899 + 941）与小卡排法（1374 + 466）的内容总宽必须一致
if (CARD_F5_BBOX_WIDTH + F4_BIG_STEP !== F4_CONTENT_WIDTH) {
    throw new Error('panel_F4: 大卡与小卡的内容总宽不一致');
}
const F4_ROW_STEP = 195;
const F4_BODY_Y = 488;
const F4_BANNER_Y = 330;
const F4_SMALL_HEIGHT = 164;
const F4_BIG_HEIGHT = 358;
const F4_BOTTOM_MARGIN = 38;

/* --------------------------- 上侧 team-vs 比分条 --------------------------- */
// 胜负块与比分条统一使用 10° 斜角（tan10° ≈ 0.1763）：
// 120 * tan10° ≈ 21.2，50 * tan10° ≈ 8.8。左右两侧同向（都向右上倾斜）。
const F4_BANNER_BLOCK_W = 390;
const F4_BANNER_BLOCK_H = 120;
const F4_BANNER_BLOCK_SKEW = 21.2;
const F4_BANNER_BLOCK_X_LEFT = -40.6;
const F4_BANNER_BLOCK_X_RIGHT = 1920 + 40.6 - F4_BANNER_BLOCK_W - F4_BANNER_BLOCK_SKEW;
const F4_BANNER_BAR_W = 650;
const F4_BANNER_BAR_H = 50;
const F4_BANNER_BAR_Y = 15;
const F4_BANNER_BAR_SKEW = 8.8;
const F4_BANNER_BAR_GAP = 20;
// 两条进度条在中平线（y = 15 + 25 = 40）处的内端：
// 左条右端 950.4，右条左端 970.4 → 空隙宽 20，正中 960.4（整数取整误差 0.4px）
const F4_BANNER_BAR_X_LEFT = 296;
const F4_BANNER_BAR_X_RIGHT = F4_BANNER_BAR_X_LEFT + F4_BANNER_BAR_W + F4_BANNER_BAR_GAP;
const F4_BANNER_BAR_MID_RIGHT = F4_BANNER_BAR_X_LEFT + F4_BANNER_BAR_W + F4_BANNER_BAR_SKEW / 2;
const F4_BANNER_BAR_MID_LEFT = F4_BANNER_BAR_X_RIGHT + F4_BANNER_BAR_SKEW / 2;
const F4_BANNER_BAR_MID_LEFT_EDGE = F4_BANNER_BAR_X_LEFT + F4_BANNER_BAR_SKEW / 2;
const F4_BANNER_BAR_MID_RIGHT_EDGE = F4_BANNER_BAR_X_RIGHT + F4_BANNER_BAR_W + F4_BANNER_BAR_SKEW / 2;
// 两条进度条的内侧端点是拔河的「指针」：差值为 0 时停在中平线内侧端点（950 / 970，中心 960），
// 差值达到 100 万时，领先一侧的进度条变长、指针越过中点到距对侧边缘 500px 的位置
// （左队领先 → 到 1420；右队领先 → 到 500）；
// 进度按 1 - (1 - 差值 / 100万)^2 的平方缓出：50 万时 75%，100 万时 100%
const F4_BANNER_DIFF_FULL = 1000000;
const F4_BANNER_DIFF_EDGE_INSET = 500;
// 总分文字跟随进度条内侧端点；左右各再外移 20px，让两个分数之间比 20px 的条形空隙更宽
const F4_BANNER_TOTAL_GAP_EXTRA = 20;

/**
 * 每轮的比赛对局面板（Match Round / !ymmr）
 * @param data
 * @return {Promise<string>}
 */
export async function panel_F4(
    data = {
        match: {
            match: {
                match: [Object],
                events: [Array],
                users: [Array],
                first_event_id: 2421331035,
                latest_event_id: 2421353613,
                name: 'test4',
                id: 117301572,
                start_time: '2025-02-25T14:49:34Z',
                is_match_end: false
            },
            average_star: 3.991101208855124,
            team_point_map: { blue: 17 },
            is_team_vs: true,
            round_count: 17,
            player_count: 1,
            first_map_bid: 4156068,
            score_count: 17
        },
        round: {
            id: 612178469,
            beatmap: {},
            beatmap_id: 4523375,
            start_time: '2025-02-25T16:52:30Z',
            end_time: '2025-02-25T16:53:19Z',
            mode_int: 2,
            scores: [],
            team_type: 'team-vs',
            scoring_type: 'score',
            mode: 'CATCH',
            winning_team_score: 359840,
            is_team_vs: true,
            winning_team: 'blue',
            blue_team_score: 359840,
            red_team_score: 0,
            total_team_score: 359840
        },
        index: 16,
        panel: "MR"
    }
) {
    // 导入模板（与 F3 相同的深色面板）
    let svg = readTemplate('template/Panel_F2.svg');

    // 路径定义
    const reg_height = '${height}'
    const reg_panelheight = '${panelheight}'
    const reg_bodycard = /(?<=<g id="BodyCard">)/;
    const reg_maincard = /(?<=<g id="MainCard">)/;
    const reg_index = /(?<=<g id="Index">)/;
    const reg_banner = /(?<=<g style="clip-path: url\(#clippath-PF-2\);">)/;

    // 类
    const {match, round, panel} = data
    const stat = match?.match?.match || {}

    // 面板文字
    const match_time = isNotNull(stat?.end_time) ? ('match ends at: ' + getFormattedTime(stat?.end_time)) :
        ('match starts at: ' + getFormattedTime(stat?.start_time) + ' - in progress')

    const request_time = match_time + ' // request time: ' + getNowTimeStamp();

    const panel_name = (panel === "RR") ?
        getPanelNameSVG('Round Results v3 (passive module)', 'RR', request_time) :
        getPanelNameSVG('Match Round v3 (!ymro)', 'RO', request_time);

    // 插入标题文字
    svg = setText(svg, panel_name, reg_index)

    // 比赛简介卡（照搬 F3 面板的 A2 match 卡）
    const info_svg = getSvgBody(40, 40, card_A2(await PanelGenerate.matchRating2CardA2(match, round.beatmap, false)))
    svg = setTexts(svg, [info_svg], reg_maincard)

    // 判断模式
    const is_team_vs = (round?.team_type === 'team-vs' || round?.team_type === '' || round?.team_type === 'tag-team-vs')

    const scores = round?.scores || []
    const users = scores.map(score => score?.user).filter(Boolean)

    const images = await imageDownloader(avatars2Task(users))

    const max_combo = round?.beatmap?.max_combo ?? 0

    // 组装上侧比分条（component_F4 写在顶层）
    const score_banner_svg = getSvgBody(0, F4_BANNER_Y, component_F4(round, is_team_vs))

    // 组装卡片
    const {svg: body_card, maxBottom} = drawBodyCard(round, is_team_vs, images, max_combo)
    const body_card_svg = getSvgBody(0, 0, body_card)

    svg = setTexts(svg, [score_banner_svg, body_card_svg], reg_bodycard)

    // 插入背景图
    svg = setImage(svg, 0, 0, 1920, 320, await getMapBackground(round?.beatmap, 'cover'), reg_banner, 0.7);

    // 面板高度：默认 1080；卡片放不下时只向下扩展（保留底部留白）
    const content_bottom = Math.max(maxBottom || 0, 1042)
    const panel_height = Math.max(1080, Math.ceil(content_bottom + F4_BOTTOM_MARGIN))
    const card_height = panel_height - 290

    svg = setText(svg, panel_height, reg_panelheight);
    svg = setText(svg, card_height, reg_height);

    return svg;
}

/**
 * 上侧比分条
 * 写在顶层，panel_F4 直接调用。
 *
 * team-vs：左右各一条，两侧使用同一方向的 10° 斜角（文字仍保持正向）
 * head vs head：沿用 F3 的 TOTAL / AVERAGE 全宽条
 *
 * 返回的坐标是以面板左上角为原点的（y 从 0 开始，由调用方放到 F4_BANNER_Y）
 */
export function component_F4(round = {}, is_team_vs = false) {
    if (!is_team_vs) {
        return component_F4Total(round)
    }

    const scores = round?.scores || []
    const reds = scores.filter(score => score?.match?.team === 'red')
    const blues = scores.filter(score => score?.match?.team === 'blue')

    let svg = ''

    if (reds.length > 0) {
        svg += drawTeamScoreBanner(round, 'red', reds, blues, false)
    }

    if (blues.length > 0) {
        svg += drawTeamScoreBanner(round, 'blue', blues, reds, true)
    }

    return svg
}

/**
 * F4 卡片左下角的判定胶囊（参考 card_F2 / card_F3 的 getMatchScoreAdvancedJudge）
 *
 * L → LOST（red）
 * PF → PERFECT（orange）
 * FC+ → FULLCOMBO+（light_green）
 * FC → FULLCOMBO（green）
 * FC- → FULLCOMBO-（yellow）
 * C+ → CLEAR+（cyan）
 * C → CLEAR（blue）
 */
export function getMatchScoreAdvancedJudgeF4(match_score = {}, max_combo = 0) {
    const stat = match_score?.statistics || {}
    const passed = match_score?.match?.pass ?? match_score?.passed ?? true

    const is_perfect = match_score?.rank === 'X' || match_score?.rank === 'XH'
    const is_fc = (match_score?.perfect === true) || (match_score?.perfect === 1)
    const is_almost_fc = (match_score?.max_combo ?? 0) > max_combo * 0.9
    const is_mania_fc = (match_score?.mode_int === 3 && stat?.meh === 0 && stat?.ok === 0)

    let judge
    let colors

    if (match_score?.rank === 'F' || passed === false) {
        judge = 'LOST'
        colors = colorArray.red
    } else if (is_perfect) {
        judge = 'PERFECT'
        colors = colorArray.orange
    } else if (is_fc) {
        judge = 'FULLCOMBO+'
        colors = colorArray.light_green
    } else if (stat?.miss === 0) {
        if (is_almost_fc || is_mania_fc) {
            judge = 'FULLCOMBO'
            colors = colorArray.green
        } else {
            judge = 'FULLCOMBO-'
            colors = colorArray.yellow
        }
    } else if (is_almost_fc || is_mania_fc) {
        judge = 'CLEAR+'
        colors = colorArray.cyan
    } else {
        judge = 'CLEAR'
        colors = colorArray.blue
    }

    return {
        judge: judge,
        colors: colors
    }
}

/**
 * team-vs 单队比分条（左右两侧同向倾斜，右队不再镜像斜边）
 */
function drawTeamScoreBanner(round = {}, team = 'red', team_scores = [], enemy_scores = [], mirrored = false) {
    const sumScores = (list) => list.reduce((sum, score) => sum + (score?.score || score?.legacy_total_score || 0), 0)

    const team_score = sumScores(team_scores)
    const enemy_score = sumScores(enemy_scores)
    const winning_team = round?.winning_team

    let label
    if (winning_team === team) {
        label = 'WIN!'
    } else if (winning_team === null || winning_team === undefined || winning_team === 'none') {
        label = 'TIE...'
    } else {
        label = 'LOSS...'
    }

    const diff = team_score - enemy_score
    const diff_text = (diff > 0 ? '+' : '') + diff

    const score_score = floors(team_score, -4)

    // 胜方用 green，负方用 red
    const colors = label === 'WIN!' ? colorArray.green : colorArray.red
    const gradient_x = mirrored ? [100, 0] : [0, 100]

    // 左右两侧的大胜负块（斜角同向）
    const block_x = mirrored ? F4_BANNER_BLOCK_X_RIGHT : F4_BANNER_BLOCK_X_LEFT
    const block = PanelDraw.LinearGradientParallelogram(
        block_x, 0, F4_BANNER_BLOCK_W, F4_BANNER_BLOCK_H, F4_BANNER_BLOCK_SKEW, 0, 12, colors, gradient_x, [0, 0]
    )

    // 比分进度条：长度随分差（拔河指针）伸缩，内侧端点 = 中平线与内侧斜边的交点。
    // 左右同向 10°，两条之间始终留 20px；内侧端点取整后，比分相等时中平线空隙以 960 为中心（950 / 970）。
    const diff_ratio = Math.min(Math.abs(diff), F4_BANNER_DIFF_FULL) / F4_BANNER_DIFF_FULL
    const diff_progress = 1 - (1 - diff_ratio) * (1 - diff_ratio)
    const lead = diff > 0 // 当前这一队是否领先
    const shift_left_win = 1920 - F4_BANNER_DIFF_EDGE_INSET - F4_BANNER_BAR_MID_RIGHT // 469.6 → 1420
    const shift_right_win = F4_BANNER_BAR_MID_LEFT - F4_BANNER_DIFF_EDGE_INSET // 470.4 → 500
    const shift = mirrored
        ? (lead ? shift_right_win : shift_left_win)
        : (lead ? shift_left_win : shift_right_win)
    // 领先的一侧进度条变长：左队领先 → 指针向右；右队领先 → 指针向左
    const direction = mirrored ? (lead ? -1 : 1) : (lead ? 1 : -1)
    // 内侧端点（中平线处）四舍五入到整数 px，文字锚点和条形边界共用它，避免亚像素偏移
    const bar_inner_mid = Math.round(
        (mirrored ? F4_BANNER_BAR_MID_LEFT : F4_BANNER_BAR_MID_RIGHT)
        + direction * shift * diff_progress
    )

    // 外侧端点固定，内侧端点（中平线处）由分差决定 → 得到该侧进度条的 x / 宽度
    const bar_x = mirrored ? bar_inner_mid - F4_BANNER_BAR_SKEW / 2 : F4_BANNER_BAR_X_LEFT
    const bar_width = mirrored
        ? F4_BANNER_BAR_MID_RIGHT_EDGE - bar_inner_mid
        : bar_inner_mid - F4_BANNER_BAR_MID_LEFT_EDGE
    const bar = PanelDraw.LinearGradientParallelogram(
        bar_x, F4_BANNER_BAR_Y, bar_width, F4_BANNER_BAR_H, F4_BANNER_BAR_SKEW, 0, 12, colors, gradient_x, [0, 0]
    )

    // 胜负文字：F3 用 0.5，但新配色 green / red 更亮，0.5 会显得发灰；
    // 这里提高到 0.8，保持白色但更清晰
    const label_text = poppinsBold.getTextPath(
        label,
        mirrored ? 1880 : 40,
        86,
        72,
        mirrored ? 'right baseline' : 'left baseline',
        '#fff',
        0.8
    )

    // 分差：只在胜方显示 +xxxx，负方不显示 -xxxx；
    // 文字锚点 = 获胜侧进度条的「中平线 × 内侧斜边」交点
    const diff_anchor = Math.round(bar_inner_mid)
    const diff_svg = diff > 0 ? poppinsBold.getTextPath(
        diff_text,
        diff_anchor,
        3,
        30,
        mirrored ? 'left baseline' : 'right baseline',
        '#fff',
        1,
        true
    ) : ''

    // 队伍总分：跟随各自进度条的中平线内侧端点，左队再 -20、右队再 +20（右对齐 / 左对齐）
    const total_anchor = Math.round(mirrored
        ? bar_inner_mid + F4_BANNER_TOTAL_GAP_EXTRA
        : bar_inner_mid - F4_BANNER_TOTAL_GAP_EXTRA)
    const total_text = getMultipleTextPath([{
        font: poppinsBold,
        text: score_score.integer,
        size: 60,
        color: '#fff',
    }, {
        font: poppinsBold,
        text: score_score.decimal,
        size: 48,
        color: '#fff',
    }], total_anchor, 134, mirrored ? 'left baseline' : 'right baseline', 1, true)

    // 大块压在上层（进度条在下层）；分差只显示胜方（正数）
    return `<g class="component_F4">${bar}${block}${label_text}${diff_svg}${total_text}</g>`
}

/**
 * head vs head 的 TOTAL 比分条（按 team-vs 的块 + 进度条样式，只保留左侧 TOTAL）
 */
function component_F4Total(round = {}) {
    const colors = colorArray.deep_gray

    // 左侧 TOTAL 块：沿用 team-vs 的大块形状 / 位置
    const block = PanelDraw.LinearGradientParallelogram(
        F4_BANNER_BLOCK_X_LEFT, 0, F4_BANNER_BLOCK_W, F4_BANNER_BLOCK_H, F4_BANNER_BLOCK_SKEW, 0, 12, colors, [0, 100], [0, 0]
    )

    // 单条比分进度条：从 team-vs 左条起点直接拉到 x = 1880（右上角最右点）
    const bar_width = 1880 - F4_BANNER_BAR_X_LEFT - F4_BANNER_BAR_SKEW
    const bar = PanelDraw.LinearGradientParallelogram(
        F4_BANNER_BAR_X_LEFT, F4_BANNER_BAR_Y, bar_width, F4_BANNER_BAR_H, F4_BANNER_BAR_SKEW, 0, 12, colors, [0, 100], [0, 0]
    )

    const label_text = poppinsBold.getTextPath('TOTAL', 40, 86, 72, 'left baseline', '#fff', 0.5)

    const ts = floors(round?.total_team_score || 0, -4)
    const total_text = getMultipleTextPath([{
        font: poppinsBold,
        text: ts.integer,
        size: 60,
        color: '#fff',
    }, {
        font: poppinsBold,
        text: ts.decimal,
        size: 48,
        color: '#fff',
    }], 902, 134, 'right baseline', 1, true)

    return `<g class="component_F4">${bar}${block}${label_text}${total_text}</g>`
}

/* -------------------------------------------------------------------------- */
/*                              卡片布局（p1_size）                              */
/* -------------------------------------------------------------------------- */

/**
 * 沿用 F3 的 p1_size（大卡片数量）规则：
 * - team-vs：每队 <=2 全大卡，<=4 一张大卡，否则全小卡
 * - head vs head：<=4 全大卡，<=6 三张，<=8 两张，<=10 一张，否则全小卡
 *
 * 只是“候选值”。新的大卡片是 2x2，所以会从这个值向下尝试，
 * 选择能让内容保持在 1920x1080 内的最大 p1_size。
 * 全小卡仍放不下时（p1_size = 0）允许向下延伸面板高度。
 */
function getF3P1Size(count = 0, is_team_vs = false) {
    if (is_team_vs) {
        if (count <= 2) return count
        if (count <= 4) return 1
        return 0
    }

    if (count <= 4) return count
    if (count <= 6) return 3
    if (count <= 8) return 2
    if (count <= 10) return 1
    return 0
}

/**
 * 按 p1_size 排布一组卡片
 * @param count 成绩数量
 * @param p1 大卡片数量（前 p1 个成绩用 card_F5）
 * @param cols 该组的列数（team-vs 每队 2 列，H2H 4 列）
 * @param origin_x 该组小卡的起始 x
 * @param big_origin_x 该组大卡的起始 x（大卡与小卡的水平步长不同）
 * @return {{positions: Array<{x:number,y:number,big:boolean}>, maxBottom: number}}
 */
function layoutGroup(count = 0, p1 = 0, cols = 4, origin_x = F4_START_X, big_origin_x = origin_x) {
    const positions = new Array(count)
    const big_per_band = Math.floor(cols / 2)

    let index = 0

    // 大卡：每张占 2 列 x 2 行
    const big_count = Math.min(p1, count)
    for (; index < big_count; index++) {
        const band = Math.floor(index / big_per_band)
        const slot = index % big_per_band
        positions[index] = {
            x: big_origin_x + slot * F4_BIG_STEP,
            y: F4_BODY_Y + band * F4_ROW_STEP * 2,
            big: true
        }
    }

    let band_count = Math.ceil(big_count / big_per_band)
    let start_row = band_count * 2

    // 最后一排大卡没有排满时，小卡先填它右侧剩下的列
    if (big_count > 0 && big_count % big_per_band !== 0) {
        const band = Math.floor(big_count / big_per_band)
        const used_slots = big_count % big_per_band
        const last_big_x = big_origin_x + (used_slots - 1) * F4_BIG_STEP

        for (let r = 0; r < 2 && index < count; r++) {
            // 大卡右侧的斜边随 y 向左收，小卡要贴住这条斜边，
            // 所以每行的起始 x 也要跟着收：以「同一水平线横向间距 = 20」为准。
            const big_right_at_small_top = last_big_x + CARD_F5_WIDTH
                + CARD_F5_SKEW * (1 - (r * F4_ROW_STEP) / 355)
            const first_small_x = Math.round(big_right_at_small_top + F4_CARD_GAP - CARD_F4_SKEW)

            for (let c = used_slots * 2; c < cols && index < count; c++) {
                positions[index++] = {
                    x: first_small_x + (c - used_slots * 2) * F4_COL_STEP,
                    y: F4_BODY_Y + (band * 2 + r) * F4_ROW_STEP,
                    big: false
                }
            }
        }
    }

    // 剩下的卡片从大卡区域下方开始，按整行排
    let row = start_row
    while (index < count) {
        for (let c = 0; c < cols && index < count; c++) {
            positions[index++] = {
                x: origin_x + c * F4_COL_STEP,
                y: F4_BODY_Y + row * F4_ROW_STEP,
                big: false
            }
        }
        row++
    }

    let maxBottom = 0
    for (const position of positions) {
        if (!position) continue
        maxBottom = Math.max(maxBottom, position.y + (position.big ? F4_BIG_HEIGHT : F4_SMALL_HEIGHT))
    }

    return {positions, maxBottom}
}

/**
 * 选出一组卡片实际使用的 p1_size（参考 F3，放不下就减少大卡）
 */
function pickP1Size(count = 0, is_team_vs = false) {
    if (count <= 0) return 0

    const cols = is_team_vs ? 2 : 4
    const candidate = Math.min(getF3P1Size(count, is_team_vs), count)

    for (let p1 = candidate; p1 >= 0; p1--) {
        const {maxBottom} = layoutGroup(count, p1, cols, F4_START_X)
        if (maxBottom <= 1080) return p1
    }

    // 全部小卡也放不下时允许向下延伸，仍然优先不用大卡
    return 0
}

/**
 * 画一组卡片
 */
function drawGroupCards(scores = [], is_team_vs = false, team = null, images = new Map(), max_combo = 0, stats = {}) {
    if (!scores.length) return {svg: '', maxBottom: 0}

    const cols = is_team_vs ? 2 : 4
    // 右队从第 3 列开始：小卡 40 + 2 * 458 = 956，大卡 40 + 899 = 939。
    // 两个起点不同，是因为大卡和小卡的底形宽度不同，但都保证相邻卡片横向间距 = 20。
    const origin_x = is_team_vs ? (team === 'blue' ? F4_START_X + F4_COL_STEP * 2 : F4_START_X) : F4_START_X
    const big_origin_x = is_team_vs ? (team === 'blue' ? F4_START_X + F4_BIG_STEP : F4_START_X) : F4_START_X

    const p1_size = pickP1Size(scores.length, is_team_vs)
    const {positions, maxBottom} = layoutGroup(scores.length, p1_size, cols, origin_x, big_origin_x)

    let svg = ''

    for (let i = 0; i < scores.length; i++) {
        const score = scores[i]
        const position = positions[i]
        if (!position) continue

        const user = score?.user || {}
        const avatar = images.get(`avatar_${user?.user_id ?? user?.id}`)

        const compare_score = (() => {
            if (is_team_vs) {
                const enemies = team === 'blue' ? (stats.reds || []) : (stats.blues || [])
                if (!enemies.length) return 0
                const enemy = (scores.length > 1 && enemies.length > 1)
                    ? enemies[Math.round(i / (scores.length - 1) * (enemies.length - 1))]
                    : enemies[0]
                return enemy?.score || enemy?.legacy_total_score || 0
            }

            if (scores.length >= 2) {
                return scores[0]?.score || scores[0]?.legacy_total_score || 0
            }
            return Math.max(...scores.map(item => item?.score || item?.legacy_total_score || 0))
        })()

        const args = [score, max_combo, stats.max_score, stats.min_score, stats.min_accuracy, compare_score, avatar]
        const judge_data = getMatchScoreAdvancedJudgeF4(score, max_combo)

        const card = position.big
            ? card_F5(...args, judge_data)
            : card_F4(...args, is_team_vs && team === 'blue', judge_data)

        svg += getSvgBody(position.x, position.y, card)
    }

    return {svg, maxBottom}
}

/**
 * 画全部身体卡片
 */
function drawBodyCard(round = {}, is_team_vs = false, images = new Map(), max_combo = 0) {
    const scores = round?.scores || []

    const scoreValues = scores.map(score => score?.score || score?.legacy_total_score || 0)
    const accValues = scores.map(score => score?.accuracy ?? 0)

    const stats = {
        max_score: scoreValues.length ? Math.max(...scoreValues) : 0,
        min_score: scoreValues.length ? Math.min(...scoreValues) : 0,
        min_accuracy: accValues.length ? Math.min(...accValues) : 0,
    }

    if (is_team_vs) {
        const reds = scores.filter(score => score?.match?.team === 'red')
        const blues = scores.filter(score => score?.match?.team === 'blue')

        stats.reds = reds
        stats.blues = blues

        const red = drawGroupCards(reds, true, 'red', images, max_combo, stats)
        const blue = drawGroupCards(blues, true, 'blue', images, max_combo, stats)

        return {
            svg: red.svg + blue.svg,
            maxBottom: Math.max(red.maxBottom, blue.maxBottom)
        }
    }

    return drawGroupCards(scores, false, null, images, max_combo, stats)
}
