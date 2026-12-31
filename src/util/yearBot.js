const BOT_STORY_META = {
    BOT_USAGE: {title: 'Bot 使用概况', category: 'PERSISTENCE'},
    MOST_USED_SERVICE: {title: '最常用的 Bot 功能', category: 'PERSISTENCE'},
    BUSIEST_BOT_DAY: {title: '最活跃的 Bot 使用日', category: 'RECORD'},
    BOT_STREAK: {title: '连续使用 Bot 最长天数', category: 'PERSISTENCE'},
    BOT_ACTIVE_DAYS: {title: '使用天数', category: 'PERSISTENCE'},
    BOT_PEAK_HOUR: {title: '最常用的使用时段', category: 'TIME'},
    BOT_NIGHT_OWL: {title: '深夜还在使用 Bot', category: 'TIME'},
    BOT_SERVICE_EXPLORER: {title: '使用过的 Bot 功能数', category: 'BREAKTHROUGH'},
    BOT_SESSION_COMPANION: {title: '最常使用的群聊/单聊', category: 'PERSISTENCE'},
    BOT_RETURN_AFTER_GAP: {title: '长时间停用后的回归', category: 'PERSISTENCE'},
    BOT_MONTHLY_CHAMPION: {title: '最活跃的 Bot 使用月份', category: 'RECORD'},
};

export function botStoryTitle(story = {}) {
    return story.title ?? BOT_STORY_META[story.type]?.title ?? '';
}

export function botStoryCategory(story = {}) {
    return story.category ?? BOT_STORY_META[story.type]?.category ?? 'PERSISTENCE';
}
