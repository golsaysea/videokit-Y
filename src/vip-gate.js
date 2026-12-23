/**
 * VideoKit Official VIP Copyright Signature & Password Gate (`src/vip-gate.js`)
 *
 * UX & Copyright Policy:
 *  - NEVER blocks or pops up on application startup.
 *  - On initial launch, the "👑 VIP 署名选项" checkbox is UNCHECKED by default,
 *    so local desktop exports enforce the mandatory `videokit-Y` copyright signature.
 *  - Clicking to check the VIP signature option prompts for the official internal
 *    password (or optional Cloudflare official Hub verification). Only after valid
 *    password verification can the user enable VIP local copyright mode to customize
 *    or remove the local `videokit-Y` signature.
 *  - Cloud & AI deployments (CLI / MCP / ChatGPT / Python Workers) ALWAYS enforce
 *    `videokit-Y` regardless of local VIP checkbox state.
 */
(function () {
    'use strict';

    const VIP_SIG_PREF_KEY = 'vk_vip_signature_mode_enabled_v1';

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

    let _cachedStatus = { unlocked: false, mode: 'locked', label: '' };
    let _vipSignatureEnabled = false;

    function _readSavedVipSigPref() {
        try {
            return localStorage.getItem(VIP_SIG_PREF_KEY) === '1';
        } catch (_) {
            return false;
        }
    }

    function _writeSavedVipSigPref(on) {
        _vipSignatureEnabled = Boolean(on);
        try {
            localStorage.setItem(VIP_SIG_PREF_KEY, _vipSignatureEnabled ? '1' : '0');
        } catch (_) {}
    }

    function isLocalVipSignatureUnlocked() {
        return Boolean(_cachedStatus?.unlocked === true && _vipSignatureEnabled === true);
    }

    function _syncVipWatermarkControlsUI() {
        const cb = document.getElementById('reels-vip-signature-toggle');
        const badge = document.getElementById('reels-vip-signature-badge');
        const hint = document.getElementById('reels-vip-signature-hint');
        const topBtn = document.getElementById('reels-vip-status-btn');
        const unlocked = Boolean(_cachedStatus?.unlocked);
        const active = isLocalVipSignatureUnlocked();

        if (cb) cb.checked = active;
        if (badge) {
            if (active) {
                badge.textContent = '👑 VIP 本地版权已开启';
                badge.style.background = 'rgba(16,185,129,0.20)';
                badge.style.borderColor = 'rgba(52,211,153,0.55)';
                badge.style.color = '#6ee7b7';
            } else if (unlocked) {
                badge.textContent = '🔓 已验密 · 当前强制署名';
                badge.style.background = 'rgba(56,189,248,0.16)';
                badge.style.borderColor = 'rgba(56,189,248,0.45)';
                badge.style.color = '#7dd3fc';
            } else {
                badge.textContent = '🔒 需密码解锁';
                badge.style.background = 'rgba(245,158,11,0.16)';
                badge.style.borderColor = 'rgba(251,191,36,0.45)';
                badge.style.color = '#fde68a';
            }
        }
        if (hint) {
            hint.innerHTML = active
                ? '✅ 已开启 <b>VIP 本地版权署名模式</b>：您可自由修改、自定义或关闭本地 <code>videokit-Y</code> 署名（云端部署与 AI 调用仍始终强制署名 <code>videokit-Y</code>）。'
                : '🔒 未勾选 VIP 时，本地导出与云端 AI 部署均<b>强制附带右下角 <code>videokit-Y</code> 版权署名</b>；勾选上方 VIP 选项并输入官方密码后，可自定义本地版权署名。';
        }
        if (topBtn) {
            if (unlocked) {
                topBtn.textContent = active ? '👑 VIP 版权模式已开启' : '👑 VIP 已验密（可随时切换）';
                topBtn.title = '查看 VIP 版权授权状态、管理 Cloudflare 中控或重新锁定';
            } else {
                topBtn.textContent = '👑 VIP 署名权限（输入密码）';
                topBtn.title = '输入官方内部密码解锁 VIP 本地版权署名选项';
            }
        }
    }

    function _notifyWatermarkUIAndPreview() {
        _syncVipWatermarkControlsUI();
        try {
            if (typeof window._reelsRefreshWatermarkUI === 'function') {
                window._reelsRefreshWatermarkUI();
            }
            if (typeof window.reelsUpdatePreview === 'function') {
                window.reelsUpdatePreview();
            }
            if (window.ReelsPreviewV2?.isOpen?.() && typeof window._requestReelsPreviewV2Render === 'function') {
                window._requestReelsPreviewV2Render();
            }
        } catch (_) {}
    }

    function _removeGateOverlay() {
        document.getElementById('vk-vip-gate-overlay')?.remove();
    }

    function _renderGateModal(initialStatus, options = {}) {
        document.getElementById('vk-vip-gate-overlay')?.remove();

        const onVerified = typeof options.onVerified === 'function' ? options.onVerified : null;
        const onCancel = typeof options.onCancel === 'function' ? options.onCancel : null;
        const closeModal = (verified) => {
            _removeGateOverlay();
            if (!verified && onCancel) onCancel();
        };

        const overlay = document.createElement('div');
        overlay.id = 'vk-vip-gate-overlay';
        overlay.style.cssText = [
            'position:fixed', 'inset:0', 'z-index:100500',
            'display:flex', 'align-items:center', 'justify-content:center', 'padding:20px',
            'background:radial-gradient(circle at 20% 20%, rgba(14,165,233,0.20), transparent 48%), radial-gradient(circle at 80% 80%, rgba(99,102,241,0.22), transparent 52%), rgba(4,9,20,0.78)',
            'backdrop-filter:blur(16px) saturate(160%)',
            '-webkit-backdrop-filter:blur(16px) saturate(160%)',
            'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif',
        ].join(';');

        // Default directly to Password Input tab whenever user clicks the VIP checkbox!
        let activeTab = options.defaultTab || (initialStatus?.unlocked && !options.forcePasswordTab ? 'status' : 'code');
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
                'width:min(510px,95vw)',
                'border-radius:18px',
                'overflow:hidden',
                'background:linear-gradient(155deg, rgba(18,28,48,0.90), rgba(10,16,30,0.94))',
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
                            <div style="font-size:14px;font-weight:800;color:#6ee7b7;margin-bottom:6px;">${_esc(_cachedStatus.label || '👑 官方内部 VIP 已验证')}</div>
                            <div style="font-size:12px;color:#cbd5e1;line-height:1.6;">
                                • 授权指纹：<code>${_esc(_cachedStatus.fingerprint || 'verified')}</code>（加盐哈希校验 · 本地零明文）<br>
                                • 本地 VIP 署名选项：<b>${isLocalVipSignatureUnlocked() ? '✅ 已勾选开启（可自定义本地版权署名）' : '🔒 未勾选（当前强制附带 videokit-Y）'}</b><br>
                                ${(_cachedStatus.hubUrl) ? `• 官方中控：<code>${_esc(_cachedStatus.hubUrl)}</code><br>` : ''}
                                • 云端与 AI 调用：<b>始终强制署名 <code>videokit-Y</code></b>
                            </div>
                        </div>
                        <div style="display:flex;gap:8px;flex-wrap:wrap;">
                            <button type="button" id="vkvip-switch-cloud-btn" style="flex:1;padding:9px 12px;border-radius:10px;border:1px solid rgba(56,189,248,0.5);background:rgba(14,165,233,0.2);color:#e0f2fe;font-size:12.5px;font-weight:700;cursor:pointer;">☁️ 绑定/同步 Cloudflare 中控</button>
                            <button type="button" id="vkvip-relock-btn" style="padding:9px 14px;border-radius:10px;border:1px solid rgba(248,113,113,0.45);background:rgba(239,68,68,0.15);color:#fecaca;font-size:12.5px;font-weight:700;cursor:pointer;">🔒 退出 VIP 授权</button>
                        </div>
                    </div>
                `
                : activeTab === 'code'
                    ? `
                        <div style="display:flex;flex-direction:column;gap:10px;">
                            <div style="font-size:12px;color:#cbd5e1;line-height:1.55;padding:9px 11px;border-radius:10px;background:rgba(245,158,11,0.10);border:1px solid rgba(251,191,36,0.32);">
                                🔑 开启 <b>VIP 本地版权署名选项</b> 需要验证官方内部密码。验证通过后，您可以在本地导出时自由配置专属版权署名；未开启 VIP 时默认强制附带 <code>videokit-Y</code> 版权署名。
                            </div>
                            <div>
                                <label style="display:block;font-size:11.5px;color:#94a3b8;margin-bottom:4px;font-weight:600;">请输入 VIP 官方密码</label>
                                <div style="display:flex;gap:6px;">
                                    <input id="vkvip-code-input" type="${showPwd ? 'text' : 'password'}" value="${_esc(codeDraft)}" placeholder="请粘贴完整官方内部密码（区分大小写与符号）" autocomplete="off" spellcheck="false" style="flex:1;padding:10px 12px;border-radius:10px;border:1px solid rgba(148,163,184,0.35);background:rgba(2,6,23,0.72);color:#f8fafc;font-family:monospace;font-size:12.5px;outline:none;">
                                    <button type="button" id="vkvip-toggle-eye" title="显示/隐藏密码" style="padding:0 12px;border-radius:10px;border:1px solid rgba(148,163,184,0.35);background:rgba(255,255,255,0.06);color:#e2e8f0;cursor:pointer;font-size:14px;">${showPwd ? '🙈' : '👁️'}</button>
                                </div>
                            </div>
                            <button type="button" id="vkvip-code-submit" ${busy ? 'disabled' : ''} style="margin-top:4px;width:100%;padding:11px 14px;border-radius:11px;border:1px solid rgba(110,231,183,0.65);background:linear-gradient(135deg,#059669,#0284c7);color:#fff;font-size:13.5px;font-weight:800;cursor:pointer;box-shadow:0 8px 24px rgba(16,185,129,0.28);">
                                ${busy ? '⏳ 正在校验官方密码...' : '🔓 验证密码并开启 VIP 署名选项'}
                            </button>
                        </div>
                    `
                    : `
                        <div style="display:flex;flex-direction:column;gap:10px;">
                            <div style="font-size:12px;color:#bae6fd;line-height:1.55;padding:9px 11px;border-radius:10px;background:rgba(14,165,233,0.12);border:1px solid rgba(56,189,248,0.28);">
                                ☁️ <b>团队 VIP 快捷验证</b>：粘贴已配置官方内部密码的 <b>Cloudflare 中控链接</b>，系统将自动验证 VIP 权限并同步云端 API Key、每日工程与 Google 网盘「钩子视频」库！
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
                                ${busy ? '⏳ 正在连接 Cloudflare 验证 VIP...' : '👑 验证 Cloudflare 链接并开启 VIP'}
                            </button>
                        </div>
                    `;

            overlay.innerHTML = `
                <div style="${cardGlass}">
                    <div style="padding:16px 20px 14px;background:linear-gradient(135deg, rgba(245,158,11,0.16), rgba(14,165,233,0.16));border-bottom:1px solid rgba(255,255,255,0.1);display:flex;align-items:center;justify-content:space-between;gap:12px;">
                        <div style="display:flex;align-items:center;gap:11px;">
                            <div style="width:38px;height:38px;border-radius:11px;display:flex;align-items:center;justify-content:center;font-size:20px;background:linear-gradient(135deg,rgba(251,191,36,0.28),rgba(56,189,248,0.28));border:1px solid rgba(255,255,255,0.22);box-shadow:inset 0 1px 0 rgba(255,255,255,0.28);">👑</div>
                            <div>
                                <div style="font-size:15.5px;font-weight:800;letter-spacing:0.2px;color:#f8fafc;">VIP 官方权限验证（版权署名 &amp; 151条云端钩子）</div>
                                <div style="font-size:11.5px;color:#94a3b8;margin-top:2px;">验证官方内部密码或 Cloudflare 中控 · 一键解锁 VIP 本地署名与全部官方加密钩子</div>
                            </div>
                        </div>
                        <button type="button" id="vkvip-close-btn" title="取消并返回" style="width:30px;height:30px;border-radius:9px;border:1px solid rgba(255,255,255,0.18);background:rgba(255,255,255,0.08);color:#cbd5e1;cursor:pointer;font-size:15px;">✕</button>
                    </div>
                    <div style="padding:16px 20px 20px;display:flex;flex-direction:column;gap:12px;">
                        <div style="display:flex;gap:8px;">
                            ${isUnlocked ? `<button type="button" data-vip-tab="status" style="${tabBtnStyle(activeTab === 'status')}">👑 VIP 状态</button>` : ''}
                            <button type="button" data-vip-tab="code" style="${tabBtnStyle(activeTab === 'code')}">🔑 输入密码验证</button>
                            <button type="button" data-vip-tab="cloud" style="${tabBtnStyle(activeTab === 'cloud')}">☁️ Cloudflare VIP</button>
                        </div>
                        ${bodyHtml}
                        ${statusMsg ? `<div id="vkvip-status-msg" style="padding:9px 12px;border-radius:9px;font-size:12px;line-height:1.5;color:${statusTone};background:rgba(2,6,23,0.68);border:1px solid rgba(255,255,255,0.12);">${_esc(statusMsg)}</div>` : ''}
                    </div>
                </div>
            `;

            overlay.querySelector('#vkvip-close-btn')?.addEventListener('click', () => closeModal(false));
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
                _cachedStatus = res || { unlocked: false, mode: 'locked' };
                _writeSavedVipSigPref(false);
                _notifyWatermarkUIAndPreview();
                try { window._reelsState?.hookPanel?.syncVaultFromBackend?.({ forceRefresh: true }); } catch (_) {}
                if (typeof window.showToast === 'function') window.showToast('🔒 已退出 VIP 授权，本地导出已恢复强制署名 videokit-Y，云端钩子已重新锁定', 'info', 3600);
                closeModal(false);
            });
            overlay.querySelector('#vkvip-hub-url')?.addEventListener('input', (e) => { hubUrlDraft = e.target.value; });
            overlay.querySelector('#vkvip-hub-token')?.addEventListener('input', (e) => { hubTokenDraft = e.target.value; });
            overlay.querySelector('#vkvip-code-input')?.addEventListener('input', (e) => { codeDraft = e.target.value; });
            overlay.querySelector('#vkvip-toggle-eye')?.addEventListener('click', () => {
                showPwd = !showPwd;
                render();
            });

            const finishSuccess = (res, toastText) => {
                _cachedStatus = res;
                if (options.enableSignatureOnUnlock !== false) {
                    _writeSavedVipSigPref(true);
                }
                _notifyWatermarkUIAndPreview();
                statusMsg = res.message || toastText;
                statusTone = '#4ade80';
                render();
                if (typeof window.showToast === 'function') window.showToast(toastText, 'success', 4000);
                setTimeout(() => {
                    closeModal(true);
                    if (onVerified) onVerified(res);
                    try { window._reelsState?.hookPanel?.syncVaultFromBackend?.({ forceRefresh: true }); } catch (_) {}
                    try { window._reelsState?.hookPanel?.refresh?.(); } catch (_) {}
                }, 420);
            };

            const submitCode = async () => {
                if (!codeDraft || !codeDraft.replace(/^[\r\n]+|[\r\n]+$/g, '')) {
                    statusMsg = '⚠️ 请输入官方内部密码';
                    statusTone = '#fbbf24';
                    render();
                    return;
                }
                busy = true;
                statusMsg = '🔐 正在校验官方内部密码...';
                statusTone = '#7dd3fc';
                render();
                const res = await _callVipApi('vip/unlock-code', { code: codeDraft });
                busy = false;
                if (res?.ok && res?.unlocked) {
                    codeDraft = '';
                    finishSuccess(res, '👑 密码验证通过，已开启 VIP 本地版权署名模式！');
                } else {
                    statusMsg = `❌ ${res?.reason || '内部密码不正确'}`;
                    statusTone = '#fca5a5';
                    render();
                }
            };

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
                    finishSuccess(res, '👑 已通过 Cloudflare 官方配置验证并开启 VIP！');
                } else {
                    statusMsg = `❌ ${res?.reason || 'Cloudflare VIP 验证未通过'}`;
                    statusTone = '#fca5a5';
                    render();
                }
            };

            overlay.querySelector('#vkvip-code-submit')?.addEventListener('click', submitCode);
            overlay.querySelector('#vkvip-cloud-submit')?.addEventListener('click', submitCloud);
            overlay.querySelector('#vkvip-code-input')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') submitCode(); });
            overlay.querySelector('#vkvip-hub-url')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') submitCloud(); });
            overlay.querySelector('#vkvip-hub-token')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') submitCloud(); });
            if (activeTab === 'code') {
                setTimeout(() => overlay.querySelector('#vkvip-code-input')?.focus(), 40);
            }
        };

        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) closeModal(false);
        });
        document.body.appendChild(overlay);
        render();
    }

    async function openVipGateModal(options = {}) {
        const st = await _callVipApi('vip/status', {});
        if (st && typeof st.unlocked === 'boolean') _cachedStatus = st;
        _syncVipWatermarkControlsUI();
        _renderGateModal(_cachedStatus, {
            defaultTab: _cachedStatus?.unlocked && !options.forcePasswordTab ? 'status' : (options.defaultTab || 'code'),
            ...options,
        });
    }

    /**
     * Triggered when user clicks the "👑 VIP 本地版权署名选项" checkbox in the Watermark panel.
     * - Checking requires password verification if not yet authenticated (reverts checkbox until verified).
     * - Unchecking immediately restores mandatory local `videokit-Y` copyright signature.
     */
    async function requestVipSignatureToggle(wantChecked, checkboxEl = null) {
        if (!wantChecked) {
            _writeSavedVipSigPref(false);
            _notifyWatermarkUIAndPreview();
            if (typeof window.showToast === 'function') {
                window.showToast('🔒 已关闭 VIP 本地署名自由模式，本地导出恢复强制署名 videokit-Y', 'info', 3000);
            }
            return false;
        }

        // Refresh real verification status from backend
        let st = await _callVipApi('vip/status', {});
        if (!st?.unlocked && st?.hasSavedCloudHub) {
            st = await _callVipApi('vip/auto-check', {});
        }
        if (st && typeof st.unlocked === 'boolean') _cachedStatus = st;

        if (_cachedStatus?.unlocked) {
            _writeSavedVipSigPref(true);
            _notifyWatermarkUIAndPreview();
            if (typeof window.showToast === 'function') {
                window.showToast('👑 已开启 VIP 本地版权署名模式，可自由自定义本地水印', 'success', 3000);
            }
            return true;
        }

        // Not verified yet: immediately revert checkbox to unchecked and ask for password!
        if (checkboxEl) checkboxEl.checked = false;
        _writeSavedVipSigPref(false);
        _syncVipWatermarkControlsUI();

        _renderGateModal(_cachedStatus, {
            defaultTab: 'code',
            forcePasswordTab: true,
            enableSignatureOnUnlock: true,
            onCancel: () => {
                if (checkboxEl) checkboxEl.checked = false;
                _syncVipWatermarkControlsUI();
            },
        });
        return false;
    }

    async function initVipGateOnBoot() {
        // NEVER pop up any blocking prompt on startup!
        // Always launch with VIP signature option UNCHECKED so local mandatory `videokit-Y` copyright signature is active by default.
        _vipSignatureEnabled = false;
        if (!(window.electronAPI && typeof window.electronAPI.apiCall === 'function')) {
            _syncVipWatermarkControlsUI();
            return;
        }
        try {
            const st = await _callVipApi('vip/status', {});
            if (st && typeof st.unlocked === 'boolean') {
                _cachedStatus = st;
            }
            _notifyWatermarkUIAndPreview();
        } catch (err) {
            console.warn('[VipGate] 读取授权状态异常:', err);
        }
    }

    window.VideoKitVipGate = {
        init: initVipGateOnBoot,
        open: openVipGateModal,
        requestVipSignatureToggle,
        isLocalVipSignatureUnlocked,
        syncUI: _syncVipWatermarkControlsUI,
        getStatus: () => ({ ..._cachedStatus, vipSignatureEnabled: _vipSignatureEnabled }),
    };
    window.openVideoKitVipGate = openVipGateModal;
    window.reelsOnVipSignatureCheckboxChange = function (el) {
        return requestVipSignatureToggle(Boolean(el?.checked), el);
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            setTimeout(() => initVipGateOnBoot(), 120);
        });
    } else {
        setTimeout(() => initVipGateOnBoot(), 120);
    }
})();
