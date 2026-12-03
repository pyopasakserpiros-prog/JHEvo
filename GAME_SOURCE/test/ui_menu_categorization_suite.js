'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');

function makeStubEl(id) {
  const classes = new Set();
  return {
    id,
    innerHTML: '',
    textContent: '',
    value: '',
    title: '',
    style: { setProperty() {} },
    scrollTop: 0,
    scrollLeft: 0,
    onclick: null,
    onchange: null,
    oninput: null,
    addEventListener() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { top: 0, bottom: 90, left: 0, right: 400 }; },
    classList: {
      add(c) { classes.add(c); },
      remove(c) { classes.delete(c); },
      toggle(c, force) {
        if (force === undefined) { if (classes.has(c)) classes.delete(c); else classes.add(c); }
        else if (force) classes.add(c);
        else classes.delete(c);
      },
      contains(c) { return classes.has(c); }
    }
  };
}

const g = require('./load.js');
const els = new Map();
g.document = {
  getElementById(id) {
    if (!els.has(id)) els.set(id, makeStubEl(id));
    return els.get(id);
  },
  querySelector() { return null; },
  querySelectorAll() { return []; },
  createElement(tag) { return makeStubEl(tag); },
  body: makeStubEl('body')
};
require('../js/ui.js');

const { SIM, UI, EXPED } = g;

console.log('=== UI Menu Categorization & Usability Suite ===');

// [1/5] index.html structural invariants: 40 script tags, 7 #hudBottom buttons, #shExpand + #shClose
{
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  const scripts = html.match(/<script\s+src="[^"]+"\s*><\/script>/g) || [];
  assert.strictEqual(scripts.length, 40, 'index.html must keep exact 40 script tags');
  const navMatches = html.match(/data-nav="[^"]+"/g) || [];
  assert.strictEqual(navMatches.length, 7, 'index.html #hudBottom must keep exact 7 nav buttons');
  assert(html.includes('id="shExpand"'), 'index.html must include #shExpand toggle');
  assert(html.includes('id="shClose"'), 'index.html must preserve #shClose');
  console.log('PASS [1/5] index.html structure & 40-script lock verified');
}

// [2/5] UI.TAB_GROUPS 100% coverage & zero duplicates across all 5 multi-tab drawers
{
  const W = SIM.create('ui-menu-cats', { masterIdx: 0 });
  UI.G = { W, R: { selected: W.npcs[0].id, cam: { x: 180, y: 122, z: 1 }, vw: 800, vh: 600, opts: {} }, speed: 1, acc: 0, opts: { quality: 'auto' } };

  const expectedCounts = { sect: 13, npc: 15, world: 10, lore: 8, edit: 7 };
  for (const [sheet, expectedLen] of Object.entries(expectedCounts)) {
    if (sheet === 'npc') UI.openNpc(W.npcs[0].id);
    else UI.open(sheet);
    const actualTabIds = UI.tabs.map(t => t[0]);
    assert.strictEqual(actualTabIds.length, expectedLen, `${sheet} must expose ${expectedLen} tabs`);
    const groups = UI.TAB_GROUPS[sheet];
    assert(Array.isArray(groups) && groups.length >= 3, `${sheet} must define >= 3 tab categories`);
    const flatGrouped = [];
    groups.forEach(grp => grp.tabs.forEach(id => flatGrouped.push(id)));
    assert.strictEqual(new Set(flatGrouped).size, flatGrouped.length, `${sheet} categories must not duplicate tabs`);
    for (const id of actualTabIds) {
      assert(flatGrouped.includes(id), `${sheet} tab '${id}' must belong to a category`);
    }
  }
  const worldGeo = UI.TAB_GROUPS.world[0];
  assert(worldGeo.tabs.includes('map') && worldGeo.tabs.includes('polities'), 'world category 1 must keep map & polities together');
  console.log('PASS [2/5] UI.TAB_GROUPS covers 100% of sect/npc/world/lore/edit tabs without duplicates');
}

// [3/5] Two-tier #shTabs rendering, "☰ ทุกหมวด" directory mode & programmatic UI.tab sync
{
  const W = SIM.create('ui-menu-render', { masterIdx: 0 });
  UI.G = { W, R: { selected: W.npcs[0].id, cam: { x: 180, y: 122, z: 1 }, vw: 800, vh: 600, opts: {} }, speed: 1, acc: 0, opts: { quality: 'auto' } };
  const shTabs = g.document.getElementById('shTabs');

  UI.open('sect', 'stockItems');
  assert(shTabs.innerHTML.includes('data-cat="econ"'), 'sect stockItems activates econ category');
  assert(shTabs.innerHTML.includes('data-t="stockItems" class="on"'), 'active tab pill marked .on');
  assert(shTabs.innerHTML.includes('data-cat-all="1"'), 'directory toggle button rendered');

  UI._tabAllOpen = true;
  UI.renderSheetTabs();
  assert(shTabs.innerHTML.includes('sh-cat-grid'), 'directory mode renders sh-cat-grid');
  for (const tid of ['over', 'peaks', 'stockItems', 'library', 'bld']) {
    assert(shTabs.innerHTML.includes('data-t="' + tid + '"'), 'directory mode exposes tab ' + tid);
  }

  UI._tabAllOpen = false;
  UI.tab = 'library';
  UI.render();
  assert(shTabs.innerHTML.includes('data-t="library" class="on"'), 'programmatic UI.tab syncs #shTabs');

  // Dynamic Canon Facts label in lore
  UI.open('lore', 'eras');
  const expectedFacts = EXPED.LIVING_LORE.CANON_FACTS.length;
  assert(UI.tabs.some(t => t[0] === 'living' && t[1].includes(String(expectedFacts))), 'lore living tab shows dynamic canon fact count');
  console.log('PASS [3/5] Two-tier #shTabs, directory grid & programmatic sync verified');
}

// [4/5] Zero W.rng mutation across all tabs, zero W mutation on reorganized views, and idempotent second sweep across all drawers + category toggles
{
  const W = SIM.create('ui-menu-purity', { masterIdx: 0 });
  UI.G = { W, R: { selected: W.npcs[0].id, cam: { x: 180, y: 122, z: 1 }, vw: 800, vh: 600, opts: {} }, speed: 1, acc: 0, opts: { quality: 'auto' } };
  const rngBefore = JSON.stringify(W.rng.getState());
  const snapFresh = SIM.serialize(W);

  // Strict zero W mutation on fresh W for reorganized pure-read views
  for (const sheet of ['people', 'log', 'lore', 'menu']) {
    UI.open(sheet);
    for (const [tid] of UI.tabs) {
      UI.tab = tid;
      UI.render();
      assert(g.document.getElementById('shBody').innerHTML.length > 0, `${sheet}:${tid} rendered empty`);
    }
  }
  assert.strictEqual(SIM.serialize(W), snapFresh, 'people/log/lore/menu tabs must never mutate fresh W');

  // Sweep remaining sheets (first pass may trigger pre-existing lazy ensure* defaults, but never W.rng)
  const sweepAll = () => {
    for (const sheet of ['people', 'sect', 'log', 'world', 'lore', 'menu', 'edit']) {
      UI.open(sheet);
      for (const [tid] of UI.tabs) {
        UI.tab = tid;
        UI._tabAllOpen = true;
        UI.renderSheetTabs();
        UI._tabAllOpen = false;
        UI.render();
        assert(g.document.getElementById('shBody').innerHTML.length > 0, `${sheet}:${tid} rendered empty`);
      }
    }
    UI.openNpc(W.npcs[0].id);
    for (const [tid] of UI.tabs) {
      UI.tab = tid;
      UI._tabAllOpen = true;
      UI.renderSheetTabs();
      UI._tabAllOpen = false;
      UI.render();
      assert(g.document.getElementById('shBody').innerHTML.length > 0, `npc:${tid} rendered empty`);
    }
  };

  sweepAll();
  assert.strictEqual(JSON.stringify(W.rng.getState()), rngBefore, 'First sweep across all UI tabs must never consume W.rng');

  // Idempotency check: second full sweep + directory toggle causes zero W or W.rng mutation
  const snapStable = SIM.serialize(W);
  sweepAll();
  assert.strictEqual(JSON.stringify(W.rng.getState()), rngBefore, 'Second sweep across all UI tabs must never consume W.rng');
  assert.strictEqual(SIM.serialize(W), snapStable, 'Repeated UI tab & category sweeps must never mutate W');
  console.log('PASS [4/5] Zero W.rng mutation & idempotent zero-W-mutation across all drawer tabs and category toggles');
}

// [5/5] Clean People summary strip, Log collapsible filter drawer & Menu sections preserved
{
  const W = SIM.create('ui-menu-views', { masterIdx: 0 });
  UI.G = { W, R: { selected: W.npcs[0].id, cam: { x: 180, y: 122, z: 1 }, vw: 800, vh: 600, opts: {} }, speed: 1, acc: 0, opts: { quality: 'auto' } };

  UI.open('people', 'rank');
  const pplHtml = g.document.getElementById('shBody').innerHTML;
  assert(pplHtml.includes('people-summary-strip') && pplHtml.includes('id="pq"'), 'People view has summary strip & #pq search');

  UI.logFilters = null;
  UI.open('log', 'all');
  const logHtml = g.document.getElementById('shBody').innerHTML;
  assert(logHtml.includes('ui-filter-details') && logHtml.includes('id="worldChronicleSearch"'), 'Log view has collapsible filters & live search');

  UI.open('menu', 'main');
  const menuMain = g.document.getElementById('shBody').innerHTML;
  assert(menuMain.includes('data-do="save"') && menuMain.includes('data-do="import"'), 'Menu main preserves save/import controls');

  UI.open('menu', 'set');
  const menuSet = g.document.getElementById('shBody').innerHTML;
  assert(menuSet.includes('id="gfxQualitySel"') && menuSet.includes('data-set="autosave"'), 'Menu settings preserves graphics & toggles');
  console.log('PASS [5/5] People, Log & Menu organized views verified');
}

console.log('✅ ALL UI MENU CATEGORIZATION & USABILITY CHECKS PASSED!');
