console.log = (...args) => console.error(...args);

const MAX_INPUT = 8 * 1024 * 1024;
const MAX_OUTPUT = 16 * 1024 * 1024;
const parentPid = Number(process.env.YEAR_PARENT_PID);
let finished = false;

function finish(response) {
    if (finished) return;
    finished = true;
    let output;
    try {
        output = JSON.stringify(response);
        if (Buffer.byteLength(output) > MAX_OUTPUT) throw new Error('Year output exceeds 16MB');
    } catch (error) {
        output = JSON.stringify({ok: false, error: error.message});
    }
    process.stdout.write(output, () => process.exit(0));
}

process.on('uncaughtException', error => finish({ok: false, error: error.message}));
process.on('unhandledRejection', error => finish({ok: false, error: String(error?.message || error)}));
process.stdout.on('error', () => process.exit(1));
process.stdin.on('error', () => process.exit(1));
setInterval(() => {
    if (!parentPid || process.ppid !== parentPid) process.exit(1);
    try {
        process.kill(parentPid, 0);
    } catch {
        process.exit(1);
    }
}, 1000).unref();
setTimeout(() => process.exit(1), 25000).unref();

let inputSize = 0;
const chunks = [];
process.stdin.on('data', chunk => {
    inputSize += chunk.length;
    if (inputSize > MAX_INPUT) process.exit(1);
    chunks.push(chunk);
});
process.stdin.on('end', () => {
    void render().catch(error => finish({ok: false, error: String(error?.message || error)}));
});

async function render() {
    const {payload, svgOnly} = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    const {initPath} = await import('../util/util.js');
    initPath();
    const module = await import('./panel_Year.js');
    const router = svgOnly ? module.router_svg : module.router;
    if (typeof router !== 'function') throw new Error('Year router is unavailable');
    let statusCode = 200;
    const send = result => {
        if (statusCode >= 400 || result?.status !== 'ok' || !Array.isArray(result.images)) {
            finish({ok: false, error: typeof result === 'string' ? result : String(result?.error || result?.message || 'Year rendering failed')});
        } else {
            finish({ok: true, result});
        }
        return res;
    };
    const res = {
        set: () => res,
        setHeader: () => res,
        status: code => { statusCode = code; return res; },
        send,
        json: send,
        end: () => finish({ok: false, error: 'Year router ended without a response'}),
    };
    await router({body: payload, fields: payload}, res);
    if (!finished) throw new Error('Year router returned without a response');
}
