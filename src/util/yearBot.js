const BOT_STORY_META = {
    BOT_USAGE: {title: '机器人调用概况', category: 'PERSISTENCE'},
    MOST_USED_SERVICE: {title: '最常调用的功能', category: 'PERSISTENCE'},
    BUSIEST_BOT_DAY: {title: '最活跃的调用日', category: 'RECORD'},
    BOT_STREAK: {title: '连续调用最长天数', category: 'PERSISTENCE'},
    BOT_ACTIVE_DAYS: {title: '总调用天数', category: 'PERSISTENCE'},
    BOT_PEAK_HOUR: {title: '最常用的时段', category: 'TIME'},
    BOT_NIGHT_OWL: {title: '最晚用的时刻', category: 'TIME'},
    BOT_SERVICE_EXPLORER: {title: '调用过的功能数', category: 'BREAKTHROUGH'},
    BOT_SESSION_COMPANION: {title: '最常调用的单聊或群聊', category: 'PERSISTENCE'},
    BOT_RETURN_AFTER_GAP: {title: '长时间停用后的回归', category: 'PERSISTENCE'},
    BOT_MONTHLY_CHAMPION: {title: '最活跃的调用月份', category: 'RECORD'},
};

export function botStoryTitle(story = {}) {
    return story.title ?? BOT_STORY_META[story.type]?.title ?? '';
}

export function botStoryCategory(story = {}) {
    return story.category ?? BOT_STORY_META[story.type]?.category ?? 'PERSISTENCE';
}
