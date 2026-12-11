import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const MAX_INPUT = 8 * 1024 * 1024;
const MAX_OUTPUT = 16 * 1024 * 1024;
let active = null;

export function cleanupYearProcess() {
    if (!active) return Promise.resolve();
    active.cancel(new Error('Year process cancelled'));
    return active.closed;
}

process.on('exit', cleanupYearProcess);

export function runYearProcess(payload, svgOnly = false) {
    if (active) return Promise.reject(new Error('Year renderer is busy'));

    return new Promise((resolve, reject) => {
        let input;
        try {
            input = JSON.stringify({payload, svgOnly});
            if (Buffer.byteLength(input) > MAX_INPUT) throw new Error('Year input exceeds 8MB');
        } catch (error) {
            reject(error);
            return;
        }

        let child;
        try {
            child = spawn(process.execPath, [fileURLToPath(new URL('../panel/yearProcess.js', import.meta.url))], {
                stdio: ['pipe', 'pipe', 'inherit'],
                env: {...process.env, YEAR_PARENT_PID: String(process.pid)},
            });
        } catch (error) {
            reject(error);
            return;
        }

        let failure = null;
        let outputSize = 0;
        const chunks = [];
        const cancel = (error) => {
            failure ??= error;
            child.kill('SIGKILL');
        };
        let markClosed;
        const closed = new Promise(resolveClosed => { markClosed = resolveClosed; });
        active = {cancel, closed};
        const timer = setTimeout(() => cancel(new Error('Year rendering timed out after 25s')), 25000);
        child.on('error', cancel);
        child.stdin.on('error', cancel);
        child.stdout.on('error', cancel);
        child.stdout.on('data', chunk => {
            outputSize += chunk.length;
            if (outputSize > MAX_OUTPUT) {
                cancel(new Error('Year output exceeds 16MB'));
                return;
            }
            if (!failure) chunks.push(chunk);
        });
        child.on('close', (code, signal) => {
            clearTimeout(timer);
            active = null;
            markClosed();
            if (failure) return reject(failure);
            if (code !== 0) return reject(new Error(`Year process exited (${code ?? signal})`));
            try {
                const response = JSON.parse(Buffer.concat(chunks).toString('utf8'));
                if (!response || response.ok !== true || response.result?.status !== 'ok' || !Array.isArray(response.result.images)) {
                    throw new Error(response?.error || 'Invalid Year process response');
                }
                resolve(response.result);
            } catch (error) {
                reject(error);
            }
        });
        child.stdin.end(input);
    });
}
