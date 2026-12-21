import {PanelDraw} from "../util/panelDraw.js";
import {getMultipleTextPath, poppinsBold} from "../util/font.js";
import {floor, floors, getImage, getImageFromV3, normalize, rounds} from "../util/util.js";
import {changeHexOKLabLightness, colorArray, getModColor, getUserRankColors, PanelColor} from "../util/color.js";
import {getRankBackground} from "../util/star.js";
import {drawScoreStatBar, getScoreRuleset, getStatColorsForCard} from "../util/scoreStat.js";

// 小卡片的「水平有效宽度」= 底形宽度 438（同一水平线上两条斜边之间的距离）。
// 列步长 = 438 + 20 = 458，所以相邻小卡的横向间距恒为 20。
// 整体包围盒（含斜边）宽度 = 438 + skew 28 = 466。
export const CARD_F4_WIDTH = 438
export const CARD_F4_SKEW = 28
export const CARD_F4_BBOX_WIDTH = CARD_F4_WIDTH + CARD_F4_SKEW
export const CARD_F4_HEIGHT = 160

const AVATAR_X = 13
const AVATAR_Y = 3
const AVATAR_W = 140
const AVATAR_H = 100
const AVATAR_SKEW = 18
// 头像（含斜边）在卡片内的右边界，用于右队卡片把头像贴到新的右边界上
const AVATAR_RIGHT = AVATAR_X + AVATAR_W + AVATAR_SKEW

/**
 * 小卡片（PSD: card P4）
 *
 * @param match_score 成绩
 * @param max_combo 谱面最大连击
 * @param max_score 成绩组中的最高分
 * @param min_score 成绩组中的最低分
 * @param min_accuracy 成绩组中的最低准确率（保留参数，供上层统一调用）
 * @param compare_score 对比成绩（分差）
 * @param avatar_path 头像地址
 * @param mirrored 是否为右队小卡（交换头像与信息区）
 * @param judge_data 由 panel_F4 计算的判定胶囊文案 / 色组
 */
export function card_F4(match_score = {}, max_combo = 0, max_score = 0, min_score = 0, min_accuracy = 0, compare_score = 0, avatar_path = getImageFromV3('avatar-guest.png'), mirrored = false, judge_data = null) {
    const {
        user = {}, rank = 'F', match: stat = {}, ranking = 0, score = 0, legacy_total_score = 0,
        mods = [], accuracy = 0, max_combo: achieved_combo = 0, ruleset_id, mode_int
    } = match_score

    const username = user?.username ?? 'Unknown'
    const pass = stat?.pass ?? match_score?.passed ?? true

    // 右队小卡：上半区两块内容整体对调（不翻转文字与图形本身）。
    // 卡片右缘从 429 扩到 466 后：
    // - 头像整体右移，继续贴住新的右边界（466 - 头像右边界 171 = 295）
    // - 右侧锚点同步右移 37；条形的左端不动、只加长，继续贴住右侧文字 / 头像
    const avatar_dx = mirrored ? CARD_F4_BBOX_WIDTH - AVATAR_RIGHT : 0
    const info_dx = mirrored ? -145 : 0
    // 翻转后的信息区 x 仍是整数，避免渲染小数 px
    const info_x = (x) => x + info_dx

    const clip_base = 'clippath-CF4-base'
    const clip_avatar = `clippath-CF4-avatar-${mirrored ? 'm' : 'n'}`

    /* ---------------- 基础与背景 ---------------- */
    const base_shape = PanelDraw.RoundedParallelogram(0, 0, CARD_F4_WIDTH, 160, CARD_F4_SKEW, 0, 12, PanelColor.middle(), 1)
    const base_clip_shape = PanelDraw.RoundedParallelogram(0, 0, CARD_F4_WIDTH, 160, CARD_F4_SKEW, 0, 12, 'none', 1)
    const base_shadowed = PanelDraw.Shadow(base_shape, 2, 2, 1, PanelColor.base(), 0.5)

    const rank_background = getRankBackground(rank, pass)
    const background = getImage(0, -4, CARD_F4_BBOX_WIDTH, 177, rank_background, 0.3)

    /* ---------------- 头像 ---------------- */
    const avatar_x = AVATAR_X + avatar_dx
    const avatar_clip_shape = PanelDraw.RoundedParallelogram(avatar_x, AVATAR_Y, AVATAR_W, AVATAR_H, AVATAR_SKEW, 0, 12, 'none', 1)
    const avatar_img = getImage(14 + avatar_dx, -23, 155, 156, avatar_path || getImageFromV3('avatar-guest.png'), 1)

    /* ---------------- 名称 / 分数 ---------------- */
    const total_score = score || legacy_total_score || 0
    const score_score = floors(total_score, -4)

    // 右队小卡的文字与头像都向右侧对齐
    // 卡片从 429 加宽到 466（+37），文字的限宽也同步 +37：230 → 267
    const name_max_width = 230 + (CARD_F4_BBOX_WIDTH - 429)
    const name = poppinsBold.getTextPath(
        poppinsBold.cutStringTail(username, 30, name_max_width),
        mirrored ? 291 : 183, 37, 30, mirrored ? 'right baseline' : 'left baseline', '#fff', 1, true
    )

    const delta = total_score - (compare_score || 0)
    const delta_text = (delta < 0 ? '-' : (delta > 0 ? '+' : '')) + floor(Math.abs(delta), 1)
    // 分差文字颜色参考 D 卡的 userDelta2Labels：增加 #c2e5c3，减少 #ffcdd2，相等 none
    const delta_color = delta > 0 ? '#c2e5c3' : (delta < 0 ? '#ffcdd2' : 'none')
    const delta_svg = poppinsBold.getTextPath(
        delta_text, info_x(179), 65, 18, 'left baseline',
        delta_color, 1, true
    )

    // 小卡分数固定使用较小的 24px 字号（不使用整数 30 / 小数 24 的 2size）
    const score_text = poppinsBold.getTextPath(
        score_score.integer + score_score.decimal,
        info_x(436), 66, 24, 'right baseline', '#fff', 1, true
    )

    // 卡片加宽后，分数条比原来长 37（235 → 272），右端仍贴住分数文字
    const score_bar_width_max = 272
    const score_bar_base = PanelDraw.RoundedParallelogram(info_x(171), 52, score_bar_width_max, 20, 4, 0, 6, PanelColor.top(), 1)

    const score_bar_width = normalize(total_score, max_score, min_score - 1, score_bar_width_max, 20)
    const score_bar = PanelDraw.LinearGradientParallelogram(
        info_x(171), 52, score_bar_width, 20, 4, 0, 6, colorArray.cyan
    )

    /* ---------------- 连击 / 准确率 ---------------- */
    const combo_value = achieved_combo ?? 0
    const combo_text = getMultipleTextPath([{
        font: poppinsBold,
        text: combo_value.toString(),
        size: 18,
        color: '#fff',
    }, {
        font: poppinsBold,
        text: 'x',
        size: 18,
        color: '#fff',
    }], info_x(307), 96, 'right baseline', 1, true)

    const acc_value = (accuracy ?? 0) * 100
    const acc_num = rounds(acc_value, 2)
    const acc_text = getMultipleTextPath([{
        font: poppinsBold,
        text: acc_num.integer,
        size: 18,
        color: '#fff',
    }, {
        font: poppinsBold,
        text: (acc_num.decimal || '') + '%',
        size: 18,
        color: '#fff',
    }], info_x(429), 96, 'right baseline', 1, true)

    // 连击条加长 37（110 → 147）；准确率条保持 110，但起点右移 37（288 → 325），
    // 这样两根条不会重叠，连击文字（右对齐 307）也仍落在连击条内、
    // 准确率条从 325 开始，文字 / 条形都回到各自正确的位置
    const combo_bar_width_max = 147
    const acc_bar_width_max = 110
    const combo_bar_base = PanelDraw.RoundedParallelogram(info_x(165), 83, combo_bar_width_max, 20, 4, 0, 6, PanelColor.top(), 1)
    const combo_bar_width = normalize(combo_value, max_combo, 0, combo_bar_width_max, 10)
    const combo_bar = combo_bar_width > 0 ? PanelDraw.LinearGradientParallelogram(
        info_x(165), 83, combo_bar_width, 20, 4, 0, 6, colorArray.light_green.map(color => changeHexOKLabLightness(color, -0.1))
    ) : ''
    const acc_bar_base = PanelDraw.RoundedParallelogram(info_x(325), 83, acc_bar_width_max, 20, 4, 0, 6, PanelColor.top(), 1)
    const acc_bar_width = normalize(accuracy ?? 0, 1, (min_accuracy ?? 0) - 0.01, acc_bar_width_max, 10)
    const acc_bar = acc_bar_width > 0 ? PanelDraw.LinearGradientParallelogram(
        info_x(325), 83, acc_bar_width, 20, 4, 0, 6, colorArray.red.map(color => changeHexOKLabLightness(color, -0.1))
    ) : ''

    /* ---------------- 判定分布（Leader Board 同款方法） ---------------- */
    const mode = getScoreRuleset({ruleset_id, mode_int})
    const stat_bar = drawScoreStatBar(match_score, {
        x: 19,
        y: 113,
        width: 351,
        height: 10,
        radius: 5,
        interval: 4,
        // 给每个非零判定预留足以放下数字的宽度，避免 great/perfect 占满后其他判定挤在一起
        min_width: 22,
        font_size: 16,
        label_y: 123,
        // 判定分布颜色整体压暗一档，避免在深色卡片上过亮
        colors: getStatColorsForCard(mode).map(group => group.map(color => changeHexOKLabLightness(color, -0.3))),
        labels: true,
    }).svg

    /* ---------------- 底部徽章 ---------------- */
    // 胶囊中线 = 132 + 20 / 2 = 142；18px 数字的墨迹中心在 baseline 上方约 6.57px → baseline 149
    // 斜向渐变：从底部 x=80% 到顶部 x=20%，亮色在顶部
    const rank_pill = PanelDraw.LinearGradientParallelogram(13, 132, 30, 20, 4, 0, 6, getUserRankColors(ranking).map(color => changeHexOKLabLightness(color, -0.2)), [80, 20], [100, 0])
        + getMultipleTextPath([{
            font: poppinsBold,
            text: '#',
            size: 12,
            color: '#fff',
        }, {
            font: poppinsBold,
            text: (ranking ?? 0).toString(),
            size: 18,
            color: '#fff',
        }], 30, 149, 'center baseline', 1, true)

    // 判定胶囊：文案 / 色组来自 panel_F4 的 getMatchScoreAdvancedJudgeF4
    const judge_text = judge_data?.judge ?? (pass ? 'CLEAR' : 'FAIL')
    const judge_colors = (judge_data?.colors ?? (pass ? colorArray.cyan : colorArray.red)).map(color => changeHexOKLabLightness(color, -0.2))
    const judge_width = Math.max(80, Math.ceil(poppinsBold.getTextWidth(judge_text, 18) + 16))
    const clear_pill = PanelDraw.LinearGradientParallelogram(50, 132, judge_width, 20, 4, 0, 6, judge_colors, [80, 20], [100, 0])
        + poppinsBold.getTextPath(judge_text, Math.round(50 + (judge_width + 4) / 2), 148, 18, 'center baseline', '#fff', 1, true)

    const mod_entries = splitModEntries(mods)

    // 把 "HDDT" 这类合并的模组拆成多个胶囊，底部一行内从右往左并排
    let mod_pills = ''
    let mod_right = 365 // 右侧锚点（和评级图标的新位置对齐）
    for (let i = mod_entries.length - 1; i >= 0; i--) {
        const mod = mod_entries[i]
        const acronym = mod.acronym
        // 先用文字宽度算出胶囊宽度（左右各 8px 留白），再在胶囊内右对齐文字
        const mod_width = Math.max(40, Math.ceil(poppinsBold.getTextWidth(acronym, 18) + 16))
        const mod_x = mod_right - mod_width - 4
        const mod_color = getModColor(mod)
        const mod_colors = (mod_color && mod_color !== 'none') ? [mod_color] : colorArray.amber
        // 胶囊在卡片右侧，文字右对齐到中平线的右边界 - 8；中平线右边界 = x + w + skew/2
        const mod_text_x = Math.round(mod_x + mod_width + 4 / 2 - 8)
        // 胶囊中线 = 132 + 20 / 2 = 142；18px 大写字形的墨迹中心在 baseline 上方约 6.3px
        // → baseline 取 148，让文字上下视觉居中
        const mod_text_y = 148

        mod_pills += PanelDraw.LinearGradientParallelogram(mod_x, 132, mod_width, 20, 4, 0, 6, mod_colors)
            + poppinsBold.getTextPath(acronym, mod_text_x, mod_text_y, 18, 'right baseline', '#fff', 1, true)
        mod_right = mod_x - 4
    }

    // object-score-xxx2.png 原图是 590x590 的正方形，PSD 中的可见范围是缩小后的内容；
    // 这里按照 PSD 智能对象的实际变换框（60x60）与正方比例来放置。
    const rank_icon = getImage(377, 103, 60, 60, getImageFromV3(`object-score-${rank}2.png`), 1)

    return `
<defs>
    <clipPath id="${clip_base}">
        ${base_clip_shape}
    </clipPath>
    <clipPath id="${clip_avatar}">
        ${avatar_clip_shape}
    </clipPath>
    <filter id="blur-CF4-BG" height="110%" width="110%" x="-5%" y="-5%" filterUnits="userSpaceOnUse">
        <feGaussianBlur in="userSpaceOnUse" stdDeviation="15" result="blur"/>
    </filter>
</defs>
<g id="Card_F4">
    ${base_shadowed}
    <g clip-path="url(#${clip_base})" filter="url(#blur-CF4-BG)">
        ${background}
    </g>
    ${score_bar_base}
    ${score_bar}
    ${combo_bar_base}
    ${combo_bar}
    ${acc_bar_base}
    ${acc_bar}
    ${name}
    ${delta_svg}
    ${score_text}
    ${combo_text}
    ${acc_text}
    ${stat_bar}
    ${rank_pill}
    ${clear_pill}
    ${mod_pills}
    ${rank_icon}
    <g clip-path="url(#${clip_avatar})">
        ${avatar_img}
    </g>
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
