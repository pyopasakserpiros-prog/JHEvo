# Patch Report: UI Menu Categorization & Usability Overhaul (`JS2-v3.17.0`)

- **Base Commit (`main`):** `381c285` (`JS2-v3.17.0: release audit bugfixes, Path #59 parity, offline bundle & docs`)
- **Branch:** `ui-menu-categorization-js2-v3.17.0`
- **Hard Locks Preserved:**
  - `AGENTS.md`: SHA-256 `f8f0e6cb90f0ad4b3524b204f7ede97f351c0dac1540cd96c40723c888af0fb4` (UNMODIFIED)
  - `GAME_SOURCE/js/human_core.js`: SHA-256 `a0d393284fb4b136848e5b80e12f3edd2c4f9437c419c793c2a7e75d881c0542` (`HC.FINGERPRINT === '155:2f9c9dd7'`, UNMODIFIED)
  - `GAME_SOURCE/index.html`: Exact `40` `<script src=...>` tags and `7` `data-nav=` `#hudBottom` buttons preserved

## Summary of Changes

1. **Two-Tier Tab Categorization & Quick Directory (`GAME_SOURCE/js/ui.js`, `GAME_SOURCE/css/style.css`):**
   - Added `UI.TAB_GROUPS` organizing all sub-tabs across the 5 heavy drawers while preserving `UI.tabs` as the full flat array for backward compatibility:
     - `sect` (13 tabs → 4 categories): `gov` (`over`, `council`, `policy`, `posts`), `peaks_dao` (`peaks`, `lineage`, `dao`, `visuals`), `econ` (`stockItems`, `stock`, `shop`), `lib_bld` (`library`, `bld`)
     - `npc` (15 tabs → 4 categories): `core` (`ov`, `meridian`, `sub`, `elem`), `martial` (`tech`, `bag`, `pets`), `traits` (`self`, `body`, `mind`, `skill`), `social` (`lineage`, `rel`, `life`, `cmp`)
     - `world` (10 tabs → 4 categories): `geo` (`map`, `polities` kept together in category 1), `travel` (`exp`, `visitors`, `clues`), `explore` (`disc`, `content`, `ecology`), `sects` (`sects`, `hist`)
     - `lore` (8 tabs → 3 categories): `epochs` (`eras`, `chaos_e0_e1`, `chronicles`), `world_hist` (`empires`, `figures`, `living` with dynamic `EXPED.LIVING_LORE.CANON_FACTS.length`), `myth` (`cosmos`, `arsenal`)
     - `edit` (7 tabs → 3 categories): `npc_pet` (`char`, `pet`), `items` (`spawn`, `bag`), `world_bak` (`dip`, `sanctum`, `backup`)
   - Updated `UI.renderSheetTabs()`, `UI.open()`, `UI.close()`, and `UI.render()` to render `.sh-cat-row` + `.sh-tab-row` + **"☰ ทุกหมวด"** (`data-cat-all="1"`) toggling a full `.sh-cat-grid` directory, remember the last visited tab per category (`UI._lastTabByCat`), and sync `#shTabs` on programmatic `UI.tab` changes without adding any new `data-do` actions (strictly Observer-Only).

2. **Mobile & Desktop Drawer Usability (`GAME_SOURCE/index.html`, `GAME_SOURCE/js/ui.js`, `GAME_SOURCE/css/style.css`):**
   - Added `#shExpand` (`⤢`) before `#shClose` in `#shHead` to toggle `#sheet.expanded` (`UI._sheetExpanded`).
   - `UI.rPeople()`: Added `.people-summary-strip` chip bar above `#pq`.
   - `UI.rLog()`: Wrapped redundant multi-select `.log-filter-bar` and World Chronicle filter chip groups into collapsible `<details class="ui-filter-details">` drawers (auto-open when filters are active), while keeping `#worldChronicleSearch` and `📖 พงศาวดารสำนัก` immediately accessible.
   - `UI.rMenu()`: Added organized section dividers and save-slot status chips (`มีข้อมูล` / `ว่าง`) while preserving all `id`, `data-set`, and `data-do` hooks.

3. **Docs, Skills & Regression Coverage:**
   - Added 5-part regression suite `GAME_SOURCE/test/ui_menu_categorization_suite.js`.
   - Updated `.agents/skills/game-ui-ux/SKILL.md` and `project_status_and_ai_onboarding.md`.
   - Rebuilt offline bundle `GAME_SOURCE/JianghuSect_single.html` (`48,916,014` bytes).

## Verification Results

- `node --check GAME_SOURCE/js/ui.js GAME_SOURCE/test/ui_menu_categorization_suite.js`: **PASS**
- `node GAME_SOURCE/test/ui_menu_categorization_suite.js`: **5/5 PASS** (`✅ ALL UI MENU CATEGORIZATION & USABILITY CHECKS PASSED!`)
- Existing Node.js UI & system regression suites (run on the exact `ui.js` / `index.html` / `style.css` / `JianghuSect_single.html` state): **37/37 PASS** (`npc_sheet_tabs_suite`, `phase2_edit_hub_inventory`, `phase3_stock_distribution_log`, `edithub_crosssect_progression_suite`, `ui_content`, `world_atlas`, `world_atlas_standalone`, `lineage_history`, `lineage_chronicle`, `ancestor_profile`, `v260_living_chronicle_and_reporting_suite`, `v3100`–`v3170`, `v520`–`v580`, `v400`, `v410`, `lore_compendium_v380_suite`, `living_lore_v310_suite`, `observer_autonomy_suite`, `necro_paths_v397_suite`, `v397_comprehensive_audit_bugfix_suite`, `epithets_living_jianghu_suite`, `speed_controls`, `time_controls`)
- Offline bundle & schema/lore gates:
  - `node GAME_SOURCE/tools/build_single.js`: **PASS** (`48,916,014` bytes)
  - `core_lock.js`: **PASS**
  - `standalone.js`: **PASS**
  - `validate_data_schema.js`: **PASS (`Errors: 0, Warnings: 0`)**
  - `lint_lore_archive.js`: **PASS (`Errors: 0, Warnings: 0`)**
- **Environment Limitation:** Headless Termux has no Chromium binary (`Error: No Chromium executable found`); browser suites await verification on a machine with Chromium installed.
