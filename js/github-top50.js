/**
 * GitHub 世界贡献者 TOP50 排行榜
 * 主数据源：GitHub Search API（按粉丝数排序，实时、CORS 开放）
 * 兜底：内置知名贡献者名单，接口不可用时仍可交互
 */
(function() {
    'use strict';

    function init() {
        var listEl = document.getElementById('githubTop50List');
        var currentEl = document.getElementById('github3dCurrent');
        if (!listEl) return;

        // 兜底名单（按影响力大致排序，仅接口失败时使用）
        var BUILTIN = [
            'torvalds', 'gaearon', 'sindresorhus', 'addyosmani', 'antirez',
            'tj', 'paulirish', 'getify', 'ruanyf', 'jlord',
            'kennethreitz', 'fabpot', 'mdo', 'necolas', 'dhh',
            'zloirock', 'isaacs', 'substack', 'wesbos', 'rauchg',
            'fat', 'jashkenas', 'bradfitz', 'sqs', 'yangshun',
            'mjackson', 'jdalton', 'kitze', 'ry', 'schacon',
            'mojombo', 'defunkt', 'holman', 'technoweenie', 'kneath',
            'muan', 'jeresig', 'remy', 'LeaVerou', 'mathiasbynens',
            'slevithan', 'auchenberg', 'fregante', 'HakimElHattab', 'c9s',
            'yyx990803', 'antfu', 'brettcannon', 'simonw', 'kentcdodds'
        ];

        function avatar(login) {
            return 'https://github.com/' + encodeURIComponent(login) + '.png?size=80';
        }

        function fmtStat(n) {
            if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
            return String(n);
        }

        var titleEl = document.getElementById('github3dUser');
        var titleLink = document.getElementById('github3dTitle');

        function highlight(row, login) {
            var rows = listEl.querySelectorAll('.g50-row');
            for (var i = 0; i < rows.length; i++) rows[i].classList.remove('active');
            row.classList.add('active');
            if (currentEl) currentEl.textContent = login;
            if (titleEl) titleEl.textContent = login;
            if (titleLink) titleLink.href = 'https://github.com/' + encodeURIComponent(login);
        }

        var SHOWN_ROWS = 3;
        var listExpanded = false;

        function render(users) {
            listEl.innerHTML = '';
            users.forEach(function(u) {
                var row = document.createElement('a');
                row.className = 'g50-row';
                row.href = u.html_url || ('https://github.com/' + u.login);
                row.target = '_blank';
                row.rel = 'noopener';
                row.innerHTML =
                    '<span class="g50-rank">' + u.rank + '</span>' +
                    '<span class="g50-login">' + u.login + '</span>' +
                    '<span class="g50-stat">' + u.stat + '</span>';
                row.addEventListener('click', function(e) {
                    e.preventDefault();
                    highlight(this, u.login);
                    if (window.GitHub3D) GitHub3D.show(u.login);
                });
                listEl.appendChild(row);
            });

            // 默认折叠：只展示前几名，点击按钮展开全部
            var rows = listEl.querySelectorAll('.g50-row');
            if (!listExpanded) {
                for (var i = SHOWN_ROWS; i < rows.length; i++) {
                    rows[i].classList.add('g50-row-collapsed');
                }
            }

            var btn = document.getElementById('g50ToggleBtn');
            if (btn) {
                btn.style.display = 'block';
                btn.innerHTML = listExpanded ? '收起榜单 ▴' : '展开全部 TOP50 ▾';
            }

            var first = rows[0];
            if (first) {
                highlight(first, users[0].login);
                if (window.GitHub3D) GitHub3D.show(users[0].login);
            }
        }

        var toggleBtn = document.getElementById('g50ToggleBtn');
        if (toggleBtn) {
            toggleBtn.addEventListener('click', function() {
                listExpanded = !listExpanded;
                var rows = listEl.querySelectorAll('.g50-row');
                for (var i = SHOWN_ROWS; i < rows.length; i++) {
                    rows[i].classList.toggle('g50-row-collapsed', !listExpanded);
                }
                toggleBtn.innerHTML = listExpanded ? '收起榜单 ▴' : '展开全部 TOP50 ▾';
            });
        }

        fetch('https://api.github.com/search/users?q=type:user&sort=followers&order=desc&per_page=50')
            .then(function(r) {
                if (!r.ok) throw new Error('bad status');
                return r.json();
            })
            .then(function(d) {
                var items = d.items || [];
                if (!items.length) throw new Error('empty');
                render(items.map(function(u, i) {
                    return {
                        rank: i + 1,
                        login: u.login,
                        html_url: u.html_url,
                        avatar: u.avatar_url || avatar(u.login),
                        stat: fmtStat(u.followers || 0) + ' 粉丝'
                    };
                }));
            })
            .catch(function() {
                render(BUILTIN.map(function(login, i) {
                    return {
                        rank: i + 1,
                        login: login,
                        html_url: 'https://github.com/' + login,
                        avatar: avatar(login),
                        stat: '\u2014'
                    };
                }));
            });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
