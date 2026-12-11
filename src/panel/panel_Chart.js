import {fileURLToPath} from "node:url";
import {createBufferRouter} from "../util/image.js";
import {renderChart} from "../util/svgRenderer.js";

const templateDir = fileURLToPath(new URL('../../template/Chart/', import.meta.url));

export const router = createBufferRouter(panel_Chart, (req) => req.fields, 'png');

export async function panel_Chart(data = []) {
    if (!Array.isArray(data)) {
        throw new Error('Chart data must be an array');
    }

    const charts = data
        .filter(item => Array.isArray(item?.points) && item.points.length > 0)
        .map(item => ({
            ...item,
            xAxis: item.xAxis ?? item.x_axis,
            yAxis: item.yAxis ?? item.y_axis,
            originalPointCount: item.originalPointCount ?? item.original_point_count,
        }));
    if (!charts.length) {
        throw new Error('No chart points available');
    }

    for (const item of charts) {
        for (const axis of [item.xAxis, item.yAxis]) {
            if (!axis || typeof axis.metric !== 'string' ||
                !Number.isFinite(axis.min) || !Number.isFinite(axis.max) || axis.min > axis.max) {
                throw new Error('Invalid chart axis');
            }
        }
        if (item.points.some(point => !Number.isFinite(point?.x) || !Number.isFinite(point?.y))) {
            throw new Error('Invalid chart point');
        }
    }

    return await renderChart(charts, {templateDir});
}
