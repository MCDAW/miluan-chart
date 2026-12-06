const fs = require('fs');
const path = require('path');

const SCRATCH = 'C:/Users/mayca/.gemini/antigravity/brain/3fc97662-94d9-44e3-a418-51b0c57b24d9/scratch';
const OUT_DIR = __dirname;

// Load MM_ATLAS and MM_DATA
const window = {};
eval(fs.readFileSync(path.join(SCRATCH, 'atlas.js'), 'utf8'));
eval(fs.readFileSync(path.join(SCRATCH, 'data.js'), 'utf8'));

const D = window.MM_DATA;
const A = window.MM_ATLAS;
const items = D.items;

// Convert needed icons to base64 data URIs
const iconCache = {};
function getIconDataUri(atlasKey) {
  const key = A.icons[atlasKey] ? atlasKey : 'items/recipe';
  if (iconCache[key]) return iconCache[key];
  const hash = A.icons[key][0];
  const fp = path.join(SCRATCH, 'icons', hash + '.webp');
  if (fs.existsSync(fp)) {
    const b64 = fs.readFileSync(fp).toString('base64');
    iconCache[key] = 'data:image/webp;base64,' + b64;
  } else {
    iconCache[key] = '';
  }
  return iconCache[key];
}

function itemIconUri(id) {
  const it = items[id];
  if (!it) return getIconDataUri('items/recipe');
  return getIconDataUri(it.icon);
}

const RECIPE_ICON = getIconDataUri('items/recipe');

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function fmtCost(n) {
  return n ? Number(n).toLocaleString('en-US') : '0';
}

// Collect sub-recipes (BFS/DFS preserving unique order) for an item
function collectSubRecipes(rootId) {
  const result = [];
  const seen = new Set([rootId]);

  // Special handling for dagon_5 and necronomicon_3 chains
  function walk(id) {
    const it = items[id];
    if (!it || !it.recipe) return;
    if (id === 'item_dagon_5') {
      if (!seen.has('item_dagon_chain')) {
        seen.add('item_dagon_chain');
        result.push({ special: 'dagon' });
      }
      return;
    }
    if (id === 'item_necronomicon_3') {
      if (!seen.has('item_necro_chain')) {
        seen.add('item_necro_chain');
        result.push({ special: 'necro' });
      }
      return;
    }
    if (!seen.has(id)) {
      seen.add(id);
      result.push({ item: it });
    }
    for (const c of it.recipe.components[0]) {
      walk(c);
    }
  }

  const root = items[rootId];
  if (root && root.recipe) {
    for (const c of root.recipe.components[0]) {
      walk(c);
    }
    // Also check alt components if any (e.g. vambrace, trident)
    if (root.recipe.components.length > 1 && rootId !== 'item_dc_trident') {
      for (const grp of root.recipe.components.slice(1)) {
        for (const c of grp) walk(c);
      }
    }
  }
  return result;
}

// Categorize antiques cleanly (25 items in v7030)
const ANTIQUE_GROUPS = [
  {
    title: '🥾 鞋类与机动（3件）',
    ids: ['item_dc_force_boots', 'item_treads_of_ermacor', 'item_slippers_of_the_abyss']
  },
  {
    title: '⚔️ 物理输出与暴击攻速（11件）',
    ids: [
      'item_dc_minotaur_horn', 'item_dc_khanda', 'item_dc_paladin_sword',
      'item_dc_princes_knife', 'item_dc_havoc_hammer', 'item_dc_elven_tunic',
      'item_watchers_gaze', 'item_dc_vindicators_axe', 'item_dc_ballista',
      'item_dc_penta_edged_sword', 'item_dc_trident'
    ]
  },
  {
    title: '🔮 法系施法与功能辅助（7件）',
    ids: [
      'item_dc_timeless_relic', 'item_dc_spell_prism', 'item_wand_of_the_brine',
      'item_dc_telescope', 'item_dc_trickster_cloak', 'item_necronomicon_4',
      'item_dc_devils_will'
    ]
  },
  {
    title: '🛡️ 生存防御与全能属性（4件）',
    ids: [
      'item_dc_giants_ring', 'item_dc_apex',
      'item_dc_arcanists_armor', 'item_dc_vermillion_robe'
    ]
  }
];

function renderNode(id, size = 'md') {
  const it = items[id];
  if (!it) return '';
  const cls = it.kind === 'antique' ? 'tier-antique'
    : (Object.keys(it.heroes || {}).length > 0 ? 'tier-shop' : (it.recipe ? 'tier-mid' : 'tier-base'));
  return `
    <div class="node ${size} ${cls}">
      <div class="ic-wrap">
        <img src="${itemIconUri(id)}" alt="${esc(it.name)}" />
        ${it.totalCost ? `<span class="ic-cost">${fmtCost(it.totalCost)}</span>` : ''}
      </div>
      <div class="ic-name">${esc(it.name)}</div>
    </div>`;
}

function renderRecipeScroll(cost, size = 'md') {
  if (!cost) return '';
  return `
    <div class="node ${size} tier-scroll">
      <div class="ic-wrap">
        <img src="${RECIPE_ICON}" alt="卷轴" />
        <span class="ic-cost">${fmtCost(cost)}</span>
      </div>
      <div class="ic-name">卷轴</div>
    </div>`;
}

function renderSpecialChain(kind) {
  if (kind === 'dagon') {
    const d1 = items['item_dagon'];
    return `
      <div class="sub-row">
        <span class="sub-tag">前置连升</span>
        <div class="sub-flow">
          ${d1.recipe.components[0].map(c => renderMiniChip(c)).join('<span class="op-sm">+</span>')}
          <span class="op-sm">+</span>${renderMiniScroll(1100)}
          <span class="op-arrow">→</span>
          ${renderMiniChip('item_dagon', '达贡1级')}
          <span class="op-arrow">→ (+卷轴1100 × 4) →</span>
          ${renderMiniChip('item_dagon_5', '达贡5级(7,400)')}
        </div>
      </div>`;
  }
  if (kind === 'necro') {
    const n1 = items['item_necronomicon'];
    return `
      <div class="sub-row">
        <span class="sub-tag">前置连升</span>
        <div class="sub-flow">
          ${n1.recipe.components[0].map(c => renderMiniChip(c)).join('<span class="op-sm">+</span>')}
          <span class="op-sm">+</span>${renderMiniScroll(1250)}
          <span class="op-arrow">→</span>
          ${renderMiniChip('item_necronomicon', '死灵书1级')}
          <span class="op-arrow">→ (+卷轴1250 × 2) →</span>
          ${renderMiniChip('item_necronomicon_3', '死灵书3级(5,200)')}
        </div>
      </div>`;
  }
  return '';
}

function renderMiniChip(id, customLabel) {
  const it = items[id];
  if (!it) return '';
  const label = customLabel || it.name;
  const costStr = customLabel ? '' : `(${fmtCost(it.totalCost || it.cost)})`;
  return `
    <span class="mini-chip">
      <img src="${itemIconUri(id)}" alt="${esc(it.name)}" />
      <span>${esc(label)}${costStr ? `<em>${costStr}</em>` : ''}</span>
    </span>`;
}

function renderMiniScroll(cost) {
  if (!cost) return '';
  return `
    <span class="mini-chip scroll">
      <img src="${RECIPE_ICON}" alt="卷轴" />
      <span>卷轴<em>(${fmtCost(cost)})</em></span>
    </span>`;
}

function renderAntiqueCard(id) {
  const it = items[id];
  const [first, ...alts] = it.recipe.components;
  const heroCnt = (it.heroes?.antiques || []).length;
  const stats = (it.values || []).slice(0, 4).map(v => {
    const plus = v.plus || '';
    return `<span class="stat-pill">${esc(plus + v.value + ' ' + v.label)}</span>`;
  }).join('');

  const subs = collectSubRecipes(id);
  const subHtml = subs.length ? `
    <div class="sub-box">
      <div class="sub-title">底层散件拆解</div>
      ${subs.map(s => {
        if (s.special) return renderSpecialChain(s.special);
        const sit = s.item;
        const comps = sit.recipe.components[0];
        return `
          <div class="sub-row">
            ${renderMiniChip(sit.id)}
            <span class="op-eq">=</span>
            <div class="sub-flow">
              ${comps.map(c => renderMiniChip(c)).join('<span class="op-sm">+</span>')}
              ${sit.recipe.cost ? `<span class="op-sm">+</span>${renderMiniScroll(sit.recipe.cost)}` : ''}
            </div>
          </div>`;
      }).join('')}
    </div>` : '';

  const altHtml = alts.length ? `
    <div class="alt-row">
      <span class="alt-label">可选合成：</span>
      ${alts.map(grp => `<span class="alt-grp">${grp.map(c => renderMiniChip(c)).join('<span class="op-sm">+</span>')}</span>`).join('<span class="alt-sep">或</span>')}
    </div>` : '';

  return `
    <div class="card">
      <div class="card-head">
        <div class="head-left">
          <div class="main-ic">
            <img src="${itemIconUri(id)}" alt="${esc(it.name)}" />
          </div>
          <div>
            <div class="card-title">${esc(it.name)} <span class="en">${esc(it.nameEn)}</span></div>
            <div class="stat-row">${stats}</div>
          </div>
        </div>
        <div class="head-right">
          <div class="total-gold">🪙 ${fmtCost(it.totalCost)}</div>
          <div class="pool-badge">${heroCnt} 英雄池</div>
        </div>
      </div>
      <div class="formula-row">
        <div class="formula-parts">
          ${first.map(c => renderNode(c, 'md')).join('<span class="op-plus">+</span>')}
          ${it.recipe.cost ? `<span class="op-plus">+</span>${renderRecipeScroll(it.recipe.cost, 'md')}` : ''}
        </div>
        <span class="op-result">➜</span>
        ${renderNode(id, 'md')}
      </div>
      ${altHtml}
      ${subHtml}
    </div>`;
}

function buildPosterHtml(title, subtitle, bodyHtml) {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1640px;
    background: #0b0e14;
    color: #e6ebf5;
    font-family: "Microsoft YaHei", "PingFang SC", "Segoe UI", sans-serif;
    padding: 28px 30px 34px;
    -webkit-font-smoothing: antialiased;
  }
  .poster-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    padding: 18px 24px;
    margin-bottom: 22px;
    border-radius: 14px;
    background: linear-gradient(135deg, #1b1622 0%, #141926 55%, #1d1812 100%);
    border: 1px solid #3a3022;
    box-shadow: 0 8px 24px rgba(0,0,0,0.45);
  }
  .poster-header h1 {
    font-size: 30px;
    font-weight: 800;
    color: #f6d58e;
    letter-spacing: 0.5px;
    margin-bottom: 6px;
  }
  .poster-header .sub {
    font-size: 14px;
    color: #9ba7bf;
  }
  .legend {
    display: flex;
    gap: 14px;
    align-items: center;
    font-size: 13px;
    color: #cbd5e1;
  }
  .lg-dot {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .lg-dot i {
    display: inline-block;
    width: 12px;
    height: 12px;
    border-radius: 3px;
  }
  .sec-head {
    font-size: 19px;
    font-weight: 700;
    color: #f3cd7a;
    padding: 8px 14px;
    margin: 20px 0 12px;
    border-left: 4px solid #e0a938;
    background: linear-gradient(90deg, rgba(224,169,56,0.14), transparent);
    border-radius: 0 8px 8px 0;
  }
  .sec-head:first-of-type { margin-top: 4px; }
  .grid-2 {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
  }
  .grid-3 {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
  }
  .card {
    background: #131822;
    border: 1px solid #273044;
    border-top: 2px solid #c9963b;
    border-radius: 10px;
    padding: 13px 15px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .card.shop-card {
    border-top-color: #3b82f6;
    padding: 11px 13px;
    gap: 8px;
  }
  .card.mid-card {
    border-top-color: #64748b;
    padding: 10px 12px;
    gap: 7px;
  }
  .card-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 10px;
  }
  .head-left {
    display: flex;
    gap: 11px;
    align-items: center;
    min-width: 0;
  }
  .main-ic {
    width: 66px;
    height: 48px;
    border-radius: 6px;
    overflow: hidden;
    border: 2px solid #e0a938;
    background: #0a0d12;
    flex-shrink: 0;
    box-shadow: 0 2px 8px rgba(224,169,56,0.25);
  }
  .shop-card .main-ic {
    width: 56px;
    height: 41px;
    border-color: #4da6ff;
    box-shadow: 0 2px 8px rgba(77,166,255,0.2);
  }
  .mid-card .main-ic {
    width: 50px;
    height: 36px;
    border-color: #64748b;
    box-shadow: none;
  }
  .main-ic img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .card-title {
    font-size: 17px;
    font-weight: 700;
    color: #fff3d6;
    line-height: 1.25;
  }
  .shop-card .card-title { font-size: 15px; color: #e2eeff; }
  .mid-card .card-title { font-size: 14px; color: #dce4f0; }
  .card-title .en {
    font-size: 11px;
    font-weight: 400;
    color: #7c89a3;
    margin-left: 5px;
  }
  .stat-row {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-top: 4px;
  }
  .stat-pill {
    font-size: 11px;
    color: #b7c4db;
    background: #1c2333;
    border: 1px solid #2b354b;
    padding: 1px 6px;
    border-radius: 4px;
    white-space: nowrap;
  }
  .head-right {
    text-align: right;
    flex-shrink: 0;
  }
  .total-gold {
    font-size: 15px;
    font-weight: 800;
    color: #ffd060;
    white-space: nowrap;
  }
  .pool-badge {
    font-size: 11px;
    color: #93a2bd;
    margin-top: 2px;
  }
  .formula-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    background: #0d1119;
    border: 1px solid #1f2738;
    border-radius: 8px;
    padding: 8px 11px;
  }
  .formula-parts {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
  }
  .node {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 68px;
  }
  .node.sm { width: 58px; }
  .ic-wrap {
    position: relative;
    width: 52px;
    height: 38px;
    border-radius: 5px;
    overflow: hidden;
    border: 1.5px solid #475569;
    background: #080a0f;
  }
  .node.sm .ic-wrap { width: 44px; height: 32px; }
  .node.tier-antique .ic-wrap { border-color: #e0a938; }
  .node.tier-shop .ic-wrap { border-color: #4da6ff; }
  .node.tier-mid .ic-wrap { border-color: #94a3b8; }
  .node.tier-base .ic-wrap { border-color: #475569; }
  .node.tier-scroll .ic-wrap { border-color: #c28e36; }
  .ic-wrap img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .ic-cost {
    position: absolute;
    right: 0;
    bottom: 0;
    background: rgba(8,10,15,0.88);
    color: #ffd060;
    font-size: 10px;
    font-weight: 700;
    padding: 0 3px;
    line-height: 1.25;
    border-top-left-radius: 3px;
  }
  .ic-name {
    font-size: 11px;
    color: #d6deed;
    text-align: center;
    margin-top: 3px;
    line-height: 1.15;
    max-width: 72px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .op-plus, .op-result {
    font-size: 16px;
    font-weight: 700;
    color: #6b7892;
  }
  .op-result { color: #e0a938; font-size: 17px; }
  .alt-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 5px;
    font-size: 11px;
    color: #9fb0cc;
    padding: 0 2px;
  }
  .alt-label { color: #e5b95c; font-weight: 700; }
  .alt-grp { display: inline-flex; align-items: center; gap: 3px; }
  .alt-sep { color: #7c89a3; margin: 0 3px; }
  .sub-box {
    background: #0f141e;
    border: 1px dashed #29334a;
    border-radius: 7px;
    padding: 7px 10px;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .sub-title {
    font-size: 11px;
    font-weight: 700;
    color: #8293b3;
    letter-spacing: 0.3px;
  }
  .sub-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 5px;
    font-size: 11px;
  }
  .sub-tag {
    font-size: 10px;
    font-weight: 700;
    color: #fbbf24;
    background: rgba(251,191,36,0.12);
    border: 1px solid rgba(251,191,36,0.3);
    padding: 1px 5px;
    border-radius: 4px;
  }
  .sub-flow {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px;
  }
  .op-eq, .op-sm, .op-arrow {
    color: #6f7f9e;
    font-weight: 700;
    font-size: 11px;
  }
  .mini-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    background: #182030;
    border: 1px solid #2c3852;
    border-radius: 4px;
    padding: 1px 5px 1px 2px;
    font-size: 11px;
    color: #dbe4f3;
  }
  .mini-chip.scroll {
    border-color: #6b5326;
    background: #1e1910;
  }
  .mini-chip img {
    width: 24px;
    height: 17px;
    border-radius: 2px;
    object-fit: cover;
    display: block;
  }
  .mini-chip em {
    font-style: normal;
    color: #fbcf68;
    margin-left: 2px;
    font-size: 10px;
  }
  .poster-footer {
    margin-top: 18px;
    padding-top: 12px;
    border-top: 1px solid #222a3a;
    display: flex;
    justify-content: space-between;
    font-size: 12px;
    color: #7c89a3;
  }
</style>
</head>
<body>
  <div class="poster-header">
    <div>
      <h1>${esc(title)}</h1>
      <div class="sub">${esc(subtitle)}</div>
    </div>
    <div class="legend">
      <span class="lg-dot"><i style="background:#e0a938"></i>古董(25)</span>
      <span class="lg-dot"><i style="background:#4da6ff"></i>商店大件</span>
      <span class="lg-dot"><i style="background:#94a3b8"></i>中间件</span>
      <span class="lg-dot"><i style="background:#475569"></i>基础散件</span>
      <span class="lg-dot"><i style="background:#c28e36"></i>卷轴(需商店刷出购买)</span>
    </div>
  </div>
  ${bodyHtml}
  <div class="poster-footer">
    <span>数据源：迷乱奇境 Midway of Madness（游戏版本 ${D.meta.gameVersion} · 更新日期 ${D.meta.built}）</span>
    <span>提示：带价格的“卷轴”需在商店刷出并单独购买，建议留足金币避免卡件</span>
  </div>
</body>
</html>`;
}

// Verify all antiques are included
const usedAntiques = new Set(ANTIQUE_GROUPS.flatMap(g => g.ids));
const expectedAntiques = Object.values(items).filter(x => x.kind === 'antique').map(x => x.id);
const missingAntiques = expectedAntiques.filter(id => !usedAntiques.has(id));
if (missingAntiques.length) {
  console.error('MISSING ANTIQUES:', missingAntiques);
  process.exit(1);
}

// 1. Build Antiques Poster
let antiquesBody = '';
for (const grp of ANTIQUE_GROUPS) {
  antiquesBody += `<div class="sec-head">${esc(grp.title)}</div>`;
  antiquesBody += `<div class="grid-2">${grp.ids.map(renderAntiqueCard).join('')}</div>`;
}
const posterAntiquesHtml = buildPosterHtml(
  `DOTA2 迷乱奇境 · 古董合成全图鉴（${expectedAntiques.length}件）`,
  `含全部${expectedAntiques.length}件古董的完整合成公式、卷轴价格、可选配方及底层散件拆解（使用游戏内原版装备图标）`,
  antiquesBody
);
fs.writeFileSync(path.join(OUT_DIR, 'poster_antiques.html'), posterAntiquesHtml, 'utf8');

// 2. Build Shop Items + Key Intermediates Poster
const SHOP_GROUPS = [
  {
    title: '🥾 鞋类与团队光环（5件）',
    ids: [
      'item_dc_boots_of_bearing', 'item_guardian_greaves', 'item_berserkers_sabatons',
      'item_assault', 'item_ristuls_devotion'
    ]
  },
  {
    title: '⚔️ 物理输出与暴击攻速（11件）',
    ids: [
      'item_bfury', 'item_sange_and_yasha', 'item_manta',
      'item_butterfly', 'item_monkey_king_bar', 'item_greater_crit', 'item_mjollnir',
      'item_harpoon', 'item_hydras_breath', 'item_satanic', 'item_swift_blink'
    ]
  },
  {
    title: '🔮 法系施法与功能控制（13件）',
    ids: [
      'item_hurricane_pike', 'item_gungir', 'item_bloodstone', 'item_crellas_crozier',
      'item_refresher', 'item_octarine_core', 'item_ethereal_blade', 'item_caduceus',
      'item_devastator', 'item_starforge', 'item_bloodthorn', 'item_wind_waker',
      'item_arcane_blink'
    ]
  },
  {
    title: '🛡️ 生存防御、属性对剑与特殊（8件）',
    ids: [
      'item_black_king_bar', 'item_shivas_guard', 'item_ultimate_scepter', 'item_moon_shard',
      'item_kaya_and_sange', 'item_yasha_and_kaya', 'item_skadi', 'item_overwhelming_blink'
    ]
  }
];

function renderCompactCard(id, cardCls = 'shop-card') {
  const it = items[id];
  const [first, ...alts] = it.recipe.components;
  const stats = (it.values || []).slice(0, 3).map(v => {
    const plus = v.plus || '';
    return `<span class="stat-pill">${esc(plus + v.value + ' ' + v.label)}</span>`;
  }).join('');

  // Show direct sub-breakdown for non-base components (1 line concise)
  const nonBase = [...new Set(first.filter(c => items[c]?.recipe))];
  const subLine = nonBase.length ? `
    <div class="sub-box" style="padding:5px 8px;gap:3px">
      ${nonBase.map(cid => {
        const cit = items[cid];
        const cc = cit.recipe.components[0];
        return `<div class="sub-row">
          ${renderMiniChip(cid)}
          <span class="op-eq">=</span>
          <div class="sub-flow">
            ${cc.map(x => renderMiniChip(x)).join('<span class="op-sm">+</span>')}
            ${cit.recipe.cost ? `<span class="op-sm">+</span>${renderMiniScroll(cit.recipe.cost)}` : ''}
          </div>
        </div>`;
      }).join('')}
    </div>` : '';

  const altHtml = alts.length ? `
    <div class="alt-row"><span class="alt-label">可选：</span>${alts.map(g => g.map(c => esc(items[c]?.name || c)).join('+')).join(' / ')}</div>` : '';

  return `
    <div class="card ${cardCls}">
      <div class="card-head">
        <div class="head-left">
          <div class="main-ic">
            <img src="${itemIconUri(id)}" alt="${esc(it.name)}" />
          </div>
          <div>
            <div class="card-title">${esc(it.name)}</div>
            <div class="stat-row">${stats}</div>
          </div>
        </div>
        <div class="head-right">
          <div class="total-gold">🪙 ${fmtCost(it.totalCost)}</div>
        </div>
      </div>
      <div class="formula-row" style="padding:6px 8px">
        <div class="formula-parts" style="gap:4px">
          ${first.map(c => renderNode(c, 'sm')).join('<span class="op-plus" style="font-size:13px">+</span>')}
          ${it.recipe.cost ? `<span class="op-plus" style="font-size:13px">+</span>${renderRecipeScroll(it.recipe.cost, 'sm')}` : ''}
        </div>
        <span class="op-result" style="font-size:14px">➜</span>
        ${renderNode(id, 'sm')}
      </div>
      ${altHtml}
      ${subLine}
    </div>`;
}

// Verify all 44 shop pool items are included
const usedShopIds = new Set(SHOP_GROUPS.flatMap(g => g.ids));
const expectedShop = Object.values(items).filter(x => x.kind === 'item' && x.recipe && Object.keys(x.heroes||{}).length > 0).map(x => x.id);
const missingShop = expectedShop.filter(id => !usedShopIds.has(id));
if (missingShop.length) {
  console.error('MISSING SHOP ITEMS:', missingShop);
  process.exit(1);
}

let shopBody = '';
for (const grp of SHOP_GROUPS) {
  shopBody += `<div class="sec-head">${esc(grp.title)}</div>`;
  shopBody += `<div class="grid-3">${grp.ids.map(id => renderCompactCard(id, 'shop-card')).join('')}</div>`;
}

// Key intermediate recipes section (all meaningful intermediates + relocated components)
const MID_IDS = [
  'item_dc_vambrace', 'item_bracer', 'item_wraith_band', 'item_null_talisman',
  'item_falcon_blade', 'item_consecrated_wraps', 'item_desolator', 'item_crimson_guard',
  'item_pipe', 'item_radiance', 'item_meteor_hammer',
  'item_power_treads', 'item_phase_boots', 'item_arcane_boots', 'item_dc_tranquil_boots',
  'item_sange', 'item_yasha', 'item_kaya', 'item_dragon_lance',
  'item_aether_lens', 'item_force_staff', 'item_pers', 'item_soul_booster',
  'item_vanguard', 'item_buckler', 'item_headdress', 'item_ring_of_basilius',
  'item_armlet', 'item_lesser_crit', 'item_maelstrom', 'item_mask_of_madness',
  'item_oblivion_staff', 'item_orchid', 'item_witch_blade', 'item_mage_slayer',
  'item_vladmir', 'item_mekansm', 'item_ancient_janggo', 'item_veil_of_discord',
  'item_glimmer_cape', 'item_solar_crest', 'item_pavise', 'item_cyclone',
  'item_rod_of_atos', 'item_phylactery', 'item_echo_sabre', 'item_specialists_array',
  'item_vampire_fangs', 'item_pelt_of_the_old_wolf', 'item_broom_handle',
  'item_dc_enchanted_quiver', 'item_dc_keen_optic', 'item_dc_fairy_trinket', 'item_dc_quickening_charm',
  'item_dagon', 'item_necronomicon'
];
shopBody += `<div class="sec-head">🔧 常用合成中间件与组件速查（${MID_IDS.length}件过渡装备）</div>`;
shopBody += `<div class="grid-3">${MID_IDS.map(id => renderCompactCard(id, 'mid-card')).join('')}</div>`;

const totalShopPoster = expectedShop.length + MID_IDS.length;
const posterShopHtml = buildPosterHtml(
  `DOTA2 迷乱奇境 · 商店大件与中间件合成表（${totalShopPoster}件）`,
  `包含全部${expectedShop.length}件英雄池可合成商店大件 + ${MID_IDS.length}件过渡中间件的图标配方与拆解`,
  shopBody
);
fs.writeFileSync(path.join(OUT_DIR, 'poster_shop.html'), posterShopHtml, 'utf8');

console.log('Generated poster_antiques.html and poster_shop.html successfully!');
