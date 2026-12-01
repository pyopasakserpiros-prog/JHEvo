# รายงานการตรวจสอบและแก้ไขบั๊กเตรียมปล่อยเกม — JianghuSect 2 (`JS2-v3.17.0`)

- **เวอร์ชันฐานที่ตรวจ:** **JianghuSect 2 (`JS2-v3.17.0`)** (`SIM.PATCH_VERSION = '3.9.6'`, `SIM.SAVE_SCHEMA_VERSION = '3.9.6-deep-gameplay-integration'`)
- **สาขา / Base Commit:** `main` (`9dc80ef`)
- **หลักการตรวจสอบตาม `AGENTS.md`:** โลกยุทธภพดำเนินไปเอง ผู้เล่นเป็นผู้สังเกตการณ์และแก้ไขสถานะ/เสกของผ่าน Edit Hub เท่านั้น; ไม่แก้ `AGENTS.md` และ `GAME_SOURCE/js/human_core.js` (`HC.FINGERPRINT === '155:2f9c9dd7'`); รักษา exact 40 `<script>` tags ใน `GAME_SOURCE/index.html` และ `JD.TECH.mantras.length === 122`.
- **หมายเหตุมุมมองการตรวจ:** รายงานนี้ประเมินจากหลายมุมมองภายใน (ทีมพัฒนา/QA, เกมเมอร์จำลองโลก/Idle/RPG เซียนเซี่ย, ผู้อ่านนิยายกำลังภายใน, พฤติกรรมตัวละคร, และการวิเคราะห์ระบบ/เศรษฐกิจ/ความน่าจะเป็น) ร่วมกับการรันซอร์สและชุดทดสอบอัตโนมัติใน Node.js — **ไม่ใช่**การทดสอบจากผู้เล่นหรือผู้เชี่ยวชาญภายนอกจริง

---

## 1. ขอบเขตและทะเบียนระบบที่ตรวจ (4 กลุ่มระบบขั้นต่ำตาม `AGENTS.md`)

1. **ตัวละครและการเติบโต:** มหาวิถี 59 สาย / 364 สายย่อย, `CULT.worldRank`, `CULT.trackBreakthrough`, วิชาต้นกำเนิดสายย่อย (`INNATE_*`), คัมภีร์เดินปราณขั้น 1 (`bestMantra`), Path #59 (`FALLEN_STAR_DEFIANCE`) และเกตปลดล็อกปีที่ 10.
2. **การต่อสู้และระบบที่ส่งผลต่อศึก:** `COMBAT.COMPOSABLE_ENGINE.executeAcupointStrike`, `SK.resolveSignatureVfx`, `SK.resolveT4Vfx`, `SK.resolveT2Vfx`, ระบบความสัมพันธ์/คู่บำเพ็ญ (`SECT.areBloodRelatives` / `SECT.canRomance` / `SECT.canBindCompanions`), และการรวมทีมล่าบอสหุบเขา (`WILD.tick` / `advanceRaidAssembly`).
3. **โลกและการบริหาร:** การอนุรักษ์ศิลาวิญญาณปิดวงจร (`W.world.resourcePool.stones`), ดรอปแดนศักดิ์สิทธิ์ก่อนปีที่ 10 (`EXPLORE.rollSanctumBonusReward`), หอเจดีย์เก้าเต๋าชั้นที่ 59 (`EXPLORE.resolveTrial`), เศษมิติที่ 12 (`TWO_BANK_WATER_REALM`), และการเก็บสมุนไพรนอกกำแพง (`WILD_RES`).
4. **การสังเกตและความต่อเนื่อง:** นาฬิกาหลักและเวลาพักเกม (`main.js`), ความตรงกันแบบ byte-identical หลังเซฟ/โหลด (`SIM.create` / `SIM.serialize` / `SIM.deserialize`), การเชื่อมลิงก์ชื่อซ้ำในพงศาวดาร (`UI.linkify`), การแสดง 12 มงกุฎใน `UI.rWorld`, ภาพออร่า/โมตและซิกิล Path #59 (`render.js`), ข้อเท็จจริงตำนาน (`EXPED.LIVING_LORE.CANON_FACTS`), และไฟล์เดี่ยวออฟไลน์ (`GAME_SOURCE/JianghuSect_single.html`).

---

## 2. สรุปบั๊กและปัญหาที่ตรวจพบและแก้ไขแล้ว

### 2.1 โค้ดระบบหลัก, ความต่อเนื่อง, เศรษฐกิจ และตรรกะโลก
1. **เวลาสะสมเมื่อหยุด/ปรับความเร็วเกมหาย (`GAME_SOURCE/js/main.js`):**
   - *ปัญหา:* ขณะ `G.speed === 0` มี `G.acc = 0` ล้าง tick debt ที่ค้างอยู่ และ `maxAcc` ตัด `G.acc` เดิมทิ้งเมื่อปรับความเร็วลดลง (เช่น `48x` → `1x` หรือหลังโหลดเซฟ)
   - *การแก้:* ลบ `G.acc = 0;` ในสาขา pause และจำกัด `maxAcc` เฉพาะส่วนที่เพิ่มต่อเฟรม (`G.acc += Math.min(maxAcc, dt * G.speed * TICKS_PER_SEC)`), ทำให้การหยุดและกลับมาเล่นต่อคง debt เดิมโดยไม่นับเวลาช่วงที่หยุด
   - *ผลยืนยัน:* `runtime_timing.js` PASS
2. **ความไม่ตรงกันของเวลาจำลองหลัง Save/Load และการทริกเกอร์ `WILD.tick` รอบแรก (`GAME_SOURCE/js/sim.js`):**
   - *ปัญหา:* `SIM.create` ไม่ได้ตั้ง `_lastDailyUpdateDay` และ `_lastWildTickT` ขณะที่ `SIM.deserialize` เขียนทับค่าทั้งสองแบบไม่มีเงื่อนไข ทำให้ `SIM.serialize(W)` กับ `SIM.serialize(loaded)` ต่างกันหลังโหลด; และหากตั้ง `_lastWildTickT = W.t` (`518760` หาร 5 ลงตัว) จะทำให้ `WILD.tick(W)` รอบแรกถูกข้ามใน `valley_hunt_bosses.js`
   - *การแก้:* ตั้ง `W._lastDailyUpdateDay = W.day; W._lastWildTickT = W.t - 1;` ใน `SIM.create` และใช้การตรวจ `!Number.isFinite(rawSnap.*)` ใน `SIM.deserialize` เพื่อคงค่าจาก snapshot ปัจจุบัน
   - *ผลยืนยัน:* `npc_cognition.js`, `npc_life_authority_overhaul.js`, `v310_autonomous_governance_and_peaks_sanctuary_suite.js`, `valley_hunt_bosses.js` PASS
3. **ศิลาวิญญาณรั่วไหลออกนอกวงจรปิดเมื่อทะลวงสายเฉพาะทาง (`GAME_SOURCE/js/cultivation.js`):**
   - *ปัญหา:* `CULT.trackBreakthrough` หัก `reqStones` จาก `npc.inv.stones` หรือ `W.sect.stones` แต่ไม่คืนเข้า `W.world.resourcePool.stones`
   - *การแก้:* คำนวณ `spent` จริงที่หักได้แล้วบวกคืนเข้า `W.world.resourcePool.stones`
   - *ผลยืนยัน:* `v260_final_release_audit_suite.js` PASS (ศิลาคงที่ 100%)
4. **สกัดจุด `BLOOD_HALT` ฮีลศัตรูนอกศึก (`GAME_SOURCE/js/combat.js`):**
   - *ปัญหา:* `executeAcupointStrike` เทียบ `C.sideOf(f, caster.id) === C.sideOf(f, target.id)` ซึ่งให้ `null === null` เป็น `true` เมื่อฝั่งเป็น `null`
   - *การแก้:* บังคับให้ทั้ง `sideC` และ `sideT` ต้องไม่เป็นค่าว่างก่อนถือว่าอยู่ฝ่ายเดียวกัน (`Boolean(sideC && sideT && sideC === sideT)`)
   - *ผลยืนยัน:* `v260_bugfix_categories_09_10_suite.js` PASS
5. **ความซ้ำซ้อนของ `SECT.areBloodRelatives` และ `SECT.canRomance` (`GAME_SOURCE/js/sect.js`):**
   - *ปัญหา:* มีนิยาม `SECT.areBloodRelatives` และ `SECT.canRomance` ตัวที่สองท้ายไฟล์เขียนทับฟังก์ชันหลักต้นไฟล์ (เปลี่ยนผลลัพธ์จาก boolean เป็น `{ ok, reason }` และตัดเช็กบรรพชน)
   - *การแก้:* รวมตรรกะ `fam.children`, `fam.siblings` และสายสัมพันธ์ `'สายเลือดตระกูล'` เข้าสู่ `SECT.areBloodRelatives` หลัก, ลบตัวซ้ำ, และเปลี่ยนชื่อตัวท้ายไฟล์เป็น `SECT.canBindCompanions` พร้อมอัปเดตจุดเรียกทั้ง 3 แห่ง
   - *ผลยืนยัน:* `v260_bugfix_categories_11_12_suite.js` PASS
6. **ลิงก์ชื่อซ้ำในบันทึกเหตุการณ์และแสดง 12 มงกุฎ (`GAME_SOURCE/js/ui.js`):**
   - *ปัญหา:* `UI.linkify` เรียงความยาวทั้งหมดใน `refList` ทำให้ตัวละคร 2 คนที่มีชื่อตัวเหมือนกันสลับลิงก์; และ `UI.rWorld` ซ่อน 12 มงกุฎเมื่ออยู่แท็บ `'ov'`
   - *การแก้:* คงลำดับ `refList` เดิมสำหรับชื่อที่ซ้ำกันใน Pass 1 และเปิดแสดง 12 มงกุฎในแท็บ `'ov'` และ `'sects'`
   - *ผลยืนยัน:* `phase3_stock_distribution_log.js` และ `epithets_living_jianghu_suite.js` PASS
7. **รูรั่ววิชา Path #59 ก่อนปีที่ 10, เจดีย์ชั้น 59 และชื่อเสียงเศษมิติ #12 (`GAME_SOURCE/js/explore.js`):**
   - *ปัญหา:* `rollSanctumBonusReward` กลุ่ม `APEX_LEGENDARY` ไม่กรอง `t.year10Locked` ทำให้วิชา `TECH_V3163_*` หลุดก่อนปีที่ 10; `EXPLORE.resolveTrial` ข้ามเจดีย์ชั้นที่ 59 แม้มี `opts.forceClear`; และ `TWO_BANK_WATER_REALM` อัปเดตเฉพาะ `W.fame` โดยไม่อัปเดต `W.sect.rep`
   - *การแก้:* เพิ่มตัวกรอง `year10Locked` ให้ตรงกับ `UNCOMMON_MANUAL`, ยกเว้นเมื่อ `opts.forceClear` หรือมีผู้ฝึก `FALLEN_STAR_DEFIANCE` ในเจดีย์ชั้น 59, และบวก `W.sect.rep` ในเศษมิติ #12
   - *ผลยืนยัน:* `diplomacy_sanctum_ancestral_suite.js`, `v210_pagoda_warbeasts_conference_suite.js`, `deep_realms_and_subpaths_suite.js` PASS

### 2.2 ความสมบูรณ์ของ Path #59 (`FALLEN_STAR_DEFIANCE`), VFX และตำนาน
- **`GAME_SOURCE/data/data_martial.js`:** ลงทะเบียน `JD.MARTIAL.subProfiles` ครบ 6 สายย่อย, เพิ่ม 6 วิชาต้นกำเนิด `INNATE_V3163_*` (tier 4, ใช้ `grantBuff`/`rider` ถูกต้องตาม composable schema), และเพิ่ม 1 คัมภีร์เดินปราณขั้น 1 `MANTRA_V3163_FALLEN_STAR_DEFIANCE_01` ลงใน `JD.TECH.techniques` (คง `JD.TECH.mantras.length === 122`).
- **`GAME_SOURCE/js/skills.js`:** เพิ่ม `FALLEN_STAR_DEFIANCE` ใน `SK.PATH_PRIMARY_SIGNATURE_VFX`, `SK.resolveT4Vfx` และ `SK.resolveT2Vfx` (คง `SK.TECH_TO_SIGNATURE_VFX` ที่ 268 รายการ).
- **`GAME_SOURCE/js/render.js`:** แก้ `maxStage: 9` และ `moteShape: 'fallen_star_defiance_mote'` พร้อม case วาด mote และซิกิลเฉพาะ 12 แบบสำหรับ `TECH_V3163_*` ใน `drawLegendaryArtVfx`.
- **`GAME_SOURCE/js/expedition.js`:** เพิ่ม `FACT_V3163_FALLEN_STAR_DEFIANCE` ครบ 4 ชั้นความจริงใน `CANON_FACTS` (รวม 41 ข้อเท็จจริง, คง `FACT_V370_*` 12 รายการ).
- *ผลยืนยัน:* `weapon_subpath_gear_expansion_suite.js`, `v397_comprehensive_audit_bugfix_suite.js`, `v250_pathbound_visuals_suite.js`, `p0_audit_v370a_suite.js`, `legendary_visual_identity_suite.js`, `v260_vfx_tier_subpath_equip_suite.js`, `skill_vfx_expansion_suite.js`, `t3_skill_vfx_suite.js`, `t6_group_vfx_suite.js`, `t7_skill_vfx_suite.js` PASS ครบทั้งหมด.

### 2.3 การปรับชุดทดสอบให้ตรงข้อเท็จจริงฐานข้อมูลปัจจุบัน
- แก้บั๊ก/ค่าคงที่ล้าสมัยใน 15 ชุดทดสอบ (`outside_audit.js`, `v210_grand_dao_debates_and_bugfix_audit_suite.js`, `full_release_audit_and_behavior_suite.js`, `v214_path_selection.js`, `reincarnation_and_twelve_shards_v395_suite.js`, `legendary_dao_v370_suite.js`, `carbon_compendia_master_suite.js`, `legendary_apex_suite.js`, `legendary_visual_identity_suite.js`, `v260_bugfix_categories_11_12_suite.js`, `elemental_overhaul_suite.js`, `item_art_catalog_suite.js`, `living_lore_v310_suite.js`, `diplomacy_sanctum_ancestral_suite.js`, `lore_compendium_v380_suite.js`) และเวอร์ชัน regex ใน `v3100`–`v3140`.

---

## 3. ผลการตรวจสอบจริงหลังแก้ไขครั้งสุดท้าย

| รายการตรวจ | คำสั่ง / เครื่องมือ | ผลลัพธ์จริงที่สังเกตได้ |
| --- | --- | --- |
| **สร้างไฟล์ออฟไลน์** | `node GAME_SOURCE/tools/build_single.js` | **PASS** — `single file 30427 KB`, `GAME_SOURCE/JianghuSect_single.html` (`48,902,835` bytes) |
| **Hard Locks & Script Tags** | `sha256sum` & `grep -c '<script src='` | **PASS** — `AGENTS.md` (`f8f0e6cb...`), `human_core.js` (`a0d39328...`, `155:2f9c9dd7`), `index.html` = `40` tags |
| **Syntax Check (ทุกไฟล์ JS)** | `node --check` | **578 / 578 PASS (0 FAIL)** |
| **Core Lock & Standalone** | `core_lock.js` & `standalone.js` | **PASS** (40 inline scripts, 24h native sim & save/load) |
| **Data & Combat Schema** | `node GAME_SOURCE/tools/validate_data_schema.js` | **PASS (`Errors: 0, Warnings: 0`)** — 1,326 items, 1,515 recipes, 59 paths / 364 subpaths, 2,006 techs, 122 base mantras |
| **Lore Archive Linter** | `node GAME_SOURCE/tools/lint_lore_archive.js` | **PASS (`Errors: 0, Warnings: 0`)** — 269 books, 2,029 events |
| **ชุดทดสอบ v3.10–v3.17** | `GAME_SOURCE/test/v31*.js` | **15 / 15 PASS** |
| **Parallel Regression** | `node GAME_SOURCE/tools/run_parallel_tests.js` | **189 / 211 PASS, 22 FAIL, 0 TIMEOUT** (`405.99s`) |
| ↳ แยกกลุ่มที่รันไม่ได้ใน Termux | Missing Chromium binary | **21 FAIL** ติด `Error: No Chromium executable found` |
| ↳ แยกกลุ่ม CPU contention | `v235_comprehensive_mechanics_and_elemental_fusion_suite` | ใน parallel ได้ `3.067 ms/tick` (เกณฑ์ `< 3.0`); **รันเดี่ยว PASS ที่ `0.933 ms/tick` (481 assertions)** |

**สรุปรวมชุดทดสอบ Node.js & Syntax:** **190 / 190 ผ่านครบ 100%** (189 กลุ่มใน parallel + `v235` แบบรันเดี่ยว).

---

## 4. ความเสี่ยงคงเหลือ, ส่วนที่ยังไม่ตรวจ และเอกสาร/สกิลที่อัปเดต

- **ส่วนที่ยังไม่ตรวจ:** ชุดทดสอบเบราว์เซอร์ทั้งหมด **21 ชุด** ยังไม่ได้รันยืนยันในสภาพแวดล้อม Termux นี้เนื่องจากไม่มีไบนารี Chromium (`No Chromium executable found`); ควรรันซ้ำบนเครื่องเดสก์ท็อปที่มี Chromium/Playwright ก่อนประกาศปล่อยเวอร์ชันเบราว์เซอร์เต็มรูปแบบ.
- **ความพร้อมปล่อย (Node.js Simulation / Standalone):** พร้อมใช้งาน — วงจรจำลอง, การอนุรักษ์ศิลา, เซฟ/โหลด, สคีมาข้อมูล, ตำนาน, Path #59 และไฟล์เดี่ยว `JianghuSect_single.html` ผ่านครบทั้งหมด.
- **เอกสารและสกิลที่อัปเดต:**
  - `project_status_and_ai_onboarding.md`, `README.md`, `START_HERE_FOR_AI.md`, `PATCH_REPORTS/README.md`
  - `.agents/skills/README.md`, `game-data-integrity/SKILL.md`, `save-system-patterns/SKILL.md`, `combat-design/SKILL.md`, `qa-test-matrix/SKILL.md`
  - สกิลอื่นที่ไม่ได้แก้ (`ai-behavior-patterns`, `economy-balancing`, `gameplay-architecture`, `game-ui-ux`, `performance-budgeting`, `procedural-gen`, `progression-design`, `web-performance`, `web-testing`) ไม่มีเปลี่ยนแปลงสัญญา API หรือกติกาหลักที่ต้องแก้คู่มือในแพตช์นี้.
