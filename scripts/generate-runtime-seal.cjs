'use strict';

/**
 * Generates build-time sealed runtime configuration (`electron/generated/runtime-seal.json`)
 * from environment secret `VIDEOKIT_CLOUD_CLIENT_KEY` (GitHub Actions secret) or local untracked `.env.build-seal`.
 *
 * Security:
 *  - `electron/generated/` is gitignored and NEVER committed to version control.
 *  - Uses a random 32-byte mask + SHA-256 integrity tag so no plaintext secret appears verbatim.
 *  - Open-source forks building without the secret produce `{ sealed: false }` cleanly without failing builds.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'electron', 'generated');
const OUT_FILE = path.join(OUT_DIR, 'runtime-seal.json');
const LOCAL_ENV_FILE = path.join(ROOT, '.env.build-seal');

function readLocalEnvSecret(keyName) {
    try {
        if (!fs.existsSync(LOCAL_ENV_FILE)) return '';
        const lines = fs.readFileSync(LOCAL_ENV_FILE, 'utf8').split(/\r?\n/);
        for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line || line.startsWith('#')) continue;
            const eq = line.indexOf('=');
            if (eq <= 0) continue;
            const k = line.slice(0, eq).trim();
            if (k !== keyName) continue;
            return line.slice(eq + 1).replace(/^[\r\n]+|[\r\n]+$/g, '').trim();
        }
    } catch (_) {}
    return '';
}

function sealString(secretStr) {
    const plain = Buffer.from(String(secretStr || ''), 'utf8');
    const pad = crypto.randomBytes(32);
    const masked = Buffer.alloc(plain.length);
    for (let i = 0; i < plain.length; i++) {
        masked[i] = plain[i] ^ pad[i % pad.length] ^ ((i * 73 + 19) & 0xff);
    }
    const digest = crypto.createHash('sha256').update(plain).digest('hex');
    return {
        p: pad.toString('base64'),
        m: masked.toString('base64'),
        h: digest,
    };
}

function main() {
    fs.mkdirSync(OUT_DIR, { recursive: true });
    const rawSecret = String(
        process.env.VIDEOKIT_CLOUD_CLIENT_KEY
        || readLocalEnvSecret('VIDEOKIT_CLOUD_CLIENT_KEY')
        || ''
    ).trim();

    if (!rawSecret) {
        fs.writeFileSync(OUT_FILE, JSON.stringify({
            version: 1,
            sealed: false,
            generatedAt: new Date().toISOString(),
        }, null, 2), 'utf8');
        console.log('[RuntimeSeal] No VIDEOKIT_CLOUD_CLIENT_KEY set -> wrote unsealed placeholder.');
        return;
    }

    const blob = sealString(rawSecret);
    fs.writeFileSync(OUT_FILE, JSON.stringify({
        version: 1,
        sealed: true,
        cloudClient: blob,
        generatedAt: new Date().toISOString(),
    }, null, 2), 'utf8');
    console.log(`[RuntimeSeal] Sealed official client secret into electron/generated/runtime-seal.json (sha256:${blob.h.slice(0, 12)}...).`);
}

if (require.main === module) {
    main();
}

module.exports = { sealString, OUT_FILE };
