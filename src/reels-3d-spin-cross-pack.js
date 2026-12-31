/**
 * reels-3d-spin-cross-pack.js — True-3D Perspective-Projected Volumetric Metallic Spinning Relics Pack
 *
 * Inspired by viral 3D floating golden cross Reels (e.g., FB Reel 1172624402132198):
 * Renders mathematically projected, beveled 3D solid meshes with Z-sorted side walls,
 * chamfered metallic highlights, Blinn-Phong specular sweeps, and celestial golden halos
 * spinning smoothly 360 deg around the Y-axis in both live preview and FFmpeg export.
 */
(() => {
    const SPIN3D_CROSS_STICKER_SPECS = [
        {
            id: 'spin3d_gold_cross',
            emoji: '✝️',
            label: '3D旋转鎏金十字架 (FB爆款同款)',
            category: '3D旋转金十字架',
            subGroup: '3D旋转圣物 · FB爆款同款',
            accent: '#FACC15',
            animKind: 'spin3d_gold_cross',
            alsoInFaith: true,
            alsoInXmas: true,
            alsoInNye2027: true,
            keywords: '3d 旋转 十字架 金色 鎏金 爆款 cross gold spin faith jesus storm',
        },
        {
            id: 'spin3d_gold_cross_rays',
            emoji: '✨',
            label: '3D旋转圣光金十字架 (辐射圣光)',
            category: '3D旋转金十字架',
            subGroup: '3D旋转圣物 · FB爆款同款',
            accent: '#FDE047',
            animKind: 'spin3d_gold_cross_rays',
            alsoInFaith: true,
            alsoInXmas: true,
            alsoInNye2027: true,
            keywords: '3d 旋转 圣光 十字架 射线 金光 cross rays halo glory',
        },
        {
            id: 'spin3d_diamond_platinum_cross',
            emoji: '💎',
            label: '3D旋转钻光白金十字架',
            category: '3D旋转金十字架',
            subGroup: '3D旋转圣物 · FB爆款同款',
            accent: '#E2E8F0',
            animKind: 'spin3d_diamond_platinum_cross',
            alsoInFaith: true,
            alsoInXmas: true,
            alsoInNye2027: true,
            keywords: '3d 旋转 白金 银色 钻石 十字架 cross platinum silver diamond',
        },
        {
            id: 'spin3d_ruby_rose_gold_cross',
            emoji: '🌹',
            label: '3D旋转玫瑰金红宝十字架',
            category: '3D旋转金十字架',
            subGroup: '3D旋转圣物 · FB爆款同款',
            accent: '#FB7185',
            animKind: 'spin3d_ruby_rose_gold_cross',
            alsoInFaith: true,
            alsoInXmas: true,
            alsoInNye2027: false,
            keywords: '3d 旋转 玫瑰金 红宝石 十字架 cross rose gold ruby',
        },
        {
            id: 'spin3d_royal_crown_gold',
            emoji: '👑',
            label: '3D旋转鎏金圣冠 (荣耀皇冠)',
            category: '3D旋转金十字架',
            subGroup: '3D旋转圣物 · FB爆款同款',
            accent: '#F59E0B',
            animKind: 'spin3d_royal_crown_gold',
            alsoInFaith: true,
            alsoInXmas: true,
            alsoInNye2027: true,
            keywords: '3d 旋转 皇冠 圣冠 鎏金 荣耀 crown gold spin royal',
        },
        {
            id: 'spin3d_sacred_heart_gold',
            emoji: '💛',
            label: '3D旋转鎏金圣心 (3D立体金心)',
            category: '3D旋转金十字架',
            subGroup: '3D旋转圣物 · FB爆款同款',
            accent: '#FBBF24',
            animKind: 'spin3d_sacred_heart_gold',
            alsoInFaith: true,
            alsoInXmas: true,
            alsoInNye2027: true,
            keywords: '3d 旋转 圣心 金心 爱心 heart gold spin love blessing',
        },
    ];

    const METALS = {
        gold: {
            deep: [98, 56, 6],
            mid: [218, 152, 22],
            bright: [255, 218, 86],
            spec: [255, 252, 228],
            edgeStroke: 'rgba(255, 245, 190, 0.72)',
            auraInner: 'rgba(255, 214, 72, 0.42)',
            auraMid: 'rgba(245, 168, 22, 0.16)',
            auraOuter: 'rgba(245, 158, 11, 0)',
            sparkle: '#FFFBEB',
        },
        platinum: {
            deep: [48, 60, 78],
            mid: [152, 168, 192],
            bright: [232, 242, 255],
            spec: [255, 255, 255],
            edgeStroke: 'rgba(255, 255, 255, 0.85)',
            auraInner: 'rgba(205, 232, 255, 0.42)',
            auraMid: 'rgba(148, 197, 255, 0.16)',
            auraOuter: 'rgba(148, 197, 255, 0)',
            sparkle: '#FFFFFF',
        },
        roseGold: {
            deep: [92, 34, 34],
            mid: [212, 128, 116],
            bright: [255, 206, 192],
            spec: [255, 246, 240],
            edgeStroke: 'rgba(255, 228, 218, 0.75)',
            auraInner: 'rgba(251, 164, 152, 0.38)',
            auraMid: 'rgba(244, 114, 132, 0.15)',
            auraOuter: 'rgba(244, 63, 94, 0)',
            sparkle: '#FFF1F2',
        },
    };

    const _clamp = (v, lo, hi) => (v < lo ? lo : (v > hi ? hi : v));
    const _lerp = (a, b, t) => a + (b - a) * t;
    const _norm3 = (x, y, z) => {
        const len = Math.hypot(x, y, z) || 1;
        return [x / len, y / len, z / len];
    };

    // Three-point studio metallic lighting vectors
    const LIGHT_KEY = _norm3(0.42, -0.54, 0.73);
    const LIGHT_FILL = _norm3(-0.60, -0.18, 0.78);
    const LIGHT_RIM = _norm3(0.50, 0.56, 0.66);
    const HALF_KEY = _norm3(LIGHT_KEY[0], LIGHT_KEY[1], LIGHT_KEY[2] + 1);
    const HALF_FILL = _norm3(LIGHT_FILL[0], LIGHT_FILL[1], LIGHT_FILL[2] + 1);

    function _sampleMetalRgb(metal, lum, spec) {
        const t = _clamp(lum, 0, 1);
        let r, g, b;
        if (t < 0.52) {
            const u = t / 0.52;
            r = _lerp(metal.deep[0], metal.mid[0], u);
            g = _lerp(metal.deep[1], metal.mid[1], u);
            b = _lerp(metal.deep[2], metal.mid[2], u);
        } else {
            const u = (t - 0.52) / 0.48;
            r = _lerp(metal.mid[0], metal.bright[0], u);
            g = _lerp(metal.mid[1], metal.bright[1], u);
            b = _lerp(metal.mid[2], metal.bright[2], u);
        }
        const sp = _clamp(spec, 0, 1);
        r = Math.round(_lerp(r, metal.spec[0], sp));
        g = Math.round(_lerp(g, metal.spec[1], sp));
        b = Math.round(_lerp(b, metal.spec[2], sp));
        return `rgb(${r},${g},${b})`;
    }

    function _shadeNormal(nx, ny, nz, metal) {
        const dKey = Math.max(0, nx * LIGHT_KEY[0] + ny * LIGHT_KEY[1] + nz * LIGHT_KEY[2]);
        const dFill = Math.max(0, nx * LIGHT_FILL[0] + ny * LIGHT_FILL[1] + nz * LIGHT_FILL[2]);
        const dRim = Math.max(0, nx * LIGHT_RIM[0] + ny * LIGHT_RIM[1] + nz * LIGHT_RIM[2]);
        const lum = _clamp(0.16 + dKey * 0.72 + dFill * 0.28 + dRim * 0.16, 0, 1);
        const h1 = Math.max(0, nx * HALF_KEY[0] + ny * HALF_KEY[1] + nz * HALF_KEY[2]);
        const h2 = Math.max(0, nx * HALF_FILL[0] + ny * HALF_FILL[1] + nz * HALF_FILL[2]);
        const spec = Math.min(1, Math.pow(h1, 18) * 0.92 + Math.pow(h2, 14) * 0.35);
        return { lum, spec };
    }

    function _makeRotator(yaw, pitch, camZ = 2.65) {
        const cy = Math.cos(yaw), sy = Math.sin(yaw);
        const cx = Math.cos(pitch), sx = Math.sin(pitch);
        const rotatePoint = (x, y, z) => {
            const x1 = x * cy + z * sy;
            const z1 = -x * sy + z * cy;
            const y2 = y * cx - z1 * sx;
            const z2 = y * sx + z1 * cx;
            return [x1, y2, z2];
        };
        const project = (x, y, z) => {
            const [rx, ry, rz] = rotatePoint(x, y, z);
            const persp = camZ / Math.max(0.45, camZ - rz);
            return { x: rx * persp, y: ry * persp, z: rz, rx, ry, rz };
        };
        const rotateNormal = (nx, ny, nz) => rotatePoint(nx, ny, nz);
        return { project, rotateNormal };
    }

    function _fillMetallicPoly(ctx, pts, normal, metal, bandPhase, isSideWall) {
        if (!pts || pts.length < 3) return;
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (let i = 0; i < pts.length; i++) {
            if (pts[i].x < minX) minX = pts[i].x;
            if (pts[i].y < minY) minY = pts[i].y;
            if (pts[i].x > maxX) maxX = pts[i].x;
            if (pts[i].y > maxY) maxY = pts[i].y;
        }
        const { lum, spec } = _shadeNormal(normal[0], normal[1], normal[2], metal);
        const diag = Math.hypot(maxX - minX, maxY - minY);
        let fillStyle;
        if (diag > 0.008 && typeof ctx.createLinearGradient === 'function') {
            // Anisotropic brushed-gold metallic sheen sweeping smoothly across each face as it rotates
            const gx0 = minX - (maxX - minX) * 0.12;
            const gy0 = minY;
            const gx1 = maxX + (maxX - minX) * 0.12;
            const gy1 = maxY;
            const grad = ctx.createLinearGradient(gx0, gy0, gx1, gy1);
            const sheen = _clamp(0.18 + 0.64 * (0.5 + 0.5 * Math.sin(bandPhase + normal[0] * 1.6)), 0.15, 0.85);
            const baseL = isSideWall ? lum * 0.94 : lum;
            grad.addColorStop(0, _sampleMetalRgb(metal, baseL * 0.78, spec * 0.4));
            grad.addColorStop(_clamp(sheen - 0.14, 0.04, 0.92), _sampleMetalRgb(metal, baseL * 0.96, spec * 0.65));
            grad.addColorStop(sheen, _sampleMetalRgb(metal, Math.min(1, baseL + 0.24), Math.min(1, spec + 0.42)));
            grad.addColorStop(_clamp(sheen + 0.14, 0.08, 0.96), _sampleMetalRgb(metal, baseL * 0.90, spec * 0.45));
            grad.addColorStop(1, _sampleMetalRgb(metal, baseL * 0.68, spec * 0.22));
            fillStyle = grad;
        } else {
            fillStyle = _sampleMetalRgb(metal, lum, spec);
        }

        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.closePath();
        ctx.fillStyle = fillStyle;
        ctx.fill();
        // Micro-seam fill to prevent subpixel gaps between adjacent extruded facets
        ctx.strokeStyle = _sampleMetalRgb(metal, Math.min(1, lum + 0.08), spec * 0.55);
        ctx.lineWidth = 0.0028;
        ctx.stroke();
    }

    function _drawStarGlint(ctx, x, y, r, color, alpha, rotRad = 0) {
        if (alpha <= 0.01 || r <= 0.002) return;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rotRad);
        ctx.globalAlpha = _clamp(alpha, 0, 1);
        ctx.fillStyle = color;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
            const ang = (i * Math.PI) / 4;
            const rad = (i % 2 === 0) ? r : r * 0.18;
            const px = Math.cos(ang) * rad;
            const py = Math.sin(ang) * rad;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    function _drawAura(ctx, metal, pulse, withRays, t) {
        ctx.save();
        if (typeof ctx.createRadialGradient === 'function') {
            const r = 0.48 + 0.025 * pulse;
            const g = ctx.createRadialGradient(0, -0.04, 0.03, 0, -0.04, r);
            g.addColorStop(0, metal.auraInner);
            g.addColorStop(0.45, metal.auraMid);
            g.addColorStop(1, metal.auraOuter);
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(0, -0.04, r, 0, Math.PI * 2);
            ctx.fill();
        }
        if (withRays) {
            ctx.save();
            ctx.translate(0, -0.11);
            ctx.rotate(t * 0.22);
            const rayCount = 12;
            for (let i = 0; i < rayCount; i++) {
                const a = (i / rayCount) * Math.PI * 2;
                const spread = (i % 2 === 0) ? 0.075 : 0.045;
                const len = (i % 2 === 0) ? 0.47 : 0.36;
                if (typeof ctx.createLinearGradient === 'function') {
                    const rg = ctx.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
                    rg.addColorStop(0, 'rgba(255, 240, 165, 0.34)');
                    rg.addColorStop(0.55, 'rgba(255, 206, 72, 0.12)');
                    rg.addColorStop(1, 'rgba(255, 190, 40, 0)');
                    ctx.fillStyle = rg;
                } else {
                    ctx.fillStyle = 'rgba(255, 232, 130, 0.16)';
                }
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(Math.cos(a - spread) * len, Math.sin(a - spread) * len);
                ctx.lineTo(Math.cos(a + spread) * len, Math.sin(a + spread) * len);
                ctx.closePath();
                ctx.fill();
            }
            ctx.restore();
        }
        ctx.restore();
    }

    // Build exact 12-vertex CW Latin cross outer & beveled-inner silhouettes
    function _buildCrossSilhouettes(hw, yTop, yBarTop, yBarBot, yBot, xArm, bevel) {
        const outer = [
            [-hw, yTop],
            [hw, yTop],
            [hw, yBarTop],
            [xArm, yBarTop],
            [xArm, yBarBot],
            [hw, yBarBot],
            [hw, yBot],
            [-hw, yBot],
            [-hw, yBarBot],
            [-xArm, yBarBot],
            [-xArm, yBarTop],
            [-hw, yBarTop],
        ];
        const b = bevel;
        const inner = [
            [-hw + b, yTop + b],
            [hw - b, yTop + b],
            [hw - b, yBarTop + b],
            [xArm - b, yBarTop + b],
            [xArm - b, yBarBot - b],
            [hw - b, yBarBot - b],
            [hw - b, yBot - b],
            [-hw + b, yBot - b],
            [-hw + b, yBarBot - b],
            [-xArm + b, yBarBot - b],
            [-xArm + b, yBarTop + b],
            [-hw + b, yBarTop + b],
        ];
        return { outer, inner };
    }

    function _renderExtrudedBeveledPoly(ctx, outer2D, inner2D, halfDepth, bevelDepth, yaw, pitch, metal, t, extraDrawFront) {
        const { project, rotateNormal } = _makeRotator(yaw, pitch, 2.7);
        const n = outer2D.length;
        const frontOuter = outer2D.map(([x, y]) => project(x, y, halfDepth));
        const backOuter = outer2D.map(([x, y]) => project(x, y, -halfDepth));
        const frontInner = inner2D.map(([x, y]) => project(x, y, halfDepth + bevelDepth));
        const backInner = inner2D.map(([x, y]) => project(x, y, -(halfDepth + bevelDepth)));

        const frontN = rotateNormal(0, 0, 1);
        const backN = rotateNormal(0, 0, -1);
        const bandPhase = t * 2.1 + yaw * 1.4;

        // 1. Collect & back-face-cull all perimeter side extrusion walls, sort back-to-front by avgZ
        const sideFaces = [];
        for (let i = 0; i < n; i++) {
            const j = (i + 1) % n;
            const dx = outer2D[j][0] - outer2D[i][0];
            const dy = outer2D[j][1] - outer2D[i][1];
            const [enx, eny] = _norm3(dy, -dx, 0);
            const rNorm = rotateNormal(enx, eny, 0);
            if (rNorm[2] <= -0.02) continue;
            const quad = [frontOuter[i], frontOuter[j], backOuter[j], backOuter[i]];
            const avgZ = (quad[0].z + quad[1].z + quad[2].z + quad[3].z) * 0.25;
            sideFaces.push({ quad, rNorm, avgZ });
        }
        sideFaces.sort((a, b) => a.avgZ - b.avgZ);

        // Draw back-facing chamfers & side walls behind the front-facing cap
        for (const f of sideFaces) {
            _fillMetallicPoly(ctx, f.quad, f.rNorm, metal, bandPhase, true);
        }

        // 2. Draw visible front or back beveled cap + raised metallic crown face
        const drawCap = (capOuter, capInner, capNorm, signZ) => {
            if (capNorm[2] <= 0.008) return;
            // Beveled chamfer strips around the perimeter
            for (let i = 0; i < n; i++) {
                const j = (i + 1) % n;
                const dx = outer2D[j][0] - outer2D[i][0];
                const dy = outer2D[j][1] - outer2D[i][1];
                const [enx, eny] = _norm3(dy, -dx, 0);
                // 45-deg outward beveled chamfer normal
                const [bnx, bny, bnz] = _norm3(enx * 0.65, eny * 0.65, signZ * 0.76);
                const rBevel = rotateNormal(bnx, bny, bnz);
                const quad = [capOuter[i], capOuter[j], capInner[j], capInner[i]];
                _fillMetallicPoly(ctx, quad, rBevel, metal, bandPhase + 0.45, false);
            }
            // Raised flat gleaming metallic crown face
            _fillMetallicPoly(ctx, capInner, capNorm, metal, bandPhase, false);

            // Crisp metallic rim specular outline on the raised bevel ridge
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(capInner[0].x, capInner[0].y);
            for (let i = 1; i < n; i++) ctx.lineTo(capInner[i].x, capInner[i].y);
            ctx.closePath();
            ctx.strokeStyle = metal.edgeStroke;
            ctx.lineWidth = 0.0042;
            ctx.stroke();
            ctx.restore();

            if (typeof extraDrawFront === 'function') {
                extraDrawFront(ctx, project, capNorm, signZ);
            }
        };

        if (frontN[2] >= backN[2]) {
            drawCap(frontOuter, frontInner, frontN, 1);
        } else {
            drawCap(backOuter, backInner, backN, -1);
        }
    }

    function _drawRubyInlay(ctx, project, capNorm, signZ) {
        const z = signZ * (0.072 + 0.017);
        const c = project(0, -0.132, z);
        const rX = Math.max(0.006, 0.052 * Math.abs(capNorm[2]));
        const rY = 0.056;
        ctx.save();
        ctx.translate(c.x, c.y);
        // Gold bezel ring
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.ellipse(0, 0, rX * 1.18, rY * 1.16, 0, 0, Math.PI * 2);
        ctx.fill();
        // Faceted crimson ruby core
        if (typeof ctx.createRadialGradient === 'function') {
            const rg = ctx.createRadialGradient(-rX * 0.25, -rY * 0.28, rX * 0.08, 0, 0, Math.max(rX, rY));
            rg.addColorStop(0, '#FDA4AF');
            rg.addColorStop(0.35, '#E11D48');
            rg.addColorStop(0.8, '#881337');
            rg.addColorStop(1, '#4C0519');
            ctx.fillStyle = rg;
        } else {
            ctx.fillStyle = '#BE123C';
        }
        ctx.beginPath();
        ctx.ellipse(0, 0, rX, rY, 0, 0, Math.PI * 2);
        ctx.fill();
        // Specular jewel flash
        ctx.fillStyle = 'rgba(255,255,255,0.82)';
        ctx.beginPath();
        ctx.ellipse(-rX * 0.28, -rY * 0.30, rX * 0.26, rY * 0.18, -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    function _drawSpinningCross(ctx, t, opts, variant) {
        const metal = variant === 'platinum' ? METALS.platinum : (variant === 'rose' ? METALS.roseGold : METALS.gold);
        const speed = Number(opts?.spinSpeed) || 1.38;
        // Start slightly angled at t=0 (0.38 rad ~ 22 deg) so static thumbnails immediately showcase true 3D thickness!
        const yaw = 0.42 + t * speed;
        const pitch = 0.055 + Math.sin(t * 0.9) * 0.035;
        const bobY = Math.sin(t * 1.8) * 0.014;
        const pulse = Math.sin(t * 2.4);

        ctx.save();
        ctx.translate(0, bobY);
        _drawAura(ctx, metal, pulse, variant === 'rays', t);

        const { outer, inner } = _buildCrossSilhouettes(0.082, -0.445, -0.205, -0.052, 0.445, 0.275, 0.016);
        _renderExtrudedBeveledPoly(
            ctx,
            outer,
            inner,
            0.072,
            0.015,
            yaw,
            pitch,
            metal,
            t,
            variant === 'rose' ? _drawRubyInlay : null
        );

        // Specular star glints when faces catch the key light
        const catchPhase = Math.abs(Math.sin(yaw * 2));
        if (variant === 'platinum' || variant === 'rays' || catchPhase > 0.35) {
            const gAlpha = variant === 'platinum' ? (0.55 + 0.45 * catchPhase) : (0.35 + 0.55 * catchPhase);
            _drawStarGlint(ctx, 0.055 * Math.cos(yaw), -0.185, variant === 'platinum' ? 0.072 : 0.055, metal.sparkle, gAlpha, t * 1.1);
            if (variant === 'rays' || variant === 'platinum') {
                _drawStarGlint(ctx, -0.16 * Math.cos(yaw), -0.12, 0.044, metal.sparkle, gAlpha * 0.85, -t * 1.4);
                _drawStarGlint(ctx, 0.03, 0.22, 0.038, metal.sparkle, gAlpha * 0.72, t * 0.8);
            }
        }
        if (variant === 'rays') {
            // Subtle floating golden motes
            for (let i = 0; i < 7; i++) {
                const ang = i * 0.92 + t * 0.55;
                const dist = 0.26 + (i % 3) * 0.065;
                const mx = Math.cos(ang) * dist;
                const my = -0.06 + Math.sin(ang * 1.15) * dist * 0.85;
                const ma = 0.32 + 0.48 * Math.abs(Math.sin(t * 2.6 + i * 1.3));
                ctx.fillStyle = `rgba(255, 246, 185, ${ma.toFixed(3)})`;
                ctx.beginPath();
                ctx.arc(mx, my, 0.009 + (i % 2) * 0.005, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.restore();
    }

    function _drawSpinningCrown(ctx, t, opts) {
        const metal = METALS.gold;
        const speed = Number(opts?.spinSpeed) || 1.25;
        const yaw = 0.35 + t * speed;
        const pitch = 0.24 + Math.sin(t * 1.1) * 0.04;
        const bobY = Math.sin(t * 1.8) * 0.015;
        const { project, rotateNormal } = _makeRotator(yaw, pitch, 2.75);

        ctx.save();
        ctx.translate(0, bobY);
        _drawAura(ctx, metal, Math.sin(t * 2.2), false, t);

        const segs = 20;
        const rBot = 0.275;
        const rTop = 0.325;
        const yBot = 0.21;
        const yBandTop = 0.03;
        const yPeak = -0.22;
        const faces = [];

        for (let i = 0; i < segs; i++) {
            const a0 = (i / segs) * Math.PI * 2;
            const a1 = ((i + 1) / segs) * Math.PI * 2;
            const amid = (a0 + a1) * 0.5;

            // Lower jeweled crown band segment
            const b0 = project(Math.cos(a0) * rBot, yBot, Math.sin(a0) * rBot);
            const b1 = project(Math.cos(a1) * rBot, yBot, Math.sin(a1) * rBot);
            const t1 = project(Math.cos(a1) * (rBot + 0.02), yBandTop, Math.sin(a1) * (rBot + 0.02));
            const t0 = project(Math.cos(a0) * (rBot + 0.02), yBandTop, Math.sin(a0) * (rBot + 0.02));
            const outN = rotateNormal(Math.cos(amid), -0.08, Math.sin(amid));
            const avgZ = (b0.z + b1.z + t1.z + t0.z) * 0.25;
            const isInner = outN[2] < 0;
            faces.push({
                pts: [b0, b1, t1, t0],
                norm: isInner ? [-outN[0] * 0.5, -outN[1] * 0.5, -outN[2] * 0.5] : outN,
                avgZ,
                isInner,
                hasGem: (!isInner && i % 4 === 0),
                gemPos: project(Math.cos(amid) * (rBot + 0.018), (yBot + yBandTop) * 0.5, Math.sin(amid) * (rBot + 0.018)),
                gemColor: i % 8 === 0 ? '#E11D48' : '#2563EB',
            });

            // 5 raised golden spires (every 4 segments = 1 spire)
            if (i % 4 === 0) {
                const aEnd = ((i + 4) / segs) * Math.PI * 2;
                const aPeak = ((i + 2) / segs) * Math.PI * 2;
                const sL = project(Math.cos(a0) * (rBot + 0.02), yBandTop + 0.01, Math.sin(a0) * (rBot + 0.02));
                const sR = project(Math.cos(aEnd) * (rBot + 0.02), yBandTop + 0.01, Math.sin(aEnd) * (rBot + 0.02));
                const sP = project(Math.cos(aPeak) * rTop, yPeak, Math.sin(aPeak) * rTop);
                const sN = rotateNormal(Math.cos(aPeak), -0.22, Math.sin(aPeak));
                const sInner = sN[2] < 0;
                faces.push({
                    pts: [sL, sR, sP],
                    norm: sInner ? [-sN[0] * 0.48, -sN[1] * 0.48, -sN[2] * 0.48] : sN,
                    avgZ: (sL.z + sR.z + sP.z) / 3,
                    isInner: sInner,
                    tipOrb: project(Math.cos(aPeak) * (rTop + 0.008), yPeak - 0.032, Math.sin(aPeak) * (rTop + 0.008)),
                });
            }
        }

        faces.sort((a, b) => a.avgZ - b.avgZ);
        const bandPhase = t * 2.0 + yaw;
        for (const f of faces) {
            if (f.isInner) {
                ctx.beginPath();
                ctx.moveTo(f.pts[0].x, f.pts[0].y);
                for (let k = 1; k < f.pts.length; k++) ctx.lineTo(f.pts[k].x, f.pts[k].y);
                ctx.closePath();
                ctx.fillStyle = '#4A2606';
                ctx.fill();
            } else {
                _fillMetallicPoly(ctx, f.pts, f.norm, metal, bandPhase, false);
                if (f.hasGem && f.gemPos) {
                    ctx.save();
                    ctx.fillStyle = f.gemColor;
                    ctx.beginPath();
                    ctx.arc(f.gemPos.x, f.gemPos.y, 0.024, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = 'rgba(255,255,255,0.75)';
                    ctx.beginPath();
                    ctx.arc(f.gemPos.x - 0.007, f.gemPos.y - 0.007, 0.008, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                }
            }
            if (f.tipOrb) {
                ctx.save();
                if (typeof ctx.createRadialGradient === 'function') {
                    const og = ctx.createRadialGradient(f.tipOrb.x - 0.01, f.tipOrb.y - 0.01, 0.005, f.tipOrb.x, f.tipOrb.y, 0.036);
                    og.addColorStop(0, '#FFFDF0');
                    og.addColorStop(0.55, '#FACC15');
                    og.addColorStop(1, '#92400E');
                    ctx.fillStyle = og;
                } else {
                    ctx.fillStyle = '#FACC15';
                }
                ctx.beginPath();
                ctx.arc(f.tipOrb.x, f.tipOrb.y, 0.033, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
        }
        _drawStarGlint(ctx, 0.14 * Math.cos(yaw), -0.22, 0.055, '#FFFBEB', 0.55 + 0.4 * Math.abs(Math.sin(yaw * 2)), t * 1.2);
        ctx.restore();
    }

    function _drawSpinningHeart(ctx, t, opts) {
        const metal = METALS.gold;
        const speed = Number(opts?.spinSpeed) || 1.32;
        const yaw = 0.42 + t * speed;
        const pitch = 0.06 + Math.sin(t * 1.0) * 0.035;
        const bobY = Math.sin(t * 1.9) * 0.014;

        // 28-vertex CW smooth parametric heart silhouette
        const steps = 28;
        const outer = [];
        const inner = [];
        for (let i = 0; i < steps; i++) {
            // Sweep clockwise in Canvas (+y down)
            const a = (i / steps) * Math.PI * 2;
            const sx = 16 * Math.pow(Math.sin(a), 3);
            const sy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
            const x = sx * 0.0215;
            const y = sy * 0.0225 + 0.035;
            outer.push([x, y]);
            inner.push([x * 0.86, (y - 0.02) * 0.86 + 0.02]);
        }

        ctx.save();
        ctx.translate(0, bobY);
        _drawAura(ctx, metal, Math.sin(t * 2.5), false, t);
        _renderExtrudedBeveledPoly(ctx, outer, inner, 0.068, 0.026, yaw, pitch, metal, t, null);
        _drawStarGlint(ctx, 0.12 * Math.cos(yaw), -0.14, 0.060, '#FFFBEB', 0.5 + 0.45 * Math.abs(Math.sin(yaw * 2)), t * 1.2);
        ctx.restore();
    }

    function drawSpin3dCrossSticker(ctx, kind, t = 0, opts = {}) {
        if (!ctx) return false;
        switch (kind) {
            case 'spin3d_gold_cross':
                _drawSpinningCross(ctx, t, opts, 'gold');
                return true;
            case 'spin3d_gold_cross_rays':
                _drawSpinningCross(ctx, t, opts, 'rays');
                return true;
            case 'spin3d_diamond_platinum_cross':
                _drawSpinningCross(ctx, t, opts, 'platinum');
                return true;
            case 'spin3d_ruby_rose_gold_cross':
                _drawSpinningCross(ctx, t, opts, 'rose');
                return true;
            case 'spin3d_royal_crown_gold':
                _drawSpinningCrown(ctx, t, opts);
                return true;
            case 'spin3d_sacred_heart_gold':
                _drawSpinningHeart(ctx, t, opts);
                return true;
            default:
                return false;
        }
    }

    const api = {
        SPIN3D_CROSS_STICKER_SPECS,
        drawSpin3dCrossSticker,
    };

    if (typeof window !== 'undefined') {
        window.SPIN3D_CROSS_STICKER_SPECS = SPIN3D_CROSS_STICKER_SPECS;
        window.drawSpin3dCrossSticker = drawSpin3dCrossSticker;
        if (typeof window._registerSpin3dCrossStickerExtension === 'function') {
            window._registerSpin3dCrossStickerExtension(api);
        }
    }
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
})();
