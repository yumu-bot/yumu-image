import {
    clamp,
    floors,
    getBeatMapTitlePath,
    getDiffBackground,
    getGameMode,
    getImageFromV3,
    getKeyDifficulty,
    getNowTimeStamp,
    getPanelNameSVG,
    getRatioString,
    getSvgBody,
    isEmptyArray,
    readTemplate,
    removeGuest,
    round,
    rounds,
    setImage,
    setText,
    setTexts
} from "../util/util.js";
import {card_A1} from "../card/card_A1.js";
import {PanelGenerate} from "../util/panelGenerate.js";
import {getRankBackground} from "../util/star.js";
import {extra, getMultipleTextPath, getTextWidth, poppinsBold} from "../util/font.js";
import {colorArray, getStarRatingColor} from "../util/color.js";
import {PanelDraw} from "../util/panelDraw.js";
import {drawLazerMods, getModMultiplier} from "../util/mod.js";
import {createImageRouter, createSvgRouter} from "../util/image.js";
import {isNotBlankString} from "../util/text.js";

export const router = createImageRouter(panel_W);
export const router_svg = createSvgRouter(panel_W);

/**
 * 两人成绩对比（W VS）
 *
 * @param {object} data
 * @param {object} data.me osuuser，左上角玩家
 * @param {object} data.my lazercore，左上角玩家的成绩
 * @param {object} data.other osuuser，右上角玩家
 * @param {object} data.others lazercore，右上角玩家的成绩
 * @param {object} data.beatmap beatmap
 * @param {object} data.my_attributes 与 panel_E5 的 attributes 相同，对应 my
 * @param {object} data.others_attributes 与 panel_E5 的 attributes 相同，对应 others
 */
export async function panel_W(data = {}) {
    const me = data?.me ?? {};
    const my = data?.my ?? {};
    const other = data?.other ?? {};
    const others = data?.others ?? {};
    const beatmap = data?.beatmap ?? my?.beatmap ?? others?.beatmap ?? {};
    const beatmapset = beatmap?.beatmapset ?? data?.beatmapset ?? my?.beatmapset ?? others?.beatmapset ?? {};

    const myAttributes = data?.my_attributes ?? my?.attributes ?? data?.attributes?.my ?? {};
    const othersAttributes = data?.others_attributes ?? data?.other_attributes ?? others?.attributes ?? data?.attributes?.others ?? {};

    let rulesetId = my?.ruleset_id ?? others?.ruleset_id ?? beatmap?.mode_int;
    if (rulesetId == null) {
        const modeInt = getGameMode(beatmap?.mode ?? my?.mode ?? others?.mode, -2);
        rulesetId = (typeof modeInt === 'number') ? modeInt : 0;
    }

    // E5 的组件都从 score.beatmap / score.beatmapset 取谱面信息。
    // W 的入参把谱面放在 data.beatmap，这里统一补到两份 score 上。
    const myScore = {
        ...my,
        beatmap,
        beatmapset,
        ruleset_id: my?.ruleset_id ?? rulesetId,
    };
    const othersScore = {
        ...others,
        beatmap,
        beatmapset,
        ruleset_id: others?.ruleset_id ?? rulesetId,
    };
    const myIsLazer = isScoreLazer(my);
    const othersIsLazer = isScoreLazer(others);
    const myProgress = data?.my_progress ?? my?.progress ?? 1;
    const othersProgress = data?.others_progress ?? others?.progress ?? 1;

    const [svgTemplate, banner, cardA1Left, cardA1Right] = await Promise.all([
        readTemplate('template/Panel_W.svg'),
        getDiffBackground({beatmap, beatmapset}),
        card_A1(PanelGenerate.user2CardA1(me)),
        card_A1(PanelGenerate.user2CardA1(other), true),
    ]);

    const topLeft = getSvgBody(40, 40, cardA1Left);
    const topRight = getSvgBody(1450, 40, scopeSvgIds(cardA1Right, 'WRightCard'));

    const star = Number(beatmap?.difficulty_rating) || 0;
    const topCenter = getSvgBody(550, 330, component_WStar({star, mode: rulesetId}))
        + getSvgBody(1370 - getStatsWidth(beatmap, rulesetId), 330, component_WStats({
            beatmap,
            rulesetId,
        }));

    const leftColumn = buildColumn({
        score: myScore,
        attributes: myAttributes,
        rankScore: my,
        mirrored: true,
    });
    const rightColumn = buildColumn({
        score: othersScore,
        attributes: othersAttributes,
        rankScore: others,
        mirrored: false,
    });

    const rulesetNumber = Number(rulesetId);
    let judgment = '';
    if (rulesetNumber === 3) {
        judgment = getSvgBody(550, 400, component_WJudgment(myScore, othersScore));
    } else if ([0, 1, 2].includes(rulesetNumber)) {
        const result = component_WJudgmentByMode(myScore, othersScore, {
            mode: rulesetNumber,
            myIsLazer,
            othersIsLazer,
            myProgress,
            othersProgress,
        });
        judgment = getSvgBody(550, 860 - result.height, result.svg);
    }

    const beatmapCard = getSvgBody(550, 880, component_E6(
        PanelWGenerate.score2componentE6(myScore, banner)
    ));

    const requestTime = 'request time: ' + getNowTimeStamp();
    const headerInfo = getPanelNameSVG('Versus Score (!ymvs)', 'VS', requestTime);
    const myRankBackground = getRankBackground(
        normalizeRank(myScore?.legacy_rank ?? myScore?.rank ?? 'F'),
        myScore?.passed
    );
    const othersRankBackground = getRankBackground(
        normalizeRank(othersScore?.legacy_rank ?? othersScore?.rank ?? 'F'),
        othersScore?.passed
    );

    let svg = svgTemplate;
    svg = setImage(svg, 0, 0, 1920, 320, banner, /(?<=<g style="clip-path: url\(#clippath-PE-BR\);">)/, 0.7);
    svg = putIntoGroup(svg, 'Background_RankLeft', imageTag(0, 290, 1920, 790, myRankBackground, 0.6));
    svg = putIntoGroup(svg, 'Background_RankRight', imageTag(0, 290, 1920, 790, othersRankBackground, 0.6));
    svg = putIntoGroup(svg, 'TopLeftCard', topLeft);
    svg = putIntoGroup(svg, 'TopRightCard', topRight);
    svg = putIntoGroup(svg, 'TopCenter', topCenter);
    svg = putIntoGroup(svg, 'LeftColumn', leftColumn);
    svg = putIntoGroup(svg, 'RightColumn', rightColumn);
    svg = putIntoGroup(svg, 'Judgment', judgment);
    svg = putIntoGroup(svg, 'BeatmapCard', beatmapCard);
    svg = putIntoGroup(svg, 'Index', headerInfo);

    return svg;
}

function putIntoGroup(svg, id, body) {
    const marker = `<g id="${id}">`;
    return svg.replace(marker, marker + body);
}

/**
 * card_A1 的 defs 里全是固定 id，左边用原 id、右边是镜像版，两份同时放在一张 SVG
 * 会撞 id，所以给其中一份的 id 和 url(#id) 加后缀。
 */
function scopeSvgIds(svg = '', suffix = '') {
    if (!svg || !suffix) return svg;

    const ids = [...new Set([...svg.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]))];
    for (const id of ids) {
        const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const newId = `${id}-${suffix}`;
        svg = svg.replace(new RegExp(`id="${escaped}"`, 'g'), `id="${newId}"`);
        svg = svg.replace(new RegExp(`url\\(#${escaped}\\)`, 'g'), `url(#${newId})`);
        svg = svg.replace(new RegExp(`xlink:href="#${escaped}"`, 'g'), `xlink:href="#${newId}"`);
        svg = svg.replace(new RegExp(`href="#${escaped}"`, 'g'), `href="#${newId}"`);
    }
    return svg;
}

function buildColumn({score, attributes, rankScore, mirrored}) {
    const x = mirrored ? 40 : 1390;
    const suffix = mirrored ? 'WLeftColumn' : 'WRightColumn';

    const pp = scopeSvgIds(component_E7(PanelWGenerate.score2componentE7(score, attributes), mirrored), suffix);
    const scoreCard = scopeSvgIds(component_E8(PanelWGenerate.score2componentE8(score, isScoreLazer(score)), mirrored), suffix);
    const accuracy = scopeSvgIds(component_E9(PanelWGenerate.score2componentE9(score), mirrored), suffix);

    // PSD 里大型评级图是 590px 的 object-score-*2.png 按 0.5 倍展示，即 295px。
    // 取法同 panel_E5 的中央大评级图。
    const rank = normalizeRank(rankScore?.legacy_rank ?? rankScore?.rank ?? 'F');
    // object-score-*2.png 的可见字形框（含光晕）垂直中心比 590×590 画布中心低约 3px（295 尺寸下）。
    // 因此从 PSD 的 y=487 上移 2px，让字形框到上方 PP、下方 Score 的视觉留白相等。
    const rankImage = imageTag(
        mirrored ? 138 : 1487,
        485,
        295,
        295,
        getImageFromV3(`object-score-${rank}2.png`),
        1
    );

    return getSvgBody(x, 330, pp)
        + getSvgBody(x, 790, scoreCard)
        + getSvgBody(x, 890, accuracy)
        + rankImage;
}

/**
 * 把 legacy_rank 里可能出现的别名换成项目里有素材的评级名。
 */
function normalizeRank(rank = 'F') {
    const map = {
        SS: 'X',
        SSH: 'XH',
        'X+': 'X',
        'S+': 'S',
        EX: 'X',
    };
    const value = map[String(rank).toUpperCase()] ?? String(rank).toUpperCase();
    return ['XH', 'X', 'SH', 'S', 'A', 'B', 'C', 'D', 'F'].includes(value) ? value : 'F';
}

function isScoreLazer(score = {}) {
    return score?.is_lazer === true || score?.isLazer === true;
}

/**
 * 中上：星数
 */
function component_WStar(data = {star: 0, mode: 0}) {
    const {star = 0, mode = 0} = data;
    const starFloor = floors(star, 2);
    const starTextWidth = poppinsBold.getTextWidth(starFloor.integer, 30)
        + poppinsBold.getTextWidth(starFloor.decimal, 24);

    // 模式图标占 40px；图标右侧留 8px 再放星数，右侧留 20px。
    // 星数文本宽度向上取整后，加上固定的 56 + 20 得到动态矩形宽度。
    const STAR_TEXT_X = 56;
    const STAR_RIGHT_PADDING = 20;
    const width = STAR_TEXT_X + Math.ceil(starTextWidth) + STAR_RIGHT_PADDING;

    const modeIcon = extra.getTextPath(
        getGameMode(mode, -1),
        8, 39.5, 40, 'left baseline',
        getStarRatingColor(star)
    );

    const starText = getMultipleTextPath([
        {font: 'poppinsBold', text: starFloor.integer, size: 30, color: '#fff'},
        {font: 'poppinsBold', text: starFloor.decimal, size: 24, color: '#fff'},
    ], STAR_TEXT_X, 36, 'left baseline');

    return PanelDraw.Rect(0, 0, width, 50, 25, '#46393F')
        + modeIcon
        + starText;
}

const STAT_ITEMS = {
    cs: {icon: 'object-score-circlesize.png'},
    ar: {icon: 'object-score-approachrate.png'},
    od: {icon: 'object-score-overalldifficulty.png'},
    hp: {icon: 'object-score-healthpoint.png'},
};

const STAT_KEYS = {
    0: ['cs', 'ar', 'od', 'hp'],
    1: ['od', 'hp'],
    2: ['cs', 'ar', 'hp'],
    3: ['cs', 'od', 'hp'],
};

const STAT_LAYOUT = {
    paddingLeft: 15,
    paddingRight: 35,
    gap: 20,
    iconWidth: 40,
};

function getStatsLayout(beatmap = {}, rulesetId = 0) {
    const keys = STAT_KEYS[rulesetId] ?? STAT_KEYS[0];

    const items = keys.map(key => {
        const value = Number(beatmap?.[key]) || 0;
        const valueFloor = rounds(value, 1);
        // 和实际绘制一样，按 integer(30) + decimal(24) 两段文字量宽度；每个数据项向上取整。
        const textWidth = Math.ceil(
            poppinsBold.getTextWidth(valueFloor.integer, 30)
            + poppinsBold.getTextWidth(valueFloor.decimal, 24)
        );
        return {key, valueFloor, textWidth};
    });

    let cursor = STAT_LAYOUT.paddingLeft;
    for (const item of items) {
        item.iconX = cursor;
        item.textX = cursor + STAT_LAYOUT.iconWidth;
        cursor += STAT_LAYOUT.iconWidth + item.textWidth + STAT_LAYOUT.gap;
    }

    const width = items.length > 0
        ? cursor - STAT_LAYOUT.gap + STAT_LAYOUT.paddingRight
        : STAT_LAYOUT.paddingLeft + STAT_LAYOUT.paddingRight;

    return {items, width};
}

function getStatsWidth(beatmap = {}, rulesetId = 0) {
    return getStatsLayout(beatmap, rulesetId).width;
}

/**
 * 中上：四维
 *
 * 数据来源与 panel_E5 的 Statistics 面板一致：beatmap.cs / ar / od / hp。
 * taiko 只显示 OD、HP；mania 显示 CS(Key)、OD、HP；catch 显示 CS、AR、HP。
 */
function component_WStats({beatmap = {}, rulesetId = 0} = {}) {
    const {items, width} = getStatsLayout(beatmap, rulesetId);

    let svg = PanelDraw.Rect(0, 0, width, 50, 20, '#382E32');

    items.forEach(item => {
        const valueFloor = item.valueFloor;
        svg += imageTag(item.iconX, 5, 40, 40, getImageFromV3(STAT_ITEMS[item.key].icon), 1);
        svg += getMultipleTextPath([
            {font: 'poppinsBold', text: valueFloor.integer, size: 30, color: '#fff'},
            {font: 'poppinsBold', text: valueFloor.decimal, size: 24, color: '#fff'},
        ], item.textX, 36, 'left baseline');
    });

    return svg;
}

/**
 * 中：Judgment VS（osu!mania 分支）
 *
 * 固定 460 高：E5 的六个判定（MAX、300、200、100、50、0）+ 两行比值。
 * 条长使用对数映射：r = 自己的数 / 对方的数，r=1 半条、r=10 满条、
 * r=0.1 为 0，Infinity 按满条处理。
 */
function component_WJudgment(myScore = {}, othersScore = {}) {
    const ROW_TOPS = [44, 94, 145, 195, 245, 295];
    const RATIO_TOPS = [365, 415];
    const LEFT_BAR_X = 85;
    const LEFT_BAR_WIDTH = 284;
    const RIGHT_BAR_X = 449;
    const RIGHT_BAR_WIDTH = 285;
    const ROW_HEIGHT = 26;
    const ROW_RADIUS = 13;
    const LABEL_X = 410;

    const myStat = getManiaStatistics(myScore);
    const othersStat = getManiaStatistics(othersScore);
    const myMax = getE5StatisticsMaxMap(myScore, 3, true);
    const othersMax = getE5StatisticsMaxMap(othersScore, 3, true);

    let svg = PanelDraw.Rect(0, 0, 820, 460, 20, '#382E32');
    svg += poppinsBold.getTextPath('Judgment VS', LABEL_X, 28, 18, 'center baseline', '#fff');

    const mainRows = [
        ['MAX', myStat.perfect, othersStat.perfect, colorArray.rainbow],
        ['300', myStat.great, othersStat.great, colorArray.yellow],
        ['200', myStat.good, othersStat.good, colorArray.light_green],
        ['100', myStat.ok, othersStat.ok, colorArray.blue],
        ['50', myStat.meh, othersStat.meh, colorArray.gray],
        ['0', myStat.miss, othersStat.miss, colorArray.pink],
    ];

    mainRows.forEach(([label, myValue, othersValue, color], i) => {
        const top = ROW_TOPS[i];
        const myWidth = getE5BarWidth(myValue, myMax[label], LEFT_BAR_WIDTH, ROW_HEIGHT);
        const othersWidth = getE5BarWidth(othersValue, othersMax[label], RIGHT_BAR_WIDTH, ROW_HEIGHT);

        svg += drawJudgmentRow({
            label,
            top,
            myValue,
            othersValue,
            myWidth,
            othersWidth,
            myText: String(myValue),
            othersText: String(othersValue),
            leftBarX: LEFT_BAR_X,
            leftBarWidth: LEFT_BAR_WIDTH,
            rightBarX: RIGHT_BAR_X,
            rightBarWidth: RIGHT_BAR_WIDTH,
            rowHeight: ROW_HEIGHT,
            rowRadius: ROW_RADIUS,
            labelX: LABEL_X,
            color,
        });
    });

    // PSD 中 6 行判定下方的分隔线
    svg += PanelDraw.Rect(10, 341, 800, 2, 1, '#fff', 0.2);

    // 第一个比值类似 E5 的 PG 率：MAX / 300
    const myPGRatio = safeRatio(myStat.perfect, myStat.great);
    const othersPGRatio = safeRatio(othersStat.perfect, othersStat.great);
    // 第二个比值：300 / (200 + 100)
    const myGRRatio = safeRatio(myStat.great, myStat.good + myStat.ok);
    const othersGRRatio = safeRatio(othersStat.great, othersStat.good + othersStat.ok);

    const ratioRows = [
        ['PG/GR', myPGRatio, othersPGRatio],
        ['GR/GD', myGRRatio, othersGRRatio],
    ];

    ratioRows.forEach(([label, myRatio, othersRatio], i) => {
        const top = RATIO_TOPS[i];
        const myWidth = getLogBarWidth(myRatio, othersRatio, LEFT_BAR_WIDTH);
        const othersWidth = getLogBarWidth(othersRatio, myRatio, RIGHT_BAR_WIDTH);

        svg += drawJudgmentRow({
            label,
            top,
            myValue: myRatio,
            othersValue: othersRatio,
            myWidth,
            othersWidth,
            myText: getRatioString(myRatio),
            othersText: getRatioString(othersRatio),
            leftBarX: LEFT_BAR_X,
            leftBarWidth: LEFT_BAR_WIDTH,
            rightBarX: RIGHT_BAR_X,
            rightBarWidth: RIGHT_BAR_WIDTH,
            rowHeight: ROW_HEIGHT,
            rowRadius: ROW_RADIUS,
            labelX: LABEL_X,
            color: colorArray.cyan,
        });
    });

    return svg;
}

/**
 * standard / taiko / catch 的 Judgment VS。
 *
 * 判定项和颜色全部取自 E5 的 score2Statistics：
 * - standard: 300 / 100 / 50 / 0，lazer 追加 TICK / END / O? / O+
 * - taiko: 300 / 150 / 0，lazer 追加 O+ / == / ()
 * - catch: 300 / 100 / 50，stable 追加 0 / ML，lazer 追加 MF / MD / ML / BNN
 *
 * 布局使用 PSD 的行高、行距、文字大小和左右条宽；往下排完后，
 * 返回实际使用的卡片高度，由上层把卡片下边界对齐到 860（谱面卡上方 20px）。
 */
function component_WJudgmentByMode(myScore = {}, othersScore = {}, {
    mode = 0,
    myIsLazer = false,
    othersIsLazer = false,
    myProgress = 1,
    othersProgress = 1,
} = {}) {
    const anyLazer = myIsLazer || othersIsLazer;
    const {topRows, bottomRows, hasSeparator, taikoImages} = getModeJudgmentRows(mode, anyLazer);

    const ROW_START = 44;
    const ROW_PITCH = 50;
    const ROW_HEIGHT = 26;
    const ROW_RADIUS = 13;
    const LEFT_BAR_X = 85;
    const LEFT_BAR_WIDTH = 284;
    const RIGHT_BAR_X = 449;
    const RIGHT_BAR_WIDTH = 285;
    const LABEL_X = 410;

    let nextTop = ROW_START;
    const layoutRows = rows => rows.map(row => {
        const top = nextTop;
        nextTop += ROW_PITCH;
        return {...row, top};
    });

    const topRowsWithTop = layoutRows(topRows);

    let separatorTop = null;
    if (hasSeparator) {
        // PSD：最后一行底部到分隔线 20px，分隔线高 2px，到下方第一行 22px
        separatorTop = nextTop - ROW_PITCH + ROW_HEIGHT + 20;
        nextTop = separatorTop + 2 + 22;
    }

    const bottomRowsWithTop = layoutRows(bottomRows);
    const contentBottom = nextTop - ROW_PITCH + ROW_HEIGHT;

    let height = contentBottom + 20;
    let imageSize = 0;
    let imageTop = 0;

    if (taikoImages) {
        imageSize = anyLazer ? 80 : 100;

        if (anyLazer) {
            // 3 个上判定 + 3 个追加判定 + 80px 图片 -> 正好 460
            height = 460;
            imageTop = contentBottom + (height - contentBottom - imageSize) / 2;
        } else {
            // 分隔线下方留 3 行的位置，100px 图片居中放在这 3 行里
            const imageBlockBottom = nextTop + 3 * ROW_PITCH - 24;
            height = imageBlockBottom + 20;
            imageTop = nextTop + (imageBlockBottom - nextTop - imageSize) / 2;
        }
    }

    let svg = PanelDraw.Rect(0, 0, 820, height, 20, '#382E32');
    svg += poppinsBold.getTextPath('Judgment VS', LABEL_X, 28, 18, 'center baseline', '#fff');

    const myMax = getE5StatisticsMaxMap(myScore, mode, anyLazer);
    const othersMax = getE5StatisticsMaxMap(othersScore, mode, anyLazer);

    [...topRowsWithTop, ...bottomRowsWithTop].forEach(row => {
        const myValue = getJudgmentStatValue(myScore, row.stat);
        const othersValue = getJudgmentStatValue(othersScore, row.stat);
        const myWidth = getE5BarWidth(myValue, myMax[row.label], LEFT_BAR_WIDTH, ROW_HEIGHT);
        const othersWidth = getE5BarWidth(othersValue, othersMax[row.label], RIGHT_BAR_WIDTH, ROW_HEIGHT);
        const myTrackWidth = getE5TrackWidth(myScore, mode, anyLazer, row.label, LEFT_BAR_WIDTH);
        const othersTrackWidth = getE5TrackWidth(othersScore, mode, anyLazer, row.label, RIGHT_BAR_WIDTH);

        svg += drawJudgmentRow({
            label: row.label,
            top: row.top,
            myWidth,
            othersWidth,
            myText: String(myValue),
            othersText: String(othersValue),
            leftBarX: LEFT_BAR_X,
            leftBarWidth: LEFT_BAR_WIDTH,
            leftTrackWidth: myTrackWidth,
            rightBarX: RIGHT_BAR_X,
            rightBarWidth: RIGHT_BAR_WIDTH,
            rightTrackWidth: othersTrackWidth,
            rowHeight: ROW_HEIGHT,
            rowRadius: ROW_RADIUS,
            labelX: LABEL_X,
            color: row.color,
        });
    });

    if (separatorTop !== null) {
        svg += PanelDraw.Rect(10, separatorTop, 800, 2, 1, '#fff', 0.2);
    }

    if (taikoImages) {
        const myMedals = PanelWGenerate.score2componentE10P(myScore, myProgress);
        const othersMedals = PanelWGenerate.score2componentE10P(othersScore, othersProgress);

        const imageGap = anyLazer ? 16 : 20;
        const groupWidth = imageSize * 2 + imageGap;
        // 左半区中心 205，右半区中心 615，两套图关于面板中心 410 对称
        const leftRankX = 205 - groupWidth / 2;
        const leftCrownX = leftRankX + imageSize + imageGap;
        const rightCrownX = 820 - leftCrownX - imageSize;
        const rightRankX = 820 - leftRankX - imageSize;

        svg += imageTag(leftRankX, imageTop, imageSize, imageSize, getImageFromV3(myMedals.rainbow_rank));
        svg += imageTag(leftCrownX, imageTop, imageSize, imageSize, getImageFromV3(myMedals.rainbow_crown));
        svg += imageTag(rightCrownX, imageTop, imageSize, imageSize, getImageFromV3(othersMedals.rainbow_crown));
        svg += imageTag(rightRankX, imageTop, imageSize, imageSize, getImageFromV3(othersMedals.rainbow_rank));
    }

    return {svg, height};
}

function getJudgmentStatValue(score = {}, statKey = '') {
    return Number(score?.statistics?.[statKey]) || 0;
}

function getModeJudgmentRows(mode = 0, anyLazer = false) {
    const topRows = [];
    const bottomRows = [];
    let hasSeparator = false;
    let taikoImages = false;

    switch (Number(mode)) {
        case 0: {
            topRows.push(
                {label: '300', stat: 'great', color: colorArray.cyan},
                {label: '100', stat: 'ok', color: colorArray.light_green},
                {label: '50', stat: 'meh', color: colorArray.yellow},
                {label: '0', stat: 'miss', color: colorArray.pink},
            );
            hasSeparator = anyLazer;
            if (anyLazer) {
                bottomRows.push(
                    {label: 'TICK', stat: 'large_tick_hit', color: colorArray.cyan},
                    {label: 'END', stat: 'slider_tail_hit', color: colorArray.blue},
                    {label: 'O?', stat: 'small_bonus', color: colorArray.yellow},
                    {label: 'O+', stat: 'large_bonus', color: colorArray.orange},
                );
            }
            break;
        }

        case 1: {
            topRows.push(
                {label: '300', stat: 'great', color: colorArray.cyan},
                {label: '150', stat: 'ok', color: colorArray.light_green},
                {label: '0', stat: 'miss', color: colorArray.pink},
            );
            hasSeparator = true;
            taikoImages = true;
            if (anyLazer) {
                bottomRows.push(
                    {label: 'O+', stat: 'large_bonus', color: colorArray.cyan},
                    {label: '==', stat: 'small_bonus', color: colorArray.yellow},
                    {label: '()', stat: 'ignore_hit', color: colorArray.gray},
                );
            }
            break;
        }

        case 2: {
            topRows.push(
                {label: '300', stat: 'great', color: colorArray.cyan},
                {label: '100', stat: 'large_tick_hit', color: colorArray.light_green},
                {label: '50', stat: 'small_tick_hit', color: colorArray.yellow},
            );
            hasSeparator = true;
            if (anyLazer) {
                bottomRows.push(
                    {label: 'MF', stat: 'miss', color: colorArray.pink},
                    {label: 'MD', stat: 'large_tick_miss', color: colorArray.deep_red},
                    {label: 'ML', stat: 'small_tick_miss', color: colorArray.gray},
                    {label: 'BNN', stat: 'large_bonus', color: colorArray.yellow},
                );
            } else {
                bottomRows.push(
                    {label: '0', stat: 'miss', color: colorArray.pink},
                    {label: 'ML', stat: 'small_tick_miss', color: colorArray.gray},
                );
            }
            break;
        }
    }

    return {topRows, bottomRows, hasSeparator, taikoImages};
}

function getManiaStatistics(score = {}) {
    const s = score?.statistics ?? {};
    return {
        perfect: Number(s.perfect) || 0,
        great: Number(s.great) || 0,
        good: Number(s.good) || 0,
        ok: Number(s.ok) || 0,
        meh: Number(s.meh) || 0,
        miss: Number(s.miss) || 0,
    };
}

function safeRatio(a = 0, b = 0) {
    if (a <= 0) return 0;
    if (b <= 0) return Infinity;
    return a / b;
}

/**
 * 仅用于 mania 的两行比值条（PG/GR、GR/GD）。
 * r = self / other
 * r = 1 时半条，10 时满条，0.1 时 0。
 * Infinity 满条；0（self 为 0）时 0。
 */
function getLogBarWidth(self = 0, other = 0, fullWidth = 0) {
    if (self <= 0) return 0;
    if (!Number.isFinite(self)) return fullWidth;
    if (!Number.isFinite(other)) return 0;
    if (other <= 0) return fullWidth;

    const r = self / other;
    if (r <= 0.1) return 0;
    if (r >= 10) return fullWidth;

    const width = fullWidth * (1 + Math.log10(r)) / 2;
    return Math.max(0, Math.min(fullWidth, width));
}

/**
 * 照搬 panel_E5 的 score2StatisticsMax：按模式和 stable/lazer 返回每个判定项的
 * “最大判定数”，作为判定条宽度的分母。
 *
 * deluxe 对应 E5 的 is_lazer 分支，也就是 W 中“至少一方 lazer”时使用的排版。
 */
function getE5StatisticsMaxMap(score = {}, mode = 0, deluxe = false) {
    const m = score?.maximum_statistics ?? {};
    const s = score?.statistics ?? {};
    const n = (v) => {
        const num = Number(v);
        return Number.isFinite(num) ? num : 0;
    };
    const setAll = (labels, value) => labels.forEach(label => { map[label] = value; });
    const map = {};

    if (deluxe) {
        switch (Number(mode)) {
            case 0: {
                const max = n(m.great);
                setAll(['300', '100', '50', '0'], max);
                map['TICK'] = n(m.large_tick_hit);
                map['END'] = n(m.slider_tail_hit);
                map['O?'] = n(m.small_bonus);
                map['O+'] = n(m.large_bonus);
                break;
            }
            case 1: {
                const max = n(m.great);
                setAll(['300', '150', '0'], max);
                map['O+'] = n(m.large_bonus);
                map['=='] = n(m.small_bonus);
                map['()'] = n(m.ignore_hit);
                break;
            }
            case 2: {
                const max = Math.max(n(m.great), n(m.large_tick_hit), n(m.small_tick_hit));
                setAll(['300', '100', '50'], max);
                map['MF'] = Math.max(n(m.great) - n(m.large_tick_hit), 0);
                map['MD'] = n(m.large_tick_hit);
                map['ML'] = n(m.small_tick_hit);
                map['BNN'] = n(m.large_bonus);
                break;
            }
            case 3: {
                const max = Math.max(
                    n(s.great) + n(s.perfect),
                    n(s.good), n(s.ok), n(s.meh), n(s.miss)
                );
                setAll(['MAX', '300', '200', '100', '50', '0'], max);
                break;
            }
        }
    } else {
        switch (Number(mode)) {
            case 0: {
                setAll(['300', '100', '50', '0'], n(m.great));
                break;
            }
            case 1: {
                setAll(['300', '150', '0'], n(m.great));
                break;
            }
            case 2: {
                const max = Math.max(n(m.great), n(m.small_tick_hit));
                setAll(['300', '100', '50', '0'], max);
                map['ML'] = n(m.small_tick_hit);
                break;
            }
            case 3: {
                const max = Math.max(
                    n(s.great) + n(s.perfect),
                    n(s.good), n(s.ok), n(s.meh), n(s.miss)
                );
                setAll(['MAX', '300', '200', '100', '50', '0'], max);
                break;
            }
        }
    }

    return map;
}

/**
 * E5 的 statistics_full 只给 catch 的上面三行：great / large_tick_hit / small_tick_hit。
 * 返回 undefined 时，E5 会按整条宽度绘制底色。
 */
function getE5StatisticsFull(score = {}, mode = 0, label = '') {
    if (Number(mode) !== 2) return undefined;

    const m = score?.maximum_statistics ?? {};
    if (label === '300') return m.great;
    if (label === '100') return m.large_tick_hit;
    if (label === '50') return m.small_tick_hit;
    return undefined;
}

/**
 * E5：stat > 0 时，条宽 = 轨道总宽 * stat / statistics_max[i]，
 * 且不短于条高。这里只用于普通判定行；mania 的比值行仍用对数映射。
 */
function getE5BarWidth(stat = 0, max = 0, fullWidth = 0, height = 0) {
    if (!(Number(stat) > 0)) return 0;

    const denominator = Number(max);
    if (!(Number.isFinite(denominator) && denominator > 0)) return fullWidth;

    return Math.max(fullWidth * Number(stat) / denominator, height);
}

/**
 * E5：轨道底色宽度 = w * full_statistics[i] / statistics_max[i]，
 * 没有 full_statistics 的行则整条显示。
 */
function getE5TrackWidth(score = {}, mode = 0, deluxe = false, label = '', fullWidth = 0) {
    const full = getE5StatisticsFull(score, mode, label);
    if (full == null) return fullWidth;

    const max = getE5StatisticsMaxMap(score, mode, deluxe)[label];
    const denominator = Number(max);
    const numerator = Number(full);
    if (!(Number.isFinite(denominator) && denominator > 0) || !Number.isFinite(numerator)) return fullWidth;

    return Math.min(fullWidth * numerator / denominator, fullWidth);
}

function drawJudgmentRow({
    label, top, myText, othersText, myWidth, othersWidth,
    leftBarX, leftBarWidth, rightBarX, rightBarWidth,
    leftTrackWidth = leftBarWidth, rightTrackWidth = rightBarWidth,
    rowHeight, rowRadius, labelX, color = '#00C6F4',
}) {
    const centerY = top + rowHeight / 2;
    const labelY = centerY + 24 * 0.35;

    let svg = '';

    // 轨道。E5 的 full_statistics 会让 catch 的上面三行轨道变短；
    // 左侧轨道镜像到靠面板中心的一侧。
    svg += judgmentBarRect(leftBarX + leftBarWidth - leftTrackWidth, top, leftTrackWidth, rowHeight, rowRadius, color, 0.1);
    svg += judgmentBarRect(rightBarX, top, rightTrackWidth, rowHeight, rowRadius, color, 0.1);

    // 左侧玩家的条从右往左长；右侧玩家的条从左往右长
    if (myWidth > 0) {
        svg += judgmentBarRect(leftBarX + leftBarWidth - myWidth, top, myWidth, rowHeight, rowRadius, color);
    }
    if (othersWidth > 0) {
        svg += judgmentBarRect(rightBarX, top, othersWidth, rowHeight, rowRadius, color);
    }

    svg += poppinsBold.getTextPath(label, labelX, labelY, 24, 'center baseline', '#fff');
    const myValueColor = myText === '0' ? '#999' : '#fff';
    const othersValueColor = othersText === '0' ? '#999' : '#fff';
    svg += judgementCountText(myText, 74, centerY, 'right baseline', myValueColor);
    svg += judgementCountText(othersText, 746, centerY, 'left baseline', othersValueColor);

    return svg;
}

/**
 * E5 的 rrect_color 是颜色数组（部分为渐变），单色则直接画纯色矩形。
 */
function judgmentBarRect(x, y, width, height, radius, color, opacity = 1) {
    if (Array.isArray(color) && color.length > 1) {
        return PanelDraw.LinearGradientRect(x, y, width, height, radius, color, [0, 100], [0, 0], opacity);
    }
    return PanelDraw.Rect(x, y, width, height, radius, Array.isArray(color) ? color[0] : color, opacity);
}

/**
 * 左右两侧的判定数、比值长度必须能塞进 PSD 里给它们留的 58px 区域内。
 * 正常从 24px 开始，数字太长时逐级缩小，最低 18px，避免压到条上。
 */
function judgementCountText(text = '', x = 0, centerY = 0, anchor = 'left baseline', color = '#fff') {
    let size = 24;
    while (size > 18 && poppinsBold.getTextWidth(text, size) > 58) {
        size -= 1;
    }
    return poppinsBold.getTextPath(text, x, centerY + size * 0.35, size, anchor, color);
}

/**
 * 和 util.setImage 一样用 xlink:href 输出图片，保证浏览器和本地栅格化工具都能找到资源。
 */
function imageTag(x = 0, y = 0, width = 100, height = 100, link = '', opacity = 1, ratio = 'xMidYMid slice') {
    if (!link) return '';
    return `<image width="${width}" height="${height}" transform="translate(${x} ${y})" xlink:href="${link}" style="opacity: ${opacity}" preserveAspectRatio="${ratio}" vector-effect="non-scaling-stroke"/>`;
}

// 从 panel_E5 抄过来的谱面卡片（谱面信息 card I）
const component_E6 = (data) => {
    let svg = `   <defs>
            <clipPath id="clippath-OE6-1">
                <rect id="BG_Base" x="0" y="0" width="820" height="160" rx="20" ry="20" style="fill: none;"/>
            </clipPath>
            </defs>
        <g id="Base_OE6">
        </g>
        <g id="Background_OE6" style="clip-path: url(#clippath-OE6-1);">
        </g>
        <g id="Labels_OE6">
        </g>
    `;

    const {
        title = '',
        title_unicode = '',
        artist = '',
        difficulty_name = '',
        creator = '',
        bid = 0,
        background = '',
    } = data

    const reg_label = /(?<=<g id="Labels_OE6">)/;
    const reg_background = /(?<=<g id="Background_OE6" style="clip-path: url\(#clippath-OE6-1\);">)/;
    const reg_base = /(?<=<g id="Base_OE6">)/;

    const t = getBeatMapTitlePath("poppinsBold", "PuHuiTi", title, title_unicode, artist, 820 / 2, 55, 98, 48, 24, 820 - 20);

    const diff_text = poppinsBold.cutStringTail(difficulty_name, 30, 820 - 40 - 10 - 2 * Math.max(poppinsBold.getTextWidth(poppinsBold.cutStringTail(creator, 24, 240, true), 24), poppinsBold.getTextWidth('b' + bid, 24)), true)

    const diff = poppinsBold.getTextPath(diff_text, 820 / 2, 142, 30, 'center baseline', '#fff');
    const creator_path = poppinsBold.getTextPath(poppinsBold.cutStringTail(creator, 24, 240, true), 20, 142, 24, 'left baseline', '#fff');
    const bid_path = poppinsBold.getTextPath('b' + bid, 820 - 20, 142, 24, 'right baseline', '#fff');

    const rect = PanelDraw.Rect(0, 0, 820, 160, 20, '#382e32', 1);

    svg = setTexts(svg, [t.title, t.title_unicode, bid_path, creator_path, diff], reg_label);
    svg = setImage(svg, 0, 0, 820, 160, background, reg_background, 0.4);
    svg = setText(svg, rect, reg_base);

    return svg;
}

// 从 panel_E5 抄过来的 PP 卡片，增加了 mirrored（左侧镜像）参数。
const component_E7 = (data, mirrored = false) => {
    let svg = `   <defs>
            <clipPath id="clippath-OE7-1">
                <rect id="SR_Base" x="15" y="105" width="460" height="30" rx="15" ry="15" style="fill: none;"/>
            </clipPath>
            <linearGradient id="grad-OE7-12" x1="0%" y1="50%" x2="100%" y2="50%">
                <stop offset="0%" style="stop-color:rgb(79,172,254); stop-opacity:1" />
                <stop offset="100%" style="stop-color:rgb(0,242,254); stop-opacity:1" />
            </linearGradient>
            <linearGradient id="grad-OE7-13" x1="0%" y1="0" x2="100%" y2="50%">
                <stop offset="0%" style="stop-color:rgb(94,220,91); stop-opacity:1" />
                <stop offset="100%" style="stop-color:rgb(202,248,129); stop-opacity:1" />
            </linearGradient>
            <linearGradient id="grad-OE7-14" x1="0%" y1="0" x2="100%" y2="50%">
                <stop offset="0%" style="stop-color:rgb(252,172,70); stop-opacity:1" />
                <stop offset="100%" style="stop-color:rgb(254,220,69); stop-opacity:1" />
            </linearGradient>
            <linearGradient id="grad-OE7-15" x1="0%" y1="50%" x2="100%" y2="50%">
                <stop offset="0%" style="stop-color:rgb(231,72,138); stop-opacity:1" />
                <stop offset="100%" style="stop-color:rgb(255,120,107); stop-opacity:1" />
            </linearGradient>
            <linearGradient id="grad-OE7-16" x1="0%" y1="50%" x2="100%" y2="50%">
                <stop offset="0%" style="stop-color:rgb(79,172,254); stop-opacity:1" />
                <stop offset="100%" style="stop-color:rgb(0,242,254); stop-opacity:1" />
            </linearGradient>
            <linearGradient id="grad-OE7-20" x1="0%" y1="50%" x2="100%" y2="50%">
                <stop offset="0%" style="stop-color:rgb(99,99,99); stop-opacity:1" />
                <stop offset="100%" style="stop-color:rgb(204,204,204); stop-opacity:1" />
            </linearGradient>
          </defs>
          <g id="Base_OE7">
            <rect id="Base" x="0" y="0" width="490" height="150" rx="20" ry="20" style="fill: #382e32;"/>
            <rect id="Star" x="15" y="105" width="460" height="30" rx="15" ry="15" style="fill: url(#grad-OE7-12); fill-opacity: 0.2"/>
          </g>
          <g id="Rect_OE7">
            <g id="Clip_OE7-6" style="clip-path: url(#clippath-OE7-1);">
            
            </g>
            <g id="Clip_OE7-5" style="clip-path: url(#clippath-OE7-1);">
            
            </g>
            <g id="Clip_OE7-4" style="clip-path: url(#clippath-OE7-1);">
            
            </g>
            <g id="Clip_OE7-3" style="clip-path: url(#clippath-OE7-1);">
            
            </g>
            <g id="Clip_OE7-2" style="clip-path: url(#clippath-OE7-1);">
            
            </g>
          </g>
          <g id="Text_OE7">
          </g>`;

    const {
        pp = 0,
        full_pp = 0,
        perfect_pp = 0,
        is_fc = true,
        ruleset_id = 0,
    } = data

    let fc = is_fc

    const reg_text = /(?<=<g id="Text_OE7">)/;
    const reg_clip2 = /(?<=<g id="Clip_OE7-2" style="clip-path: url\(#clippath-OE7-1\);">)/;
    const reg_clip3 = /(?<=<g id="Clip_OE7-3" style="clip-path: url\(#clippath-OE7-1\);">)/;
    const reg_clip4 = /(?<=<g id="Clip_OE7-4" style="clip-path: url\(#clippath-OE7-1\);">)/;
    const reg_clip5 = /(?<=<g id="Clip_OE7-5" style="clip-path: url\(#clippath-OE7-1\);">)/;
    const reg_clip6 = /(?<=<g id="Clip_OE7-6" style="clip-path: url\(#clippath-OE7-1\);">)/;

    const mx = (x) => mirrored ? 490 - x : x;
    // 进度条的左边界：原版从 15 开始，镜像版从右边界 475 往左排。
    const mBarX = (width) => mirrored ? 475 - width : 15;
    const mAnchor = (anchor = 'left baseline') => {
        if (!mirrored) return anchor;
        const [horizontal, vertical = 'baseline'] = anchor.split(/\s+/);
        const flipped = horizontal === 'left' ? 'right' : (horizontal === 'right' ? 'left' : horizontal);
        return `${flipped} ${vertical}`;
    };

    const pf_percent = perfect_pp > 0 ? (pp / perfect_pp) : 1;
    const fc_percent = full_pp > 0 ? (pp / full_pp) : 1;

    const over = 460 - poppinsBold.getTextWidth(Math.round(perfect_pp || 0).toString(), 24) - 30 < (460 * fc_percent);
    if (over) fc = true;

    let reference_pp;
    let percent;
    let reference_pp_text;
    let fc_pp_text;
    let percent_type;

    if (ruleset_id === 3 && fc_percent < 0.95 && pf_percent < 0.95) {
        reference_pp = full_pp;
        percent = fc_percent;
        percent_type = 'FC'
        fc_pp_text = Math.round(perfect_pp || 0);
    } else if (fc) {
        reference_pp = perfect_pp;
        percent = pf_percent;
        if (ruleset_id === 3) {
            percent_type = 'PF'
        } else {
            percent_type = 'SS'
        }
        fc_pp_text = '';
    } else {
        reference_pp = full_pp;
        percent = fc_percent;
        percent_type = 'FC'
        fc_pp_text = Math.round(perfect_pp);
    }

    const is_perfect = (percent_type === 'SS' && Math.round(percent * 100) > 100 - 1e-7)
        || (Math.round(perfect_pp) - Math.round(pp)) < 1e-4

    if (is_perfect) {
        reference_pp_text = ' / PERFECT';
    } else {
        reference_pp_text = ' / ' + Math.round(reference_pp) + ' ' + percent_type + ' [' + Math.round(percent * 100) + '%]';
    }

    const fc_pp = poppinsBold.getTextPath(fc_pp_text, mx(475 - 15), 128, 24, mAnchor('right baseline'), '#fff')

    const pp_text = Math.round(pp).toString()

    const max_width = poppinsBold.getTextWidth(pp_text, 84) + poppinsBold.getTextWidth(' PP', 48) + poppinsBold.getTextWidth(reference_pp_text, 24)

    let text_arr

    if (max_width <= 465) {
        text_arr = [{
            font: "poppinsBold", text: pp_text, size: 84, color: '#fff',
        }, {
            font: "poppinsBold", text: ' PP', size: 48, color: '#fff',
        }, {
            font: "poppinsBold", text: reference_pp_text, size: 24, color: '#fff',
        },]
    } else {
        const pp_round = rounds(pp, -4)

        const mid_width = poppinsBold.getTextWidth(pp_round.integer, 84) + poppinsBold.getTextWidth(pp_round.decimal + ' PP', 48) + poppinsBold.getTextWidth(reference_pp_text, 24)

        if (mid_width <= 465) {
            text_arr = [{
                font: "poppinsBold", text: pp_round.integer, size: 84, color: '#fff',
            }, {
                font: "poppinsBold", text: pp_round.decimal + ' PP', size: 48, color: '#fff',
            }, {
                font: "poppinsBold", text: reference_pp_text, size: 24, color: '#fff',
            },]
        } else {
            const reference_pp_round = round(Math.round(reference_pp), 2, -1)

            text_arr = [{
                font: "poppinsBold", text: pp_round.integer, size: 84, color: '#fff',
            }, {
                font: "poppinsBold", text: pp_round.decimal + ' PP', size: 48, color: '#fff',
            }, {
                font: "poppinsBold", text: ' / ' + reference_pp_round + ' ' + percent_type, size: 24, color: '#fff',
            },]
        }
    }

    // 左侧镜像时，整行的字段顺序也要倒过来：
    // 原版是「238 PP / 280 FC [85%]」，镜像版是「[85%] 280 FC / 238 PP」。
    let arranged_text_arr = text_arr;
    if (mirrored) {
        const refPart = text_arr[text_arr.length - 1];
        let refText = refPart.text || '';
        if (refText.startsWith(' / ')) refText = refText.slice(3);
        else if (refText.startsWith('/ ')) refText = refText.slice(2);

        const percentageMatch = refText.match(/^(.*?)\s*\[([^\]]+)\]\s*$/);
        if (percentageMatch) {
            refText = `[${percentageMatch[2]}] ${percentageMatch[1].trim()}`;
        }

        arranged_text_arr = [
            {...refPart, text: refText},
            {font: 'poppinsBold', text: ' / ', size: refPart.size, color: '#fff'},
            ...text_arr.slice(0, -1),
        ];
    }
    const texts = getMultipleTextPath(arranged_text_arr, mx(20), 88, mAnchor('left baseline'));
    const title = poppinsBold.getTextPath('Performance Points', mx(475), 28, 18, mAnchor('right baseline'), '#fff')

    svg = setTexts(svg, [texts, title, fc_pp], reg_text);

    switch (ruleset_id) {
        case 0: {
            const skill_config = [
                {key: 'aim_pp', grad: 'url(#grad-OE7-12)', clip: reg_clip2},
                {key: 'spd_pp', grad: 'url(#grad-OE7-13)', clip: reg_clip3},
                {key: 'reading_pp', grad: 'url(#grad-OE7-14)', clip: reg_clip4},
                {key: 'fl_pp', grad: 'url(#grad-OE7-20)', clip: reg_clip5},
                {key: 'acc_pp', grad: 'url(#grad-OE7-15)', clip: reg_clip6},
            ];

            const sum = skill_config.reduce((acc, skill) => acc + (data?.[skill.key] ?? 0), 0);

            let accumulated_width = 0;
            const texts = [];

            skill_config.forEach(({key, grad, clip}) => {
                const val = data?.[key];
                if (!val || val < 1e-4) return;

                const pp_str = Math.round(val).toString()

                const width = getChildPPWidth(val, sum, pp, reference_pp);
                accumulated_width += width;

                const rect = PanelDraw.Rect(mBarX(accumulated_width), 105, accumulated_width, 30, 15, grad, 1);
                svg = setText(svg, rect, clip);

                const text_path = getChildPPPath(pp_str, 15, 128, 24, accumulated_width, width, 10);
                texts.push(text_path);
            });

            svg = setTexts(svg, texts, reg_text);
            break;
        }

        case 1: {
            const skill_config = [
                {key: 'diff_pp', grad: 'url(#grad-OE7-13)', clip: reg_clip3},
                {key: 'acc_pp', grad: 'url(#grad-OE7-15)', clip: reg_clip4}
            ];

            const sum = skill_config.reduce((acc, skill) => acc + (data?.[skill.key] ?? 0), 0);

            let accumulated_width = 0;
            const texts = [];

            skill_config.forEach(({key, grad, clip}) => {
                const val = data?.[key];
                if (!val || val < 1e-4) return;

                const pp_str = Math.round(val).toString()

                const width = getChildPPWidth(val, sum, pp, reference_pp);
                accumulated_width += width;

                const rect = PanelDraw.Rect(mBarX(accumulated_width), 105, accumulated_width, 30, 15, grad, 1);
                svg = setText(svg, rect, clip);

                const text_path = getChildPPPath(pp_str, 15, 128, 24, accumulated_width, width, 10);
                texts.push(text_path);
            });

            svg = setTexts(svg, texts, reg_text);
            break;
        }
    }

    // 保底 PP
    const pp_width = (reference_pp > 0) ? ((pp / reference_pp) * 460) : 460;
    const pp_rect = PanelDraw.Rect(mBarX(pp_width), 105, pp_width, 30, 15, "url(#grad-OE7-16)", 1);
    svg = setText(svg, pp_rect, reg_clip6);

    if (mirrored) {
        svg = svg.replaceAll('x1="0%"', 'x1="100%"').replaceAll('x2="100%"', 'x2="0%"');
    }

    return svg;

    function getChildPPWidth(child_pp = 0, child_sum_pp = 0, pp = 0, full_pp = 0, max_width = 460, min_width = 30) {
        if (!(child_sum_pp > 0) || !(full_pp > 0)) return 0;
        const pp_width = (pp / full_pp) * max_width;
        const child_pp_width = (child_pp / child_sum_pp) * pp_width;
        return (child_pp > 0) ? Math.max(min_width, child_pp_width) : 0;
    }

    function getChildPPPath(pp_str = '', x = 0, y = 0, size = 24, offset = 30, width = 30, interval = 0, max_width = 460) {
        const shown = isTextShown('poppinsBold', pp_str, size, width, interval);
        const slight = isTextSlightlyWider('poppinsBold', pp_str, size, width, interval);

        const anchorX = x + Math.min(offset, max_width) - interval;
        const centerX = x + Math.min(offset, max_width) - (1 / 2 * width);

        return shown ?
            poppinsBold.getTextPath(pp_str, mx(anchorX), y, size, mAnchor('right baseline'), '#382c32') :
            (slight ? poppinsBold.getTextPath(pp_str, mx(centerX), y, size, 'center baseline', '#382c32') : '');
    }

    function isTextShown(font = 'poppinsBold', pp_str = '', size = 24, width = 0, interval = 0) {
        return isNotBlankString(pp_str) && width > 0 && (width - 2 * interval >= getTextWidth(font, pp_str, size));
    }

    function isTextSlightlyWider(font = 'poppinsBold', pp_str = '', size = 24, width = 0, interval = 0) {
        return isNotBlankString(pp_str) && width > 0 && (width + 1 / 2 * interval >= getTextWidth(font, pp_str, size));
    }
};

// 从 panel_E5 抄过来的分数 + mod 卡片，增加了 mirrored（左侧镜像）参数。
const component_E8 = (data = {score: 0, mods: []}, mirrored = false) => {
    let svg = `
        <g id="Base_OE8">
        </g>
        <g id="Mods_OE8">
        </g>
        <g id="Text_OE8">
        </g>
    `;

    const reg_mods = /(?<=<g id="Mods_OE8">)/;
    const reg_text = /(?<=<g id="Text_OE8">)/;
    const reg_base = /(?<=<g id="Base_OE8">)/;

    const score_data = floors(data?.score, -4, (data?.mods.length <= 4) ? 1 : 0)

    const score_width = poppinsBold.getTextWidth(score_data.integer, 56) + poppinsBold.getTextWidth(score_data.decimal, 36)

    const mods = drawLazerMods(
        data.mods, mirrored ? 10 : 480, 4, 70, 450 - score_width,
        mirrored ? 'left' : 'right', 6, true
    ).svg

    const score = getMultipleTextPath([{
        font: 'poppinsBold', text: score_data.integer, size: 56,
    }, {
        font: 'poppinsBold', text: score_data.decimal, size: 36,
    }], mirrored ? 470 : 20, 62, mirrored ? 'right baseline' : 'left baseline')

    const title = (data?.mods.length > 0) ? '' : poppinsBold.getTextPath(
        'Score', mirrored ? 15 : 475, 28, 18,
        mirrored ? 'left baseline' : 'right baseline'
    );

    const rect = PanelDraw.Rect(0, 0, 490, 80, 20, '#382e32', 1);

    svg = setText(svg, mods, reg_mods);
    svg = setTexts(svg, [title, score], reg_text);
    svg = setText(svg, rect, reg_base);

    return svg;
}

// 从 panel_E5 抄过来的准确率卡片，增加了 mirrored（左侧镜像）参数。
const component_E9 = (data = {
    accuracy: 0, combo: 0, max_combo: 0,
}, mirrored = false) => {
    let svg = `
        <g id="Base_OE9">
        </g>
        <g id="Text_OE9">
        </g>
    `;

    const reg_text = /(?<=<g id="Text_OE9">)/;
    const reg_base = /(?<=<g id="Base_OE9">)/;

    const title = poppinsBold.getTextPath(
        'Accuracy', mirrored ? 475 : 15, 28, 18,
        mirrored ? 'right baseline' : 'left baseline', '#fff'
    );
    const title2 = poppinsBold.getTextPath(
        'Combo', mirrored ? 475 : 15, 98, 18,
        mirrored ? 'right baseline' : 'left baseline', '#fff'
    );

    const acc = floors((data?.accuracy || 0) * 100, 2)

    const accuracy = getMultipleTextPath([{
        font: 'poppinsBold', text: acc.integer, size: 60,
    }, {
        font: 'poppinsBold', text: acc.decimal + ' %', size: 36
    }], mirrored ? 20 : 470, 62, mirrored ? 'left baseline' : 'right baseline')

    const combo = getMultipleTextPath([{
        font: 'poppinsBold', text: (data?.combo || 0).toString(), size: 60,
    }, {
        font: 'poppinsBold', text: ' / ' + (data?.max_combo || 0).toString(), size: 36,
    }], mirrored ? 20 : 470, 132, mirrored ? 'left baseline' : 'right baseline')

    const rect = PanelDraw.Rect(0, 0, 490, 150, 20, '#382e32', 1);

    svg = setTexts(svg, [title, title2, accuracy, combo], reg_text);
    svg = setText(svg, rect, reg_base);

    return svg;
}

// 私有转换方式（从 panel_E5 的 PanelEGenerate 抄来，适配 W 的入参）
const PanelWGenerate = {
    score2componentE6: (score, background) => {
        const {
            beatmap = {},
            beatmapset = {},
        } = score

        const {
            owners = [],
            id: bid = 0
        } = beatmap

        const {
            title = '',
            title_unicode = '',
            artist = '',
            creator = '',
            id: sid = 0,
            aliases
        } = beatmapset
        const aliasList = Array.isArray(aliases) ? aliases : []

        /**
         * @type string
         */
        let creators
        let difficulty = getKeyDifficulty(beatmap)

        if (isEmptyArray(owners)) {
            creators = creator
        } else {
            creators = owners.map(o => {
                return (o?.username ?? ('U' + (o?.id ?? '?')))
            }).join(", ")

            difficulty = removeGuest(difficulty)
        }

        return {
            title: title,
            title_unicode: (aliasList.length > 0) ? String(aliasList[0]) : title_unicode,
            artist: artist,
            difficulty_name: difficulty,
            bid: bid,
            sid: sid,
            background: background,
            creator: creators,
        }
    },

    score2componentE7: (score, attr) => {
        const {
            ruleset_id = 0,
            max_combo: combo = 0,
            beatmap: {
                max_combo = 0,
            } = {},
            pp = 0
        } = score

        const {
            full_pp = 0,
            perfect_pp = 0
        } = attr ?? {}

        const is_fc = (max_combo > 0 && (combo / max_combo) > 0.98) || ruleset_id === 1 || ruleset_id === 3

        return {
            pp: pp,
            full_pp: full_pp,
            perfect_pp: perfect_pp,

            aim_pp: attr?.pp_aim ?? attr?.aim ?? 0,
            spd_pp: attr?.pp_speed ?? attr?.speed ?? 0,
            acc_pp: attr?.pp_accuracy ?? attr?.accuracy ?? 0,
            reading_pp: attr?.pp_reading ?? attr?.reading ?? 0,
            fl_pp: attr?.pp_flashlight ?? attr?.flashlight ?? 0,
            diff_pp: attr?.pp_difficulty ?? (ruleset_id === 1 ? Math.max((attr?.pp - attr?.accuracy ?? 0), 0) : 0) ?? 0,

            is_fc: is_fc,

            ruleset_id: ruleset_id,
        }
    },

    score2componentE8: (score, is_lazer = false) => {
        const {
            total_score = 0,
            legacy_total_score = 0,
            mods = []
        } = score

        return {
            score: is_lazer ? total_score : legacy_total_score, mods: mods,
        }
    },

    score2componentE9: (score) => {
        const {
            maximum_statistics: {
                perfect = 0,
                legacy_combo_increase = 0
            } = {},

            ruleset_id = 0,
            beatmap: {
                max_combo: beatmap_combo = 0,
                count_spinners = 0,
                convert = false
            } = {}
        } = score ?? {}

        /**
         * @type {number}
         */
        let max_combo;

        if (ruleset_id === 3) {
            max_combo = perfect + legacy_combo_increase
        } else if (convert === true && ruleset_id === 2) {
            // 老 bug，standard 转 catch 的谱面，转盘会被当成 1 个连击，但其实没有连击
            max_combo = beatmap_combo - count_spinners
        } else {
            max_combo = beatmap_combo
        }

        return {
            accuracy: score?.legacy_accuracy ?? score?.accuracy ?? 0,
            combo: score?.max_combo || 0,
            max_combo: max_combo,
        }
    },

    /**
     * E5 的 taiko 彩虹评级 / 皇冠图片。
     * 只对 taiko（ruleset_id === 1）返回图片名，其它模式返回空字符串。
     */
    score2componentE10P: (score, progress = 1) => {
        const {
            type = '',
            is_lazer = false,
            max_statistics = {},
            statistics = {},
            mods = [],
            total_score_without_mods = 0,
            total_score = 0,
            legacy_total_score = 0,
            ruleset_id = 0,
            legacy_rank = 'F',
            passed = false,
            max_combo: combo = 0,
            accuracy = 0,
            beatmap: {
                max_combo = 0
            } = {}
        } = score

        if (ruleset_id !== 1) {
            return {
                ruleset_id: ruleset_id, rainbow_rank: '', rainbow_crown: ''
            }
        }

        const {
            great = 0,
            ok = 0,
            meh = 0,
            miss = 0,
            large_bonus = 0
        } = statistics

        const {
            great: max_great = 0,
        } = max_statistics

        let rainbow_rating

        if (type === 'sb_score' || !is_lazer) {
            // 对于 sb 服的分数，这里近似处理
            const similar_combo = Math.max(max_combo ?? (max_great) ?? (great + ok + miss), 1)

            const combo_rate = clamp((combo ?? 0) / (similar_combo ?? 1), 1, 0);

            rainbow_rating = (250000 * combo_rate + 750000 * Math.pow(accuracy, 3.6) + large_bonus * 300) / 1000000
        } else {
            rainbow_rating = (total_score_without_mods > 0) ? (total_score_without_mods / 1000000) : (total_score || legacy_total_score || 0) / (1000000 * getModMultiplier(mods ?? [], ruleset_id || 0))
        }

        let rainbow_rank;

        if (legacy_rank === 'X' || legacy_rank === 'XH') {
            rainbow_rank = 'object-score-kiwami-rainbow.png'
        } else if (rainbow_rating < 0.5 - 1e-4) {
            if (progress >= 0.98) {
                // 不合格
                rainbow_rank = 'object-score-don-disqualified.png'
            } else {
                // 投降
                rainbow_rank = 'object-score-jimaodan.png'
            }
        } else if (legacy_rank !== 'F' && ((miss === 1) || (miss === 0 && ok === 1) || (miss === 0 && meh === 1))) {
            // liaoxingyao，性歌
            rainbow_rank = 'object-score-sei-rainbow.png'
        } else if (rainbow_rating < 0.6 - 1e-4) {
            rainbow_rank = 'object-score-iki-iron.png'
        } else if (rainbow_rating < 0.7 - 1e-4) {
            rainbow_rank = 'object-score-iki-bronze.png'
        } else if (rainbow_rating < 0.8 - 1e-4) {
            rainbow_rank = 'object-score-iki-silver.png'
        } else if (rainbow_rating < 0.9 - 1e-4) {
            rainbow_rank = 'object-score-miyabi-gold.png'
        } else if (rainbow_rating < 0.95 - 1e-4) {
            rainbow_rank = 'object-score-miyabi-pink.png'
        } else if (rainbow_rating < 1 - 1e-4) {
            rainbow_rank = 'object-score-miyabi-purple.png'
        } else {
            rainbow_rank = 'object-score-kiwami-rainbow.png'
        }

        let rainbow_crown;

        if (passed !== true || legacy_rank === 'F') {
            rainbow_crown = 'object-score-don-failed.png'
        } else if (miss === 0) {
            if (ok === 0) {
                rainbow_crown = 'object-score-crown-rainbow.png'
            } else {
                rainbow_crown = 'object-score-crown-gold.png'
            }
        } else {
            rainbow_crown = 'object-score-crown-silver.png'
        }

        return {
            ruleset_id: ruleset_id, rainbow_rank: rainbow_rank, rainbow_crown: rainbow_crown
        }
    },
};
