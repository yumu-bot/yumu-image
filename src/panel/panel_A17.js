import {
    getNowTimeStamp,
    getPanelHeight,
    getPanelNameSVG,
    getSvgBody,
    readTemplate,
    renderInBatch,
    setCustomBanner,
    setSvgBody,
    setText,
    setTexts
} from "../util/util.js";
import {card_A1} from "../card/card_A1.js";
import {PanelGenerate} from "../util/panelGenerate.js";
import {card_A2} from "../card/card_A2.js";
import {torus, torusBold} from "../util/font.js";
import {getRandomBannerPath} from "../util/mascotBanner.js";
import {imageDownloader, users2Task} from "../util/download.js";

import {createImageRouter, createSvgRouter} from "../util/image.js";

export const router = createImageRouter(panel_A17);
export const router_svg = createSvgRouter(panel_A17);

/**
 * 群组统计
 * @param data
 * @return {Promise<string>}
 */
export async function panel_A17(data = {
    users: [],
    group: {
        group_id: 123456,
        group_name: '测试',
        user_count: 2000,
        bind_count: 1500,
        unbind_count: 500,
        filter_count: 320
    },
    page: 1,
    max_page: 7
}) {
    // 导入模板
    let svg = readTemplate('template/Panel_A1.svg');

    // 路径定义
    const reg_index = /(?<=<g id="Index">)/;
    const reg_group_card_a2 = /(?<=<g id="Me_Card_A1">)/;
    const reg_user_card_a1 = /(?<=<g id="Friend_Card_A1">)/;
    const reg_cardheight = '${cardheight}';
    const reg_panelheight = '${panelheight}';
    const reg_banner = /(?<=<g style="clip-path: url\(#clippath-PA1-1\);">)/;

    const group = data?.group ?? {};
    const users = data?.users ?? [];

    // 面板文字
    const request_time = 'request time: ' + getNowTimeStamp();
    const panel_name = getPanelNameSVG('Group Filter (!ymgf)', 'GF', request_time);

    // 左上角群组卡片
    svg = setSvgBody(svg, 40, 40, card_A2(group2cardA2(group)), reg_group_card_a2);

    // 下载用户头像和横幅
    const tasks = users2Task(users);
    const images = await imageDownloader(tasks);

    // 下方用户卡片
    const userParams = users.map(user => {
        const uid = user?.user_id ?? user?.id;

        return PanelGenerate.user2CardA1(
            user,
            null,
            images.get(`avatar_${uid}`),
            images.get(`banner_${uid}`)
        );
    });

    const [, userCards] = await renderInBatch(
        null,
        userParams,
        (data) => card_A1(data)
    );

    const stringA1s = userCards.map((card, i) => {
        const x = i % 4;
        const y = Math.floor(i / 4);

        return getSvgBody(40 + 470 * x, 330 + 250 * y, card);
    }).join('\n');

    svg = setText(svg, stringA1s, reg_user_card_a1);

    // 动态计算面板高度
    const panelHeight = getPanelHeight(userCards.length, 210, 4, 290, 40);
    const cardHeight = panelHeight - 290;

    svg = setText(svg, panelHeight, reg_panelheight);
    svg = setText(svg, cardHeight, reg_cardheight);

    // 左侧统计数据
    const stats = [
        ['user_count', 'user count'],
        ['bind_count', 'bind count'],
        ['unbind_count', 'unbind count'],
    ];

    const stat_texts = stats.map(([key, label], i) => {
        const y = 274 + i * 21;
        const label_text = label + ': ';
        const value_x = 40 + torus.getTextWidth(label_text, 18);

        return torus.getTextPath(label_text, 40, y, 18, 'left baseline', '#bbb')
            + torusBold.getTextPath(String(group?.[key] ?? 0), value_x, y, 20, 'left baseline', '#fff');
    });

    // 右下角过滤统计
    const filter_title = torus.getTextPath('filter count', 1880, 252, 22, 'right baseline', '#bbb');
    const filter_value = torusBold.getTextPath(String(group?.filter_count ?? 0), 1880, 315, 68, 'right baseline', '#fff');

    // 底部分页
    const page = torusBold.getTextPath(
        'page: ' + (data?.page || 0) + ' of ' + (data?.max_page || 0),
        1920 / 2, panelHeight - 15, 20, 'center baseline', '#fff', 0.6
    );

    svg = setTexts(svg, [panel_name, ...stat_texts, filter_title, filter_value, page], reg_index);

    // 插入横幅
    svg = setCustomBanner(svg, data?.group?.banner ?? null, reg_banner);

    return svg;
}

/**
 * 群组数据转 Card_A2 参数
 * @param {object} group
 * @return {object}
 */
export function group2cardA2(group = {}) {
    return {
        background: getRandomBannerPath(),
        map_status: '',

        title1: group?.group_name ?? '-',
        title2: String(group?.group_id ?? '-'),
        title3: '',
        left1: '',
        left2: '',
        left3: '',
        right1: '',
        right2: '',
        right3b: '',
        right3m: '',
    };
}
