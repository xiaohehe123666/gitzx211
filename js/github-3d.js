/**
 * GitHub 3D 贡献图（Skyline 风格），支持切换任意用户
 * 数据来源：github-contributions-api.jogruber.de（公开、CORS 开放）
 * 依赖：Three.js r128 + OrbitControls（在页面中先行引入）
 */
window.GitHub3D = (function() {
    'use strict';

    var container = document.getElementById('github3dCanvas');
    if (!container) return null;

    var scene = null, camera = null, renderer = null, controls = null, group = null;
    var currentLogin = null;
    var requestSeq = 0;

    function fmt(d) {
        var y = d.getFullYear();
        var m = d.getMonth() + 1;
        var dd = d.getDate();
        return y + '-' + (m < 10 ? '0' : '') + m + '-' + (dd < 10 ? '0' : '') + dd;
    }

    function lerpColor(c1, c2, t) {
        var r1 = (c1 >> 16) & 255, g1 = (c1 >> 8) & 255, b1 = c1 & 255;
        var r2 = (c2 >> 16) & 255, g2 = (c2 >> 8) & 255, b2 = c2 & 255;
        var r = Math.round(r1 + (r2 - r1) * t);
        var g = Math.round(g1 + (g2 - g1) * t);
        var b = Math.round(b1 + (b2 - b1) * t);
        return (r << 16) | (g << 8) | b;
    }

    var overlayEl = null;
    function showOverlay(html) {
        clearOverlay();
        overlayEl = document.createElement('div');
        overlayEl.className = 'github-3d-loading';
        overlayEl.innerHTML = html;
        container.appendChild(overlayEl);
    }
    function clearOverlay() {
        if (overlayEl) { overlayEl.remove(); overlayEl = null; }
    }
    function disposeGroup(g) {
        if (!g) return;
        g.traverse(function(obj) {
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) {
                if (obj.material.length) obj.material.forEach(function(m) { m.dispose(); });
                else obj.material.dispose();
            }
        });
        scene.remove(g);
    }

    function buildScene() {
        if (scene) return true;
        var width = container.clientWidth || 480;
        var height = container.clientHeight || 340;

        try {
            scene = new THREE.Scene();
            camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
            renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
            renderer.setSize(width, height);
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
            container.appendChild(renderer.domElement);
        } catch (e) {
            showOverlay('<p>浏览器不支持 3D 渲染</p>');
            return false;
        }

        var ambient = new THREE.AmbientLight(0xffffff, 0.62);
        var dir1 = new THREE.DirectionalLight(0xffffff, 0.85);
        dir1.position.set(30, 55, 25);
        var dir2 = new THREE.DirectionalLight(0x7C3AED, 0.35);
        dir2.position.set(-25, 12, -35);
        scene.add(ambient);
        scene.add(dir1);
        scene.add(dir2);

        camera.position.set(26, 26, 32);
        camera.lookAt(0, 1.2, 0);

        controls = new THREE.OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.09;
        controls.autoRotate = true;
        controls.autoRotateSpeed = 1.5;
        controls.minDistance = 14;
        controls.maxDistance = 85;
        controls.maxPolarAngle = Math.PI / 2.05;
        controls.target.set(0, 1.2, 0);

        function animate() {
            requestAnimationFrame(animate);
            controls.update();
            renderer.render(scene, camera);
        }
        animate();

        container.addEventListener('mouseenter', function() { controls.autoRotate = false; });
        container.addEventListener('mouseleave', function() { controls.autoRotate = true; });
        container.addEventListener('touchstart', function() { controls.autoRotate = false; }, { passive: true });

        window.addEventListener('resize', function() {
            var w2 = container.clientWidth || 480;
            var h2 = container.clientHeight || 340;
            camera.aspect = w2 / h2;
            camera.updateProjectionMatrix();
            renderer.setSize(w2, h2);
        });
        return true;
    }

    function buildGroup(cells) {
        var today = new Date();
        today.setHours(0, 0, 0, 0);
        var anchor = new Date(today);
        anchor.setDate(today.getDate() - today.getDay());
        var start = new Date(anchor);
        start.setDate(anchor.getDate() - 52 * 7);

        var map = {};
        var maxCount = 1;
        cells.forEach(function(c) {
            map[c.date] = c.count;
            if (c.count > maxCount) maxCount = c.count;
        });
        var logMax = Math.log(1 + maxCount);

        var geo = new THREE.BoxGeometry(0.92, 1, 0.92);
        var matCache = {};
        var zeroMat = new THREE.MeshLambertMaterial({ color: 0x2d333b });
        var GREEN_STOPS = [
            [0.0, 0x0e4429],
            [0.35, 0x006d32],
            [0.7, 0x26a641],
            [1.0, 0x39d353]
        ];

        var g = new THREE.Group();
        var day = new Date(start);
        var endIdx = Math.round((today - start) / 86400000);
        var i, count, col, row, ratio, hgt, color, mat;

        for (i = 0; i <= endIdx; i++) {
            day.setTime(start.getTime() + i * 86400000);
            count = map[fmt(day)] || 0;
            col = Math.floor(i / 7);
            row = day.getDay();

            if (count > 0) {
                ratio = Math.min(1, Math.log(1 + count) / logMax);
                hgt = 0.18 + ratio * 1.75;
                color = undefined;
                for (var s = 1; s < GREEN_STOPS.length; s++) {
                    if (ratio <= GREEN_STOPS[s][0]) {
                        var lo = GREEN_STOPS[s - 1], hi = GREEN_STOPS[s];
                        color = lerpColor(lo[1], hi[1], (ratio - lo[0]) / (hi[0] - lo[0]));
                        break;
                    }
                }
                if (color === undefined) color = GREEN_STOPS[GREEN_STOPS.length - 1][1];
                mat = matCache[color] || (matCache[color] = new THREE.MeshLambertMaterial({ color: color }));
            } else {
                hgt = 0.07;
                mat = zeroMat;
            }

            var cube = new THREE.Mesh(geo, mat);
            cube.scale.y = hgt;
            cube.position.set(col * 1.02, hgt / 2, row * 1.02);
            g.add(cube);
        }

        g.position.x -= (52 * 1.02) / 2;
        g.position.z -= (6 * 1.02) / 2;
        return g;
    }

    function show(user) {
        if (!user || user === currentLogin) return;
        var seq = ++requestSeq;
        currentLogin = user;

        if (!buildScene()) return;
        showOverlay('<p>正在加载 <b>' + user + '</b> 的贡献数据…</p>');

        fetch('https://github-contributions-api.jogruber.de/v4/' + encodeURIComponent(user) + '?y=last')
            .then(function(r) {
                if (!r.ok) throw new Error('bad status');
                return r.json();
            })
            .then(function(data) {
                if (seq !== requestSeq) return;
                var cells = (data && data.contributions || []).map(function(c) {
                    return { date: c.date, count: c.count || 0 };
                });
                if (!cells.length) throw new Error('empty');
                clearOverlay();
                disposeGroup(group);
                group = buildGroup(cells);
                scene.add(group);
            })
            .catch(function() {
                if (seq !== requestSeq) return;
                showOverlay('<p>该账号贡献数据加载失败<br><span style="font-size:0.8rem;opacity:0.7;">请检查用户名或网络</span></p>');
            });
    }

    return { show: show };
})();
