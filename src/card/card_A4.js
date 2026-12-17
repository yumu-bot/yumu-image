import {getMultipleTextPath, poppinsBold, torus, torusBold} from "../util/font.js";
import {colorArray, getRankColors} from "../util/color.js";
import {
    getAvatar,
    getFlagPath,
    getSvgBody,
    getTimeDifferenceShort,
    round,
    rounds,
    setImage,
    setText,
    setTexts
} from "../util/util.js";
import {label_N2, LABELS} from "../component/label.js";
import {PanelDraw} from "../util/panelDraw.js";
import {drawLazerMods} from "../util/mod.js";
import {getRankBackground} from "../util/star.js";
import {layoutStatTexts} from "../util/text.js";

export async function card_A4(data = {
    bind: 0,
    score: {},

    score_rank: 1,
    compare_score: 15905693,
    is_legacy: false,
}) {
    // 读取模板
    let svg = `   <defs>
            <clipPath id="clippath-CN2-1">
              <rect x="65" width="790" height="62" rx="20" ry="20" style="fill: none;"/>
            </clipPath>
            <clipPath id="clippath-CN2-2">
              <rect x="65" y="0" width="62" height="62" rx="10" ry="10" style="fill: none;"/>
            </clipPath>
            <filter id="blur-CN-1" height="120%" width="120%" x="-10%" y="-10%" filterUnits="userSpaceOnUse">
                <feGaussianBlur in="userSpaceOnUse" stdDeviation="5" result="blur"/>
            </filter>
          </defs>
          <g id="Base_CN_2">
            <rect width="915" height="62" rx="20" ry="20" style="fill: #382E32;"/>
          </g>
          <g id="Background_CN_2">
            <rect x="65" width="790" height="62" rx="20" ry="20" style="fill: #382E32;"/>
            <g style="clip-path: url(#clippath-CN2-1);" filter="url(#blur-CN-1)">
            </g>
          </g>
          <g id="Avatar_CN_2">
            <rect x="65" width="62" height="62" rx="10" ry="10" style="fill: #382E32;"/>
            <g style="clip-path: url(#clippath-CN2-2);">
            </g>
          </g>
          <g id="Text_CN_2">
          </g>
          <g id="Mod_CN_2">
          </g>
          <g id="Label_CN_2">
          </g>`;

    // 路径定义
    const reg_text = /(?<=<g id="Text_CN_2">)/;
    const reg_avatar = /(?<=<g style="clip-path: url\(#clippath-CN2-2\);">)/;
    const reg_rank = /(?<=<g id="Background_CN_2">)/;
    const reg_background = /(?<=<g style="clip-path: url\(#clippath-CN2-1\);" filter="url\(#blur-CN-1\)">)/;
    const reg_label = /(?<=<g id="Label_CN_2">)/;
    const reg_mod = /(?<=<g id="Mod_CN_2">)/;

    //导入背景和头像

    const {
        bind,
        score,
        is_legacy,
        compare_score,
        score_rank
    } = data

    const {
        user,
        rank: lazer_rank,
        legacy_rank: stable_rank,
        passed,
        ended_at,
        accuracy,
        max_combo,
        pp,
        is_perfect_combo,
        total_hit,
        ruleset_id,
        beatmap,
        is_lazer,
        mods
    } = score

    let total_score
    let rank

    if (is_legacy) {
        const l = score.legacy_total_score

        if (l > 0) {
            total_score = l
        } else {
            total_score = score.total_score
        }

        rank = stable_rank
    } else {
        total_score = score.total_score
        rank = lazer_rank
    }

    /**
     * @type {string[]}
     */
    const ranks = rank
        ?.replaceAll("X", "SS")
        ?.replaceAll("H", "")
        ?.split("") ?? [];

    let rank_text

    if (ranks.length === 2) {
        rank_text = torusBold.getTextPath(ranks[0], 884 - 8, 44, 40, 'center baseline', "#2A2226", 1) +
            torusBold.getTextPath(ranks[1], 884 + 8, 44, 40, 'center baseline', "#2A2226", 0.8)
    } else {
        rank_text = torusBold.getTextPath(ranks[0]?.toString() ?? 'F', 884, 44, 40, 'center baseline', "#2A2226", 1)
    }

    const rank_colors = getRankColors(rank);

    const avatar = await getAvatar(user);

    const cover = getRankBackground(rank, passed)

    const time_difference = getTimeDifferenceShort(ended_at, 2)

    const name = getMultipleTextPath([{
        font: poppinsBold,
        text: (user?.username ?? 'Unknown') + '  ',
        size: 24,
        color: '#fff'
    }, {
        font: poppinsBold,
        text: '[' + time_difference + ']',
        size: 14,
        color: '#fff'
    }], 176, 26, 'left baseline')

    const name_width = poppinsBold.getTextWidth((user?.username || '') + '  ', 24)
        + poppinsBold.getTextWidth('[' + time_difference + ']', 14)

    const flag_svg = await getFlagPath(user.country_code, 138, 8 - 2, 20)

    // 导入N1标签
    const acc = (accuracy ?? 0) * 100;
    const combo = max_combo ?? 0;
    const performance = Math.round(pp ?? 0)

    const delta_score = (compare_score - total_score !== 0) ? ((total_score - compare_score)) : 0;

    const acc_number = rounds(acc, 2)

    let combo_index = ''

    if (rank === 'XH' || rank === 'X') {
        combo_index = ' [PF]'
    } else if (is_perfect_combo || (ruleset_id === 3 && beatmap.max_combo <= combo && combo > 0) || (beatmap.max_combo === combo && combo > 0)) {
        combo_index = ' [FC]'
    }

    const n2_acc = getSvgBody(138, 36,
        await label_N2({
            ...LABELS.ACC2,
            data_b: acc_number.integer,
            data_m: acc_number.decimal + '%',
        }));
    const n2_combo = getSvgBody(138 + 92, 36,
        await label_N2({
            ...LABELS.COMBO2,
            data_b: combo.toString(),
            data_m: 'x' + combo_index,
        }));

    const pp_text = getMultipleTextPath([{
        font: poppinsBold,
        text: performance.toString(),
        size: 28,
        color: '#fff'
    }, {
        font: poppinsBold,
        text: ' PP',
        size: 20,
        color: '#fff'
    }], 834, 31, 'right baseline')

    const score_width = poppinsBold.getTextWidth(delta_score + '  ', 12) + poppinsBold.getTextWidth(total_score, 18)

    let delta_score_text

    if (score_width > 146) {
        if (delta_score > 0) {
            delta_score_text = '+' + round(delta_score, 2)
        } else {
            delta_score_text = round(delta_score, 2)
        }
    } else {
        if (delta_score > 0) {
            delta_score_text = '+' + delta_score.toString()
        } else {
            delta_score_text = delta_score.toString()
        }
    }

    const score_text = getMultipleTextPath([{
        font: poppinsBold,
        text: delta_score_text + '  ',
        size: 12,
        color: '#aaa'
    }, {
        font: poppinsBold,
        text: total_score,
        size: 18,
        color: '#aaa'
    }], 834, 53, 'right baseline')

    let ranking_color
    let version_colors

    if (bind != null && bind === score.user_id) {
        ranking_color = '#2A2226'
        if (is_lazer) {
            version_colors = colorArray.light_yellow
        } else {
            version_colors = colorArray.cyan
        }
    } else if (is_lazer) {
        ranking_color = '#FFF'
        version_colors = colorArray.amber
    } else {
        ranking_color = '#FFF'
        version_colors = colorArray.blue
    }

    const ranking = poppinsBold.getTextPath((score_rank ?? 0).toString(), 32 + 2, 38, 20, 'center baseline', ranking_color)

    // 导入评价，x和y是矩形的左上角

    /**
     * @type {string[]}
     */
    const stat_svg = [];
    const stat_interval = 5;
    const stat_x = 360;
    const stat_y = 46;
    const stat_min_width = 10;
    const stat_full_width = 325;

    const stat_arr = getStatArr(score, ruleset_id);
    const stat_width_arr = getStatWidthArr(total_hit ?? 0, passed, stat_arr, stat_min_width, stat_full_width, stat_interval);
    const stat_colors_arr = getStatColorsArr(ruleset_id);

    // 1. 先绘制底部的彩色柱状图 (Rect)
    let width_sum = 0;
    for (const i in stat_arr) {
        const stat = stat_arr[i];
        const width = stat_width_arr[i];
        const colors = stat_colors_arr[i];

        if (stat > 0) {
            const svg_rect = PanelDraw.LinearGradientRect(stat_x + width_sum, stat_y, width, 10, 5, colors);
            stat_svg.push(svg_rect);

            // 结算
            width_sum += (width + stat_interval);
        }
    }

    const text_layout = layoutStatTexts(stat_arr, stat_width_arr, stat_x, stat_interval, torus, 14, 3);

    for (const item of text_layout) {
        const stat_text = torus.getTextPath(
            item.text,
            item.x,
            stat_y - 5,
            14,
            'center baseline',
            '#fff'
        );
        stat_svg.push(stat_text)
    }

    // 插入模组，因为先插的在上面，所以从左边插
    const mods_svg = drawLazerMods(mods, 690, 3, 25, 510 - name_width, 'right', 4, true).svg

    const rank_rrect = PanelDraw.LinearGradientRect(810, 0, 105, 62, 20, rank_colors, [0, 100], [20, 80], 1)

    const version_rrect = PanelDraw.LinearGradientRect(0, 0, 65 + 62, 62, 20, version_colors, [100, 0], [80, 20], 1)

    svg = setImage(svg, 65, 0, 62, 62, avatar, reg_avatar)
    svg = setImage(svg, 65, 0, 790, 62, cover, reg_background, 0.2)
    svg = setText(svg, mods_svg, reg_mod)
    svg = setText(svg, stat_svg.join('\n'), reg_label)
    svg = setTexts(svg, [rank_rrect, version_rrect], reg_rank)
    svg = setTexts(svg, [name, flag_svg, n2_combo, n2_acc, pp_text, score_text, ranking, rank_text], reg_text)

    return svg
}

export function getStatWidthArr(stat_sum = 1, passed = true, stat_arr = [], minWidth = 10, fullWidth = 325, interval = 5) {
    let stat_width_arr = [];
    let remain_width = fullWidth;
    let remain_width_calc;

    const hit_sum = stat_arr.reduce((a, b) => a + b, 0);

    let sum

    if (passed) {
        sum = hit_sum
    } else {
        sum = Math.max(hit_sum, stat_sum)
    }

    let stat_sum_calc = sum;

    if (sum > 0) {
        //先减去间距，如果是0就不用考虑这个间距
        remain_width -= (interval * (stat_arr.length - 1));
        for (const v of stat_arr) {
            if (v === 0) remain_width += interval;
        }
        remain_width_calc = remain_width;

        //筛选出太短的
        for (const v of stat_arr) {
            if ((v / sum) < (minWidth / remain_width) && v > 0) {
                stat_sum_calc -= v;
                remain_width_calc -= minWidth;
            }
        }

        //赋值
        for (const v of stat_arr) {
            if (v === 0) {
                stat_width_arr.push(0);
            } else if ((v / sum) < (minWidth / remain_width)) {
                stat_width_arr.push(minWidth);
            } else {
                stat_width_arr.push(v / stat_sum_calc * remain_width_calc);
            }
        }
    }

    return stat_width_arr;
}

export function getStatArr(score = {statistics: {
        perfect: 0,
        great: 104,
        good: 0,
        ok: 3,
        meh: 5,
        miss: 4,
        ignore_hit: 68,
        ignore_miss: 10,
        large_tick_hit: 8,
        large_tick_miss: 2,
        small_tick_hit: 0,
        small_tick_miss: 0,
        slider_tail_hit: 66,
        large_bonus: 12
    },}, mode = 0) {
    const s = score.statistics

    const config = {
        0: [s.great, s.ok, s.meh, s.miss],
        1: [s.great, s.ok, s.miss],
        2: [s.great, s.large_tick_hit, s.small_tick_hit, s.miss, s.small_tick_miss],
        3: [s.perfect, s.great, s.good, s.ok, s.meh, s.miss]
    };

    return config[mode] || config[0] ;
}

export function getStatColorsArr(mode = 0) {
    const colors = [
        [colorArray.cyan, colorArray.green, colorArray.yellow, colorArray.pink], // mode 0
        [colorArray.cyan, colorArray.green, colorArray.pink],            // mode 1
        [colorArray.cyan, colorArray.green, colorArray.yellow, colorArray.pink, colorArray.gray], // mode 2
        [colorArray.rainbow, colorArray.yellow, colorArray.green, colorArray.blue, colorArray.gray, colorArray.pink] // mode 3
    ];

    return colors[mode] || [];
}