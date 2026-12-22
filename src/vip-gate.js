/**
 * VideoKit Official VIP Authorization Gate (`src/vip-gate.js`)
 *
 * Frosted-glass authorization gate enforcing official internal access code
 * OR automatic Cloudflare Hub VIP verification.
 * - Never pre-fills or exposes plaintext passwords in source code.
 * - Supports one-click Cloudflare Hub VIP auto-unlock (also auto-syncs API keys,
 *   daily Google Drive projects & Google Drive hook video folders).
 */
(function () {
    'use strict';

    function _esc(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    async function _callVipApi(endpoint, payload = {}) {
        if (window.electronAPI && typeof window.electronAPI.apiCall === 'function') {
            const raw = await window.electronAPI.apiCall(endpoint, payload);
            if (raw && raw.success === false) {
                return { ok: false, reason: raw.error || '授权接口调用失败' };
            }
            return (raw && raw.success === true && raw.data && typeof raw.data === 'object') ? raw.data : (raw || { ok: false });
        }
        try {
            const resp = await fetch(`/api/${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload || {}),
            });
            return await resp.json();
        } catch (err) {
            return { ok: false, reason: err?.message || '无法连接授权服务' };
        }
    }

    let _cachedStatus = null;

    function _updateVipBadgeUI(status) {
        _cachedStatus = status || _cachedStatus;
        const btn = document.getElementById('reels-vip-status-btn');
        if (!btn) return;
        if (status?.unlocked) {
            btn.textContent = status.mode === 'cloudflare_vip' ? '👑 Cloudflare VIP 已解锁' : '🔑 内部 VIP 已解锁';
            btn.title = `${status.label || '已授权 VIP'} · 点击查看授权信息或切换 Cloudflare 官方链接`;
        } else {
            btn.textContent = '🔐 内部授权验证';
            btn.title = '尚未完成官方内部授权验证，点击输入内部密码或 Cloudflare VIP 链接';
        }
    }

    function _removeGateOverlay() {
        document.getElementById('vk-vip-gate-overlay')?.remove();
        document.body?.classList?.remove('vk-vip-locked');
    }

    function _renderGateModal(initialStatus, options = {}) {
        const allowClose = Boolean(options.allowClose && initialStatus?.unlocked);
        document.getElementById('vk-vip-gate-overlay')?.remove();

        const overlay = document.createElement('div');
        overlay.id = 'vk-vip-gate-overlay';
        overlay.style.cssText = [
            'position:fixed', 'inset:0', 'z-index:100500',
            'display:flex', 'align-items:center', 'justify-content:center', 'padding:20px',
            'background:radial-gradient(circle at 20% 20%, rgba(14,165,233,0.22), transparent 48%), radial-gradient(circle at 80% 80%, rgba(99,102,241,0.24), transparent 52%), rgba(4,9,20,0.82)',
            'backdrop-filter:blur(18px) saturate(160%)',
            '-webkit-backdrop-filter:blur(18px) saturate(160%)',
            'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif',
        ].join(';');

        let activeTab = options.defaultTab || (initialStatus?.unlocked ? 'status' : 'cloud');
        let statusMsg = '';
        let statusTone = '#7dd3fc';
        let busy = false;
        let showPwd = false;
        let hubUrlDraft = initialStatus?.hubUrl || '';
        let hubTokenDraft = '';
        let codeDraft = '';

        const render = () => {
            const isUnlocked = Boolean(_cachedStatus?.unlocked);
            const cardGlass = [
                'width:min(520px,95vw)',
                'border-radius:18px',
                'overflow:hidden',
                'background:linear-gradient(155deg, rgba(18,28,48,0.88), rgba(10,16,30,0.92))',
                'border:1px solid rgba(148,197,255,0.28)',
                'box-shadow:0 28px 90px rgba(0,0,0,0.72), inset 0 1px 0 rgba(255,255,255,0.16)',
                'color:#f8fafc',
            ].join(';');

            const tabBtnStyle = (on) => [
                'flex:1', 'padding:8px 10px', 'border-radius:10px', 'cursor:pointer',
                'font-size:12px', 'font-weight:700', 'transition:all 0.16s ease',
                on
                    ? 'background:linear-gradient(135deg, rgba(14,165,233,0.34), rgba(99,102,241,0.34));border:1px solid rgba(125,211,252,0.65);color:#ffffff;box-shadow:0 4px 14px rgba(14,165,233,0.22);'
                    : 'background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.1);color:#94a3b8;',
            ].join(';');

            const bodyHtml = activeTab === 'status' && isUnlocked
                ? `
                    <div style="display:flex;flex-direction:column;gap:12px;">
                        <div style="padding:14px;border-radius:12px;background:rgba(16,185,129,0.12);border:1px solid rgba(52,211,153,0.42);">
                            <div style="font-size:14px;font-weight:800;color:#6ee7b7;margin-bottom:6px;">${_esc(_cachedStatus.label || '👑 官方内部 VIP 已解锁')}</div>
                            <div style="font-size:12px;color:#cbd5e1;line-height:1.6;">
                                • 授权指纹：<code>${_esc(_cachedStatus.fingerprint || 'verified')}</code>（加密哈希校验 · 本地零明文）<br>
                                ${(_cachedStatus.hubUrl) ? `• 官方中控：<code>${_esc(_cachedStatus.hubUrl)}</code><br>` : ''}
                                • 解锁时间：${_esc(_cachedStatus.unlockedAt ? new Date(_cachedStatus.unlockedAt).toLocaleString() : '已激活')}
                            </div>
                        </div>
                        <div style="display:flex;gap:8px;flex-wrap:wrap;">
                            <button type="button" id="vkvip-switch-cloud-btn" style="flex:1;padding:9px 12px;border-radius:10px;border:1px solid rgba(56,189,248,0.5);background:rgba(14,165,233,0.2);color:#e0f2fe;font-size:12.5px;font-weight:700;cursor:pointer;">☁️ 更换 / 重新同步 Cloudflare 中控</button>
                            <button type="button" id="vkvip-relock-btn" style="padding:9px 14px;border-radius:10px;border:1px solid rgba(248,113,113,0.45);background:rgba(239,68,68,0.15);color:#fecaca;font-size:12.5px;font-weight:700;cursor:pointer;">🔒 重新锁定</button>
                        </div>
                    </div>
                `
                : activeTab === 'cloud'
                    ? `
                        <div style="display:flex;flex-direction:column;gap:10px;">
                            <div style="font-size:12px;color:#bae6fd;line-height:1.55;padding:9px 11px;border-radius:10px;background:rgba(14,165,233,0.12);border:1px solid rgba(56,189,248,0.28);">
                                👑 <b>团队成员推荐</b>：直接粘贴官方 <b>Cloudflare 中控链接</b>，系统将自动验证 VIP 权限并一步同步云端 API Key、每日工程与 Google 网盘「钩子视频」库，无需手动输入密码！
                            </div>
                            <div>
                                <label style="display:block;font-size:11.5px;color:#94a3b8;margin-bottom:4px;font-weight:600;">Cloudflare 中控网址（Worker URL）</label>
                                <input id="vkvip-hub-url" type="url" value="${_esc(hubUrlDraft)}" placeholder="https://your-videokit-hub.workers.dev" autocomplete="off" style="width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid rgba(148,163,184,0.32);background:rgba(2,6,23,0.65);color:#f8fafc;font-size:12.5px;outline:none;">
                            </div>
                            <div>
                                <label style="display:block;font-size:11.5px;color:#94a3b8;margin-bottom:4px;font-weight:600;">中控访问密钥 HUB_TOKEN（如未设置可留空）</label>
                                <input id="vkvip-hub-token" type="password" value="${_esc(hubTokenDraft)}" placeholder="选填：如 Worker 配置了 HUB_TOKEN 请填这里" autocomplete="off" style="width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid rgba(148,163,184,0.32);background:rgba(2,6,23,0.65);color:#f8fafc;font-size:12.5px;outline:none;">
                            </div>
                            <button type="button" id="vkvip-cloud-submit" ${busy ? 'disabled' : ''} style="margin-top:4px;width:100%;padding:11px 14px;border-radius:11px;border:1px solid rgba(125,211,252,0.7);background:linear-gradient(135deg,#0284c7,#4f46e5);color:#fff;font-size:13.5px;font-weight:800;cursor:pointer;box-shadow:0 8px 24px rgba(14,165,233,0.32);">
                                ${busy ? '⏳ 正在连接 Cloudflare 验证 VIP 授权...' : '👑 验证 Cloudflare 链接并自动解锁 VIP'}
                            </button>
                        </div>
                    `
                    : `
                        <div style="display:flex;flex-direction:column;gap:10px;">
                            <div style="font-size:12px;color:#cbd5e1;line-height:1.55;padding:9px 11px;border-radius:10px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.12);">
                                🔑 请输入您获取到的 <b>VideoKit 官方内部授权密码</b> 完成单机解锁（解锁后可在顶部「☁️ 云端中控」随时绑定 Cloudflare 网盘）。
                            </div>
                            <div>
                                <label style="display:block;font-size:11.5px;color:#94a3b8;margin-bottom:4px;font-weight:600;">官方内部密码</label>
                                <div style="display:flex;gap:6px;">
                                    <input id="vkvip-code-input" type="${showPwd ? 'text' : 'password'}" value="${_esc(codeDraft)}" placeholder="请粘贴完整内部密码（区分大小写与符号）" autocomplete="off" spellcheck="false" style="flex:1;padding:10px 12px;border-radius:10px;border:1px solid rgba(148,163,184,0.32);background:rgba(2,6,23,0.65);color:#f8fafc;font-family:monospace;font-size:12.5px;outline:none;">
                                    <button type="button" id="vkvip-toggle-eye" title="显示/隐藏输入内容" style="padding:0 12px;border-radius:10px;border:1px solid rgba(148,163,184,0.32);background:rgba(255,255,255,0.06);color:#e2e8f0;cursor:pointer;font-size:14px;">${showPwd ? '🙈' : '👁️'}</button>
                                </div>
                            </div>
                            <button type="button" id="vkvip-code-submit" ${busy ? 'disabled' : ''} style="margin-top:4px;width:100%;padding:11px 14px;border-radius:11px;border:1px solid rgba(110,231,183,0.65);background:linear-gradient(135deg,#059669,#0284c7);color:#fff;font-size:13.5px;font-weight:800;cursor:pointer;box-shadow:0 8px 24px rgba(16,185,129,0.28);">
                                ${busy ? '⏳ 正在校验内部密码...' : '🔓 验证内部密码并解锁软件'}
                            </button>
                        </div>
                    `;

            overlay.innerHTML = `
                <div style="${cardGlass}">
                    <div style="padding:18px 20px 14px;background:linear-gradient(135deg, rgba(14,165,233,0.18), rgba(99,102,241,0.16));border-bottom:1px solid rgba(255,255,255,0.1);display:flex;align-items:center;justify-content:space-between;gap:12px;">
                        <div style="display:flex;align-items:center;gap:11px;">
                            <div style="width:40px;height:40px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:21px;background:linear-gradient(135deg,rgba(56,189,248,0.28),rgba(129,140,248,0.34));border:1px solid rgba(255,255,255,0.22);box-shadow:inset 0 1px 0 rgba(255,255,255,0.28);">🔐</div>
                            <div>
                                <div style="font-size:16px;font-weight:800;letter-spacing:0.2px;color:#f8fafc;">VideoKit 官方内部授权中心</div>
                                <div style="font-size:11.5px;color:#94a3b8;margin-top:2px;">内部专用软件 · 连接官方 Cloudflare 中控自动成为 VIP</div>
                            </div>
                        </div>
                        ${allowClose ? '<button type="button" id="vkvip-close-btn" style="width:30px;height:30px;border-radius:9px;border:1px solid rgba(255,255,255,0.18);background:rgba(255,255,255,0.08);color:#cbd5e1;cursor:pointer;font-size:15px;">✕</button>' : ''}
                    </div>
                    <div style="padding:16px 20px 20px;display:flex;flex-direction:column;gap:12px;">
                        <div style="display:flex;gap:8px;">
                            ${isUnlocked ? `<button type="button" data-vip-tab="status" style="${tabBtnStyle(activeTab === 'status')}">👑 当前 VIP 状态</button>` : ''}
                            <button type="button" data-vip-tab="cloud" style="${tabBtnStyle(activeTab === 'cloud')}">☁️ Cloudflare VIP 自动解锁</button>
                            <button type="button" data-vip-tab="code" style="${tabBtnStyle(activeTab === 'code')}">🔑 内部密码解锁</button>
                        </div>
                        ${bodyHtml}
                        ${statusMsg ? `<div id="vkvip-status-msg" style="padding:9px 12px;border-radius:9px;font-size:12px;line-height:1.5;color:${statusTone};background:rgba(2,6,23,0.68);border:1px solid rgba(255,255,255,0.12);">${_esc(statusMsg)}</div>` : ''}
                    </div>
                </div>
            `;

            overlay.querySelector('#vkvip-close-btn')?.addEventListener('click', () => _removeGateOverlay());
            overlay.querySelectorAll('[data-vip-tab]').forEach(btn => {
                btn.addEventListener('click', () => {
                    activeTab = btn.dataset.vipTab;
                    statusMsg = '';
                    render();
                });
            });
            overlay.querySelector('#vkvip-switch-cloud-btn')?.addEventListener('click', () => {
                activeTab = 'cloud';
                statusMsg = '';
                render();
            });
            overlay.querySelector('#vkvip-relock-btn')?.addEventListener('click', async () => {
                const res = await _callVipApi('vip/lock', {});
                _updateVipBadgeUI(res);
                activeTab = 'cloud';
                statusMsg = '🔒 已重新锁定软件，请重新输入内部密码或 Cloudflare 中控链接解锁。';
                statusTone = '#fde68a';
                _renderGateModal(res, { allowClose: false, defaultTab: 'cloud' });
            });
            overlay.querySelector('#vkvip-hub-url')?.addEventListener('input', (e) => { hubUrlDraft = e.target.value; });
            overlay.querySelector('#vkvip-hub-token')?.addEventListener('input', (e) => { hubTokenDraft = e.target.value; });
            overlay.querySelector('#vkvip-code-input')?.addEventListener('input', (e) => { codeDraft = e.target.value; });
            overlay.querySelector('#vkvip-toggle-eye')?.addEventListener('click', () => {
                showPwd = !showPwd;
                render();
            });

            const submitCloud = async () => {
                const url = String(hubUrlDraft || '').trim();
                if (!url) {
                    statusMsg = '⚠️ 请先粘贴官方 Cloudflare 中控网址';
                    statusTone = '#fbbf24';
                    render();
                    return;
                }
                busy = true;
                statusMsg = '☁️ 正在连接 Cloudflare 验证 VIP 权限并同步云端网盘配置...';
                statusTone = '#7dd3fc';
                render();
                const res = await _callVipApi('vip/unlock-cloud', { url, accessToken: hubTokenDraft });
                busy = false;
                if (res?.ok && res?.unlocked) {
                    _updateVipBadgeUI(res);
                    statusMsg = res.message || '👑 VIP 解锁成功！';
                    statusTone = '#4ade80';
                    render();
                    if (typeof window.showToast === 'function') window.showToast('👑 已通过 Cloudflare 官方配置自动解锁 VIP！', 'success', 4200);
                    setTimeout(() => {
                        _removeGateOverlay();
                        try { window._reelsState?.hookPanel?.refresh?.(); } catch (_) {}
                    }, 550);
                } else {
                    statusMsg = `❌ ${res?.reason || 'Cloudflare VIP 验证未通过'}`;
                    statusTone = '#fca5a5';
                    render();
                }
            };

            const submitCode = async () => {
                if (!codeDraft || !codeDraft.replace(/^[\r\n]+|[\r\n]+$/g, '')) {
                    statusMsg = '⚠️ 请输入官方内部密码';
                    statusTone = '#fbbf24';
                    render();
                    return;
                }
                busy = true;
                statusMsg = '🔐 正在校验内部密码...';
                statusTone = '#7dd3fc';
                render();
                const res = await _callVipApi('vip/unlock-code', { code: codeDraft });
                busy = false;
                if (res?.ok && res?.unlocked) {
                    codeDraft = '';
                    _updateVipBadgeUI(res);
                    statusMsg = res.message || '✅ 解锁成功！';
                    statusTone = '#4ade80';
                    render();
                    if (typeof window.showToast === 'function') window.showToast('🔓 官方内部密码校验通过，已解锁 VideoKit！', 'success', 3800);
                    setTimeout(() => _removeGateOverlay(), 450);
                } else {
                    statusMsg = `❌ ${res?.reason || '内部密码不正确'}`;
                    statusTone = '#fca5a5';
                    render();
                }
            };

            overlay.querySelector('#vkvip-cloud-submit')?.addEventListener('click', submitCloud);
            overlay.querySelector('#vkvip-code-submit')?.addEventListener('click', submitCode);
            overlay.querySelector('#vkvip-hub-url')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') submitCloud(); });
            overlay.querySelector('#vkvip-hub-token')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') submitCloud(); });
            overlay.querySelector('#vkvip-code-input')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') submitCode(); });
        };

        document.body.appendChild(overlay);
        if (!allowClose) document.body.classList.add('vk-vip-locked');
        render();
    }

    async function openVipGateModal(options = {}) {
        const st = await _callVipApi('vip/status', {});
        _updateVipBadgeUI(st);
        _renderGateModal(st, {
            allowClose: Boolean(st?.unlocked),
            defaultTab: st?.unlocked ? 'status' : (options.defaultTab || 'cloud'),
            ...options,
        });
    }

    async function initVipGateOnBoot() {
        // Only enforce when running with a live Electron/Web backend API
        if (!(window.electronAPI && typeof window.electronAPI.apiCall === 'function')) return;
        try {
            let st = await _callVipApi('vip/status', {});
            if (!st?.unlocked && st?.hasSavedCloudHub) {
                st = await _callVipApi('vip/auto-check', {});
            }
            _updateVipBadgeUI(st);
            if (!st?.unlocked) {
                _renderGateModal(st, { allowClose: false, defaultTab: 'cloud' });
            }
        } catch (err) {
            console.warn('[VipGate] 启动检测授权状态异常:', err);
        }
    }

    window.VideoKitVipGate = {
        init: initVipGateOnBoot,
        open: openVipGateModal,
        getStatus: () => _cachedStatus,
    };
    window.openVideoKitVipGate = openVipGateModal;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            setTimeout(() => initVipGateOnBoot(), 120);
        });
    } else {
        setTimeout(() => initVipGateOnBoot(), 120);
    }
})();
