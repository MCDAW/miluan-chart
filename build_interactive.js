const fs = require('fs');
const path = require('path');

const SCRATCH = 'C:/Users/mayca/.gemini/antigravity/brain/3fc97662-94d9-44e3-a418-51b0c57b24d9/scratch';
const OUT_DIR = __dirname;

const window = {};
eval(fs.readFileSync(path.join(SCRATCH, 'atlas.js'), 'utf8'));
eval(fs.readFileSync(path.join(SCRATCH, 'data.js'), 'utf8'));

const D = window.MM_DATA;
const A = window.MM_ATLAS;

// Build compact embedded icon map (only items + hero small icons)
const iconB64 = {};
function loadIcon(key) {
  const k = A.icons[key] ? key : 'items/recipe';
  if (iconB64[k]) return;
  const hash = A.icons[k][0];
  const fp = path.join(SCRATCH, 'icons', hash + '.webp');
  if (fs.existsSync(fp)) {
    iconB64[k] = 'data:image/webp;base64,' + fs.readFileSync(fp).toString('base64');
  }
}

loadIcon('items/recipe');
const compactItems = {};
for (const it of Object.values(D.items)) {
  if (it.kind === 'souvenir') continue;
  const ik = A.icons[it.icon] ? it.icon : 'items/recipe';
  loadIcon(ik);
  compactItems[it.id] = {
    id: it.id,
    kind: it.kind,
    name: it.name,
    nameEn: it.nameEn,
    desc: it.desc || '',
    icon: ik,
    cost: it.cost || 0,
    totalCost: it.totalCost || it.cost || 0,
    values: (it.values || []).map(v => ({ label: v.label, value: v.value, plus: v.plus || '' })),
    recipe: it.recipe || null,
    buildsInto: (it.buildsInto || []).filter(bid => D.items[bid]),
    heroes: it.heroes || {},
    inPool: Object.keys(it.heroes || {}).length > 0
  };
}

const compactHeroes = D.heroes.map(h => {
  loadIcon(h.iconSmall);
  return {
    id: h.id,
    name: h.name,
    nameEn: h.nameEn,
    attr: h.attr,
    icon: h.iconSmall,
    items: h.pools?.items || [],
    antiques: h.pools?.antiques || []
  };
});

const PAYLOAD = JSON.stringify({
  meta: D.meta,
  items: compactItems,
  heroes: compactHeroes,
  icons: iconB64
});

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>DOTA2 迷乱奇境 · 交互式合成速查表</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  :root {
    --bg: #0b0e14;
    --panel: #131822;
    --panel2: #0f141e;
    --border: #273044;
    --gold: #e0a938;
    --gold-bright: #ffd060;
    --blue: #4da6ff;
    --text: #e6ebf5;
    --muted: #8b98b2;
  }
  body {
    background: var(--bg);
    color: var(--text);
    font-family: "Microsoft YaHei", "PingFang SC", "Segoe UI", sans-serif;
    line-height: 1.45;
  }
  header {
    position: sticky;
    top: 0;
    z-index: 30;
    background: rgba(11, 14, 20, 0.94);
    backdrop-filter: blur(10px);
    border-bottom: 1px solid var(--border);
    padding: 12px 20px;
  }
  .top-row {
    max-width: 1480px;
    margin: 0 auto;
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
  }
  .brand h1 { font-size: 20px; color: #f6d58e; font-weight: 800; }
  .brand p { font-size: 12px; color: var(--muted); }
  .controls {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }
  input[type="search"] {
    width: 260px;
    background: var(--panel);
    color: var(--text);
    border: 1px solid #35415c;
    border-radius: 8px;
    padding: 7px 12px;
    font-size: 13px;
    outline: none;
  }
  input[type="search"]:focus { border-color: var(--gold); }
  .btn {
    background: var(--panel);
    color: #cbd5e1;
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 6px 12px;
    font-size: 13px;
    cursor: pointer;
    transition: all .15s;
  }
  .btn:hover { border-color: #4b5d82; color: #fff; }
  .btn.active { background: rgba(224, 169, 56, 0.16); border-color: var(--gold); color: var(--gold-bright); font-weight: 700; }
  .btn.blue.active { background: rgba(77, 166, 255, 0.16); border-color: var(--blue); color: #93c5fd; }

  .wrap { max-width: 1480px; margin: 0 auto; padding: 16px 20px 48px; }
  .filter-drawer {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 12px 14px;
    margin-bottom: 16px;
  }
  .drawer-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
    font-size: 13px;
    color: #cbd5e1;
    font-weight: 700;
  }
  .chip-strip {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .h-chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    background: var(--panel2);
    border: 1px solid var(--border);
    color: #cbd5e1;
    border-radius: 6px;
    padding: 3px 8px 3px 4px;
    font-size: 12px;
    cursor: pointer;
  }
  .h-chip img { width: 20px; height: 20px; border-radius: 3px; }
  .h-chip.active { border-color: var(--gold); background: rgba(224,169,56,0.18); color: var(--gold-bright); font-weight: 700; }

  .comp-chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    background: var(--panel2);
    border: 1px solid var(--border);
    color: #cbd5e1;
    border-radius: 6px;
    padding: 3px 7px 3px 3px;
    font-size: 12px;
    cursor: pointer;
  }
  .comp-chip img { width: 28px; height: 20px; border-radius: 3px; object-fit: cover; }
  .comp-chip.active { border-color: var(--blue); background: rgba(77,166,255,0.2); color: #fff; font-weight: 700; }

  .status-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 12px;
    font-size: 13px;
    color: var(--muted);
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(440px, 1fr));
    gap: 12px;
  }
  @media (max-width: 520px) {
    .grid { grid-template-columns: 1fr; }
    input[type="search"] { width: 100%; }
  }
  .card {
    background: var(--panel);
    border: 1px solid var(--border);
    border-top: 2px solid var(--blue);
    border-radius: 10px;
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 9px;
    transition: border-color .15s;
  }
  .card.antique { border-top-color: var(--gold); }
  .card.mid { border-top-color: #64748b; }
  .card:hover { border-color: #4b5d82; }
  .card-head { display: flex; justify-content: space-between; gap: 10px; align-items: flex-start; cursor: pointer; }
  .head-left { display: flex; gap: 10px; align-items: center; min-width: 0; }
  .main-ic {
    width: 60px; height: 44px; border-radius: 6px; overflow: hidden; flex-shrink: 0;
    border: 2px solid var(--blue); background: #080a0f;
  }
  .card.antique .main-ic { border-color: var(--gold); }
  .card.mid .main-ic { border-color: #64748b; }
  .main-ic img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .title { font-size: 16px; font-weight: 700; color: #f8fafc; }
  .card.antique .title { color: #fff3d6; }
  .en { font-size: 11px; color: var(--muted); margin-left: 4px; font-weight: 400; }
  .stats { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 3px; }
  .stat-pill { font-size: 11px; color: #b7c4db; background: #1c2333; border: 1px solid #2b354b; padding: 1px 6px; border-radius: 4px; }
  .gold { font-size: 15px; font-weight: 800; color: var(--gold-bright); white-space: nowrap; text-align: right; }
  .tag { font-size: 11px; color: var(--muted); text-align: right; margin-top: 2px; }

  .formula {
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    background: #0d1119; border: 1px solid #1f2738; border-radius: 8px; padding: 8px 10px;
  }
  .parts { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
  .node {
    display: flex; flex-direction: column; align-items: center; width: 62px; cursor: pointer;
    background: none; border: none; color: inherit; font-family: inherit;
  }
  .node:hover .ic-wrap { transform: translateY(-1px); border-color: var(--gold); }
  .ic-wrap {
    position: relative; width: 48px; height: 35px; border-radius: 5px; overflow: hidden;
    border: 1.5px solid #475569; background: #080a0f; transition: transform .12s, border-color .12s;
  }
  .ic-wrap img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .ic-cost {
    position: absolute; right: 0; bottom: 0; background: rgba(8,10,15,0.88);
    color: var(--gold-bright); font-size: 10px; font-weight: 700; padding: 0 3px; line-height: 1.2;
  }
  .ic-name {
    font-size: 11px; color: #d6deed; margin-top: 3px; text-align: center;
    max-width: 66px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .op { font-size: 15px; color: #6b7892; font-weight: 700; }
  .op.res { color: var(--gold); }

  .sub-box {
    background: var(--panel2); border: 1px dashed #29334a; border-radius: 7px;
    padding: 7px 9px; display: flex; flex-direction: column; gap: 5px;
  }
  .sub-row { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; font-size: 11px; }
  .mini {
    display: inline-flex; align-items: center; gap: 4px; background: #182030;
    border: 1px solid #2c3852; border-radius: 4px; padding: 1px 5px 1px 2px;
    font-size: 11px; color: #dbe4f3; cursor: pointer;
  }
  .mini:hover { border-color: var(--blue); }
  .mini.scroll { border-color: #6b5326; background: #1e1910; cursor: default; }
  .mini img { width: 24px; height: 17px; border-radius: 2px; object-fit: cover; display: block; }
  .mini em { font-style: normal; color: #fbcf68; margin-left: 2px; font-size: 10px; }

  .modal-bg {
    position: fixed; inset: 0; background: rgba(0,0,0,0.7); z-index: 50;
    display: none; align-items: center; justify-content: center; padding: 16px;
  }
  .modal-bg.open { display: flex; }
  .modal {
    background: #141925; border: 1px solid #35415c; border-radius: 12px;
    max-width: 640px; width: 100%; max-height: 86vh; overflow-y: auto; padding: 18px 20px;
  }
  .modal h2 { font-size: 20px; color: #fff3d6; }
  .modal .desc { font-size: 13px; color: #cbd5e1; white-space: pre-line; margin-top: 10px; }
  .modal .desc h1 { font-size: 13px; color: var(--gold-bright); margin: 8px 0 3px; }
  .hidden { display: none !important; }
</style>
</head>
<body>
<header>
  <div class="top-row">
    <div class="brand">
      <h1>DOTA2 迷乱奇境 · 交互式合成速查表</h1>
      <p id="metaInfo"></p>
    </div>
    <div class="controls">
      <input id="q" type="search" placeholder="搜索装备/材料名（如：弩炮、魔龙枪、卷轴）" />
      <button class="btn active" data-kind="all">全部 (<span id="cntAll">0</span>)</button>
      <button class="btn" data-kind="antique">古董 (<span id="cntAntique">0</span>)</button>
      <button class="btn" data-kind="shop">商店大件 (<span id="cntShop">0</span>)</button>
      <button class="btn" data-kind="mid">中间件 (<span id="cntMid">0</span>)</button>
      <button class="btn blue" id="toggleHero">按英雄筛选</button>
      <button class="btn blue" id="toggleComp">按散件反查</button>
      <button class="btn" id="toggleExpand">展开底层拆解: 开</button>
      <a class="btn" href="miluan_antiques_chart.png" target="_blank" style="text-decoration:none">🖼️ 古董一图流</a>
      <a class="btn" href="miluan_shop_chart.png" target="_blank" style="text-decoration:none">🖼️ 商店大件图</a>
    </div>
  </div>
</header>

<div class="wrap">
  <div id="heroDrawer" class="filter-drawer hidden">
    <div class="drawer-head">
      <span>选择你玩的英雄（仅显示该英雄装备池/古董池的成品）</span>
      <button class="btn" id="clearHero" style="padding:2px 8px;font-size:12px">清除英雄筛选</button>
    </div>
    <div class="chip-strip" id="heroList"></div>
  </div>

  <div id="compDrawer" class="filter-drawer hidden">
    <div class="drawer-head">
      <span>散件反查：点击你手头的装备图标，查看它能合成的所有成品（含间接升级）</span>
      <button class="btn" id="clearComp" style="padding:2px 8px;font-size:12px">清除材料筛选</button>
    </div>
    <div class="chip-strip" id="compList"></div>
  </div>

  <div class="status-bar">
    <div id="activeFilters">显示全部可合成装备</div>
    <div>提示：点击配方中的任意小图标可快速反查或查看详情</div>
  </div>

  <div class="grid" id="grid"></div>
</div>

<div class="modal-bg" id="modalBg">
  <div class="modal" id="modalBody"></div>
</div>

<script>
const DATA = ${PAYLOAD};
const items = DATA.items;
const icons = DATA.icons;
const heroes = DATA.heroes;

document.getElementById('metaInfo').textContent =
  '游戏版本 ' + DATA.meta.gameVersion + ' · 数据更新 ' + DATA.meta.built + ' · 点击任意装备图标即可反查';

let state = {
  kind: 'all',
  q: '',
  heroId: '',
  compId: '',
  expand: true
};

// Precompute transitive ingredients for reverse lookup
const allDeps = {};
function getDeps(id, visited = new Set()) {
  if (allDeps[id]) return allDeps[id];
  const set = new Set();
  const it = items[id];
  if (it && it.recipe) {
    for (const grp of it.recipe.components) {
      for (const c of grp) {
        set.add(c);
        if (!visited.has(c)) {
          visited.add(c);
          for (const sub of getDeps(c, visited)) set.add(sub);
        }
      }
    }
  }
  allDeps[id] = set;
  return set;
}
Object.keys(items).forEach(id => getDeps(id));

const craftables = Object.values(items).filter(it => it.recipe);
const NEW_7030 = new Set([
  'item_dc_apex', 'item_dc_arcanists_armor', 'item_dc_vermillion_robe',
  'item_dc_vindicators_axe', 'item_starforge', 'item_meteor_hammer',
  'dawnbreaker', 'bex'
]);
document.getElementById('cntAll').textContent = craftables.length;
document.getElementById('cntAntique').textContent = craftables.filter(it => it.kind === 'antique').length;
document.getElementById('cntShop').textContent = craftables.filter(it => it.kind === 'item' && it.inPool).length;
document.getElementById('cntMid').textContent = craftables.filter(it => it.kind === 'item' && !it.inPool).length;

function fmt(n) { return n ? Number(n).toLocaleString('en-US') : '0'; }
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
}

function renderHeroes() {
  const box = document.getElementById('heroList');
  box.innerHTML = heroes.map(h =>
    '<button class="h-chip ' + (state.heroId === h.id ? 'active' : '') + '" data-hid="' + h.id + '">' +
      '<img src="' + (icons[h.icon] || '') + '" alt="" />' +
      '<span>' + esc(h.name) + (NEW_7030.has(h.id) ? ' <b style="color:#fbbf24;font-size:10px">NEW</b>' : '') + '</span>' +
    '</button>'
  ).join('');
  box.querySelectorAll('[data-hid]').forEach(el => {
    el.onclick = () => {
      state.heroId = state.heroId === el.dataset.hid ? '' : el.dataset.hid;
      renderHeroes();
      renderGrid();
    };
  });
}

function renderComps() {
  const usedCounts = {};
  for (const it of craftables) {
    for (const d of allDeps[it.id]) {
      usedCounts[d] = (usedCounts[d] || 0) + 1;
    }
  }
  const comps = Object.values(items)
    .filter(it => it.id !== 'item_recipe' && !it.id.startsWith('item_recipe_') && usedCounts[it.id] > 0)
    .sort((a, b) => (usedCounts[b.id] - usedCounts[a.id]) || (a.totalCost - b.totalCost));
  const box = document.getElementById('compList');
  box.innerHTML = comps.map(c =>
    '<button class="comp-chip ' + (state.compId === c.id ? 'active' : '') + '" data-cid="' + c.id + '" title="可合成 ' + usedCounts[c.id] + ' 件装备">' +
      '<img src="' + (icons[c.icon] || '') + '" alt="" />' +
      '<span>' + esc(c.name) + ' (' + usedCounts[c.id] + ')</span>' +
    '</button>'
  ).join('');
  box.querySelectorAll('[data-cid]').forEach(el => {
    el.onclick = () => {
      state.compId = state.compId === el.dataset.cid ? '' : el.dataset.cid;
      renderComps();
      renderGrid();
    };
  });
}

function collectSub(rootId) {
  const out = [];
  const seen = new Set([rootId]);
  function walk(id) {
    const it = items[id];
    if (!it || !it.recipe) return;
    if (seen.has(id)) return;
    seen.add(id);
    out.push(it);
    for (const c of it.recipe.components[0]) walk(c);
  }
  const r = items[rootId];
  if (r && r.recipe) {
    for (const c of r.recipe.components[0]) walk(c);
  }
  return out;
}

function nodeBtn(id) {
  const it = items[id];
  if (!it) return '';
  return '<button class="node" data-inspect="' + id + '" title="点击反查 ' + esc(it.name) + ' 能合什么">' +
    '<div class="ic-wrap"><img src="' + (icons[it.icon] || '') + '" alt="" />' +
    (it.totalCost ? '<span class="ic-cost">' + fmt(it.totalCost) + '</span>' : '') +
    '</div><div class="ic-name">' + esc(it.name) + '</div></button>';
}

function scrollBtn(cost) {
  return '<div class="node" style="cursor:default"><div class="ic-wrap" style="border-color:#c28e36"><img src="' + (icons['items/recipe'] || '') + '" alt="" />' +
    '<span class="ic-cost">' + fmt(cost) + '</span></div><div class="ic-name">卷轴</div></div>';
}

function miniBtn(id) {
  const it = items[id];
  if (!it) return '';
  return '<span class="mini" data-inspect="' + id + '"><img src="' + (icons[it.icon] || '') + '" alt="" /><span>' + esc(it.name) + '<em>(' + fmt(it.totalCost) + ')</em></span></span>';
}

function renderGrid() {
  const q = state.q.trim().toLowerCase();
  const hero = heroes.find(h => h.id === state.heroId);
  const heroSet = hero ? new Set([...hero.items, ...hero.antiques]) : null;

  let list = craftables.filter(it => {
    if (state.kind === 'antique' && it.kind !== 'antique') return false;
    if (state.kind === 'shop' && !(it.kind === 'item' && it.inPool)) return false;
    if (state.kind === 'mid' && !(it.kind === 'item' && !it.inPool)) return false;
    if (heroSet && !heroSet.has(it.id)) return false;
    if (state.compId && !allDeps[it.id].has(state.compId) && it.id !== state.compId) return false;
    if (q) {
      const selfHit = (it.name + ' ' + it.nameEn + ' ' + it.id).toLowerCase().includes(q);
      const depHit = [...allDeps[it.id]].some(did => {
        const d = items[did];
        return d && (d.name + ' ' + d.nameEn).toLowerCase().includes(q);
      });
      if (!selfHit && !depHit) return false;
    }
    return true;
  });

  list.sort((a, b) => {
    const rank = x => x.kind === 'antique' ? 0 : (x.inPool ? 1 : 2);
    return rank(a) - rank(b) || (a.totalCost - b.totalCost);
  });

  const tags = [];
  if (state.kind !== 'all') tags.push({ antique: '古董', shop: '商店大件', mid: '中间件' }[state.kind]);
  if (hero) tags.push('英雄池: ' + hero.name);
  if (state.compId) tags.push('含材料: ' + (items[state.compId]?.name || state.compId));
  if (q) tags.push('搜索: "' + state.q + '"');
  document.getElementById('activeFilters').textContent =
    (tags.length ? tags.join(' · ') + ' — ' : '') + '共找到 ' + list.length + ' 件可合成装备';

  const grid = document.getElementById('grid');
  grid.innerHTML = list.map(it => {
    const cls = it.kind === 'antique' ? 'antique' : (it.inPool ? 'shop' : 'mid');
    const kindLabel = it.kind === 'antique' ? '古董' : (it.inPool ? '商店大件' : '中间件');
    const [first, ...alts] = it.recipe.components;
    const stats = it.values.slice(0, 4).map(v => '<span class="stat-pill">' + esc(v.plus + v.value + ' ' + v.label) + '</span>').join('');
    const subs = state.expand ? collectSub(it.id) : [];
    const subHtml = subs.length ? '<div class="sub-box">' + subs.map(s =>
      '<div class="sub-row">' + miniBtn(s.id) + '<span class="op" style="font-size:11px">=</span>' +
      s.recipe.components[0].map(miniBtn).join('<span class="op" style="font-size:11px">+</span>') +
      (s.recipe.cost ? '<span class="op" style="font-size:11px">+</span><span class="mini scroll"><img src="' + (icons['items/recipe'] || '') + '" alt="" /><span>卷轴<em>(' + fmt(s.recipe.cost) + ')</em></span></span>' : '') +
      '</div>'
    ).join('') + '</div>' : '';

    const altHtml = alts.length ? '<div style="font-size:11px;color:#9fb0cc"><b style="color:#e5b95c">可选：</b>' +
      alts.map(g => g.map(c => esc(items[c]?.name || c)).join(' + ')).join(' 或 ') + '</div>' : '';

    return '<div class="card ' + cls + '">' +
      '<div class="card-head" data-detail="' + it.id + '">' +
        '<div class="head-left">' +
          '<div class="main-ic"><img src="' + (icons[it.icon] || '') + '" alt="" /></div>' +
          '<div><div class="title">' + esc(it.name) +
          (NEW_7030.has(it.id) ? ' <span style="font-size:10px;background:rgba(251,191,36,0.2);color:#fbbf24;border:1px solid rgba(251,191,36,0.45);padding:0 5px;border-radius:4px;vertical-align:middle">7030新</span>' : '') +
          '<span class="en">' + esc(it.nameEn) + '</span></div>' +
          '<div class="stats">' + stats + '</div></div>' +
        '</div>' +
        '<div><div class="gold">🪙 ' + fmt(it.totalCost) + '</div><div class="tag">' + kindLabel + '</div></div>' +
      '</div>' +
      '<div class="formula">' +
        '<div class="parts">' +
          first.map(nodeBtn).join('<span class="op">+</span>') +
          (it.recipe.cost ? '<span class="op">+</span>' + scrollBtn(it.recipe.cost) : '') +
        '</div>' +
        '<span class="op res">➜</span>' + nodeBtn(it.id) +
      '</div>' +
      altHtml + subHtml +
    '</div>';
  }).join('') || '<p style="color:var(--muted);padding:20px">没有匹配的合成装备，试试清除部分筛选条件。</p>';

  grid.querySelectorAll('[data-inspect]').forEach(el => {
    el.onclick = e => {
      e.stopPropagation();
      const cid = el.dataset.inspect;
      if (cid === state.compId) state.compId = '';
      else state.compId = cid;
      document.getElementById('compDrawer').classList.remove('hidden');
      document.getElementById('toggleComp').classList.add('active');
      renderComps();
      renderGrid();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
  });

  grid.querySelectorAll('[data-detail]').forEach(el => {
    el.onclick = () => openModal(el.dataset.detail);
  });
}

function openModal(id) {
  const it = items[id];
  if (!it) return;
  const heroIds = [...new Set(Object.values(it.heroes || {}).flat())];
  const heroChips = heroIds.length
    ? '<div style="margin-top:12px"><div style="font-size:12px;color:#e5b95c;font-weight:700;margin-bottom:6px">出现在以下英雄的装备/古董池（' + heroIds.length + '名）</div><div class="chip-strip">' +
      heroIds.map(hid => {
        const h = heroes.find(x => x.id === hid);
        return h ? '<span class="h-chip"><img src="' + (icons[h.icon] || '') + '" alt="" /><span>' + esc(h.name) + '</span></span>' : '';
      }).join('') + '</div></div>'
    : '';
  const intoChips = it.buildsInto.length
    ? '<div style="margin-top:12px"><div style="font-size:12px;color:#93c5fd;font-weight:700;margin-bottom:6px">可继续合成为</div><div class="chip-strip">' +
      it.buildsInto.map(bid => {
        const b = items[bid];
        return b ? '<span class="mini" onclick="openModal(\\'' + bid + '\\')"><img src="' + (icons[b.icon] || '') + '" alt="" /><span>' + esc(b.name) + '<em>(' + fmt(b.totalCost) + ')</em></span></span>' : '';
      }).join('') + '</div></div>'
    : '';

  document.getElementById('modalBody').innerHTML =
    '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px">' +
      '<div style="display:flex;gap:12px;align-items:center">' +
        '<img src="' + (icons[it.icon] || '') + '" style="width:66px;height:48px;border-radius:6px;border:2px solid var(--gold)" />' +
        '<div><h2>' + esc(it.name) + ' <span class="en">' + esc(it.nameEn) + '</span></h2>' +
        '<div style="color:var(--gold-bright);font-weight:700;font-size:14px">总价 🪙 ' + fmt(it.totalCost) + '</div></div>' +
      '</div>' +
      '<button class="btn" onclick="closeModal()">关闭</button>' +
    '</div>' +
    '<div class="stats" style="margin-top:10px">' + it.values.map(v => '<span class="stat-pill">' + esc(v.plus + v.value + ' ' + v.label) + '</span>').join('') + '</div>' +
    (it.desc ? '<div class="desc">' + it.desc + '</div>' : '') +
    intoChips + heroChips;
  document.getElementById('modalBg').classList.add('open');
}
function closeModal() { document.getElementById('modalBg').classList.remove('open'); }
document.getElementById('modalBg').onclick = e => { if (e.target.id === 'modalBg') closeModal(); };

document.getElementById('q').oninput = e => { state.q = e.target.value; renderGrid(); };
document.querySelectorAll('[data-kind]').forEach(btn => {
  if (!btn.textContent.trim()) return;
  btn.onclick = () => {
    state.kind = btn.dataset.kind;
    document.querySelectorAll('[data-kind]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderGrid();
  };
});
document.getElementById('toggleHero').onclick = () => {
  document.getElementById('heroDrawer').classList.toggle('hidden');
  document.getElementById('toggleHero').classList.toggle('active');
};
document.getElementById('toggleComp').onclick = () => {
  document.getElementById('compDrawer').classList.toggle('hidden');
  document.getElementById('toggleComp').classList.toggle('active');
};
document.getElementById('clearHero').onclick = () => { state.heroId = ''; renderHeroes(); renderGrid(); };
document.getElementById('clearComp').onclick = () => { state.compId = ''; renderComps(); renderGrid(); };
document.getElementById('toggleExpand').onclick = e => {
  state.expand = !state.expand;
  e.target.textContent = '展开底层拆解: ' + (state.expand ? '开' : '关');
  renderGrid();
};

renderHeroes();
renderComps();
renderGrid();
</script>
</body>
</html>`;

fs.writeFileSync(path.join(OUT_DIR, 'index.html'), html, 'utf8');
console.log('Generated index.html (' + (Buffer.byteLength(html) / 1024).toFixed(1) + ' KB)');
