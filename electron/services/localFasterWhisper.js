'use strict';

/**
 * Local Offline `faster-whisper` Transcription & Hardware Detection Bridge.
 *
 * Automatically leverages NVIDIA CUDA (`float16`) when available (local RTX PC,
 * Kaggle, Google Colab) and seamlessly degrades to `cpu` + `int8` on CPU-only
 * hosts (GitLab CI, CircleCI, standard laptops) via `videokit_cli.py`.
 */

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const PY_CLI_PATH = path.join(ROOT_DIR, 'videokit_cli.py');

function resolvePythonBinary() {
    if (process.env.VIDEOKIT_PYTHON_PATH && fs.existsSync(process.env.VIDEOKIT_PYTHON_PATH)) {
        return process.env.VIDEOKIT_PYTHON_PATH;
    }
    const candidates = process.platform === 'win32'
        ? [
            path.join(ROOT_DIR, 'vendor', 'windows', 'python', 'python.exe'),
            process.resourcesPath ? path.join(process.resourcesPath, 'vendor', 'python', 'python.exe') : '',
            'python',
        ]
        : [
            path.join(ROOT_DIR, 'vendor', 'darwin', 'python', 'bin', 'python3'),
            process.resourcesPath ? path.join(process.resourcesPath, 'vendor', 'python', 'bin', 'python3') : '',
            'python3',
            'python',
        ];
    for (const c of candidates) {
        if (!c) continue;
        if (!path.isAbsolute(c) || fs.existsSync(c)) return c;
    }
    return process.platform === 'win32' ? 'python' : 'python3';
}

function runPythonJson(args, options = {}) {
    const pyBin = options.pythonBin || resolvePythonBinary();
    const scriptPath = options.scriptPath || PY_CLI_PATH;
    const timeoutMs = Math.max(5000, Number(options.timeoutMs) || 300000);

    return new Promise((resolve, reject) => {
        if (!fs.existsSync(scriptPath)) {
            return reject(new Error(`未找到 videokit_cli.py: ${scriptPath}`));
        }
        let stdout = '';
        let stderr = '';
        let settled = false;
        const child = spawn(pyBin, [scriptPath, ...args], {
            cwd: ROOT_DIR,
            stdio: ['ignore', 'pipe', 'pipe'],
            windowsHide: true,
        });

        const timer = setTimeout(() => {
            if (settled) return;
            settled = true;
            try { child.kill('SIGKILL'); } catch (_) {}
            reject(new Error(`faster-whisper 执行超时 (${Math.round(timeoutMs / 1000)}s)`));
        }, timeoutMs);

        if (options.signal) {
            const onAbort = () => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                try { child.kill('SIGKILL'); } catch (_) {}
                reject(new Error('任务已停止'));
            };
            if (options.signal.aborted) return onAbort();
            options.signal.addEventListener('abort', onAbort, { once: true });
        }

        child.stdout.on('data', (chunk) => { stdout += chunk.toString('utf8'); });
        child.stderr.on('data', (chunk) => { stderr = (stderr + chunk.toString('utf8')).slice(-4000); });
        child.on('error', (err) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            reject(err);
        });
        child.on('close', (code) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            if (code !== 0) {
                return reject(new Error(stderr.trim() || `videokit_cli.py exited with code ${code}`));
            }
            const lines = stdout.trim().split(/\r?\n/).filter(Boolean);
            const jsonLine = lines[lines.length - 1] || '';
            try {
                resolve(JSON.parse(jsonLine));
            } catch (parseErr) {
                reject(new Error(`无法解析 faster-whisper JSON 输出: ${parseErr.message}`));
            }
        });
    });
}

async function detectLocalHardwareProfile(options = {}) {
    return runPythonJson(['--detect-hardware-json'], { ...options, timeoutMs: 15000 });
}

async function transcribeWithLocalFasterWhisper(audioPath, options = {}) {
    const cliArgs = [
        '--transcribe-json',
        '--audio', audioPath,
        '--whisper-device', options.device || 'auto',
        '--whisper-compute', options.computeType || 'auto',
    ];
    if (options.model) cliArgs.push('--whisper-model', String(options.model));
    if (options.language) cliArgs.push('--language', String(options.language));
    if (options.promptHint) cliArgs.push('--text', String(options.promptHint));
    return runPythonJson(cliArgs, options);
}

module.exports = {
    resolvePythonBinary,
    detectLocalHardwareProfile,
    transcribeWithLocalFasterWhisper,
};
