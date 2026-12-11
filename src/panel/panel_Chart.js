import {fileURLToPath} from "node:url";
import {createBufferRouter} from "../util/image.js";
import {renderChart} from "../util/svgRenderer.js";

const templateDir = fileURLToPath(new URL('../../template/Chart/', import.meta.url));

export const router = createBufferRouter(panel_Chart, (req) => req.fields, 'png');

export async function panel_Chart(data = {}) {
    if (!Array.isArray(data.charts) || !data.charts.length) {
        throw new Error('Chart data must contain a non-empty charts array');
    }

    const charts = data.charts.map(group => {
        if (!group || typeof group !== 'object' || Array.isArray(group)) {
            throw new Error('Invalid chart group');
        }
        const users = Object.values(group).map(item => ({
            ...item,
            xAxis: item?.xAxis ?? item?.x_axis,
            yAxis: item?.yAxis ?? item?.y_axis,
            originalPointCount: item?.originalPointCount ?? item?.original_point_count,
        }));
        if (!users.length) throw new Error('Chart group must contain users');

        const identities = new Set();
        let metrics;
        for (const item of users) {
            if (!Number.isSafeInteger(item.user?.id) || item.user.id <= 0 ||
                typeof item.user.username !== 'string' ||
                !Number.isInteger(item.mode) || item.mode < 0 || item.mode > 3) {
                throw new Error('Invalid chart user or mode');
            }
            const identity = `${item.user.id}:${item.mode}`;
            if (identities.has(identity)) throw new Error('Duplicate chart user and mode');
            identities.add(identity);

            if (!Array.isArray(item.points)) throw new Error('Invalid chart points');
            if (!item.points.length) continue;
            for (const axis of [item.xAxis, item.yAxis]) {
                if (!axis || typeof axis.metric !== 'string' ||
                    !Number.isFinite(axis.min) || !Number.isFinite(axis.max) || axis.min > axis.max) {
                    throw new Error('Invalid chart axis');
                }
            }
            if (item.points.some(point => !Number.isFinite(point?.x) || !Number.isFinite(point?.y))) {
                throw new Error('Invalid chart point');
            }
            const pair = `${item.xAxis.metric}:${item.yAxis.metric}`;
            if (metrics && metrics !== pair) throw new Error('Chart group metrics must match');
            metrics = pair;
        }
        return users;
    });

    return await renderChart(charts, {templateDir});
}
