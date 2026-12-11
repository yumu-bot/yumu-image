import {fileURLToPath} from "node:url";
import {createBufferRouter} from "../util/image.js";
import {renderChart} from "../util/svgRenderer.js";
 import {colorArray} from "../util/color.js";

const colors = [colorArray.blue[1], colorArray.red[0]];
const templateDir = fileURLToPath(new URL('../../template/Chart/', import.meta.url));

export const router = createBufferRouter(panel_Chart, (req) => req.fields, 'png');

export async function panel_Chart(data = {}) {
    if (!Array.isArray(data?.charts) || !data.charts.length || data.charts.length > 2) {
        throw new Error('Chart data must contain one or two charts');
    }

    const charts = data.charts.map(item => ({
        ...item,
        xAxis: item?.xAxis ?? item?.x_axis,
        yAxis: item?.yAxis ?? item?.y_axis,
        originalPointCount: item?.originalPointCount ?? item?.original_point_count,
    }));
    const identities = new Set();
    let metrics;
    for (const item of charts) {
        if (!Number.isSafeInteger(item.user?.id) || item.user.id <= 0 ||
            typeof item.user.username !== 'string' ||
            !Number.isInteger(item.mode) || item.mode < 0 || item.mode > 3) {
            throw new Error('Invalid chart user or mode');
        }
        if (item.mode !== charts[0].mode) throw new Error('Chart modes must match');
        if (identities.has(item.user.id)) throw new Error('Duplicate chart user');
        identities.add(item.user.id);

        if (!Array.isArray(item.points)) throw new Error('Invalid chart points');
        for (const axis of [item.xAxis, item.yAxis]) {
            if (!axis && !item.points.length) continue;
            if (!axis || typeof axis.metric !== 'string' ||
                !Number.isFinite(axis.min) || !Number.isFinite(axis.max) || axis.min > axis.max) {
                throw new Error('Invalid chart axis');
            }
        }
        if (item.points.some(point => !Number.isFinite(point?.x) || !Number.isFinite(point?.y))) {
            throw new Error('Invalid chart point');
        }
        if (item.xAxis && item.yAxis) {
            const pair = `${item.xAxis.metric}:${item.yAxis.metric}`;
            if (metrics && metrics !== pair) throw new Error('Chart metrics must match');
            metrics = pair;
        }
    }

    return await renderChart([charts], {templateDir, colors});
}
