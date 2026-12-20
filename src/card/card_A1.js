import {
    getAvatar,
    getBanner,
    getFlagPath,
    getImageFromV3, getImageOrElse, readNetImage,
    readTemplate,
    setImage,
    setText,
    setTexts, toPromise,
} from "../util/util.js";
import {PuHuiTi, torus} from "../util/font.js";
import {getRandomString, isASCII, isNotBlankString} from "../util/text.js";

/**
 * @param {object} data 卡面数据
 * @param {boolean} mirrored 是否为右上角使用的镜像排版（只调整组件位置与对齐方向，不翻转文字和小组件内部排版）
 */
export async function card_A1(data = {}, mirrored = false) {
    // 1. 初始化默认值与基础设置
    const {
        background = getImageFromV3('card-default.webp'),
        avatar = getImageFromV3('avatar-guest.png'),
        sub_icon1 = getImageFromV3('object-card-supporter.png'),
        sub_icon2 = '',
        sub_banner = '',
        country = null,
        team_url = null,
        top1 = '',
        top2 = '',
        left1 = '',
        left2 = '',
        right0 = '',
        right1 = '',
        right2 = '',
        right3b = '',
        right3m = '',
        left1_stroke = '',
        left1_stroke_width = 0
    } = data;

    // 也支持直接通过 data.mirrored 打开右上角镜像排版
    mirrored = mirrored || data.mirrored === true;

    const CARD_WIDTH = 430;
    const EDGE_MARGIN = 20;                      // 头像与卡片边界之间的间距
    const RIGHT_EDGE = CARD_WIDTH - EDGE_MARGIN; // 410：右侧内容的统一对齐锚点
    const TEXT_GAP = 10;                         // 左侧文字与右侧 pp 之间的间距

    const icon_offset = (team_url != null) ? 90 : 0;

    // 镜像排版：每个组件按原有相对关系搬到右侧，但文字方向和组件内部排版不变
    const avatar_x = mirrored ? CARD_WIDTH - EDGE_MARGIN - 100 : 20;
    const name_maxWidth = RIGHT_EDGE - 130; // 280：右边距调整后玩家名的可用宽度
    const name_x = mirrored ? CARD_WIDTH - 130 : 130; // 镜像后以 300 为右对齐锚点，紧贴头像左侧
    const name_anchor = mirrored ? 'right baseline' : 'left baseline';

    // 左侧排名文字与右侧 pp 文字在镜像后互换左右，对齐方向也随之反转
    const left_text_x = mirrored ? RIGHT_EDGE : 20;
    const left_text_anchor = mirrored ? 'right baseline' : 'left baseline';
    const right_text_x = mirrored ? 20 : RIGHT_EDGE;
    const right_text_anchor = mirrored ? 'left baseline' : 'right baseline';

    // 国旗 / 支持者 / 战队旗子作为一个整体：
    // 正常模式从组左缘依次排列；镜像模式以组右缘为锚点反向排列。
    // 镜像时战队图片放到最左边，顺序为「战队旗子 → 支持者 → 国旗」，
    // 支持者沿用无战队时镜像后的位置，不被 icon_offset 二次推离国旗。
    // 组右缘仍与头像左侧保持原布局的 15px 间距。
    const GROUP_LEFT = 135;
    const group_mirror_right = avatar_x - 15;
    const mirrorGroupX = (x, w) => group_mirror_right - (x - GROUP_LEFT) - w;
    // 国旗的实际绘制宽度是 36 × (44 / 30) ≈ 52.8px，比 60px 的裁剪框窄约 7.2px。
    // 镜像后国旗位于最右侧，右对齐时要按实际宽度算，否则它与支持者之间的间距会少 7px。
    const FLAG_VISIBLE_WIDTH = 36 * (44 / 30);
    const flag_x = mirrored ? group_mirror_right - FLAG_VISIBLE_WIDTH : 135;

    // 镜像的支持者位置按无战队时（200 / 250）计算，加入战队图片后仍保持同样的间距
    const mirror_icon1_x = mirrorGroupX(200, 40);
    const mirror_icon2_x = mirrorGroupX(250, 40);
    // 战队图片在镜像模式的最左侧，右缘与第一个实际存在的支持者保持正常布局的 14px 间距
    const team_neighbor_x = sub_icon2 ? mirror_icon2_x : mirror_icon1_x;
    const mirror_team_x = team_neighbor_x - 14 - 76;

    const team_x = mirrored ? mirror_team_x : 200;
    const icon1_x = mirrored ? mirror_icon1_x : 200 + icon_offset;
    const icon2_x = mirrored ? mirror_icon2_x : 250 + icon_offset;
    const banner_x = mirrored ? CARD_WIDTH - 70 - 320 : 70;

    let svg = readTemplate('template/Card_A1.svg');

    if (mirrored) {
        // 模板里的裁剪区域使用绝对坐标，镜像时需要同步移动到组件的新位置
        const moveClipX = (id, x) => {
            svg = svg.replace(
                new RegExp(`(<clipPath id="${id}">\\s*<rect[^>]*?\\bx=")[^"]*"`),
                `$1${x}"`
            );
        };
        // 头像下层圆角矩形是模板里的静态坐标，也要跟随头像移动（仍位于头像图片下层）
        const moveRectX = (id, x) => {
            svg = svg.replace(
                new RegExp(`(<rect\\b[^>]*\\bid="${id}"[^>]*?\\bx=")[^"]*"`),
                `$1${x}"`
            );
        };

        moveClipX('clippath-CA1-2', avatar_x);
        moveClipX('clippath-CA1-3', flag_x);
        moveClipX('clippath-CA1-4', icon1_x);
        moveClipX('clippath-CA1-5', icon2_x);
        moveClipX('clippath-CA1-6', banner_x);
        moveClipX('clippath-CA1-7', team_x);
        moveRectX('AvatarBackground', avatar_x);
    }

    // 2. 预计算字体与尺寸 (将判断逻辑抽离，保持主干清爽)
    const isTop1ASCII = isASCII(top1);
    const font_top1 = isTop1ASCII ? torus : PuHuiTi;
    const font_left1 = isASCII(left1) ? torus : PuHuiTi;
    const font_left2 = isASCII(left2) ? torus : PuHuiTi;
    // 新增的右侧首行（可为空），字体/字号与 right1 保持一致
    const font_right0 = isASCII(right0) ? torus : PuHuiTi;
    const size_right0 = isASCII(right0) ? 24 : 22;

    const size_left1 = isASCII(left1) ? 24 : 22;
    const size_left2 = isASCII(left2) ? 24 : 22;

    let top1_size = (top1?.length > 8 && torus.getTextWidth(top1, 42) > name_maxWidth) ? 36 : 42;
    if (!isTop1ASCII) top1_size -= 4;

    const right_width = torus.getTextWidth(right3b, 60) + torus.getTextWidth(right3m, 48);
    // 右侧文字（共用一个右对齐锚点）的最大可用宽度：右侧留 20px 边距
    const right_maxWidth = RIGHT_EDGE - EDGE_MARGIN;
    // 左侧文字与右侧 pp 之间固定预留 10px，避免镜像后两者相撞
    const left_maxWidth = RIGHT_EDGE - EDGE_MARGIN - TEXT_GAP - right_width;

    // 3. 处理渐变色 (使用短路运算符更简洁)
    const colors = (Array.isArray(data.left1_colors) && data.left1_colors.length > 1)
        ? data.left1_colors
        : ['#fff', '#fff'];

    const grad_id = `grad_CA1_${getRandomString(6)}`;
    const gradient = `
        <linearGradient id="${grad_id}" x1="60%" y1="90%" x2="40%" y2="10%">
            <stop offset="0%" stop-color="${colors[0]}" />
            <stop offset="100%" stop-color="${colors[1]}" />
        </linearGradient>`;

    // 4. 生成文本路径 (一次性计算所有路径)
    const paths = {
        t1: font_top1.getTextPath(font_top1.cutStringTail(top1, top1_size, name_maxWidth), name_x, 53.672, top1_size, name_anchor, "#fff"),
        t2: (isASCII(top2) ? torus : PuHuiTi).getTextPath(torus.cutStringTail(top2, 24, name_maxWidth), name_x, 85.836, 24, name_anchor, "#fff"),

        l1_base: font_left1.getTextPath(font_left1.cutStringTail(left1, size_left1, left_maxWidth), left_text_x, 165.836, size_left1, left_text_anchor, left1_stroke, 1, left1_stroke, left1_stroke_width),
        l1_top: font_left1.getTextPath(font_left1.cutStringTail(left1, size_left1, left_maxWidth), left_text_x, 165.836, size_left1, left_text_anchor, `url(#${grad_id})`, 1),
        l2: font_left2.getTextPath(font_left2.cutStringTail(left2, size_left2, left_maxWidth), left_text_x, 191.836, size_left2, left_text_anchor, "#fff"),

        // right0 位于右侧最上方，为空时不绘制任何内容
        r0: isNotBlankString(right0)
            ? font_right0.getTextPath(font_right0.cutStringTail(right0, size_right0, right_maxWidth), right_text_x, 83.836, size_right0, right_text_anchor, "#fff")
            : '',

        r1: torus.getTextPath(torus.cutStringTail(right1, 24, right_maxWidth), right_text_x, 112.836, 24, right_text_anchor, '#fff'),
        r2: torus.getTextPath(torus.cutStringTail(right2, 24, right_maxWidth), right_text_x, 141.836, 24, right_text_anchor, "#fff"),
        r3: torus.get2SizeTextPath(right3b, right3m, 60, 48, right_text_x, 191.59, right_text_anchor, '#fff')
    };

    // 5. 并行处理资源加载

    const [backgrounds, avatars, flag_svg, team_img] =
        (await Promise.allSettled([
            toPromise(background, () => getBanner(background)),
            toPromise(avatar, () => getAvatar(avatar)),
            getFlagPath(country, flag_x, 64, 44),
            readNetImage(team_url ?? '', true, ''),
        ])).map((res) => getImageOrElse(res))

    // 6. 批量替换 (逻辑收口)
    const reg = {
        text: /(?<=<g id="Text">)/,
        banner: /(?<=<g id="Banner" style="clip-path: url\(#clippath-CA1-6\);">)/,
        bg: /(?<=<g style="clip-path: url\(#clippath-CA1-1\);">)/,
        avatar: /(?<=<g style="clip-path: url\(#clippath-CA1-2\);">)/,
        country: /(?<=<g style="clip-path: url\(#clippath-CA1-3\);">)/,
        icon1: /(?<=<g style="clip-path: url\(#clippath-CA1-4\);">)/,
        icon2: /(?<=<g style="clip-path: url\(#clippath-CA1-5\);">)/,
        team: /(?<=<g style="clip-path: url\(#clippath-CA1-7\);">)/,
        defs: /(?<=<defs>)/
    };

    svg = setText(svg, gradient, reg.defs);
    svg = setText(svg, flag_svg, reg.country);

    // 合并文本替换，修复原代码的二次覆盖问题
    svg = setTexts(svg, [paths.t1, paths.t2, paths.l1_top, paths.l1_base, paths.l2, paths.r0, paths.r1, paths.r2, paths.r3], reg.text);

    // 图片替换
    svg = setImage(svg, 0, 0, 430, 210, backgrounds, reg.bg, 0.6);
    svg = setImage(svg, avatar_x, 20, 100, 100, avatars, reg.avatar, 1);
    svg = setImage(svg, team_x, 72, 76, 38, team_img, reg.team, 1, 'xMidYMid meet');
    svg = setImage(svg, icon1_x, 70, 40, 40, sub_icon1, reg.icon1, 1);
    svg = setImage(svg, icon2_x, 70, 40, 40, sub_icon2, reg.icon2, 1);
    svg = setImage(svg, banner_x, 68, 320, 52, sub_banner, reg.banner, 1);

    return svg;
}
