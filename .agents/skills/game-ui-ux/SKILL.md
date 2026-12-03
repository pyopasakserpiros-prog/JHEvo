---
name: game-ui-ux
description: Use when changing JianghuSect UI, inventory, item icons, NPC sheets, world panels or Edit Hub.
origin: jianghusect-custom
category: ui-ux-design
---

# JianghuSect Evolution — Wuxia UI/UX, Sprite Atlas & Edit Hub Blueprint (`js/ui.js`, `js/render.js`, `css/style.css`)

Wild beasts on the sect map use `Render.resolveWildBeastArt` and `Render.methods.drawWild` for both roaming wildlife and active wild foes. Use the existing species ID overrides for anatomy, trim and color, with a family fallback for future species. Live raid grade adds distinct scale, aura rings and three phases through the read-only wild renderer. The pulse warning uses the actual simulation radius. The wildlife list's existing `focus-wild-fight` camera action accepts a beast ID to inspect a specific boss before or during a fight. Fight HP bars and names are anchored above the body and stay upright when it faces left. See the [wild beast model report](../../../PATCH_REPORTS/WILD_BEAST_MODELS_JS2_V2_6_0.md).

For eighteen ordinary regional companions, `Render.drawRegionalCompanion` shares path geometry with `Render.regionalCompanionSvg` and `UI.regionalCompanionCard`. The card shows live tier, age, readiness, trade-offs, and recorded encounter locations. Travel poses use `EXPED.travelMount` when the assigned animal is available and the owner is on the expedition path, or the active `AI.goTo` aerial route for sword flight. [Implementation](../../../PATCH_REPORTS/REGIONAL_COMPANIONS_JS2_V2_6_0.md)

Curated companion art is shared by the map, nursery, and profile through the sovereign companion renderer. Mythic lineages distinguish silhouettes and accessories by family, then grow visual scale and effect layers by age and grade. See [lineage report](../../../PATCH_REPORTS/MYTHIC_COMPANION_LINEAGES_JS2_V2_6_0.md).

> **Current baseline 4.1.0 (updated from 2.0.28–3.6.0):** This project-specific skill contains historical material from earlier versions. The targeted corrections below do not certify every older formula or API. Before implementing, verify the relevant behavior against current source and tests; use `project_status_and_ai_onboarding.md` for the current feature inventory and `AGENTS.md` for project rules.

This skill governs the DOM drawers, HUD, 104-cell item sprite atlas and illustrated stock atlas, responsive Grid/List inventory, Single-Pass Positional Log Linkifier, NPC Inspection Sheet, Sect Management Sheet, Mentorship & Jianghu panels, and Player Edit Hub (`SECT.EDITOR` + `UI.rEdit`) in **JianghuSect Evolution (สำนักยุทธ์เจียงหู) v2.0.17**.

---

## 1. Core UI Architecture (`js/ui.js` — `g.UI`)

### 1.1 State & Event Delegation (`js/ui.js` lines 8–30, 410–460)
- **Global UI State (`UI`):**
  - `UI.G`: reference to main game loop (`G.W`, `G.R`, `G.speed`, `G.acc`).
  - `UI.sheet`: active drawer (`'people'`, `'sect'`, `'log'`, `'world'`, `'edit'`, `'menu'`, `'npc'`, `'building'`, `'visitor'`, `'clue'`).
  - `UI.tab`: active sub-tab within the open drawer.
  - `UI.SPEEDS`: `[0, 1, 2, 4, 8, 16, 32, 48]`.
- **Single-Listener Action Delegation (`$('shBody').addEventListener('click', ...)` lines 419–435):**
  - `[data-do]` → `UI.doAction(dataset.do, dataset.arg)`
  - `[data-npc]` → `UI.openNpc(dataset.npc)`
  - `[data-bld]` → `UI.openBuilding(dataset.bld)`
  - `[data-visitor]` → `UI.openVisitor(dataset.visitor)`
  - `[data-clue]` → `UI.openClue(dataset.clue)`
- **HUD Throttling (`UI.updateHud(force)` lines 430–450):**
  - Throttled to `250 ms` (`now - UI.lastHud < 250`) unless `force === true`.
  - Updates `#dateTxt`, `#speedBar`, `#resRow` (Spirit Stones, Food = `meal + grain * 3`, Occupancy `pop/cap`, Fame, Raid warning badge), and `#selInfo` (selected NPC mini-card showing `sel.why[0][0]` top AI utility reason).

### 1.2 Item Sprite Atlas & Responsive Grid (`js/ui.js` lines 52–176)
- **Item sprite sheet (`ITEM_ATLAS_URI`, `ITEM_ATLAS_CELLS`):**
  - Every item/material/pill/equipment/crystal/manual resolves deterministically via `UI.resolveItemAtlasCell(item)` to `{ cell, row, col, key }` (falling back to `ITEM_ATLAS_BY_KEY.FALLBACK_GENERIC` only if uncategorized).
  - Supports all 10 weapon classes (`SWORD`, `BLADE`, `SPEAR`, `FIST`, `BOW`, `STAFF`, `FOCUS`, `ZITHER`, `BRUSH`, `WHIP`), 3 armor slots, 4 accessory types, 21 Legendary Relics, 12 path crystals, and medicine/catalyst tiers.
  - Rendered via `UI.renderAtlasIconHtml(item, sizePx)`; inspect the current atlas data for actual dimensions and fallback mapping. The sect stock also uses an illustrated collection atlas.
- **Viewport-Adaptive Grid Pagination (`UI.calcGridPageSize()` lines 169–175):**
  - `cols`: `10` (`vw >= 960`), `8` (`vw >= 600`), `6` (`vw >= 400`), `5` (`vw < 400`).
  - `rows`: `2` (`vh < 680`), `3` (`vh >= 680`).
  - `perPage = cols * rows` for views using this helper. The separate sect stock (`stockItems`) has its own fixed six-column, 24-item page; test small screens rather than assuming zero overflow.

### 1.3 Single-Pass Positional Log Linkifier (`UI.linkify` lines 185–399)
- Converts entity names in log strings (`W.log`) into interactive `<a class="link-ref ...">` anchors without double-wrapping or corrupting HTML:
  - Supports `npc` (`data-npc`), `bld` (`data-bld`), `visitor` (`data-visitor`), and `clue` (`data-clue`).
  - Disambiguates NPCs sharing the same given name by appending surname `(' (' + ref.surname + ')')`.
  - Appends `<span class="log-ref-chips">` for any referenced entity IDs not matched verbatim in text.

---

## 2. Drawer & Tab Specifications (`js/ui.js`)

### 2.1 NPC Inspection Sheet (`UI.openNpc(id)` / `UI.rNpc()`)
- Displays full portrait (`Render.portrait`), Cultivation Path (`12 Paths`) & Subpath (`96 Subpaths`), 69 Specialization Tracks, Spiritual Roots (`1–4` roots + aggregate grade), Elemental Mastery bars (`ELEM.ORDINARY_ELEMENTS` + `SPECIAL_ELEMENTS`), 12 Composite Combat Stats (`STATS.get`), Active Timed Buffs (`12 buffs` with remaining minutes `b.until - W.t`), Equipment & Resonance Set badges (`MARTIAL.evaluateResonanceSet` and `MARTIAL.evaluateLegendaryRelicResonance`), Spirit Beast Companions (`npc.pets`), Personal Bag (`renderPersonalBagSection`), Mentorship section (Master `n.mentorId`, Apprentices `n.apprenticeIds`, Heritage Art nominate/coach controls), Cognition/Aspiration/Goals (`COG`), and 12-Layer `HC` stat bars (`statLayer`).

### 2.2 Sect & World Sheets (`UI.rSect()` / `UI.rWorld()`)
- **Sect Sheet (`UI.rSect`):**
  - Overview, Sect Stock (`W.sect.stock` Grid/List + Inventory Intelligence badges), Alchemy/Forge Crafting queues & Catalyst Refinement (`ECO.REFINEMENT_CATALYSTS` T1–T7 + Relic Star Attunement 1–3 ★), 22 registered sect posts (`SECT.POST_IDS`), Welfare & CP Ledger (`CPE.S(W)`), Celestial Tribulation & Ancestral Shrine, Sect Heritage Arts (`SECT.MENTORSHIP`), and Specialist Sect Facilities.
- **World Sheet (`UI.rWorld`):**
  - `240×192` World Map regions, Expeditions & Caravans (`EXPED`), 12-Floor Nine-Dao Pagoda (`EXPLORE.NINE_DAO_PAGODA`), Five-Elemental Realms (`EXPLORE.ELEMENTAL_REALMS`), Ancient Sanctums (`EXPLORE`), Living Jianghu & Karma Bonds (`SECT.JIANGHU`), Sworn Ally Raid Calling, Cross-Sect Diplomacy & Rival Sects (`W.world.sects`), and Political Events (`W.world.politicalEvents`).

### 2.3 Edit Hub (`UI.rEdit()` & `SECT.EDITOR` in `js/sect.js`)
- **6 Edit Hub Tabs (`UI.tab`):**
  1. **`char` (Character Editor):** Edit Cultivation Path/Subpath/Stage/XP, Specialization Track, Stones/CP/Merit/Satisfaction, Spiritual Roots (`1–4` roots, elements, grades), Elemental Mastery (`0–100` + Special Element unlocks), and all 9 `SECT.EDITOR.EDITABLE_GROUPS` (`personality`, `values`, `interests`, `aptitudes`, `affinities`, `physiology`, `intellect`, `social`, `skills`) with live preview (`SECT.EDITOR.previewCharacterEdit`) and Undo stack (`W._editUndoStack`).
  2. **`pet` (Spirit Beasts, Timed Buffs, Mech/Karma & Doctrine):** Spawn/awaken/feed/breed Spirit Beasts (`SECT.EDITOR.petState`), cast any of the 12 Timed Buffs (`STATS.BUFF_CATALOG`), edit `MECH_PUPPET` / `KARMA_SAMSARA` state, configure `W.sect.supportDoctrine`, and upgrade Specialist Facilities.
  3. **`spawn` (Paginated Universal Spawner):** Search and filter the runtime catalog through `SECT.EDITOR.catalogPaginated` by destination (`sect` or `npc`), `kind`, `tier`, `element`, `rarity`, and page size (`40/80/150`). Kind and rarity choices come from the actual catalog facets rather than a fixed UI list; the current catalog includes 12 kinds and Common, Uncommon, Refined, Rare, Exceptional, Legendary, and Transcendent grades. Each result shows its grade. Keep `PATH_MANUAL` and `PATH_CRYSTAL` visible as distinct kinds. Actions include **✨ เสก** (`spawn-item`), **⚔️ เสก+สวมใส่** (`spawn-equip-item`), and **📖 ถ่ายทอด** (`spawn-teach-item`).
  4. **`bag` (Personal Bag Inspector):** Inspect, equip, unequip, repair (`ECO.repairGear`), or transfer items in the target NPC's bag.
  5. **`dip` (Diplomacy & Political Events Hub):** Adjust rival sect `attitude` (`-100..100`), sign/clear treaties (`VASSAL_TREATY` etc.), reset cooldowns, trigger instant exchange caravans or envoy duels (`normal`/`win`/`loss`), and spawn/resolve Political Events.
  6. **`sanctum` (Ancient Sanctums, Pagoda & Catalysts Hub):** Unlock/clear sanctums, Nine-Dao Pagoda floors (`1–12`), grant T1–T7 catalysts, and reset cooldowns.

---

## 3. Security & Performance Guardrails
- **XSS Prevention:** Always wrap dynamic strings in `esc(s)` (`js/ui.js` line 7) before concatenating into HTML templates.
- **Portrait Rendering:** Whenever injecting `portraitHtml(n, size)` into a container `el`, call `drawPortraits(el)` immediately after setting `innerHTML`.
- **Sprite Atlas Parity:** Ensure any newly introduced items map to an existing atlas cell or add an entry in `ITEM_ATLAS_BY_KEY` with correct row/col.
- **Verification Suites:**
  Run from `GAME_SOURCE/`:
  ```bash
  node test/inventory_grid_ui_suite.js
  node test/phase2_edit_hub_inventory.js
  node test/edithub_crosssect_progression_suite.js
  node test/npc_sheet_tabs_suite.js
  node test/graphics_overhaul_suite.js
  node test/ui_content.js
  node test/startup_ui.js
  ```

## Patch v2.0.18 Additions: Interactive SVG World Map & Node Inspector (`UI.rWorldMap`)
- Added `['map', '🗺️ แผนที่ยุทธภพ']` tab to `UI.open('world')` rendering an interactive SVG 5-region map, clickable nodes (`select-world-node`), Node Inspector drawer, 3-Phase Siege launcher (`launch-sect-siege`), Vassal policy/tribute/distress controls, Resource Node garrison controls, Anomaly dispatch, and Four-Symbol Awakening button (`edit-pet-four-symbol`).

## World atlas v2.0.24
- `UI.rWorldMap`, `UI.buildWorldAtlas` and `UI.bindWorldAtlas` provide an illustrated, zoomable and pannable map with regional clustering, category filters, faction colors, nonmodal details and accessible controls. Preserve the HUD and allow choosing other locations while a detail panel is open.
- `UI.atlasTravelInfo` derives estimates from actual expedition rules and selected available members. Some expeditions have randomized duration; display a range, not a fabricated exact time. Region-only locations must say that their positions are approximate.
- Atlas actions dispatch the existing expedition systems; treasure-site selection, vassal distress and dimensional/secret realm links must remain connected to real world state. Verify `test/world_atlas.js`, `test/world_atlas_browser.js`, and `test/world_atlas_standalone.js` after editing.

## v2.0.26 lineage history
Real mentor bonds and qi transmissions are recorded in `W.sect.mentorship.history` (maximum 200), with saved names and IDs. `UI.lineageHistory` renders the latest 30 in the log and NPC overview. Existing saves do not fabricate historical events. Reassignment clears old active links and cycles are rejected. Verify `node test/lineage_history.js`.

## v2.0.27 lineage tree and sect chronicle
`UI.lineageTree` renders current and recorded historical mentor relationships, with bounded depth and cycle handling. `SIM.log` saves selected actual milestones in `W.sect.sectChronicle` (max 600); `UI.sectChronicle` filters categories and people and can also display retained older logs. No fabricated old events. Check `test/lineage_chronicle.js` and `test/lineage_chronicle_browser.js`.

## v2.0.28 ancestor profiles
`SECT.inscribeLegacyTablet` snapshots known mentor, disciples, merit and up to 12 real related recorded events in `tablet.profile`; `UI.ancestorProfile` displays the snapshot and linked lineage. Existing tablets without snapshots show only available fields; no events are invented. `test/ancestor_profile.js` covers save/load.

## v2.0.30 Interactive Chronicle Timeline & Atmospheric Web Audio Engine
- **Interactive Chronicle Timeline (`SECT.getHistoricalTimeline`, `UI.rLog`):** Renders chronological sect history milestones (`FOUNDING`, `SUCCESSION`, `ASCENSION`, `WAR_VICTORY`, `LEGENDARY_CRAFT`, `COMPANION_BLOODLINE`) with category filters in `UI.rLog`.
- **Atmospheric Web Audio Engine (`UI.audio` / `g.SFX`):** 100% offline-first `AudioContext` oscillator synthesis with zero external audio files (`playBell`, `playBladeClash`, `playGuqinChime`, `toggleMute`) and a top HUD mute/unmute button (`#btnAudioToggle`). Verified in `test/v230_expanded_figures_and_pursuit_suite.js`.

### v2.0.30 Deep Audit UI Additions
- **World Atlas Wandering Figure Pins (`UI.buildWorldAtlas`, `atlasDetail`):** Active `W.world.wanderingFigures` appear as interactive `WANDERING_FIGURE` pins under the `PEOPLE` filter on the World Atlas with direct interaction and recruitment buttons.
- **NPC Profile Sheet (`UI.rNpc`):** Displays Taoist Companion (`companionId` + dual cultivation action), Clan Bloodline & Parents (`bloodlineTrait`, `parentIds`), and Renegade Origin (`renegadeOrigin` + Vendetta Reclamation button) on the NPC Overview tab.

## Patch v2.0.30 Multi-Format Chronicle & Timeline UI
- `UI.rLog` supports filtering World Chronicles both by category (`data-do="world-chronicle-cat"`) and by the 6 Wuxia/Xianxia Chronicle Reporting Formats (`data-do="world-chronicle-fmt"`: `PIGEON_DISPATCH`, `WAR_PAVILION_RECORD`, `DISCIPLINE_EDICT`, `ANCESTRAL_INSCRIPTION`, `TAVERN_BALLAD`, `LINEAGE_COMPANION_SCROLL`), rendering `originCauseTh`, `actorChainTh`, and `systemImpactTh` on every card.


## v3.1.0 Dedicated Peaks Sanctuary & 6-Directorate Office UI
- `UI.open('sect')` includes dedicated sub-tab `['peaks', '⛰️ หุบเขา/ยอดเขา']` rendered by `UI.rSectPeaks(W)` using a mobile-friendly Single-Row Horizontal Scrollable Selector (`OVERVIEW`, 8 Peaks, `TOURNAMENT`) with zero 3-level nested menus.
- `UI.rSect()` (`tab === 'posts'`) groups all 25 offices under `SECT.DIRECTORATES`, renders `W.sect.jurisdictionLog`, and provides interactive controls for `W.sect.dungeon` prisoners.

---

## Patch v3.6.0 – v4.0.0 UI & Action Delegation Additions (`js/ui.js`)
- **Sect Management Drawer (`UI.rSect`):**
  - Dedicated v4.0.0 card `📜 ธรรมนูญสำนัก · 👑 สภา 6 ขุนนาง & ⛺ เครือข่ายค่ายพักหน้าด่าน (v4.0.0)` with 1-click charter switching (`data-do="enact-sect-charter"`), outpost establishment (`data-do="establish-outpost"`), supply convoy dispatch (`data-do="dispatch-supply-convoy"`), 6-officer council assembly (`data-do="convene-strategic-council"`), and strategic agenda resolution (`data-do="resolve-council-agenda"`).
- **NPC Inspection Drawer (`UI.rNpc`):**
  - Renders `⚔️ รอยชำนาญจากพฤติกรรมจริงในสนามรบ (Behavioral Mastery Traits)` showing unlocked traits and live progress counters (`parryCount/15`, `coverCount/20`, `clutchHealCount/10`, `formationTicks/30`).
- **World Map Drawer (`UI.rWorldMap`):**
  - Includes quick dispatch buttons (`data-do="explore-micro-location"`) for all 4 Living Micro-Locations (`LOC_NAMELESS_SWORD_TOMB`, `LOC_ANCIENT_MECH_RUINS`, `LOC_MYRIAD_VENOM_FOREST`, `LOC_MOON_MIRROR_VALLEY`).

## v4.0.1 World atlas redraw
- `assets/world_atlas_terrain.jpg` (2048², same filename) is now a procedurally painted ink/watercolor map generated by `tools/generate_world_atlas_terrain.py` + `tools/render_world_atlas.py` from real node coordinates (`node tools/dump_atlas_nodes.js`). Regenerate with those tools if any node x/y changes.
- `UI.rWorldMap` now draws `EXPED.WORLD_ROUTES` as an SVG overlay (`.atlas-routes`) and titles all 5 macro regions (undiscovered ones are marked). No new script tags; `human_core.js` untouched.
- v4.0.3 atlas layers (`UI.atlasView.layers`, toggled by `data-do="atlas-layer"`): routes, aura/treaty lines (vassal gold, alliance green, non-aggression blue), live expedition markers (progress from `t0`/`ret`; first half outbound, second half return), fog over undiscovered macro regions, season tint + night shade. All derived from existing world state; nothing is saved.

## Patch v4.1.0 Canvas & UI Additions (`js/render.js`, `js/ui.js`)
- **3-Tier Architectural Visual Evolution (`Render.buildBuildingSprite`, `Render.getArchitecturalTierStage`)**: Renders Stage 1 (Lv.1–2 rustic timber/terracotta), Stage 2 (Lv.3–4 vermilion Dou-Gong & flying eaves), and Stage 3 (Lv.5+ white-jade Dan-Chi dragon stairs, dragon-coiled pillars, 3rd celestial roof crown & floating golden Dao runes) plus bespoke superstructures for all 8 Peak Sanctuaries.
- **Dynamic Atmosphere & Directional Sun Shadows (`Render.computeSunShadow`, `drawDriftingMountainMist`, `drawWater`)**: Casts directional building shadows (`offsetX = -12, offsetY = 6` morning; `0, 4` noon; `14, 6` evening), drifting mountain mist, golden water caustics, multicolored alchemy vapor, and forge sparks.
- **5-Element Sect Barrier Dome & Leyline Veins (`Render.drawSectBarrierDome`, `Render.drawLeylineVeins`, `Render.resolveBarrierColor`)**: Draws a hexagonal-mesh protective dome colored by element (`METAL #f1c40f`, `WOOD #2ecc71`, `WATER #3498db`, `FIRE #e74c3c`, `EARTH #e67e22`) and glowing leyline veins from all 8 Peaks to the central Bagua Plaza.
- **Peak Camera Focus (`UI.rSectPeaks`, `data-do="focus-peak-camera"`)**: Pans and zooms the 2D canvas camera directly to any of the 8 Peak Sanctuaries.


## JianghuSect 2 v2.0.0 Note (The 27 Grand Dao Epoch)
- **Patch / Schema**: `SIM.PATCH_VERSION = '2.1.0'`, `SIM.SAVE_SCHEMA_VERSION = '2.1.0-grand-dao-debates-apex-trials'`
- **Scale**: 27 Major Cultivation Paths (`3^3`), 222 Subpaths, `CULT.MORTAL_INITIATION`, `SECT.PATH_LIBRARY` (1 starter path + 27 Manuals + 27 Crystals), 6 new weapon classes (`ROSARY`, `CLAW`, `NEEDLE`, `FAN`, `ASTROLABE`, `ABACUS`), 15 new Composable Triggers & Actions, 137/137 test suites passing.


## หมายเหตุเฉพาะการแก้บั๊ก JS2-v2.4.0

ปุ่มหมอยาพเนจรที่ผู้เล่นกดแสดงค่ารักษา 120 ศิลาและใช้เส้นทางชำระเงิน; เหตุการณ์อัตโนมัติอาจเป็นการช่วยฟรีตามเงื่อนไขของเหตุการณ์ ดู [`docs/audits/JS2_V2_4_0_FIX_TRACKER_TH.md`](../../../docs/audits/JS2_V2_4_0_FIX_TRACKER_TH.md) สำหรับสถานะและข้อจำกัดที่ยังเหลือ

## Edit Hub live catalog filters (JS2-v2.6.0, 2026-11-18)

`SECT.EDITOR.catalogPaginated` returns cached kind/rarity facets derived from the full runtime item catalog. `UI.rEdit` uses those facets so newly added categories and grades become selectable without maintaining a second hardcoded list. Result rows display the actual item grade. The catalog facet cache is safe because these catalog definitions are static for a loaded game session; clear/rebuild it if a future runtime feature makes item definitions mutable after startup. See [`PATCH_REPORTS/EDIT_HUB_FILTERS_JS2_V2_6_0.md`](../../../PATCH_REPORTS/EDIT_HUB_FILTERS_JS2_V2_6_0.md).

## Patch JS2-v2.5.0 Additions: 43-Path Ascendant Visual Signatures, Multi-Tier Motes & 30 Signature Skill VFX (`js/render.js`, `js/skills.js`)
- **`Render.PATH_VISUAL_SIGNATURES` (43/43 Grand Dao Paths) & `Render.LEGACY_PATH_VISUAL_SIGNATURES` (12 Legacy Keys)**:
  - Every path in `Object.keys(CULT.PATHS)` (all 43 paths) has an exact visual signature entry `{ id, nameTh, moteShape, apexCrownShape, family, primary, secondary, accent, maxStage }` resolved via `Render.resolvePathVisualSignature(pathId)`. Zero valid paths fallback to generic sword motes.
- **True `maxStage` Visual Resolution (`Render.resolveCultivationVisualState(npc)`)**:
  - Reads `CULT.PATHS[pathId].maxStage` (`4` for `GOD`, `5` for `BODY`, `8` for 38 paths, `9` for `XIAN`/`DEMON`/`HEART_SOUL`) and `CULT.normalizedStage(npc)`.
  - Returns `{ rawStage, maxStage, normStage, tierBand ('INITIATE'|'MID'|'PENULTIMATE'|'APEX'), isApex, isPenultimate, isMidTier, pathId, sig }`.
  - When `rawStage >= maxStage`, `isApex === true`, `normStage === 9`, and `ap.hasSilkRibbon === true` across `drawCultivatorRealmHalo`, `drawPathSignatureMotes`, `Render.portrait`, and `Render.characterDiorama` (`Render.diorama` also dynamically sizes its top-left badge box via `measureCached` so full Thai path names never clip).
- **43 Bespoke Ascendant Crown Geometries (`drawPathApexCrownGeometry`) & Multi-Stage Motes (`drawSinglePathMoteShape`)**:
  - Draws distinct geometric silhouettes behind the cultivator at penultimate/apex stages (e.g., Taiji sword lotus for `XIAN`, octagonal Vajra gear + blood-gold pillars for `BODY`, 12-ray solar shrine for `GOD`, blood eclipse + twin horns for `DEMON`, 3 interlocking gears for `MECH_PUPPET`, 6-realm wheel for `KARMA_SAMSARA`, 12-tick sundial clock with dual hands for `CHRONO_EPOCH`, tilting balance scale for `MERCANTILE_DAO`, crimson moon sliced by 3 Iai slashes for `SHADOW_SAMURAI`, 4-point shuriken for `NINPO_SHADOW`, 5-chakra drums for `NINPO_ELEMENTAL`, eldritch eyes & tentacles for `VOID_HERETIC_PACT`, 9-spire Khmer yantra for `OCCULT_MAGE`, World-Tree canopy for `SPIRIT_HUSBANDRY`, etc.).
- **Verification**: `node GAME_SOURCE/test/v250_pathbound_visuals_suite.js`.

## JS2-v2.5.0 Weapon Motion VFX refinement (2026-11-09)
- `Render.WEAPON_MOTION_VFX` / `Render.methods.drawWeaponMotionVfx(ctx, fx, p, r, reduced, intensity)` provide 17 distinct ordinary-weapon motion forms (Sword, Blade, Spear, Fist, Bow, Staff, Focus, Dagger, Zither, Brush, Whip, Rosary, Claw, Needle, Fan, Astrolabe, Abacus).
- `drawCastEffects` uses the family form for regular casts, layers a subtle family flourish under non-legendary Signature forms, and preserves the legendary-first route. Do not route a named legend through the ordinary weapon renderer.

## JS2-v2.6.0 Skill Signature VFX expansion
- The Signature catalog now has 45 distinct Canvas forms, including 15 newly authored technique motifs. They are not per-item images; each actual technique ID routes through `SK.TECH_TO_SIGNATURE_VFX` into `drawSignatureSkillVfx`.
- The faith-network shape links only actual `castFx.targetPoints`. Existing markers still show ally/enemy identity for resolved additional recipients; do not infer target side from the visual name. Cast signatures remain brief, while persistent status auras stay attached to affected characters.
- The full mapping, source technique names, target notes, no-duplicate baseline audit and visual gallery are in [`SKILL_VFX_ASSIGNMENT_REGISTRY.md`](../../../docs/audits/SKILL_VFX_ASSIGNMENT_REGISTRY.md) and [`skill-vfx-gallery.png`](../../../docs/visuals/skill-vfx-expansion/skill-vfx-gallery.png).
- All 45 catalog forms remain pixel-distinct in the browser audit. Reduced Motion fixes decorative movement without changing the cast target or gameplay state.
- Canvas vectors are static/deterministic, tier affects visual scale only, low quality reduces tick/bead detail and reduced motion freezes decorative rotation. The active queue remains capped at 24.
- `castFx` carries a snapshot of usable equipment family (otherwise technique weapon family, then `FIST`), technique tier/arch and origin tile. Effects render at the recorded target; orientation runs from cast origin to target. Support/self-target events keep their recorded recipient anchor.
- Multi-target casts also carry up to eight resolved recipient points. Healing/team buffs draw distinct ally marks, mixed command/strike visuals retain the enemy as the primary image while marking allies, and area attacks mark each selected enemy. Persistent cultivator auras remain attached to their owner.
- Active positive combat statuses give the recipient a continuing compact aura, grouped by defense, healing, wind/mobility, power or qi. Expired statuses stop drawing; this renderer read must not purge or mutate the status list.
- Verify `test/weapon_motion_vfx_suite.js` and `test/weapon_motion_vfx_browser.js`; gallery is `docs/visuals/weapon-motion-vfx/weapon-family-gallery.png`.

## JS2-v2.5.0 Legendary Visual Identity refinement (2026-11-09)
- `Render.LEGENDARY_ART_VISUALS`: 50 actual legendary techniques, 47 active manifestations + 3 active-loadout passive auras. `drawCastEffects` routes legendary before ordinary signatures; `drawLegendaryArtVfx` uses the authored `fxKind` motif or path-specific crown plus signature. Do not regress to signature-first dispatch.
- `Render.LEGENDARY_GEAR_VISUALS`: 27 authored IDs from `VC.LEGENDARY_EQUIPMENT` (20 weapons, 3 armors, 4 accessories), each with unique thematic glyph. `drawLegendaryRelicGlyph` renders all 27; `drawLegendaryEquipmentAura` positions them by slot; portraits use static glyphs and dioramas use world renderer.
- `appearance(n).legendaryGear` includes only equipped, `legendary === true`, usable catalog items. Appearance cache includes item IDs, rarity flags and usable legend IDs; same-id metadata edits must invalidate it. Unknown future relics require an authored theme.
- `drawLegendaryWeaponVisual` covers 20 named weapons. `drawProp` skips generic held props only when a supported authored silhouette is present and usable; work/activity props remain available.
- Edit Hub `preview-signature-vfx` resolves rarity and motif from the actual technique. A raw Signature preview is not automatically legendary.
- Verify `node test/legendary_visual_identity_suite.js` and `node test/legendary_visual_browser.js` from GAME_SOURCE. Gallery exports in docs/visuals/legendary are browser-rendered reference frames, not a replacement for actual animation review.

## JS2-v2.5.0 Item Art Variety refinement (2026-11-09)
- `UI.resolveItemArt(item)` returns `{sheet,cell,col,row,key,tier,grade,rank,role,...}` from actual item/tech/material/recipe/organ data and wrapper templateId/eq/gear aliases. `UI.renderAtlasIconHtml` uses nine WebP sheets, small category seals and grade finishes. Old `UI.resolveItemAtlasCell` / data-atlas-key remain semantic compatibility metadata, not the new art address.
- Fixed authoring map: `GAME_SOURCE/docs/ITEM_ART_CATALOG.json`, nine 8×8 atlases, 576 prepared cells, 50 separate legendary technique scrolls and 27 separate relics. `ITEM_ART.tierFamilies` has 28 equipment families + 13 medicine/resource/fish families, each with T1–T7 art. Equipment rarity Legend uses the eighth family cell (Sword reuses its T7 silhouette with finish); named IDs retain dedicated art. Other semantic categories still share appropriate art; not one file per item.
- `UI.itemArtGrade` honors actual grade/rarity; high Tier alone no longer marks ordinary gear legendary in stock/shop/bag view builders. Refined has a green frame; five grade finishes preserve Tier/quality badges. Material physical family outranks elemental words.
- Regenerate catalog with `node tools/build_item_art.js`, then `node tools/build_single.js` (embeds all nine images). Do not apply legacy generate_item_atlas.py to the new painted assets. Fish/boots/helmets now have tier artwork; legacy headbands/trash/unknown fallbacks remain.
- Run `test/equipment_tier_art_suite.js`, `test/item_art_catalog_suite.js`, `test/item_art_browser.js` plus inventory_grid_ui_suite and graphics_overhaul_suite. Named legendary IDs must each resolve distinct cells; low-tier shared art is intentional.

### Tier family routing and normalization (All Equipment Tier Art)
- `pickTier` inside resolveItemArt prioritizes named IDs, then supported visualSubtype/gearType/weaponType/subType before generic inference. `ITEM_ART.typeAliases` maps SABER/GAUNTLET/FIST_PALM/HEAVY_ARMOR/LIGHT_ARMOR/PENDANT/HEADGEAR/SHOES. ORNAMENT and AUX_TOOL must not collapse into CHARM. FOCUS named as a fan can select the physical FAN family.
- New tier sheets are normalized 768², 96px cells with <=80px subject bounds; source-specific crop boxes live in docs/ITEM_ART_TIER_CROPS.json. Run normalize_item_sheet.js with the matching approved source, then build_item_art.js and build_single.js. Do not reuse crop boxes on a new differently arranged generation without reviewing them.


## Patch JS2-v2.6.0 Additions: News Intake Settings Panel, Periodic Digest UI, Storyline Threads & Historical Person Sheet (`js/ui.js`, `css/style.css`)
- **News Intake vs Archive Filter Separation (`UI.sectChronicle`, `UI.rLog`, `UI.onLog`)**:
  - `UI.onLog` checks `EXPED.shouldDeliverToast(W, entry)` before displaying toast notifications.
  - `UI.sectChronicle(W)` renders `📖 พงศาวดารสำนัก` as the first `.lineage-chronicle[open]` element (preserving `lineage_chronicle_browser.js` compatibility), followed by `.chron-v260-panel` sections for:
    1. **News Intake Settings (`W.sect.newsPrefs`)**: 5 presets (`data-do="news-preset"`), critical alert policy (`data-do="news-critical-mode"`), auto-digest interval (`data-do="news-digest-interval"`), per-category toast/feed toggles (`data-do="news-toggle-toast"`, `data-do="news-toggle-feed"`), tracked disciple pins (`data-do="news-untrack-npc"` / `data-do="toggle-track-npc"`), and `✓ ทำเครื่องหมายว่าอ่านแล้วทั้งหมด` (`data-do="news-mark-all-read"`).
    2. **Periodic Sect Digest Panel (`EXPED.computePeriodDigest`)**: Live 1 / 7 / 30 day selector (`data-do="digest-window"`), snapshot button (`data-do="record-digest-now"`), 4-bucket non-overlapping economy cards, top contributors, troubled disciples, and verified risks.
    3. **Continuing Storyline Threads (`EXPED.getStoryThreads`)**: Shows `🌱 ต้นเหตุ ➔ ⚡ จุดเปลี่ยน ➔ 🎯 ล่าสุด` with 1-click thread filter (`data-do="chronicle-thread"`).
- **12-Format World Chronicle Cards & Archive Filters (`UI.rLog`)**:
  - Archive filters (`world-chronicle-cat`, `world-chronicle-fmt`, `world-chronicle-sev`, `world-chronicle-epistemic`, `world-chronicle-days`, `world-chronicle-unread`, `chronicle-thread`, `reset-archive-filters`) never delete stored events.
  - Each card displays headline, epistemic certainty badge (`📜 บันทึกยืนยัน` / `👁️ รายงานสังเกตการณ์` / `🍶 ข่าวลือโรงเตี๊ยม`), lead paragraph, turning point/causality, impact/follow-up, and a collapsible `<details>` numeric & actor-snapshot breakdown explaining what each number means in the game.
- **Historical Person Memorial Fallback (`UI.openNpc`, `UI.findHistoricalPersonSnapshot`, `UI.rHistoricalPerson`)**:
  - Clicking `[data-npc]` for a deceased, buried (`W.graveyard`), exiled (`W.gone`), or renamed NPC opens `UI.sheet = 'hist_npc'` showing their saved snapshot, `formerNames`, cultivation stage, cause of death/departure, and related chronicle/log events.


## Common T1/T2 VFX refinement on JS2-v2.6.0 (2026-11-09)
- `SK.COMMON_VFX_CATALOG` has 30 forms; explicit common technique/passive/status maps cover 66 / 12 / 22 entries. Check `docs/audits/COMMON_SKILL_VFX_REGISTRY.md` as well as the Signature registry to avoid duplicate work.
- `Render.methods.drawCommonSkillVfx` is compact and render-only; `resolveCommonVfx` preserves explicit Signature/Legendary art. The renderer uses real cast tech/move IDs, not new save metadata. Basic casts use 540 ms / 11–15 px; no elemental burst overlay.
- `drawCommonStatusAuras`: at most one live positive and one live harmful state on actual NPC/foe/wild-beast recipients; expired/hidden/dead states skipped. `drawCommonPassiveAura`: one eligible active passive, restrained underfoot, only relevant activities or selected actor. Never infer a buff from a skill name.
- Run `test/common_skill_vfx_suite.js` and `test/common_skill_vfx_browser.js` alongside old weapon/Signature/Legendary regressions. Browser previews live in `docs/visuals/common-skill-vfx/`. Existing Signature count stays 45.


## T3 VFX and ordinary-tier scale (JS2-v2.6.0 refinement, 2026-11-09)
- `SK.T3_VFX_CATALOG` / `TECH_TO_T3_VFX` add 24 forms / 26 exact T3 active routes; `PASSIVE_TO_T3_VFX` has 8 entries and `STATUS_TO_T3_VFX` has 6 existing status IDs. Existing Common and Signature catalogs are unchanged.
- `SK.resolveT3Vfx` excludes other tiers, Legendary and explicit parent/move artwork. Renderer-only `t3Vfx` reads existing cast metadata; explicit per-event artwork wins. `drawT3SkillVfx` draws 16–20 px / 680 ms, one main silhouette + subtle echo; Low removes echo, Reduced Motion freezes it. No elemental/weapon overlay on this route.
- The shared persistent renderer selects ONE eligible mapped passive across both common and T3 arts; named T3 status glyphs are source-neutral because status IDs can originate from other tiers/items. Never infer gameplay strength or provenance from the glyph.
- `SK.NONLEGENDARY_VFX_BUDGET` records implemented T1/T2/T3 plus planned T4 24–29 px, T5 32–39, T6 42–47, T7 50–56. T4–T5 remain reserved ceilings; selected T6 and T7 are implemented by subsequent refinements. Ordinary T7 stays below the new Legendary Apex main scale 60–84 px / 2,100–2,500 ms; the former 34–53 / 1,500 wrapper is now the legacy inner-identity renderer. Old named Signature art remains a preserved exception.
- See `docs/audits/T3_SKILL_VFX_AND_TIER_SCALE.md` before T4 work; run `test/t3_skill_vfx_suite.js` and `test/t3_skill_vfx_browser.js` with the previous Common/Signature/Legendary checks. A pixel gallery is not a physical-device FPS benchmark.


## Legendary Apex refinement (JS2-v2.6.0, 2026-11-09)
- `Render.LEGENDARY_SCENES` has 47 active-art profiles; `LEGENDARY_RELIC_SCENES` has 27 named-equipment profiles across 27 shared apparition families. Exact IDs, lifetimes, reuse policy and future-tier ceiling live in `docs/audits/LEGENDARY_APEX_VISUAL_REGISTRY.md`.
- `drawLegendaryArtVfx` now composes `drawLegendaryApparition`, `drawLegendaryRelease`, snapshot-only `drawLegendaryConduits` and a smaller `drawLegacyLegendaryArtVfx` identity core. `drawLegendaryRelicScene` composes its exact item glyph with slot-specific scene accents. Skills 2,100–2,500 ms; real proc scenes 2,100–2,400 ms. `Render.legendarySceneLife` is authoritative for presentation lifetime tests.
- Shared full-scene cap: two normally / one on Low / one per owner; compact identities retain other activations within the 24-event queue. Low removes bloom/reduces marks, Reduced Motion freezes decoration; no flash/time stop/camera shake. Three passive crowns also respect Reduced Motion.
- Skill links use real origin and target snapshots; current proc events have no victim positions, so equipment scenes remain owner-bound. Never fabricate a target or trigger combat mechanics while drawing. Broken/unusable/unregistered items retain existing eligibility/fallback behavior.
- T4–T7 reservations widen to 24–29 / 32–39 / 42–47 / 50–56 px (850 / 1,050 / 1,250 / 1,450 ms); T4–T5 remain unimplemented; selected T6 and T7 are now implemented. Named Legendary motifs are not demoted automatically.
- Run `test/legendary_apex_suite.js`, `test/legendary_apex_browser.js`, and existing Legendary/Common/T3/Signature tests. Canvas-only stress measurements are development-environment evidence, not mobile-device FPS. Legacy lifetime/expiry assertions must track the real profile, not stay fixed at 1,500 ms.


## Ordinary T7 visuals (completed layer) (JS2-v2.6.0 refinement)
- `SK.T7_VFX_CATALOG` explicitly reviews all 71 runtime ordinary T7 records; `resolveT7Vfx` requires exact T7 and excludes named-Legendary/named-fx overrides. Prior Signature table/resolver stays unchanged. Some ordinary T7 records have Legendary grade / `LEG_` prefixes but `legendary:false`; do not classify by name alone.
- Renderer-only `t7Vfx` routes `drawT7SkillVfx`: 50–56 px / 1,450 ms, 24 thematic frames retaining old per-move cores, local role-aware release, no Legendary apparition/bloom. Three full forms normally / one Low or with a full Legendary scene; one per owner, compact cores for the rest; total queue 24.
- `drawT7EquipmentAura` / `drawT7EquipmentGlyph`: 85 existing T7 templates, 25 current types; actual equipped usable non-Legendary records only, at most three small owner accents. Broken T7 does not regain the old generic ring. No proc metadata is fabricated.
- `NONLEGENDARY_VFX_BUDGET[7].planned` is now false. T4–T5 remain planned; selected T6 is now implemented. Tests: `t7_skill_vfx_suite` (71 authored producers, 157 child metadata routes, targets/purity/caps/usability) and `t7_skill_vfx_browser` (all modes, 25 types, stress).
- Exact IDs/roles/prior cores: `docs/audits/T7_VISUAL_ASSIGNMENT_REGISTRY.md`. Next requested visual patch: `docs/handovers/NEXT_T5_VISUAL_PATCH.md`; do not restart T7/Legendary or the completed chronicle feature.

T7 rapid-repeat presentation: `updateCastEffects` coalesces the same ordinary T7/kind through 55% of its current lifetime so fast simulation reaches release. The held record keeps its original actual target snapshot; different techniques, explicit overrides and Legendary casts bypass the hold. Only renderer timing is affected. Covered by `t7_skill_vfx_suite`.


## T6 shared group visuals / next requested frontier T5 (JS2-v2.6.0)
- `SK.T6_VFX_FAMILIES`: 50 different silhouette painters / family palette and motion. `TECH_TO_T6_VFX`: 114 real active profiles / 207 authored child routes; `PASSIVE_TO_T6_VFX`: 8 eligible existing passives. **169 ordinary T6 records = 132 active + 31 passive + 6 mantras**; attack-sounding mantras with null `SK.profile` are not active routes. Remaining 18 active / 23 passive / 6 mantras keep earlier rendering.
- `resolveT6Vfx` requires exact selected ordinary T6 and respects explicit child/event/named-fx and named-Legendary precedence. Normal selected T6 uses group art instead of stacking its old automatic Signature core; old catalog 45 / direct maps 256 / every parent-child resolver result are unchanged. Same family/role/angle/phase means identical art: no per-ID seed, recolour or ornament count.
- `drawT6FamilyGlyph` / `drawT6SkillVfx`: 42–47 px / 1,250 ms; compact 18; passive 9.5. One themed form + restrained family motion/release, no Legendary apparition/bloom. Three full T6 normally, one Low or with full T7/Legendary; higher-tier owner gets no second full T6, others compact; overall queue 24. Reduced Motion freezes decoration. Same-tech/kind repeats coalesce through 55% renderer life, preserving the original factual snapshot; different IDs/overrides/Legendary bypass.
- Persistent renderer chooses ONE eligible passive across Common/T3/T6, using existing loadout/unequipped/path/subpath/realm and actual weapon AND armor conditions. Actual caster/friendly/enemy cast anchors, area recipients and status expiry remain authoritative. No new status or buff from a name.
- `drawOrdinaryHighTierEquipmentAura` serves T6/T7; tier-specific wrappers still isolate eligibility. T6 reuses type glyphs at 0.82 finish; 117 ordinary templates, 27 raw tags → 25 semantic types (`LIGHT_ARMOR→LIGHT`, `HEAVY_ARMOR→HEAVY`). Up to three actual equipped usable accents, no broken-item glow fallback, star motes retained, no fabricated procs/victims. A lower ordinary T6 item does not replace a higher named-Legendary halo. Existing T7 85 templates/25 types remains.
- T4 24–29 px / 850 ms and T5 32–39 / 1,050 remain planned; selected T6 and T7 are implemented (`planned:false`). Future lower tiers should share broader mechanic/element/action groups more; no forced reduction of existing lower-tier special catalogs.
- Tests: `t6_group_vfx_suite` (114 real producers / 207 child metadata routes, actual attack-role examples, eligibility/modes/purity/caps/gear); `t6_group_vfx_browser` (50 distinct shapes in all modes, 256 same-group pixel comparisons, 25 gear glyphs, mixed 24-cast Canvas stress). Final combined regression: **161/162 PASS, 0 FAIL, 1 previously recorded `startup_ui` overlay TIMEOUT**; syntax **239 JavaScript files**. New and existing visual suites pass. Mobile 80-NPC stress: **1.417 ms/tick** in the final combined run; unchanged isolated retry **1.818 ms/tick**. Development Canvas timings do not certify physical Android performance.
- Exact assignments, selected exclusions, old artwork and previews: `docs/audits/T6_GROUP_VFX_REGISTRY.md`. Handoff `docs/handovers/NEXT_T5_VISUAL_PATCH.md` starts only when user requests T5; do not repeat T6/T7/Legendary or the completed chronicle feature. Core/save schema and 40-script order unchanged.

## Post-13 startup loading correction (2026-11-15)
`UI.showStart` hides the startup candidate overlay whenever `stLoad` opens the load menu, including before a world exists. `UI.close` restores the original candidate selection when no world was loaded. Without this, the higher-z-index startup overlay blocks real pointer access to the load drawer. `test/startup_ui.js` covers cancel, navigation, valid/corrupt slots, import failure/retry and overlay dismissal.
Invalid/aborted import restores startup only when no drawer remains open; an open load drawer stays accessible for retry.


## Observer autonomy / reachability audit (2026-11-15)

UI.playerActionKind/isPlayerActionAllowed อนุญาต observation 114 action และ state edits 29 action เฉพาะ edit; ปิด unknown/default และคำสั่ง NPC เดิม 157 action ทั้ง handler และ HTML filter ห้ามนำตัวอย่างปุ่มเก่าใน skill กลับมาใช้ เครื่องมือเสก/แก้สถานะเป็นข้อยกเว้นตาม AGENTS ไม่ใช่สิทธิ์สั่ง NPC

รายละเอียด: `after debug/04_OBSERVER_AUTONOMY_AND_REACHABILITY.md`; รายชื่อสิทธิ์: `docs/audits/OBSERVER_ACTION_POLICY.json`.

### Update Note (JS2-v2.6.0 Prose, Wuxia Naming Polish & Lore Canon Masterhaul)
- Added `SIM.PROSE` (Zero-RNG), `UI.TERM_TH`, `UI.formatNpcInnerThought`, `metrics28` (28 hidden metrics), `memorialSections` (6-Hall Officer-Voiced Court Memorials), `EXPED.TAVERN_BALLAD_TEMPLATES` (10 ballads), `applyV260NamingAndLoreCanonSync()` (43 paths, 286 subpaths, 360 procTraits, 31 path relics verified against `gearType`, 27 legendary items, 33 scriptures, 12 Gate Worlds), and `STORY-SYNC-01..12` (`test/v260_prose_naming_and_lore_canon_suite.js` — 178 suites passing).

## Living Jianghu Epithets, Sobriquets, Daoist Styles, Group Titles, Moveable Crowns & Posthumous Honorifics (`JS2-v2.6.0`)
- **Catalog & Review**: `JD.EPITHETS` (`274` active runtime epithets: `258` from PDF volumes `EPITHET_01A/01B/01C` + `16` codebase-grounded originals `EPI_NEW_261..276`). Full 260-row review in `docs/handovers/EPITHET_260_REVIEW_TRACKER.csv` (`0 UNREVIEWED`, `0 BLOCKED`), with audits in `docs/audits/EPITHET_FEATURE_OPPORTUNITIES.md` and `docs/audits/EPITHET_ACTIVE_REGISTRY.md`.
- **Runtime Engine (`CULT.EPITHETS` / `SECT.EPITHETS` / `g.EPITHETS`)**: Evidence-backed `npc.deedStats` with `receiptId` idempotency and 6 anti-farming guards, witness vs. unwitnessed wilderness deeds (`verifySecretDeedWithProof`), rumor propagation (`originEventId` deduplication), multi-perspective `evaluatePerception`, shame stigma & autonomous `wash_shame_epithet` redemption, 12 One-in-the-World Moveable Crowns (`W.world.uniqueCrowns`), Collective Group Epithets (`W.sect.collectiveEpithets`), Daoist/Dharma names (`bestowDaoName`), lineage seniority (`refreshLineageTitles`), posthumous ancestral tablets (`bestowPosthumousTitle`), and Chronicle snapshot immutability (`epithetAtEventTh`). Verified by `node GAME_SOURCE/test/epithets_living_jianghu_suite.js`.

## 260c repair — JS2-v2.6.0 (2026-11-17)

UI.rNpc แยก acquired/ภาระ/ภูมิปัญญาฟื้นแล้ว และ active mastery สูงสุด3; tooltip ต้องตรง p/f/consF จริง มี9ความเร็ว [0,1,2,4,8,16,32,48,96] ปุ่มโฟกัสศึกเป็นกล้อง ไม่สั่ง NPC การเปิดข้อมูลต้องไม่เติม state/เปลี่ยน RNG กลางการวาด

หลักฐานและขอบเขตตรวจ: `PATCH_REPORTS/260C_REPAIR_JS2_V2_6_0.md`; ทะเบียน: `docs/audits/LIFE_TRAITS_ACTIVE_REGISTRY.md` อ่านผลตรวจจริง ไม่ตีความจำนวนรายการว่าเล่นทุกสถานการณ์ครบแล้ว

### Carbon Compendia Update (`JS2-v2.6.0-CARBON-COMPENDIA` — 31 PDFs `881fecf` & `6670b49`)
- **Gen-7 Lineage & Regalia**: `W.sect.masterGeneration = 7`, 6 Gen 1–6 plaques (`W.sect.patriarchPreHistory`, 0 Upper-World spoilers), `SECT.PATRIARCH_REGALIA` (`REGALIA_ORIGIN_FORMLESS_STONE`, Stages 0–5, 24 polymorphic forms, 11 elements + dual-element Stage 4+, 12 `IMP_*` imprints, 10 `KW_SOV_*` keywords), and Valley Spirit-Beast Qi Crucible (`WILD.awardSpiritBeastCrucible` + non-lethal capture parity).
- **Transcendent Pantheon & Wildcards**: `ARM_TRANSCENDENT_LOOM_OF_SCARS`, `ACC_TRANSCENDENT_OUROBOROS_SUNDIAL`, `WPN_TRANSCENDENT_MYRIAD_ARSENAL_COFFIN`, `SECT.evaluateTranscendentPantheonResonance` (`0.75×` soft-cap past `+55%`), 10 Alchemy-only wildcards (`MAT_TR_ALC_01..10`, `P:<pillId>@TR:<matId>`, `npc.ext.transcendentElixirMarks`), 3 Pure Elixirs (`PILL_TR_PURE_01..03`), 10 Equipment-only wildcards (`MAT_TR_SOV_01..10`, `_basePreTranscendent` non-destructive snapshot, 100% abort refund), and 3 Pure-Forged Genesis Artifacts (`EQ_TR_PURE_WPN/ARM/ACC_GENESIS`).
- **352 Scriptures & Sovereign Codices + Visuals**: `170` `*_LOW_*` + `144` `*_EXP_*` + `38` `T*_SOV_*` stored in `JD.TECH.extraMantras` (77) & `JD.TECH.expansionNonCombatArts` (275) (preserving `JD.TECH.mantras === 122`, `JD.TECH.techniques === 1726`, `ECO.itemById` enumerable `1,177`, recipes `1,402`, `COMBAT.KEYWORDS_CATALOG === 16`). The 260e visual prototype is superseded by the live Canvas scenes and inventory artwork in `PATCH_REPORTS/TRANSCENDENT_VISUALS_JS2_V2_6_0.md`. Verified across `184 / 184` suites (`test/carbon_compendia_master_suite.js`).

### Transcendent visuals, post-260e

The central icon entry point is `UI.renderAtlasIconHtml`. It resolves Transcendent instances, raw catalog IDs and composite pill keys. `UI.transcendentShowcaseHtml` shares the same art with inspection and library panels. NPC map and diorama gear use the same vector silhouettes.

### Sovereign archives

New Sovereign codices and gear use `vfxShape` and the Transcendent grade route. The passive displays its two conditional forms without advertising an active cast. See `PATCH_REPORTS/SOVEREIGN_ORIGINS_JS2_V2_6_0.md`.

### Four-Symbol companion lifecycle

`UI.sovereignCompanionCard` shows eggs and animals in the nursery and on the NPC sheet. `Render.drawSovereignCompanion` shares vector layers with the UI. Active companions use staged silhouettes in the map and final Four-Symbol aura. See `PATCH_REPORTS/SOVEREIGN_ORIGINS_JS2_V2_6_0.md`.


## JS2-v3.0.0 Living Continent (2026-11-18)

Players reach the map and dedicated kingdom directory through **ยุทธภพ**. `UI.rPolities` reads the actual capital, court seats, city data, diplomacy and recent news. `world-polity` links a city or NPC profile to that directory. `atlas-event` centers on the recorded coordinate, including an expired event. Filters distinguish cities, sects, fortune and special sites. Symbols stay screen-sized across 1×–10× zoom. At 2.8× detail tiles use the second terrain image, and city sketches appear from 5.5×. Both JPEGs are embedded by `tools/build_single.js`. `test/world_atlas_browser.js` exercises these controls.

## JS2-v3.1.0 Living Lore Sync
- **Version & Schema**: `SIM.PATCH_VERSION = '3.1.0'`, `SIM.SAVE_SCHEMA_VERSION = '3.1.0-living-lore'` (`187/187` suites passing in `run_parallel_tests.js`).
- **Living Lore & Epistemic Engine**: `EXPED.LIVING_LORE` (`js/expedition.js`: 4 epistemic layers, 8 fallen dynasties, 28 multi-account canon facts, 20 multi-stage playable story chains `STORY_01..20`) and `COG.LORE` (`js/cognition.js`: bounded `npc.ext.lore`, strict `originEventId` anti-echo-chamber lineage tracking, social debate in `COG.shareLoreOnInteract`, and breakthrough folklore calibration in `COG.perceivedBreakthroughChance`).
- **Read-Only UI & Autonomy**: `SECT.AUTONOMY.opportunities` includes optional lore follow-through gated by `stage >= 3 || rank >= 2 || post`; observer UI surfaces (`UI.renderNpcLivingLoreCard`, `UI.renderWorldLivingLoreArchive`, `UI.rPolities`, `UI.renderSettlementLoreHtml`) are 100% zero-RNG, zero-mutation, and secret-gated.

## JS2 v3.16.6 Baseline Sync (2026-11-24)
- Current production release: **`JS2 v3.16.6`** (59 paths / 364 subpaths, 106 Lore Books / 742 events, 40 `<script>` tags, `JianghuSect_single.html` 24,002 KB).
- Key active systems since `v3.9.6`: Chronicle & Reporting Overhaul (`v3.10.0`), Interactive Biography & Era Timeline (`v3.11.0`), World-Symmetric Emergent Longevity (`v3.12.0–v3.12.1`), Seven-Hall Neutral Federation & Black Ledger (`v3.13.0`), 12 Annual Festivals (`v3.14.0`), Lore Book #105 & 6 Grand Periodic Festivals (`v3.15.0`), and Audit Bugfix Hardening (`v3.15.1`).
- Always preserve `AGENTS.md` and `human_core.js` SHA-256 locks and run `v3100`–`v3151` suites alongside `core_lock.js` and `standalone.js`.

## JS2 v3.17.0 — ศึกดาราคล้อย

`fallen-star` เป็นแผ่นข้อมูลสังเกตการณ์แยก เปิดผ่านปุ่ม `open-fse-watch` ในหน้ายุทธภพ สลับแนวรบด้วย `fse-watch-front` แล้วตาม `atlas-event` จากพิกัดจริง ดูได้โดยไม่เขียนสถานะ/RNG

## JS2 v3.17.0 — จัดหมวดหมู่เมนูและแถบนำทาง 2 ชั้น (UI Menu Categorization)
- `UI.TAB_GROUPS` (`js/ui.js`) จัดหมวดหมู่แท็บย่อยของ 5 ลิ้นชักหลักแบบ 2 ชั้น (`sect` 13→4 หมวด, `npc` 15→4 หมวด, `world` 10→4 หมวด โดยคง `map`+`polities` อยู่หมวดแรก, `lore` 8→3 หมวด พร้อมนับ `CANON_FACTS.length` แบบไดนามิก, `edit` 7→3 หมวด) และคง `UI.tabs` เป็นอาร์เรย์เต็มครบทุกแท็บเพื่อความเข้ากันได้กับชุดทดสอบและโค้ดเดิม
- `UI.renderSheetTabs()` แสดงแถบหมวด `.sh-cat-row`, แถบแท็บเฉพาะหมวด `.sh-tab-row`, และปุ่ม `☰ ทุกหมวด` (`data-cat-all="1"`) เปิดสารบัญแบบกริด `.sh-cat-grid` โดยจัดการคลิกภายใน `#shTabs` ไม่เพิ่ม `data-do` และคงนโยบาย Observer-Only 100%
- `#shExpand` ใน `index.html` สลับคลาส `#sheet.expanded` เพื่อย่อ/ขยายพื้นที่อ่านบนมือถือและเดสก์ท็อป; `UI.rPeople` เพิ่ม `.people-summary-strip`; `UI.rLog` ยุบตัวกรองซ้ำลง `<details class="ui-filter-details">` พร้อมคงช่องค้นหาและพงศาวดารสำนัก; `UI.rMenu` แยกหมวดและสถานะช่องเซฟชัดเจน ตรวจด้วย `node GAME_SOURCE/test/ui_menu_categorization_suite.js`
