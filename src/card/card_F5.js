import {PanelDraw} from "../util/panelDraw.js";
import {getMultipleTextPath, poppinsBold} from "../util/font.js";
import {floor, floors, getImage, getImageFromV3, normalize, rounds} from "../util/util.js";
import {changeHexOKLabLightness, colorArray, getModColor, getUserRankColors, PanelColor} from "../util/color.js";
import {getRankBackground} from "../util/star.js";
import {drawScoreStatBar, getScoreRuleset, getStatColorsForCard} from "../util/scoreStat.js";

// 大卡片的「水平有效宽度」= 底形宽度 879（同一水平线上两条斜边之间的距离）。
// 大卡的横向步长 = 879 + 20 = 899，所以相邻大卡的横向间距恒为 20。
// 整体包围盒（含斜边）宽度 = 879 + skew 62 = 941。
export const CARD_F5_WIDTH = 879
export const CARD_F5_SKEW = 62
export const CARD_F5_BBOX_WIDTH = CARD_F5_WIDTH + CARD_F5_SKEW
export const CARD_F5_HEIGHT = 355

/**
 * 大卡片（PSD: card P5），在面板中占据 2x2 个小卡片的位置。
 * 不论在左队还是右队，大卡片都保持同一布局（不镜像）。
 *
 * 参数与 card_F4 保持一致，方便面板统一调用。
 */
export function card_F5(match_score = {}, max_combo = 0, max_score = 0, min_score = 0, min_accuracy = 0, compare_score = 0, avatar_path = getImageFromV3('avatar-guest.png'), judge_data = null) {
    const {
        user = {}, rank = 'F', match: stat = {}, ranking = 0, score = 0, legacy_total_score = 0,
        mods = [], accuracy = 0, max_combo: achieved_combo = 0
    } = match_score

    const username = user?.username ?? 'Unknown'
    const pass = stat?.pass ?? match_score?.passed ?? true

    /* ---------------- 基础与背景 ---------------- */
    const base_shape = PanelDraw.RoundedParallelogram(0, 0, CARD_F5_WIDTH, 355, CARD_F5_SKEW, 0, 24, PanelColor.middle(), 1)
    const base_clip_shape = PanelDraw.RoundedParallelogram(0, 0, CARD_F5_WIDTH, 355, CARD_F5_SKEW, 0, 24, 'none', 1)
    const base_shadowed = PanelDraw.Shadow(base_shape, 2, 2, 1, PanelColor.base(), 0.5)

    const rank_background = getRankBackground(rank, pass)
    const background = getImage(0, 0, CARD_F5_BBOX_WIDTH, 355, rank_background, 0.4)

    /* ---------------- 头像与名称 ---------------- */
    // 卡片右缘从 902 扩到 941 后，头像 / 名牌按新中心右移 19（451 → 470）
    const avatar_clip_shape = PanelDraw.RoundedParallelogram(311, 22, 280, 220, 38, 0, 12, 'none', 1)
    const avatar_img = getImage(300, -30, 336, 336, avatar_path || getImageFromV3('avatar-guest.png'), 1)

    // 大卡直接显示完整玩家名（不 cutStringTail），再按实际文字宽度算名牌宽度（文字宽 + 30 留白），
    // 名牌中心对齐文字中心
    const name_text = username
    const name_width = poppinsBold.getTextWidth(name_text, 30)
    const name_plate_width = Math.ceil(name_width + 30)
    const name_plate_x = Math.round(453 - (name_plate_width + 7) / 2)
    const name_plate = PanelDraw.RoundedParallelogram(name_plate_x, 222, name_plate_width, 40, 7, 0, 12, PanelColor.top(), 1)
    const name = poppinsBold.getTextPath(
        name_text,
        453, 252, 30, 'center baseline', '#fff', 1, false
    )

    /* ---------------- 左上角徽章 ---------------- */
    // 胶囊中线 = 22 + 40 / 2 = 42；30px 数字的墨迹中心在 baseline 上方约 10.95px → baseline 53
    // 斜向渐变：从底部 x=80% 到顶部 x=20%，亮色在顶部
    const ranking_pill = PanelDraw.LinearGradientParallelogram(
        77, 22, 60, 40, 7, 0, 6, getUserRankColors(ranking).map(color => changeHexOKLabLightness(color, -0.2)), [80, 20], [100, 0]
    ) + getMultipleTextPath([{
        font: poppinsBold,
        text: '#',
        size: 24,
        color: '#fff',
    }, {
        font: poppinsBold,
        text: (ranking ?? 0).toString(),
        size: 30,
        color: '#fff',
    }], 110, 53, 'center baseline', 1, true)

    // 判定胶囊：文案 / 色组来自 panel_F4 的 getMatchScoreAdvancedJudgeF4
    const judge_text = judge_data?.judge ?? (pass ? 'CLEAR' : 'FAIL')
    const judge_colors = (judge_data?.colors ?? (pass ? colorArray.cyan : colorArray.red)).map(color => changeHexOKLabLightness(color, -0.2))
    const judge_width = Math.max(110, Math.ceil(poppinsBold.getTextWidth(judge_text, 30) + 16))
    // 斜向渐变：从底部 x=80% 到顶部 x=20%，亮色在顶部（与排名胶囊一致）
    const clear_pill = PanelDraw.LinearGradientParallelogram(
        65, 77, judge_width, 40, 7, 0, 6, judge_colors, [80, 20], [100, 0]
    ) + poppinsBold.getTextPath(judge_text, Math.round(65 + (judge_width + 7) / 2), 108, 30, 'center baseline', '#fff', 1, true)

    /* ---------------- 右上角评级与模组 ---------------- */
    // object-score-xxx2.png 原图 590x590；PSD 智能对象变换框为 120x120（不是可见图层 bbox 的 64x78）
    // 右侧锚点跟随新右边界（941）右移 39：769 → 808
    const rank_icon = getImage(808, 2, 120, 120, getImageFromV3(`object-score-${rank}2.png`), 1)

    const mod_list = splitModEntries(mods)

    let mod_pills = ''
    mod_list.forEach((mod, index) => {
        const acronym = mod.acronym
        const mod_color = getModColor(mod)
        const mod_colors = (mod_color && mod_color !== 'none') ? [mod_color] : colorArray.amber
        // 先用文字宽度算出胶囊宽度（左右各 8px 留白），再在胶囊内右对齐文字
        const mod_width = Math.ceil(poppinsBold.getTextWidth(acronym, 30) + 16)
        // 模组胶囊也是斜向平行四边形（10°，40 高 / skew 7）。
        // 行距从 45 调到 50（胶囊间留 10px），否则两行只隔 5px 会贴在一起。
        // 右边界沿与卡片右斜边平行的方向内缩：index 0 的中平线右边界为
        // 833 + 60 + 3.5 = 896.5，此后每行按斜边左移 7 * (50 / 40) = 8.75。
        // 胶囊宽度已随文字变化，所以 x 必须用「右边界 - 自己的宽度 - skew/2」来算，
        // 不能再用固定的 833 - index * 7.875（否则窄的 DT 会显得更偏左）。
        const mod_step_y = 50
        const mod_y = 132 + index * mod_step_y
        // 中平线右边界取整，避免文字 / 胶囊边界出现次像素
        const mod_right_mid = Math.round(896.5 - index * (7 * mod_step_y / 40))
        const mod_x = Math.round(mod_right_mid - mod_width - 7 / 2)
        // 胶囊在卡片右侧，文字右对齐到中平线的右边界 - 8；中平线右边界 = x + w + skew/2
        const mod_text_x = Math.round(mod_x + mod_width + 7 / 2 - 8)
        // 胶囊中线 = mod_y + 20；30px 大写字形的墨迹中心在 baseline 上方约 10.5px
        // → baseline 取 mod_y + 31，让文字上下视觉居中
        const mod_text_y = mod_y + 31
        mod_pills += PanelDraw.LinearGradientParallelogram(mod_x, mod_y, mod_width, 40, 7, 0, 6, mod_colors, [0, 0], [0, 100])
            + poppinsBold.getTextPath(acronym, mod_text_x, mod_text_y, 30, 'right baseline', '#fff', 1, true)
    })

    /* ---------------- 分数条 ---------------- */
    const total_score = score || legacy_total_score || 0
    const score_score = floors(total_score, -4)

    // 三根条跟随加宽后的右边界加长：合计 760 → 799，仍保持 15px 间隔
    const score_bar_width_max = 410
    const combo_bar_width_max = 195
    const acc_bar_width_max = 194

    const score_bar_base = PanelDraw.RoundedParallelogram(33, 277, score_bar_width_max, 25, 4, 0, 6, PanelColor.top(), 1)
    const score_bar_width = normalize(total_score, max_score, min_score - 1, score_bar_width_max, 25)
    const score_bar = PanelDraw.LinearGradientParallelogram(33, 277, score_bar_width, 25, 4, 0, 6, colorArray.cyan)

    const score_text = getMultipleTextPath([{
        font: poppinsBold,
        text: score_score.integer,
        size: 30,
        color: '#fff',
    }, {
        font: poppinsBold,
        text: score_score.decimal,
        size: 24,
        color: '#fff',
    }], 432, 294, 'right baseline', 1, true)

    // 分差：位于分数文字左侧 20px，右对齐，baseline 与分数文字对齐；颜色参考 D 卡
    const delta = total_score - (compare_score || 0)
    const delta_text = (delta < 0 ? '-' : (delta > 0 ? '+' : '')) + floor(Math.abs(delta), 1)
    const delta_color = delta > 0 ? '#c2e5c3' : (delta < 0 ? '#ffcdd2' : 'none')
    const score_text_width = poppinsBold.getTextWidth(score_score.integer, 30)
        + poppinsBold.getTextWidth(score_score.decimal, 24)
    const delta_x = Math.round(432 - score_text_width - 20)
    const delta_svg = poppinsBold.getTextPath(
        delta_text, delta_x, 294, 18, 'right baseline', delta_color, 1, true
    )

    const combo_bar_base = PanelDraw.RoundedParallelogram(458, 277, combo_bar_width_max, 25, 4, 0, 6, PanelColor.top(), 1)
    const combo_bar_width = normalize(achieved_combo ?? 0, max_combo, 0, combo_bar_width_max, 10)
    const combo_bar = combo_bar_width > 0 ? PanelDraw.LinearGradientParallelogram(
        458, 277, combo_bar_width, 25, 4, 0, 6, colorArray.light_green.map(color => changeHexOKLabLightness(color, -0.1))
    ) : ''
    const combo_text = getMultipleTextPath([{
        font: poppinsBold,
        text: (achieved_combo ?? 0).toString(),
        size: 30,
        color: '#fff',
    }, {
        font: poppinsBold,
        text: 'x',
        size: 24,
        color: '#fff',
    }], 642, 294, 'right baseline', 1, true)

    const acc_value = (accuracy ?? 0) * 100
    const acc_num = rounds(acc_value, 2)

    const acc_bar_base = PanelDraw.RoundedParallelogram(668, 277, acc_bar_width_max, 25, 4, 0, 6, PanelColor.top(), 1)
    const acc_bar_width = normalize(accuracy ?? 0, 1, (min_accuracy ?? 0) - 0.01, acc_bar_width_max, 10)
    const acc_bar = acc_bar_width > 0 ? PanelDraw.LinearGradientParallelogram(
        668, 277, acc_bar_width, 25, 4, 0, 6, colorArray.red.map(color => changeHexOKLabLightness(color, -0.1))
    ) : ''
    const acc_text = getMultipleTextPath([{
        font: poppinsBold,
        text: acc_num.integer,
        size: 30,
        color: '#fff',
    }, {
        font: poppinsBold,
        text: (acc_num.decimal || '') + '%',
        size: 24,
        color: '#fff',
    }], 855, 294, 'right baseline', 1, true)

    /* ---------------- 判定分布 ---------------- */
    const mode = getScoreRuleset(match_score)

    // 大卡底形是斜向平行四边形（RoundedParallelogram(0, 0, 879, 355, 62)）。
    // statistic 条的左右留白要对应到“同一水平线”上的两条斜边，而不是卡片整体 bbox 的左右边界。
    const stat_y = 322
    const stat_height = 15
    const stat_center_y = stat_y + stat_height / 2
    const base_top = 2
    const base_height = 355
    const base_skew = 62
    const base_x = 0
    const base_width = 879
    const slant_offset = base_skew * (1 - (stat_center_y - base_top) / base_height)
    const card_left_at_stat = base_x + slant_offset
    const card_right_at_stat = base_x + base_width + slant_offset
    const stat_inset = 105 - card_left_at_stat
    // 用整数的判定条宽度/起点，避免渲染小数 px
    const stat_width = Math.round(card_right_at_stat - card_left_at_stat - stat_inset * 2)

    // 上方分数 / 连击 / 准确率三根条之间各相隔 15px；判定矩形间隔取其一半：10px
    const stat_interval = 10

    const stat_bar = drawScoreStatBar(match_score, {
        x: 105,
        y: stat_y,
        // 左侧从斜边算起的留白 = 右侧从斜边算起的留白，中间全部放判定
        width: stat_width,
        height: stat_height,
        radius: 7.5,
        interval: stat_interval,
        min_width: 30,
        font_size: 24,
        label_y: 338,
        // 判定分布颜色整体压暗一档，避免在深色卡片上过亮
        colors: getStatColorsForCard(mode).map(group => group.map(color => changeHexOKLabLightness(color, -0.3))),
        labels: true,
    }).svg

    return `
<defs>
    <clipPath id="clippath-CF5-base">
        ${base_clip_shape}
    </clipPath>
    <clipPath id="clippath-CF5-avatar">
        ${avatar_clip_shape}
    </clipPath>
    <filter id="blur-CF5-BG" height="110%" width="110%" x="-5%" y="-5%" filterUnits="userSpaceOnUse">
        <feGaussianBlur in="userSpaceOnUse" stdDeviation="15" result="blur"/>
    </filter>
</defs>
<g id="Card_F5">
    ${base_shadowed}
    <g clip-path="url(#clippath-CF5-base)" filter="url(#blur-CF5-BG)">
        ${background}
    </g>
    <g clip-path="url(#clippath-CF5-avatar)">
        ${avatar_img}
    </g>
    ${name_plate}
    ${name}
    ${ranking_pill}
    ${clear_pill}
    ${rank_icon}
    ${mod_pills}
    ${score_bar_base}
    ${score_bar}
    ${score_text}
    ${delta_svg}
    ${combo_bar_base}
    ${combo_bar}
    ${combo_text}
    ${acc_bar_base}
    ${acc_bar}
    ${acc_text}
    ${stat_bar}
</g>
`
}

/**
 * 把模组列表规范化为单独的模组条目：
 * - 字符串 / {acronym} 两种入参都支持
 * - "HDDT" 这种合并的缩写按 2 个字符拆成 HD、DT
 * - 过滤 NF
 */
function splitModEntries(mods = []) {
    return (mods ?? []).flatMap(mod => {
        const acronym = typeof mod === 'string' ? mod : mod?.acronym
        if (!acronym) return []

        const base = (typeof mod === 'object' && mod !== null) ? mod : {}
        return String(acronym).match(/.{1,2}/g).map(piece => ({...base, acronym: piece}))
    }).filter(mod => mod.acronym !== 'NF')
}
