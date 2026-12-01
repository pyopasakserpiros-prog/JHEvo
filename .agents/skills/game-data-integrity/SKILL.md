---
name: game-data-integrity
description: Use when changing JianghuSect item, recipe, technique, effect or editor catalog data and their cross-references.
origin: jianghusect-custom
category: game-data-schema
---

# Game Data & Combat Integrity: Schemas, Dual-ID Discipline, 10 Weapon Types, 12 Paths, 21 Legendary Relics & Editor Catalog

Each `JD.CORE.regionalCompanions` entry links a registered wild species by `sourceId`, inherits its element, and exposes a separate bonded identity, stats, and art. Keep the data outside the wildlife spawn catalog. [Implementation](../../../PATCH_REPORTS/REGIONAL_COMPANIONS_JS2_V2_6_0.md)

> **JS2 v3.17.0 Verified Scale:** `59` paths / `364` subpaths, `2,006` martial techniques, `122` base mantras (`JD.TECH.mantras` invariant), `1,326` items, `1,515` recipes, `269` lore books / `2,029` events, `41` `CANON_FACTS` (including `FACT_V3163_FALLEN_STAR_DEFIANCE`). Path #59 (`FALLEN_STAR_DEFIANCE`) registers `JD.MARTIAL.subProfiles`, 6 `INNATE_V3163_*` tier-4 innate arts, and stage-1 `MANTRA_V3163_FALLEN_STAR_DEFIANCE_01` in `JD.TECH.techniques`; `explore.js:7614` enforces `year10Locked` on Sanctum `APEX_LEGENDARY` rolls.

> **Current baseline 4.0.0 (updated from 2.0.28–3.6.0):** This project-specific skill contains historical material from earlier versions. The targeted corrections below do not certify every older formula or API. Before implementing, verify the relevant behavior against current source and tests; use `project_status_and_ai_onboarding.md` for the current feature inventory and `AGENTS.md` for project rules.

## Purpose
Provide the authoritative data schema reference and audit checklist for **JianghuSect Evolution v2.0.17** data files:
- `GAME_SOURCE/data/data_items.js` (Items, equipment, materials, pills, recipes)
- `GAME_SOURCE/data/data_martial.js` (Martial techniques, moves, weapon affinities, passives, resonance sets)
- `GAME_SOURCE/data/data_core.js` (Core materials, basic foods, sect building materials)
- `GAME_SOURCE/data/data_expansion.js` (Expansion recipes, subpath manuals, alchemy formulas)
- `GAME_SOURCE/data/data_beasts.js` (Spirit beast species, eggs, beast items, drops)
- `GAME_SOURCE/data/data_ecology.js` (Wild gathering nodes, terrain biomes, forage drops)
- `GAME_SOURCE/js/visitors_clues.js` (21 Legendary Relics, 62 living clue templates)

Use this skill whenever:
- Adding, editing, or rebalancing items, equipment, pills, talismans, recipes, or martial arts
- Diagnosing and fixing Debug Editor spawner errors (`"ไม่พบไอเทมรหัส..."`)
- Enforcing the **Dual-ID discipline** (`REC...` vs `ITEM...`, `P:...` alias)
- Running or extending the automated schema validator (`GAME_SOURCE/tools/validate_data_schema.js`)

---

## 1. The 5-Phase Automated Integrity Validator (`tools/validate_data_schema.js`)

Before committing any data change, execute the validator from `GAME_SOURCE/`:
```bash
node tools/validate_data_schema.js
```
The validator audits five foundational data pillars and must exit with **Errors: 0**:

| Pillar | Scope in v2.0.17 | Validation Rules |
| :--- | :--- | :--- |
| **[1/5] Items & Equipment** | **533 base items** | Non-empty `id`, valid `nameTh`, integer `tier` (1–9), non-empty `slot`, `subType` matches 10 valid weapon types, effect parameters defined. |
| **[2/5] Crafting Recipes** | **917 recipes** | Non-empty `id`, valid `nameTh`, `inputs` array exists, all `matId` resolve to registered items, `outItemId` resolves in `ECO.itemById`. |
| **[3/5] Martial Arts & Techniques** | **331 techniques** | Non-empty `id`, valid `nameTh`, `tier` (1–9), valid cultivation `path`, valid `weaponTypes`, valid `element` and `elementProfile`, valid `moveDefs` (`M > 0` for attacks, `cd >= 0`). |
| **[4/5] Effects, Buffs & Parameters**| **209 active/passive effects** | Non-empty `effectId`, valid `params` dictionary, strictly zero `NaN` or `undefined` values. |
| **[5/5] Debug Editor Catalog** | **2,784 catalog items** | >= 2,000 catalog entries across 10 categories; test spawn must succeed for every category (`SECT.EDITOR.spawnItem`). |

---

## 2. Authoritative Data Schemas

### 2.1 Equipment Schema (`data_items.js`, `data_martial.js`)
Authored equipment (weapons, armor, accessories) declared in `JD.ITEMS.items` or `JD.MARTIAL`:

```javascript
{
  id: 'ITEM_SWORD_CELESTIAL_01', // String, globally unique
  nameTh: 'กระบี่เซียนผ่าเวหา',      // Non-empty Thai localization string
  cat: 'EQUIPMENT',             // 'EQUIPMENT' | 'MATERIAL' | 'PILL' | 'TALISMAN' | 'CRYSTAL'
  slot: 'WEAPON',               // 'WEAPON' | 'ARMOR' | 'ACCESSORY'
  subType: 'SWORD',             // For WEAPON: SWORD, BLADE, SPEAR, FIST, BOW, STAFF, FOCUS, ZITHER, BRUSH, WHIP
                                // For ARMOR: HEAVY, LIGHT, ROBE
                                // For ACCESSORY: RING, NECKLACE, BRACELET, CHARM
  tier: 4,                      // Integer 1–9
  value: 450,                   // Spiritual stone base valuation (>= 0)
  element: 'WIND',              // Canonical element string
  elementProfile: {
    mode: 'INTRINSIC_SINGLE',   // 'INTRINSIC_SINGLE' | 'INTRINSIC_WEIGHTED' | 'EXPLICIT_NON_ELEMENTAL'
    primary: 'WIND',
    weights: { WIND: 1.0 }
  },
  st: {                         // Base flat stats (scaled by quality and suitability)
    atk: 145,
    matk: 45,
    crit: 8.5,
    pen: 14.0
  },
  combatMult: 0.18,             // Offensive power multiplier
  defMult: 0.05,                // Defensive mitigation multiplier
  resonanceSetId: 'RES_SET_SWORD_IMMORTAL' // Optional: linked 2/3-piece Resonance Set
}
```

### 2.2 Consumables, Cultivation Pills & Talismans (`data_items.js`)
Consumables use the **Dual-ID Convention**:
- Recipe ID: `REC<stage>_PILL_<num>` (e.g. `REC140_ALC_JADE_MARROW_2`)
- Item ID: `ITEM<stage>_PILL_<num>` (e.g. `ITEM140_ALC_JADE_MARROW_2`)
- Legacy Alias: `P:<RecipeID>` (e.g. `P:REC140_ALC_JADE_MARROW_2` mapped in `ECO.itemById`)

```javascript
{
  id: 'ITEM190_PILL_001',
  recipeId: 'REC190_PILL_001',
  nameTh: 'โอสถหยกขาวชะล้างพิษ',
  cat: 'PILL',                  // 'PILL' | 'TALISMAN'
  tier: 2,                      // 1–9
  value: 80,
  effects: [
    {
      effectId: 'EFX_MERIDIAN_TOXIN_PURGE',
      params: {
        purgePotency: 45,
        supportedToxinTags: ['HEMOTOXIN', 'PILL_TOXICITY']
      }
    }
  ],
  cbBuff: {                     // Optional: linked timed combat buff for pre-fight consumption
    id: 'vitalRegen',
    dur: 60
  }
}
```

### 2.3 Martial Techniques & Move Definitions (`data_martial.js`)
Every active combat technique defines one or more moves in `moveDefs`:

```javascript
{
  id: 'MP_SPEAR_LINE',
  nameTh: 'ทวนธงรบทะลวงแนว',
  cat: 'COMBAT_TECHNIQUE',
  path: 'GOD',                  // 12 paths: XIAN, BODY, GOD, DEMON, HEART_SOUL, MECH_PUPPET,
                                // KARMA_SAMSARA, BEAST_SOVEREIGN, SAGE_SUPPORT, CRAFT_CREATION,
                                // ARRAY_TALISMAN, STRATEGY_GOVERNANCE, or 'ANY'
  sub: 'WAR_DEITY',             // Specific subpath ID or null (universal)
  tier: 2,                      // 1–9
  grade: 'Rare',                // 'Common' | 'Refined' | 'Rare' | 'Exceptional' | 'Legendary'
  combatArch: 'pierce',         // Primary archetypal role
  element: 'LIGHT_YANG',
  elementProfile: { mode: 'INTRINSIC_SINGLE', primary: 'LIGHT_YANG', weights: { LIGHT_YANG: 1.0 } },
  weaponTypes: ['SPEAR'],       // 10 valid weapon classes: SWORD, BLADE, SPEAR, FIST, BOW, STAFF, FOCUS, ZITHER, BRUSH, WHIP
  requiresWeapon: true,         // false for unarmed/innate moves (MP_FIST_*, MP_BASE_*, innate cores)
  moves: ['แทงทวนทะลวงค่าย', 'สะบัดธงรบกวาดแนวหน้า'],
  moveDefs: [
    {
      id: 'MV_MP_SPEAR_LINE_1',
      parentId: 'MP_SPEAR_LINE',
      stageReq: 1,
      reqMastery: 0,
      nameTh: 'แทงทวนทะลวงค่าย',
      arch: 'pierce',           // One of 26 Move Archetypes in SK.ARCH
      type: 'p',                // 'p' (physical) | 'm' (magical/qi) | 'b' (buff/heal)
      M: 1.55,                  // Damage multiplier (> 0 for attacks, 0 for pure buffs/shields)
      hits: 1,                  // Number of strike iterations
      cd: 10,                   // Cooldown in ticks (>= 0)
      wind: 3,                  // Channeling/wind-up delay ticks
      costPct: 5.5,             // Qi cost as % of max Qi
      pen: 25,                  // Flat armor penetration
      aiRole: 'anti_armor'      // 'opener' | 'core' | 'finisher' | 'anti_armor' | 'control' | 'sustain' | 'aoe_pressure'
    }
  ]
}
```

### 2.4 Crafting Recipes (`data_items.js`, `data_expansion.js`)
Recipes define ingredient requirements, crafting disciplines, and output mapping:

```javascript
{
  id: 'REC_PROC_SWORD',
  nameTh: 'แบบหลอมกระบี่ตามสั่ง',
  craft: 'FORGE',               // 'FORGE' | 'ALCHEMY' | 'TALISMAN' | 'ARRAY'
  tier: 1,
  minMastery: 8,
  outType: 'EQUIPMENT',
  outItemId: 'ITEM_PROC_SWORD', // Links to canonical procedural template
  proceduralOut: true,          // Flags procedural gear generation (ECO.rollProceduralGear)
  inputs: [
    { matId: 'MAT_ORE_BLACK_IRON_1', count: 4 }
  ],
  slotOptions: {                // For procedural gear crafting with material customization
    core: ['MAT_ORE_BLACK_IRON_1', 'MAT_ORE_COLD_STEEL_2', 'MAT_ORE_METEOR_3', 'MAT_ORE_CELESTIAL_4'],
    secondary: ['MAT_WOOD_PINE_1', 'MAT_WOOD_SPIRIT_2', 'MAT_WOOD_THUNDER_3']
  }
}
```

---

## 3. The 10 Weapon Types, 3 Armors & 4 Accessories (17 Equipment Types)

The game categorizes all equipment into **17 canonical types**:

| Category | Allowed Types (`ALL_GEAR_TYPES`) | Template Item ID | Procedural Craft Recipe ID |
| :--- | :--- | :--- | :--- |
| **Weapons (10)** | `SWORD`, `BLADE`, `SPEAR`, `FIST`, `BOW`, `STAFF`, `FOCUS`, `ZITHER`, `BRUSH`, `WHIP` | `ITEM_PROC_<TYPE>` | `REC_PROC_<TYPE>` |
| **Armor (3)** | `HEAVY`, `LIGHT`, `ROBE` | `ITEM_PROC_<TYPE>` | `REC_PROC_<TYPE>` |
| **Accessories (4)**| `RING`, `NECKLACE`, `BRACELET`, `CHARM` | `ITEM_PROC_<TYPE>` | `REC_PROC_<TYPE>` |

### Valid Cultivation Paths (12)
`XIAN`, `BODY`, `GOD`, `DEMON`, `HEART_SOUL`, `MECH_PUPPET`, `KARMA_SAMSARA`, `BEAST_SOVEREIGN`, `SAGE_SUPPORT`, `CRAFT_CREATION`, `ARRAY_TALISMAN`, `STRATEGY_GOVERNANCE` (and `'ANY'` for universal techniques).

### Valid Elements (11)
`NEUTRAL`, `FIRE`, `WATER_ICE`, `WIND`, `EARTH_METAL`, `WOOD_LIFE`, `LIGHTNING`, `LIGHT_YANG`, `YIN_SHADOW`, `BLOOD_DEMON`, `ASTRAL`.

### 3.1 v2.0.15–v2.0.17 Canonical Equipment & Martial Expansion (`data/data_martial.js` lines 45915–47106)
- **84 Canonical Fixed Weapons & 84 Forging Recipes**:
  - `EQ_V215_ZITHER_01_T1`..`EQ_V215_ZITHER_28_T7` + `REC_V215_EQ_V215_ZITHER_01_T1`..`28_T7`
  - `EQ_V215_BRUSH_01_T1`..`EQ_V215_BRUSH_28_T7` + `REC_V215_EQ_V215_BRUSH_01_T1`..`28_T7`
  - `EQ_V215_WHIP_01_T1`..`EQ_V215_WHIP_28_T7` + `REC_V215_EQ_V215_WHIP_01_T1`..`28_T7`
- **9 Specialized Crafting Materials**:
  - Zither: `MAT_ZITHER_PARASOL_WOOD_1` (T1), `MAT_ZITHER_ICE_SILK_STRING_3` (T3), `MAT_ZITHER_PHOENIX_HEARTWOOD_5` (T5)
  - Brush: `MAT_BRUSH_SPIRIT_WEASEL_HAIR_1` (T1), `MAT_BRUSH_STARLIGHT_CINNABAR_3` (T3), `MAT_BRUSH_DRAGON_WHISKER_JADE_5` (T5)
  - Whip: `MAT_WHIP_IRON_SILKWORM_THREAD_1` (T1), `MAT_WHIP_SHADOW_PYTHON_TENDON_3` (T3), `MAT_WHIP_KARMIC_RED_SILK_5` (T5)
- **36 Weapon Techniques (`TECH_V215_*`)**:
  - 8 Active + 4 Passive per weapon: `TECH_V215_ZITHER_ACT_01`..`08` / `PAS_01`..`04`, `TECH_V215_BRUSH_ACT_01`..`08` / `PAS_01`..`04`, `TECH_V215_WHIP_ACT_01`..`08` / `PAS_01`..`04`.
- **9 New Legendary Arts & Mantras (T6–T7)**:
  - `LEG_COMBAT_NINE_HEAVENS_GUANG_LING` (`ZITHER`), `LEG_AUX_HEAVEN_INSCRIPTION_SEAL` (`BRUSH`), `LEG_COMBAT_SAMSARA_PUPPET_THREADS` (`WHIP`), `LEG_MANTRA_SHENNONG_MYRIAD_CRUCIBLE` (`CRAFT_CREATION` mantra)
  - `LEG_AUX_IMPERIAL_EIGHT_GATES` (`command` arch, `STRATEGY_GOVERNANCE`), `LEG_COMBAT_JADE_NIRVANA_HARMONY` (`harmonize` arch, `SAGE_SUPPORT`), `LEG_LIGHT_KUNPENG_ASTRAL_WINGS` (`blink` arch, `BEAST_SOVEREIGN` / `XIAN`), `LEG_FORB_SAMSARA_KARMA_REVERSAL` (`karmaReversal` arch, `KARMA_SAMSARA`), `LEG_MANTRA_SOVEREIGN_HEAVEN_EDICT` (`STRATEGY_GOVERNANCE` mantra).
- **96 Complete Subpath Synergies (`M.SYNERGIES`)**:
  - Every subpath in the game has an active entry in `JD.MARTIAL.synergies` (`SYN_V215_<SUB_ID>` for any subpath not covered by legacy synergies).

---

## 4. The Universal 21-Relic Trinity (`VC.LEGENDARY_EQUIPMENT`)

In v2.0.17, **21 Legendary Relics** are authored in `GAME_SOURCE/js/visitors_clues.js` (lines 540–865):
- **14 Legendary Weapons (`VC.LEGENDARY_WEAPONS`)**:
  - `LEG_WPN_XUANTIE_HEAVY_SWORD` (`กระบี่หนักเหล็กนิลกาล` — `SWORD`, `EFX_LEG_XUANTIE_CRUSH`)
  - `LEG_WPN_YITIAN_SWORD` (`กระบี่อิงฟ้าพิฆาตมาร` — `SWORD`, `EFX_LEG_YITIAN_SEVER`)
  - `LEG_WPN_TULONG_SABER` (`ดาบฆ่ามังกรประกาศิต` — `BLADE`, `EFX_LEG_TULONG_DECREE`)
  - `LEG_WPN_FULL_MOON_SCIMITAR` (`ดาบโค้งจันทร์เต็มดวง` — `BLADE`, `EFX_LEG_MOON_ARC`)
  - `LEG_WPN_XIAOLI_HEART_DAGGER` (`มีดสั้นเซียวลี้ทะลวงใจ` — `SWORD`, `EFX_LEG_XIAOLI_TRUE_STRIKE`)
  - `LEG_WPN_DAGOU_JADE_STAFF` (`ไม้เท้าหยกตีสุนัข` — `STAFF`, `EFX_LEG_DAGOU_REDIRECTION`)
  - `LEG_WPN_OVERLORD_SPEAR` (`ทวนราชันพิชิตศึก` — `SPEAR`, `EFX_LEG_OVERLORD_COURAGE`)
  - `LEG_WPN_OATHBREAKER_DRAGON_LANCE` (`ทวนมังกรเงินสะบั้นสัตย์` — `SPEAR`, `EFX_LEG_DRAGON_LANCE_WARD`)
  - `LEG_WPN_WRATHFUL_TIGER_GAUNTLETS` (`สนับมือพยัคฆ์คลั่งบรรพต` — `FIST`, `EFX_LEG_TIGER_FIST_RESOLVE`)
  - `LEG_WPN_CONDOR_METEOR_BOW` (`คันศรอินทรีคู่อุกกาบาต` — `BOW`, `EFX_LEG_TWIN_CONDOR_SHOT`)
  - `LEG_WPN_PEACOCK_PLUME_FOCUS` (`ขนนกยูงสวรรค์เจ็ดสี` — `FOCUS`, `EFX_LEG_PEACOCK_RADIANCE`)
  - `LEG_WPN_JIUXIAO_PHOENIX_ZITHER` (`พิณสายฟ้าหงส์เก้าสวรรค์` — `ZITHER`, `EFX_LEG_JIUXIAO_SONIC_TEMPEST`)
  - `LEG_WPN_CHUNQIU_JUDGMENT_BRUSH` (`พู่กันพิพากษาชุนชิว` — `BRUSH`, `EFX_LEG_CHUNQIU_VERDICT_SEAL`)
  - `LEG_WPN_TIANCAN_FATE_WHIP` (`แส้ไหมสวรรค์พันธนาการชะตา` — `WHIP`, `EFX_LEG_TIANCAN_PUPPET_SNARE`)
- **3 Legendary Armors (`VC.LEGENDARY_ARMORS`)**:
  - `LEG_ARM_CELESTIAL_CRANE_ROBE` (`อาภรณ์เซียนกระเรียนเมฆาเก้าชั้น` — `ROBE`, Tier 7, `EFX_LEG_CRANE_CLOUD_AEGIS`)
  - `LEG_ARM_SHADOW_KIRIN_CUIRASS` (`เกราะอ่อนเกล็ดกิเลนเงาจันทร์` — `LIGHT`, Tier 7, `EFX_LEG_KIRIN_PHANTOM_COUNTER`)
  - `LEG_ARM_IMMORTAL_TORTOISE_PLATE` (`เกราะหนักกระดองเต่าดำอมตะ` — `HEAVY`, Tier 7, `EFX_LEG_XUANWU_UNYIELDING_BASTION`)
- **4 Legendary Accessories (`VC.LEGENDARY_ACCESSORIES`)**:
  - `LEG_ACC_SAMSARA_KARMA_RING` (`แหวนวัฏสงสารพลิกชะตา` — `RING`, Tier 7, `EFX_LEG_SAMSARA_KARMA_RING_REVERSAL` / `EFX_LEG_SAMSARA_RING_REVERSAL`)
  - `LEG_ACC_BODHI_STARLIGHT_BEADS` (`ลูกประคำโพธิ์ดาราสวรรค์` — `NECKLACE`, Tier 7, `EFX_LEG_BODHI_HEART_LOTUS`)
  - `LEG_ACC_TAICHI_HEAVEN_SEAL` (`ตราหยกไท่จี๋บัญชาฟ้า` — `CHARM`, Tier 7, `EFX_LEG_TAICHI_COMMAND_DECREE`)
  - `LEG_ACC_DRAGON_PHOENIX_BANGLE` (`กำไลมังกรหงส์ประสานวิญญาณ` — `BRACELET`, Tier 7, `EFX_LEG_DRAGON_PHOENIX_HARMONY`)

### Relic Attunement & Resonance Invariant
- Every legendary relic carries `legendary: true`, custom `fixedStats`, and scales via `ECO.refineGearWithCatalyst` (current public API: `ECO.refineGearWithCatalyst`) to unlock **1–3 ★ (`attunedStars`: `1★` at `q >= 1.48`, `2★` at `q >= 1.62`, `3★` at `q >= 1.75`)**.
- Unlocking 2 or 3 pieces activates **`ทวิศาสตราเทวะประสาน`** (+8% stats × `starScale`, `-12%` Qi cost, `+15%` proc chance) or **`ไตรรัตนะเทวศาสตราบรรพกาล`** (+16% stats × `starScale`, `-20%` Qi cost, `+25%` proc chance, and `EFX_TRINITY_RELIC_SURGE`) in `MARTIAL.evaluateLegendaryRelicResonance`.

---

## 5. Debug Editor Catalog & Spawner Integration (`SECT.EDITOR`)

The Debug Editor Catalog (`SECT.EDITOR.catalog(W)`) generates over **2,784 spawnable entries** across 10 categories:
1. `items`: All canonical authored items from `JD.ITEMS.items` and `JD.EXPANSION`.
2. `equipment`: Fixed equipment and procedural templates (`ITEM_PROC_<TYPE>`).
3. `pills`: Cultivation and combat pills (resolves both `ITEM...` and `P:REC...`).
4. `materials`: Crafting ores, herbs, woods, and animal drops.
5. `talismans`: Qi talismans, escape talismans, array talismans.
6. `manuals`: Technique manuals for all 331 martial arts.
7. `crystals`: 96 Subpath Insight Crystals (`SUBPATH_CRYSTAL_<SUB>`).
8. `beasts`: Spirit beast contract tokens and eggs.
9. `catalysts`: 8 Sanctum and Realm Refinement Catalysts (`CAT_*`).
10. `repairStones`: 4 tiers of Repair Stones (`ITEM_REPAIR_STONE_1` to `ITEM_REPAIR_STONE_4`).

### Spawner Resolution Contract (`SECT.EDITOR.spawnItem(W, opts)`)
`opts: { kind, id, qty, dest: 'sect' | 'bag', npcId }`
- Must resolve the target item through `ECO.itemById[id]` or `ECO.pillInfo(id)`.
- If `id` starts with `P:`, the spawner extracts the recipe ID and awards the corresponding crafted pill instance.
- For procedural templates, `SECT.EDITOR.spawnItem` automatically calls `ECO.rollProceduralGear` to deliver a fully roll-instantiated item.

---

## 6. Anti-Patterns & Hard Invariants

- ❌ **Never omit `nameTh`**: Every item, recipe, technique, move, and buff MUST have a descriptive Thai name for the UI.
- ❌ **Never leave dangling `matId` references**: Every ingredient in `recipe.inputs` must exist in `ECO.itemById` or `JD.CORE`.
- ❌ **Never hard-code 7 weapon types**: Always use all **10 weapon types** (`SWORD`, `BLADE`, `SPEAR`, `FIST`, `BOW`, `STAFF`, `FOCUS`, `ZITHER`, `BRUSH`, `WHIP`).
- ❌ **Never omit `requiresWeapon: false` on unarmed/innate moves**: Innate cores and unarmed moves must explicitly declare `requiresWeapon: false` so NPCs can execute them unequipped.
- ❌ **Never output `NaN` in effect parameters**: All numbers in `effects.params` must be finite numbers (`Number.isFinite`).
- ❌ **Never push without running `validate_data_schema.js`**: All PRs and edits must pass with **0 Errors**.

---

## 7. Verification Checklist

Run these commands from `GAME_SOURCE/` after modifying any game data:
```bash
node tools/validate_data_schema.js
node test/data_integrity_test.js
node test/recipe_coverage.js
node test/technique_overhaul_suites.js
node test/resonance_tactics_assembly_suite.js
```

---

## Patch v4.0.0 Baseline Synchronization
- Synchronized with `SIM.PATCH_VERSION = '2.1.0'` (`SAVE_SCHEMA_VERSION = '4.0.0-living-frontier-charter'`, `HC.FINGERPRINT === '155:2f9c9dd7'`).
- All 124 test groups in `test/run_all.js` and `node tools/validate_data_schema.js` pass with 0 errors and 0 warnings.


## JianghuSect 2 v2.0.0 Note (The 27 Grand Dao Epoch)
- **Patch / Schema**: `SIM.PATCH_VERSION = '2.1.0'`, `SIM.SAVE_SCHEMA_VERSION = '2.1.0-grand-dao-debates-apex-trials'`
- **Scale**: 27 Major Cultivation Paths (`3^3`), 222 Subpaths, `CULT.MORTAL_INITIATION`, `SECT.PATH_LIBRARY` (1 starter path + 27 Manuals + 27 Crystals), 6 new weapon classes (`ROSARY`, `CLAW`, `NEEDLE`, `FAN`, `ASTROLABE`, `ABACUS`), 15 new Composable Triggers & Actions, 137/137 test suites passing.


## หมายเหตุเฉพาะการแก้บั๊ก JS2-v2.4.0

resolver ปฏิกิริยาธาตุที่ระบุชื่อต้องพบ spec และธาตุที่จำเป็นจริง; ห้ามตีความ schema pass ว่า reaction/opcode ทั้ง catalog ทำงาน ตรวจรหัสที่ยังขาดในรายงาน audit ดู [`docs/audits/JS2_V2_4_0_FIX_TRACKER_TH.md`](../../../docs/audits/JS2_V2_4_0_FIX_TRACKER_TH.md) สำหรับสถานะและข้อจำกัดที่ยังเหลือ

## JS2-v2.5.0 item illustration mapping (2026-11-09)
- Presentation map version 2 is `GAME_SOURCE/docs/ITEM_ART_CATALOG.json` (nine sheets / 576 cells, explicit tierFamilies and typeAliases); runtime copy in ui.js is built by tools/build_item_art.js. It does not add items, recipes or acquisition sources. Existing canonical IDs and gameplay data are unchanged.
- Current named visual coverage: 50 legendary techniques, 27 authored relics (20 weapons + 3 armor + 4 accessory); each has an explicit immutable cell assignment. Never depend on future runtime enumeration order for indices. A new legend must get an authored image/mapping, not silently reuse a random existing legend.
- Icon classification supports templateId, eq/gear wrappers and P:/T:/S: aliases; recipe scrolls consult recipe.craft, crystals remain crystalline. Physical family wins over element words: blood-ginseng is a root, blood-crystal a crystal, heart/liver/lung/kidney/stomach use corresponding organ art. Tier and grade are independent.
- Verify `test/equipment_tier_art_suite.js`, `test/item_art_catalog_suite.js` and `test/item_art_browser.js`; old semantic atlas still supplies compatibility keys and headband/trash/unknown fallback categories; fish now have tier artwork. Historical item counts elsewhere in this skill were not fully re-audited by this graphics patch.

- Tier mapping is presentation only: it creates no new items or fish species. Prepared T6/T7 fish artwork does not imply those species/tiers are currently obtainable. Specific roots, organs, named materials and element-specific crystals retain semantic images; generic families use the new tier rows. All 898 equipment records were checked for a supported image, not re-certified for every gameplay effect.


## Observer autonomy / reachability audit (2026-11-15)

Schema validator ตรวจ facilityLevel ของ ALCHEMY/FORGING/ARRAY/TALISMAN เทียบ SECT.FACILITY_SPECS จริง ไม่ใช่แค่สูตรมีชื่อ/วัตถุดิบครบ แก้ REC_V222_EQ_05/06/10/11/13/16/22/24 ให้ใช้ forge สูงสุด3 และทดสอบ actual craft ผลผลิตต้องเป็น outItemId ไม่ใช่ recipe ID โอสถหลายระยะ48แบบมีสูตร (ไม่ใช่รับรองอัตราได้ของทุกเซฟ)

รายละเอียด: `after debug/04_OBSERVER_AUTONOMY_AND_REACHABILITY.md`; รายชื่อสิทธิ์: `docs/audits/OBSERVER_ACTION_POLICY.json`.

### Update Note (JS2-v2.6.0 Prose, Wuxia Naming Polish & Lore Canon Masterhaul)
- Added `SIM.PROSE` (Zero-RNG), `UI.TERM_TH`, `UI.formatNpcInnerThought`, `metrics28` (28 hidden metrics), `memorialSections` (6-Hall Officer-Voiced Court Memorials), `EXPED.TAVERN_BALLAD_TEMPLATES` (10 ballads), `applyV260NamingAndLoreCanonSync()` (43 paths, 286 subpaths, 360 procTraits, 31 path relics verified against `gearType`, 27 legendary items, 33 scriptures, 12 Gate Worlds), and `STORY-SYNC-01..12` (`test/v260_prose_naming_and_lore_canon_suite.js` — 178 suites passing).

## Living Hunt identity (2026-11-16)
สัตว์บก125/สัตว์น้ำ15จากJD.BEASTS140รายการ. `WILD.speciesDefinition` สืบทอดราชันผ่านspeciesก่อนspawn; ห้ามทำข้อมูลชื่อ/ธาตุ/visual/anatomy/drops/specialAbility/captureRuleหายเมื่อแปลงเป็นหน่วยรบ. ทดสอบ `wildlife_variety_and_identity` ตรวจเกิดจริงครบทุกช่องและเทียบข้อมูลครบทุกฟิลด์ที่ไม่ใช่runtime. elementProfileที่ต้นแบบไม่ได้กำหนดสร้างจากelementจริง; ห้ามสุ่มธาตุแทน. ดูรายงาน LIVING_HUNT_VARIETY.

## Living Jianghu Epithets, Sobriquets, Daoist Styles, Group Titles, Moveable Crowns & Posthumous Honorifics (`JS2-v2.6.0`)
- **Catalog & Review**: `JD.EPITHETS` (`274` active runtime epithets: `258` from PDF volumes `EPITHET_01A/01B/01C` + `16` codebase-grounded originals `EPI_NEW_261..276`). Full 260-row review in `docs/handovers/EPITHET_260_REVIEW_TRACKER.csv` (`0 UNREVIEWED`, `0 BLOCKED`), with audits in `docs/audits/EPITHET_FEATURE_OPPORTUNITIES.md` and `docs/audits/EPITHET_ACTIVE_REGISTRY.md`.
- **Runtime Engine (`CULT.EPITHETS` / `SECT.EPITHETS` / `g.EPITHETS`)**: Evidence-backed `npc.deedStats` with `receiptId` idempotency and 6 anti-farming guards, witness vs. unwitnessed wilderness deeds (`verifySecretDeedWithProof`), rumor propagation (`originEventId` deduplication), multi-perspective `evaluatePerception`, shame stigma & autonomous `wash_shame_epithet` redemption, 12 One-in-the-World Moveable Crowns (`W.world.uniqueCrowns`), Collective Group Epithets (`W.sect.collectiveEpithets`), Daoist/Dharma names (`bestowDaoName`), lineage seniority (`refreshLineageTitles`), posthumous ancestral tablets (`bestowPosthumousTitle`), and Chronicle snapshot immutability (`epithetAtEventTh`). Verified by `node GAME_SOURCE/test/epithets_living_jianghu_suite.js`.

## 260c repair — JS2-v2.6.0 (2026-11-17)

JD.LIFE_TRAITS_REGISTRY มี88แถวข้อเสนอ แต่ runtime87 ID (E27+F36+G24; E120 merged) acquired modifiers ต้องเป็น [{stat,op:ADD|MULT,value}] ไม่ใช่ mods object ทั้ง27 birthEligible=false และ HC.generate filter ก่อนคำนวณ NPC ครั้งแรก แกน human_core.js ไม่เปลี่ยน รักษาความต่างระหว่างมี hook, modifier contract, และพบจริงในการจำลองตาม CSV

หลักฐานและขอบเขตตรวจ: `PATCH_REPORTS/260C_REPAIR_JS2_V2_6_0.md`; ทะเบียน: `docs/audits/LIFE_TRAITS_ACTIVE_REGISTRY.md` อ่านผลตรวจจริง ไม่ตีความจำนวนรายการว่าเล่นทุกสถานการณ์ครบแล้ว

### Carbon Compendia Update (`JS2-v2.6.0-CARBON-COMPENDIA` — 31 PDFs `881fecf` & `6670b49`)
- **Gen-7 Lineage & Regalia**: `W.sect.masterGeneration = 7`, 6 Gen 1–6 plaques (`W.sect.patriarchPreHistory`, 0 Upper-World spoilers), `SECT.PATRIARCH_REGALIA` (`REGALIA_ORIGIN_FORMLESS_STONE`, Stages 0–5, 24 polymorphic forms, 11 elements + dual-element Stage 4+, 12 `IMP_*` imprints, 10 `KW_SOV_*` keywords), and Valley Spirit-Beast Qi Crucible (`WILD.awardSpiritBeastCrucible` + non-lethal capture parity).
- **Transcendent Pantheon & Wildcards**: `ARM_TRANSCENDENT_LOOM_OF_SCARS`, `ACC_TRANSCENDENT_OUROBOROS_SUNDIAL`, `WPN_TRANSCENDENT_MYRIAD_ARSENAL_COFFIN`, `SECT.evaluateTranscendentPantheonResonance` (`0.75×` soft-cap past `+55%`), 10 Alchemy-only wildcards (`MAT_TR_ALC_01..10`, `P:<pillId>@TR:<matId>`, `npc.ext.transcendentElixirMarks`), 3 Pure Elixirs (`PILL_TR_PURE_01..03`), 10 Equipment-only wildcards (`MAT_TR_SOV_01..10`, `_basePreTranscendent` non-destructive snapshot, 100% abort refund), and 3 Pure-Forged Genesis Artifacts (`EQ_TR_PURE_WPN/ARM/ACC_GENESIS`).
- **352 Scriptures & Sovereign Codices + Visuals**: `170` `*_LOW_*` + `144` `*_EXP_*` + `38` `T*_SOV_*` stored in `JD.TECH.extraMantras` (77) & `JD.TECH.expansionNonCombatArts` (275) (preserving `JD.TECH.mantras === 122`, `JD.TECH.techniques === 1726`, `ECO.itemById` enumerable `1,177`, recipes `1,402`, `COMBAT.KEYWORDS_CATALOG === 16`). The 260e visual prototype is superseded by the live Canvas scenes and inventory artwork in `PATCH_REPORTS/TRANSCENDENT_VISUALS_JS2_V2_6_0.md`. Verified across `184 / 184` suites (`test/carbon_compendia_master_suite.js`).

### Sovereign archives

Catalog now contains 46 Sovereign codices and five recoverable singleton artifacts, plus the inherited regalia. `EXPLORE.sovereignSanctumSource` is the source of obtainable archive routes. Resolve aliases through `CULT.tech` and `ECO.resolveTranscendentMat`. See `PATCH_REPORTS/SOVEREIGN_ORIGINS_JS2_V2_6_0.md`.


## JS2-v3.0.0 Living Continent (2026-11-18)

The schema tool now verifies the shared geography: settlement IDs, normalized coordinates, tiers, capital and owner relationships, route connectivity, unique roads and valid bends, and office stations and holders. `EXPED.LI_PER_MAP_UNIT` is a fixed interface. The road table denotes rows 1–54 of the gazetteer; keep endpoint links consistent when adding data. Test every new point from the home sect and make its location meaningful in both the rendered terrain and the simulation.

## JS2-v3.1.0 Living Lore Sync
- **Version & Schema**: `SIM.PATCH_VERSION = '3.1.0'`, `SIM.SAVE_SCHEMA_VERSION = '3.1.0-living-lore'` (`187/187` suites passing in `run_parallel_tests.js`).
- **Living Lore & Epistemic Engine**: `EXPED.LIVING_LORE` (`js/expedition.js`: 4 epistemic layers, 8 fallen dynasties, 28 multi-account canon facts, 20 multi-stage playable story chains `STORY_01..20`) and `COG.LORE` (`js/cognition.js`: bounded `npc.ext.lore`, strict `originEventId` anti-echo-chamber lineage tracking, social debate in `COG.shareLoreOnInteract`, and breakthrough folklore calibration in `COG.perceivedBreakthroughChance`).
- **Read-Only UI & Autonomy**: `SECT.AUTONOMY.opportunities` includes optional lore follow-through gated by `stage >= 3 || rank >= 2 || post`; observer UI surfaces (`UI.renderNpcLivingLoreCard`, `UI.renderWorldLivingLoreArchive`, `UI.rPolities`, `UI.renderSettlementLoreHtml`) are 100% zero-RNG, zero-mutation, and secret-gated.

## JS2 v3.16.6 Baseline Sync (2026-11-24)
- Current production release: **`JS2 v3.16.6`** (59 paths / 364 subpaths, 106 Lore Books / 742 events, 40 `<script>` tags, `JianghuSect_single.html` 24,002 KB).
- Key active systems since `v3.9.6`: Chronicle & Reporting Overhaul (`v3.10.0`), Interactive Biography & Era Timeline (`v3.11.0`), World-Symmetric Emergent Longevity (`v3.12.0–v3.12.1`), Seven-Hall Neutral Federation & Black Ledger (`v3.13.0`), 12 Annual Festivals (`v3.14.0`), Lore Book #105 & 6 Grand Periodic Festivals (`v3.15.0`), and Audit Bugfix Hardening (`v3.15.1`).
- Always preserve `AGENTS.md` and `human_core.js` SHA-256 locks and run `v3100`–`v3151` suites alongside `core_lock.js` and `standalone.js`.
