const BOT_STORY_META = {
    MOST_USED_SERVICE: {title: '最常用的 Bot 功能', category: 'PERSISTENCE'},
    BUSIEST_BOT_DAY: {title: '最活跃的 Bot 使用日', category: 'RECORD'},
    BOT_STREAK: {title: '连续使用 Bot 最长天数', category: 'PERSISTENCE'},
    BOT_PEAK_HOUR: {title: '最常用的使用时段', category: 'TIME'},
    BOT_NIGHT_OWL: {title: '凌晨还在使用 Bot', category: 'TIME'},
    BOT_SERVICE_EXPLORER: {title: '使用过的 Bot 功能数', category: 'BREAKTHROUGH'},
    BOT_SESSION_COMPANION: {title: '最常使用的会话', category: 'PERSISTENCE'},
    BOT_RETURN_AFTER_GAP: {title: '长时间停用后的回归', category: 'PERSISTENCE'},
    BOT_MONTHLY_CHAMPION: {title: '最活跃的 Bot 使用月份', category: 'RECORD'},
};

const count = value => Math.round(Number(value) || 0).toLocaleString('en-US');

export function botStoryTitle(story = {}) {
    return story.title ?? BOT_STORY_META[story.type]?.title ?? '';
}

export function botStoryCategory(story = {}) {
    return story.category ?? BOT_STORY_META[story.type]?.category ?? 'PERSISTENCE';
}

export function formatBotDuration(ms) {
    const value = Number(ms) || 0;
    return `${Math.max(0, value / 1000).toFixed(2)} 秒`;
}

export function botUsageLines(bot = {}, {includeTotal = true} = {}) {
    const total = Number(bot.total_calls) || 0;
    if (total <= 0) return [];

    const first = [];
    if (includeTotal) first.push(`${count(total)} 次调用`);
    first.push(`${count(bot.active_days)} 个活跃日`);
    first.push(`最长连续 ${count(bot.longest_streak_days)} 天`);
    first.push(`平均耗时 ${formatBotDuration(bot.average_duration_ms)}`);
    first.push(`${count(bot.distinct_services)} 种功能`);
    first.push(`${count(bot.distinct_sessions)} 个会话`);

    const lines = [first.join('，') + '。'];

    if (bot.busiest_day) {
        lines.push(`最活跃日：${bot.busiest_day}（${count(bot.busiest_day_count)} 次）。`);
    }
    if (bot.streak_start && bot.streak_end) {
        lines.push(`最长连续：${bot.streak_start} 至 ${bot.streak_end}。`);
    }

    const topServices = Array.isArray(bot.top_services) ? bot.top_services.slice(0, 5) : [];
    if (topServices.length) {
        lines.push('Top 功能：' + topServices
            .map(service => `${service.name} ${count(service.count)} 次`)
            .join('，') + '。');
    }

    const months = Array.isArray(bot.monthly_counts)
        ? bot.monthly_counts
            .map((value, index) => Number(value) > 0 ? `${index + 1} 月 ${count(value)}` : '')
            .filter(Boolean)
        : [];
    if (months.length) lines.push('月度分布：' + months.join('，') + '。');

    const hours = Array.isArray(bot.hourly_counts)
        ? bot.hourly_counts
            .map((value, hour) => ({hour, count: Number(value) || 0}))
            .filter(item => item.count > 0)
            .sort((a, b) => b.count - a.count || a.hour - b.hour)
            .slice(0, 4)
            .map(item => `${String(item.hour).padStart(2, '0')} 时 ${count(item.count)} 次`)
        : [];
    if (hours.length) lines.push('高峰时段：' + hours.join('，') + '。');

    return lines;
}
