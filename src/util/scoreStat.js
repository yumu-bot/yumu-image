import {PanelDraw} from "./panelDraw.js";
import {getStatArr, getStatColorsArr, getStatWidthArr} from "../card/card_A4.js";
import {poppinsBold} from "./font.js";

/**
 * 取得成绩对应的规则（用于判断使用哪一组判定数据）
 * Lazer 成绩里规则字段叫 ruleset_id，旧数据里可能只有 mode_int
 */
export function getScoreRuleset(match_score = {}) {
    return match_score?.ruleset_id ?? match_score?.mode_int ?? 0
}

/**
 * 取得成绩的判定数据，顺序与 Leader Board (card_A4) 中的判定条一致
 */
export function getScoreStatArr(match_score = {}) {
    return getStatArr({...match_score, statistics: match_score?.statistics ?? {}}, getScoreRuleset(match_score))
}

/**
 * 绘制成绩的判定分布条（参考 Leader Board 的 getStatArr / getStatWidthArr）
 *
 * @param match_score 成绩（LazerScore）
 * @param opts
 * @param opts.x 判定条起点 x
 * @param opts.y 判定条起点 y
 * @param opts.width 判定条总宽度
 * @param opts.height 判定条高度
 * @param opts.radius 判定条圆角
 * @param opts.interval 判定条之间的间隔
 * @param opts.min_width 单个非零判定条的最小宽度
 * @param opts.font_size 判定数字字号
 * @param opts.label_y 判定数字的 baseline y
 * @param opts.colors 可选，自定义每一类判定的渐变颜色
 * @return {svg: string, total: number}
 */
export function drawScoreStatBar(match_score = {}, opts = {}) {
    const {
        x = 0,
        y = 0,
        width = 314,
        height = 10,
        radius = height / 2,
        interval = 4,
        min_width = 10,
        font_size = 16,
        label_y = y + height + 9,
        colors = null,
        labels = true,
    } = opts

    const mode = getScoreRuleset(match_score)
    const stat_arr = getStatArr({...match_score, statistics: match_score?.statistics ?? {}}, mode)
    const passed = match_score?.match?.pass ?? match_score?.passed ?? true

    const stat_width_arr = getStatWidthArr(
        match_score?.total_hit ?? 0,
        passed,
        stat_arr,
        min_width,
        width,
        interval
    )

    const total = stat_arr.reduce((sum, value) => sum + (value || 0), 0)

    if (total <= 0) {
        return {svg: '', total: 0}
    }

    const colors_arr = colors ?? getStatColorsForCard(mode)

    let svg = ''
    let cursor_x = x

    for (let i = 0; i < stat_arr.length; i++) {
        const value = stat_arr[i]
        if (!value) continue

        const bar_width = stat_width_arr?.[i] || 0
        if (bar_width > 0) {
            svg += PanelDraw.LinearGradientRect(cursor_x, y, bar_width, height, radius, colors_arr?.[i] ?? ['#fff', '#fff'])
            cursor_x += bar_width + interval
        }
    }

    if (labels) {
        const {items: text_layout, font_size: label_size} = layoutCenteredStatTexts(
            stat_arr, stat_width_arr, x, width, interval, poppinsBold, font_size, 2
        )

        for (const item of text_layout) {
            svg += poppinsBold.getTextPath(
                item.text,
                item.x,
                label_y,
                label_size,
                'center baseline',
                '#fff',
                1,
                true
            )
        }
    }

    return {svg, total}
}

/**
 * 单卡判定的渐变配色：统一使用 Leader Board 中对应的判定颜色组。
 */
export function getStatColorsForCard(mode = 0) {
    // 判定分布统一使用 Leader Board (card_A4) 中对应的判定颜色组
    return getStatColorsArr(mode)
}

/**
 * 判定数字的居中排版（避免重叠）。
 *
 * 与 Leader Board 的 layoutStatTexts 思路一致，但会同时保证左右边界：
 * 1. 每个数字先居中放在自己的判定条上；
 * 2. 从左到右把重叠的数字向右推开（保持 min_gap 间距）；
 * 3. 如果最右侧超出判定条区域，就把整行整体左移，直到刚好放下；
 * 4. 如果文字总宽度仍然超过区域宽度，逐步缩小字号后再排。
 *
 * @return {{items: Array<{index:number,text:string,width:number,x:number}>, font_size:number}}
 */
export function layoutCenteredStatTexts(stat_arr = [], stat_width_arr = [], x = 0, fullWidth = 0, interval = 4, font = poppinsBold, font_size = 16, min_gap = 2) {
    const build_items = (size) => {
        const items = []
        let cursor = x

        for (let i = 0; i < stat_arr.length; i++) {
            const value = stat_arr[i]
            const bar_width = stat_width_arr?.[i] || 0

            if (!value || bar_width <= 0) continue

            const text = value.toString()
            const text_width = font.getTextWidth(text, size)

            items.push({
                index: i,
                text: text,
                width: text_width,
                x: cursor + bar_width / 2, // 先以对应判定条的中心居中
            })

            cursor += bar_width + interval
        }

        return items
    }

    let size = font_size
    let items = build_items(size)

    while (items.length > 1 && items.reduce((sum, item) => sum + item.width, 0) + min_gap * (items.length - 1) > fullWidth && size > 8) {
        size -= 1
        items = build_items(size)
    }

    if (items.length === 0) return {items, font_size: size}

    // 从左到右推开重叠
    for (let i = 1; i < items.length; i++) {
        const prev = items[i - 1]
        const current = items[i]
        const min_center = prev.x + prev.width / 2 + min_gap + current.width / 2

        if (current.x < min_center) current.x = min_center
    }

    // 最右侧超出时，整行左移
    const end_x = x + fullWidth
    const last = items[items.length - 1]
    const right_overflow = last.x + last.width / 2 - end_x

    if (right_overflow > 0) {
        for (const item of items) item.x -= right_overflow
    }

    // 左移后若越过左边界，再整体向右推回并重新避开重叠
    const left_overflow = x - (items[0].x - items[0].width / 2)
    if (left_overflow > 0) {
        for (const item of items) item.x += left_overflow

        for (let i = 1; i < items.length; i++) {
            const prev = items[i - 1]
            const current = items[i]
            const min_center = prev.x + prev.width / 2 + min_gap + current.width / 2

            if (current.x < min_center) current.x = min_center
        }
    }

    return {items, font_size: size}
}
