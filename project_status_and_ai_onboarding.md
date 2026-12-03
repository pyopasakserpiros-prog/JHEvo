> **อัปเดต UI ล่าสุดบน JS2 v3.17.0 (UI Menu Categorization & Usability):** จัดหมวดหมู่แท็บ 2 ชั้น (`UI.TAB_GROUPS` + `UI.renderSheetTabs` + สารบัญ `☰ ทุกหมวด`) สำหรับ 5 ลิ้นชักหลัก (`สำนัก`, `ตัวละคร`, `ยุทธภพ`, `ตำนาน`, `ศูนย์แก้ไข`), เพิ่มปุ่มขยายหน้าต่าง `#shExpand`, แถบสรุป `ผู้คน`, ยุบตัวกรองซ้ำใน `บันทึก`, และจัดหมวด `เมนู` โดยคงหลัก Observer-Only 100% (`JianghuSect_single.html` 48,916,014 B): `test/ui_menu_categorization_suite.js` 5/5 PASS, ชุดทดสอบ Node.js UI/ระบบเดิม 37/37 PASS, `core_lock.js` & `standalone.js` PASS, `validate_data_schema.js` 0E/0W, `lint_lore_archive.js` 0E/0W (ชุดเบราว์เซอร์รอตรวจบนเครื่องที่มี Chromium) ดูรายละเอียดที่ [UI_MENU_CATEGORIZATION_JS2_V3_17_0.md](PATCH_REPORTS/UI_MENU_CATEGORIZATION_JS2_V3_17_0.md).

> **รุ่นล่าสุด JS2 v3.17.0 (Release Audit & Bugfix — `main`):** ตรวจแก้บั๊กและปรับความสอดคล้องทั้งระบบ (59 มหาวิถี / 364 สายย่อย, 2,006 วิชา / 122 มนตราหลัก, 1,326 ไอเทม, 1,515 ตำรับ, 269 คัมภีร์ตำนาน / 2,029 เหตุการณ์, 41 `CANON_FACTS`, `JianghuSect_single.html` 48,902,835 B): `validate_data_schema.js` 0E/0W, `lint_lore_archive.js` 0E/0W, Node.js & Syntax 190/190 PASS (189/211 parallel + `v235` solo `0.933 ms/tick`; 21 ชุดเบราว์เซอร์รอตรวจบนเครื่องที่มี Chromium) ดูรายละเอียดที่ [RELEASE_AUDIT_BUGFIX_JS2_V3_17_0.md](PATCH_REPORTS/RELEASE_AUDIT_BUGFIX_JS2_V3_17_0.md).

> **รุ่นปัจจุบัน JS2 v3.17.0:** `EXPED.FALLEN_STAR_EPIC` เปิดศึกปีที่ 10 แบบหลายแนวรบและเลือกจุดรบตามวัตถุประสงค์ ฉู่ไล่เชื่อมชีพจร ทายาทฉวยชื่อยึดเมือง หาเสบียงและซ่อมหุ่น ฝ่ายพันธมิตรเลือกการรบและช่วยคนตามกำลัง การเดินทางใช้แผนที่ยุทธภพ และผลหน่วย/เมืองเขียนกลับสู่โลก ดู [รายงาน](PATCH_REPORTS/FALLEN_STAR_CAMPAIGN_JS2_V3_17_0.md) สำหรับพฤติกรรมและผลตรวจ รุ่นด้านล่างเป็นประวัติเดิม

> **Latest Production Release (`JS2 v3.16.6`):** Completed 10-Team Read-Only Deep Audit & 3-Part Hardening Series (`v3.16.4`–`v3.16.6`) for the Fallen Star & Bloodstained Pear Blossom Epic (`v3.16.0`–`v3.16.3`). Verified: `59` paths / `364` subpaths, `1,999` techs, `1,324` items, `106` lore books / `753` events, `validate_data_schema.js` 0E/0W, `lint_lore_archive.js` 0E/0W, `core_lock.js` & `standalone.js` & `v3160`–`v3166` PASS.

> **Latest Production Status (Updated 2026-11-23 — JS2 v3.16.3 (Part 4/4 COMPLETE: Fallen Star & Bloodstained Pear Blossom Epic — Book #106, Years 1–9 Two Shadows, Year-10 Chu Wangxuan & Two Unscripted Outcomes, Path #59 FALLEN_STAR_DEFIANCE + 6 Subpaths + 12 Techs + 6 Relics/Materials + Morphing Star-Ash Mound Realm)):**
> - **Current Display Version:** `JS2 v3.16.0` (Save Schema Preserved: `SIM.PATCH_VERSION = '3.9.6'`, `SIM.SAVE_SCHEMA_VERSION = '3.9.6-deep-gameplay-integration'`)
> - **Hard Locks Verified:** `AGENTS.md` (67,202 B, SHA-256 `f8f0e6cb90f0ad4b3524b204f7ede97f351c0dac1540cd96c40723c888af0fb4`), `GAME_SOURCE/js/human_core.js` (68,270 B, SHA-256 `a0d393284fb4b136848e5b80e12f3edd2c4f9437c419c793c2a7e75d881c0542`, `HC.FINGERPRINT === '155:2f9c9dd7'`), Exact **40 `<script>` tags**.
> - **Recent Patch Chain in `PATCH_REPORTS/`:**
>   - `TWO_SPECS_BUGFIX_AUDIT_JS2_V3_9_9.md` — Two-Spec Bugfix Audit (Fortune Spots, Secret Realms #13, Clues, UI/VFX & Observer-Autonomy)
>   - `CHRONICLE_REPORTING_OVERHAUL_JS2_V3_10_0.md` — Option 2 Render/HUD Polish + Living Chronicle, Storytelling Engine & Reporting UI Overhaul
>   - `BIOGRAPHY_ERA_TIMELINE_JS2_V3_11_0.md` — Interactive NPC Biography, Observer Experiment Aftermath, Sect Era Timeline & Tracked-NPC Filter
>   - `EMERGENT_LONGEVITY_ERA_SURVIVAL_JS2_V3_12_0.md` — Emergent Lower-World Longevity & Era-Spanning Survival (5 live-wired paths, zero dead code, never forced)
>   - `WORLD_SYMMETRY_LONGEVITY_JS2_V3_12_1.md` — World-Symmetric Longevity across all external sects & external political/clan cultivators (zero player-sect bias)
>   - `SEVEN_HALL_BLACK_LEDGER_JS2_V3_13_0.md` — Seven-Hall Neutral Federation (Book 95), Zero Thin-Air Representatives, 3-Faction Politics, Three-Empire Leverage & World-Symmetric Black Ledger Bounty System
>   - `LIVING_TWELVE_FESTIVALS_JS2_V3_14_0.md` — Part 1: Living 12 Annual Festivals (Book 40) wired symmetrically across player sect, 19 external sects, economy, cultivation, Seven Halls, innerVoiceTh, and 360px HUD/World UI
>   - `GRAND_PERIODIC_FESTIVALS_B105_JS2_V3_15_0.md`
- **แพตช์แก้บั๊กและยกระดับความสมมาตร (`JS2 v3.15.1`, 2026-11-24):** `PATCH_REPORTS/AUDIT_BUGFIX_HARDENING_JS2_V3_15_1.md`
- **แพตช์ย่อยที่ 1/4 มหากาพย์ดาราคล้อย (`JS2 v3.16.0`, 2026-11-24):** `PATCH_REPORTS/LORE_B106_FALLEN_STAR_EPIC_JS2_V3_16_0.md` — คัมภีร์ตำนานเล่มที่ 106 ฉบับสมบูรณ์ทั้ง 4 พาร์ท (106 เล่ม / 753 เหตุการณ์, `lint_lore_archive.js` 0E/0W, `v3160_lore_b106_suite.js` 4/4 PASS, `JianghuSect_single.html` 23,980 KB) (อ้างอิงรายงานตรวจบั๊ก 6 ทีม `PATCH_REPORTS/COMPREHENSIVE_SESSION_AUDIT_JS2_V3_9_9_TO_V3_15_0.md` — แก้ครบทุก P0 11 จุด + P1/P2 ข้ามระบบ + `v3151_audit_bugfix_suite.js` 8/8 PASS + `JianghuSect_single.html` 23,877 KB) — Part 2: Lore-First Book #105 (105 books / 742 events) & 6 Grand Periodic Festivals (10y/50y/100y/120y/1,000y/10,000y) converging in Years 2–5

# เอกสารสรุปสถานะโครงการและคู่มือตั้งต้นสำหรับ AI (Project Status & AI Onboarding Reference)

> **JS2 v3.9.8 — ภาพสัตว์อสูรและไอคอนเหนือตำนาน (`main`)** เพิ่มเอฟเฟกต์สัตว์เทพสี่ทิศ คู่หูระดับตำนานขึ้นไป และอสูรอ้างอิง 5 ตัว พร้อมไอคอนวัสดุ 20 แบบและกรอบภาพใหม่ ดู [รายงานแพตช์](PATCH_REPORTS/VFX_JS2_V3_9_8.md)

> **สถานะล่าสุด — JS2-v3.9.7 Comprehensive Bugfix Audit & Necro Paths (`main-debug`, 2026-11-22):**
> - **วิถี Necro ใหม่ 3 วิถี (`CORPSE_SOVEREIGN`, `WRAITH_GRIEVANCE`, `DEATHLESS_CADAVER`)** รวม **58 มหาวิถี · 358 สายย่อย** ครบทุกมิติ + `apexCrownShape` เฉพาะตัว (`necro_paths_v397_suite.js` PASS)
> - **การแก้ไขบัคเชิงลึกจากชุดตรวจ 16 ฉบับ + Regression Resolution (`JS2-v3.9.7`):** แก้ `elementProfile` เก่า (383 → 0 invalid), `C.runLegendaryDaoProc` dynamic `ST`, `SK.moveProfile` debuff whitelist & empty `weaponTypes` guard, `ECO.isPill/base` (`@TR:` & `tier >= 4` floor), `SIM.serialize` cache parity (`_stSig`, `_autoWalkRateC`, `_mantraResCache`, `_qgTickCache`), `CULT.ensurePets` `satisfaction` parity, `expedition.js` `routeLegKey` (`'<>'`) & `beastPool` strict aquatic, `CONTENT.ensure` `factionId` repair, `COG` Zero-RNG & petitions, และ `UI` observer filters (`set-lore-*` 8 actions + `LOG_GROUPS` + `worldSectsChronicleFilter`).
> - **ผลการตรวจสอบ:** `validate_data_schema.js` **0 Errors / 0 Warnings**, `necro_paths_v397_suite.js` PASS, `v397_comprehensive_audit_bugfix_suite.js` PASS, `full_release_audit_and_behavior_suite.js` PASS (6/6), ทั้ง 14 Node.js regression suites ที่เคยติด PASS, `build_single.js` PASS (`23679 KB`), SHA-256 locks (`AGENTS.md`, `human_core.js`) และ 40 `<script>` tags คงเดิม 100% ดูรายละเอียดใน [01_BUGFIX_EXECUTION_REPORT_JS2_V3_9_7.md](already%20debug/01_BUGFIX_EXECUTION_REPORT_JS2_V3_9_7.md) และ [COMPREHENSIVE_BUGFIX_AUDIT_JS2_V3_9_7.md](PATCH_REPORTS/COMPREHENSIVE_BUGFIX_AUDIT_JS2_V3_9_7.md)

> **สถานะก่อนหน้า — JS2-v3.1.0 Living Lore (`SIM.PATCH_VERSION = '3.1.0'`, `SIM.SAVE_SCHEMA_VERSION = '3.1.0-living-lore'`):** พัฒนาและตรวจสอบระบบตำนานมีชีวิตเสร็จสมบูรณ์ (`187 / 187 PASS` ใน `run_parallel_tests.js`, `0 errors / 0 warnings` ใน `validate_data_schema.js`):
> - **4 ชั้นความจริง (`EXPED.LIVING_LORE.EPISTEMIC_LAYERS`) & 8 ราชวงศ์ที่ล่มสลาย (`FALLEN_DYNASTIES_ARCHIVE`)**: แยกคำบอกเล่าชาวบ้าน (`FOLK_ORAL`), บันทึกทางการราชสำนัก (`COURT_CANON`), อรรถาธิบายสายสำนัก (`SECT_ORTHODOX`), และความจริงที่พิสูจน์จากหลักฐานวัตถุ (`VERIFIED_CHRONICLE`) พร้อมปิดบังความลับม่านกั้นภพและปฐมประวัติผู้ก่อตั้งรุ่นที่ 1 (`#45`) ด้วย `secretGate: true` จนกว่าจะค้นพบจริง
> - **เครื่องยนต์ความรู้รายบุคคลและสายหลักฐานอิสระ (`COG.LORE` ใน `js/cognition.js`)**: จัดเก็บความรู้ใน `npc.ext.lore` (เพดาน 32 เรื่อง/คน) พร้อมระบบตรวจสอบ `originEventId` ป้องกันการเล่าซ้ำในวงสนทนา (`Anti-Echo-Chamber`: เรื่องเดิมจากต้นตอเดียวไม่เพิ่มจำนวนสายหลักฐานอิสระและไม่ปั่นค่าความเชื่อมั่น), การถกเถียงเมื่อมุมมองขัดแย้ง (`COG.resolveLoreDebate`), และการปรับความแม่นยำประเมินทะลวงขั้น (`COG.perceivedBreakthroughChance`) จากตำนานระฆังคอขวด (`FACT_13`)
> - **20 สายเรื่องราวที่เล่นและคลี่คลายได้จริง (`STORY_01`..`STORY_20`)**: ประกอบด้วย 12 สายเรื่องราวที่รับและเกลาจากข้อเสนอของ Codex + 8 สายเรื่องราวใหม่ที่ออกแบบโดย Gemini (ครอบคลุมคอขวดทะลวงขั้น, ป้ายหยกสายตระกูลชางหลาน, ธรรมเนียมเตาหลอมกะน้ำค้าง, แท่นฝนหมึกขุนนางตกอับ, บ่อน้ำหลิวขมสกัดโรคระบาด, คำสัตย์สามตะเกียงข้ามหมอก, ลายน้ำประสานทั่งไร้เสียงสองตระกูลช่าง, และสมญานามเดียวสองตำนานขัดแย้ง) ซึ่งส่งผลต่อเวลาเดินทางจริงใน `planContinentalRoute`, เสบียง, ความปลอดภัยเมือง, ตราหินเทาไร้ลักษณ์, และหอจดหมายเหตุสำนัก (`W.sect.loreArchive`)
> - **หน้าต่างผู้สังเกตการณ์บริสุทธิ์ 100% (`0 RNG, 0 State Mutation`)**: แสดงผลในหน้าตัวละคร (`UI.rNpc`), หอจดหมายเหตุยุทธภพ (`UI.rWorld`), ทำเนียบอาณาจักร (`UI.rPolities`), และหมุดเมืองบนแผนที่ทวีป (`UI.renderSettlementLoreHtml`) ดูรายละเอียดใน [รายงานแพตช์ v3.1.0](PATCH_REPORTS/LIVING_LORE_JS2_V3_1_0.md), [ทะเบียนประสาน Lore](docs/handovers/JS2_V3_1_0_LIVING_LORE_CANON_AND_DISPOSITION.md), และ [เอกสารส่งมอบแพตช์ถัดไป](docs/handovers/JS2_V3_2_0_NEXT_PATCH_HANDOFF.md)

> **JS2-v3.0.0 Living Continent:** 54 เมือง ด่าน และชุมชนในแผนที่ทวีป 1,000 × 1,000 ลี้ เปิด **ยุทธภพ → อาณาจักร** เพื่อดูทั้ง 9 อาณาจักร, 67 ตำแหน่ง เมืองหลวง นโยบาย และไมตรี ผู้เล่นเปิดจากหมุดเมือง หน้าตัวละคร หรือข่าวที่มีพิกัดได้ NPC เยี่ยมเมืองเองตามเสบียง ความสนใจ ระยะทาง และความผูกพันกับบ้านเกิด ความสัมพันธ์ระหว่างคนได้รับผลตามบุคลิกและความไว้ใจกันจริง คณะเดินทางและขบวนเสบียงที่ออกเดินทางแล้วมีเวลาออก ถึง และกลับตามเส้นทาง แผนที่ซูม 1×–10× พร้อมภาพรายละเอียดที่โหลดตามพื้นที่ที่เห็น [รายงานและผลตรวจ](PATCH_REPORTS/LIVING_CONTINENT_JS2_V3_0_0.md).

> **ข้อมูลพัฒนา:** `JD.CONTINENT` เป็น gazetteer และเส้นทางตั้งต้น, `EXPED.SETTLEMENTS` และ `ensureWorldTopology` คือข้อมูลที่แผนที่กับเกมใช้ร่วมกัน, `W.world.continent` ถือสถานะเมืองและราชสำนัก, `npc.ext.world` ถือบ้านเกิด ห้ามโยงการซูมกับระยะเดินทาง [ข้อเสนอพาหนะกลุ่มที่พักไว้](docs/deferred/GROUP_TRANSPORTATION_PROPOSAL.md).


> **โมเดลอสูรป่ารอบสำนัก:** ตัววาด Canvas แยกอสูรในพูลเดิม 125 ชนิดเป็น 35 รูปทรงพื้นฐาน มีลายและองค์ประกอบตามชนิด เช่น เขากิเลน หางจิ้งจอก และเศียรมังกร ขนาดเพิ่มตาม T1–T7 และอสูรหายากมีวงปราณใต้เท้า ใช้ภาพเดียวกันเมื่อเดินและเข้าศึก พร้อมแถบเลือดตอนต่อสู้ [รายงานและผลตรวจ](PATCH_REPORTS/WILD_BEAST_MODELS_JS2_V2_6_0.md).

> **คู่หูแห่งหุบเขา T6–T1:** มี 18 แบบจากอสูรป่ารอบสำนัก โดย T1–T2 มีระดับละ 5 แบบ NPC ผูกพันธสัญญาตามความสนใจ ทักษะ ตบะ และเสบียง หน้าโปรไฟล์แสดงต้นสายและพื้นที่ที่พบ แผนที่มีภาพขี่พาหนะและกระบี่บินตามเส้นทางจริง [บทบาท แหล่งที่มา และการตรวจ](PATCH_REPORTS/REGIONAL_COMPANIONS_JS2_V2_6_0.md).

> **คู่หูสัตว์เทพสามระดับ:** คุนเผิง จิ้งจอกเก้าหาง กิเลน และไป๋เจ๋อ มีแบบ T7 ขั้นสูงสุด ตำนาน และเหนือตำนาน NPC ค้นพบและเลี้ยงเองตามเงื่อนไขของวิหาร ดู [แหล่งที่มา จุดเด่น จุดอ่อน และการตรวจ](PATCH_REPORTS/MYTHIC_COMPANION_LINEAGES_JS2_V2_6_0.md).

> **กรุเหนือตำนาน:** NPC ที่ผ่านด่านลึกสุดของวิหารโบราณตามเงื่อนไขมีโอกาสพบวิชา คลังวัตถุดิบ ตำรับ หรือสมบัติหนึ่งเดียว ฐานปัจจุบันมีคัมภีร์เหนือตำนาน 46 วิชา สมบัติให้ค้นพบ 5 ชิ้น และตราบรรพชนสืบทอด 1 ชิ้น ดู [ที่มา กลไก และการตรวจ](PATCH_REPORTS/SOVEREIGN_ORIGINS_JS2_V2_6_0.md).

> **สัตว์เทพสี่ทิศ:** มังกร หงส์ และเต่าเริ่มจากไข่ พยัคฆ์เริ่มจากลูกอสูร ผู้ดูแล NPC และเสบียงมีผลต่อการฟัก จากนั้นเติบโตสี่ระยะตามการดูแล ความผูกพัน และตบะของผู้ผูกพันธสัญญา ดูคอกอนุบาลในแผ่นข้อมูลสำนักและรายละเอียดที่โปรไฟล์เจ้าของ

> **Edit Hub · ตัวเสกไอเทม:** หมวดและเกรดในตัวกรองสร้างจากแค็ตตาล็อกไอเทมจริงของเกม หมวดปัจจุบันมี 12 ชนิด รวมมหาคัมภีร์วิถีและผลึกมรรคา เกรดปัจจุบันมี Common, Uncommon, Refined, Rare, Exceptional, Legendary และ Transcendent; แถวไอเทมแสดงเกรดจริงทุกชิ้น ดู [รายละเอียดแพตช์](PATCH_REPORTS/EDIT_HUB_FILTERS_JS2_V2_6_0.md).

> **ฐานพัฒนาหลัง 260e:** ภาพคัมภีร์เหนือตำนาน 38 วิชา ตราบรรพชน 24 รูปแบบ และอุปกรณ์ Pantheon/Genesis ใช้ภาพเฉพาะในคลังและหน้าตรวจสอบ ฉาก 4 จังหวะรับข้อมูลจริงจากการร่ายและการทำงานของอุปกรณ์ ดู [ขอบเขตและผลตรวจ](PATCH_REPORTS/TRANSCENDENT_VISUALS_JS2_V2_6_0.md).

> **Historical Carbon handoff:** The 31-PDF Carbon assignment is prior context for the current branch. Start at [START_HERE_FOR_AI.md](START_HERE_FOR_AI.md), then read [the archived Carbon prompt](docs/historical_prompts/ARCHIVE_CARBON_COMPENDIA.md) and [the review guide](docs/handovers/CARBON_LATEST_TWO_UPLOADS_REVIEW_FOR_GEMINI_ARGON4.md). Prepared against main-debug commit 6670b49; preserve newer work. AGENTS.md remains immutable without explicit user authorization.

> **สถานะตอนส่งมอบ (`JS2-v2.6.0` — 9 พฤศจิกายน 2026):** พัฒนาและทดสอบแพตช์ **JS2-v2.6.0 พงศาวดารมีชีวิต การรายงานยุทธภพ และตัวกรองการรับข่าว** เสร็จสมบูรณ์ 100% (`SIM.PATCH_VERSION = '2.6.0'`, `SIM.SAVE_SCHEMA_VERSION = '2.6.0-living-chronicle-and-reporting'`, ผลฐานพงศาวดารผ่าน **148/148 กลุ่ม**; ผล VFX refinement ล่าสุดอยู่ในส่วน T6 ด้านล่าง) ดูรายละเอียดใน [`PATCH_REPORTS/PATCH_IMPLEMENTATION_REPORT_JIANGHUSECT2_V2_6_0.md`](PATCH_REPORTS/PATCH_IMPLEMENTATION_REPORT_JIANGHUSECT2_V2_6_0.md) และตารางสำรวจ [`docs/audits/JS2_V2_6_0_CHRONICLE_COVERAGE_MATRIX_TH.md`](docs/audits/JS2_V2_6_0_CHRONICLE_COVERAGE_MATRIX_TH.md) งาน authorship/barter/relic biography เดิมยังคงถูกพักไว้ใน `docs/deferred/`

## JS2-v2.6.0 — Living Chronicle, Jianghu Reporting & News Filtering (2026-11-09)

1. **Fact Snapshot ณ เวลาเกิดเหตุ, ป้ายความน่าเชื่อถือ (`epistemicStatus`), และระเบียนประวัติบุคคลย้อนหลัง (`js/sim.js`, `js/expedition.js`, `js/ui.js`)**:
   - `SIM.snapshotPerson(W, n, statusOverride)` บันทึก `formerNames` อัตโนมัติเมื่อเปลี่ยนชื่อ พร้อม `pathNameTh`, `subNameTh`, `stageNameTh`, `topWhyTh` (`n.why[0][0]`), `goalId`, `goalTitleTh`, `aspirationId`, `merit`, `joinDay`, `deathDay`, `deathWhy`
   - `EXPED.buildFactSnapshot(W, entry, actorSnapshots, fmtId)` เก็บข้อเท็จจริง ณ เวลาเกิดเหตุ แยกสถานะความน่าเชื่อถือ (`VERIFIED` 📜 บันทึกยืนยัน / `OBSERVED` 👁️ รายงานสังเกตการณ์ / `RUMOR` 🍶 ข่าวลือโรงเตี๊ยม)
   - `UI.openNpc(id)` มี fallback เรียก `UI.findHistoricalPersonSnapshot(W, id)` เปิดหน้าต่าง `UI.rHistoricalPerson()` (`UI.sheet === 'hist_npc'`) สำหรับผู้ที่เสียชีวิต ฝังสุสาน ถูกขับไล่ สาบสูญ หรือเปลี่ยนชื่อ
2. **การเชื่อมข้อมูลที่คำนวณจริงจาก Producer และการเรียบเรียงรายงาน 12 รูปแบบ (`EXPED.presentChronicleEntry`)**:
   - ขยาย `EXPED.CHRONICLE_REPORT_FORMATS` เป็น 12 รูปแบบ (เพิ่ม `PERIODIC_SECT_DIGEST`)
   - อัปเกรด `COMBAT.buildFightChroniclePayload(W, f)` ให้สรุป `summaryLineTh`, `outcomeLabelTh`, `mvp`, `casualties`, `injuredIds`, `overdriveBacklashIds`
   - เชื่อมเหตุผลและตัวเลขจริงจาก `AI.step` (โอกาสทะลวงด่าน `chancePct` vs `targetPct` และสาเหตุหลอม/ปรุงยาล้มเหลว), `BN.daily` (เหตุผลรอหรือฝืนทะลวงคอขวด), `SECT.daily` & `EXT.daily` (การชะลอก่อสร้าง/ซื้อของเพื่อรักษากันชน `cashReserve`), และ `SECT.exposeEmbezzle` (ยอดที่ยักยอกและยอดริบคืน 60%)
   - การ์ดรายงานมีโครงสร้าง: พาดหัว ➔ บทนำตามน้ำเสียง ➔ จุดเปลี่ยน/เหตุและผล ➔ ผลกระทบ/สิ่งที่น่าติดตาม ➔ ลิ้นชักรายละเอียดตัวเลขและ Snapshot ที่อธิบายความหมายในเกมจริง (`meaningTh`)
3. **สมุดสรุปสถานการณ์สำนักประจำรอบ 1/7/30 วัน (`EXPED.computePeriodDigest` / `EXPED.recordPeriodicDigest`) และเส้นเรื่องต่อเนื่อง (`EXPED.getStoryThreads`)**:
   - แยก 4 บัญชีออกจากกันอย่างเด็ดขาดไม่บวกซ้ำ: (1) คงคลังปลายงวดเทียบ `cashReserveFloor`, (2) รายรับ–รายจ่ายศิลาภายนอกสำนักจาก `W.sect.ledger`, (3) การโอนย้ายภายในสำนัก (แจกของรางวัล, แลก CP, บริจาค), และ (4) รายการเสก/แก้ไขโดยผู้เล่นผ่าน Edit Hub
   - ผูกเส้นเรื่องต่อเนื่องจาก `storyThreadId` จริงโดยไม่เดาความสัมพันธ์
4. **แยกตั้งค่าการรับข่าว (`W.sect.newsPrefs`) ออกจากตัวกรองค้นอ่านคลังประวัติ (`UI.logFilters`)**:
   - 5 โหมดสำเร็จรูป (`ALL`, `MAJOR_ONLY`, `SECT_FOCUS`, `TRACKED_ONLY`, `QUIET_DIGEST`), นโยบายข่าววิกฤต 3 ระดับ (`ALWAYS_ALERT`, `FEED_ONLY`, `STRICT_MUTE`), ปักหมุดติดตามศิษย์คนสำคัญ, สถานะอ่านแล้ว/ยังไม่อ่าน (`EXPED.isEntryUnread`, `EXPED.markNewsRead`), และการคุ้มครองหมุดหมายสำคัญเมื่อตัดคลัง (`EXPED.trimChroniclesWithMilestoneProtection` 200 รายการ / `W.sect.sectChronicle` 600 รายการ)
   - การอ่าน/กรอง/เรียบเรียงรายงานบริสุทธิ์ 100% ไม่ขยับ `W.rng` และไม่เปลี่ยน `SIM.serialize(W)`

## VFX refinement on JS2-v2.6.0 main — Martial Weapon Motion & Target Effects (2026-11-09)

ขยายภาพการต่อสู้ตามอาวุธจริง 17 ตระกูล: กระบี่, ดาบ, ทวน, หมัด/ฝ่ามือ, ธนู, พลอง, สื่อปราณ, มีดสั้น, พิณ, พู่กัน, แส้, ประคำ, กรงเล็บ, เข็ม, พัด, จานดารา และลูกคิด อาวุธที่สวมแล้วใช้งานได้เป็นตัวกำหนดลายก่อน; หากไม่มีก็ใช้ชนิดอาวุธที่วิชาระบุ และกำหนดหมัดเป็นค่าเริ่มต้น วิชาทั่วไปจึงไม่แสดงรอยฟันรูปเดียวซ้ำทั้งหมด

ระบบร่ายส่ง `weaponType`, `tier`, `arch` และตำแหน่งต้นทางจากผู้ร่ายไปยัง `castFx`; renderer แสดงภาพที่พิกัดเป้าหมายและคำนวณทิศทางจากผู้ร่ายจริง Signature ที่ไม่ใช่ตำนานคงลายหลักของวิชาและเพิ่มเส้นอาวุธบาง ๆ ส่วนวิชาตำนานยังใช้ภาพประจำตัวเดิมเหนือชั้นอาวุธ

ตรวจ routing ของออร่าติดตัวแยกจากเอฟเฟกต์ร่ายแล้ว: ออร่าพาสซีฟ/มนตรา/อุปกรณ์และ halo วิถียังคงติดกับผู้เป็นเจ้าของ ส่วนฮีลเดี่ยว/หมู่ บัฟทีม ประสานชีพจร บัญชาทัพแบบโจมตีพร้อมบัฟ และการโจมตีพื้นที่จะบันทึกตำแหน่งผู้รับผลจริงได้สูงสุด 8 จุดและแสดง marker แยกฝ่าย; บัญชาทัพยังคงภาพโจมตีหลักที่ศัตรู ตรวจใหม่ด้วย regression และ browser Canvas แล้ว
เอฟเฟกต์เป็น Canvas vector และไม่มี RNG/ผลต่อบาลานซ์; metadata เพิ่มอยู่ใน castFx ล่าสุดตาม serialization เดิม โดยไม่เพิ่ม save schema คิวเดิมจำกัด 24 รายการและลดรายละเอียดตาม Low/Reduced Motion ตรวจลายใหม่ 17 ตระกูล และตรวจลายเดิมในเบราว์เซอร์แล้ว: ก่อนส่วนขยายนี้ Signature 30/30 และ crown วิถี 43/43 แยกภาพได้ครบ; Signature ปัจจุบันตรวจครบ 45/45 ตามหัวข้อด้านล่าง; Legendary 47/47 และอุปกรณ์ 27/27 ผ่าน pixel identity ทั้ง desktop/mobile อยู่ในชุดทดสอบเดิม ผล full suite ของฐานก่อนส่วนขยาย 15 ลายคือ 150/151 groups; ผลล่าสุดหลังเพิ่มลายอยู่ในหัวข้อด้านล่าง; `startup_ui` timeout เพราะ overlay หน้าเริ่มเกมขวาง Playwright click; browser VFX, mobile performance, schema validator และ standalone build ผ่าน ดู [รายงาน Weapon Motion VFX](PATCH_REPORTS/WEAPON_MOTION_VFX_JS2_V2_5_0.md) และ [ภาพเทียบตระกูลอาวุธ](docs/visuals/weapon-motion-vfx/weapon-family-gallery.png)


## Complete Tier-Scaled VFX (T1–T7 >= 64 forms/tier), Sub-Path/Grand Dao Motifs, Equipment & Combat Action VFX & Targeting Audit (JS2-v2.6.0, 2026-11-09)

ขยายวิชวลเอฟเฟกต์ครบทุกระดับขั้น T1–T7 โดยใช้รูปแบบกลุ่มร่วมที่มีอย่างน้อย 64 รูปแบบต่อระดับขั้น (T1: 64, T2: 64, T3: 68, T4: 72, T5: 68, T6: 64, T7: 71) ครอบคลุมวิชาทั่วไปที่ร่ายได้ครบ 100% (1,286 วิชา) และพาสซีฟ/มนตราทุกระดับ พร้อมตราประจำวิถี/สายย่อย/มรรคา 64 รูปแบบ (`SK.SUBPATH_VFX_MOTIFS`), คัมภีร์ปราณ 122 บท (`SK.MANTRA_TO_VFX_MOTIF`), เอฟเฟกต์ทักษะอุปกรณ์ 64 รูปแบบ + เซ็ตเรโซแนนซ์ 31 ชุด (`SK.EQUIP_EFFECT_VFX_CATALOG`), และเอฟเฟกต์แอคชั่นระบบการรบ 36 รูปแบบ (`SK.COMBAT_ACTION_VFX_CATALOG`) พร้อมตรวจแก้กลไกการยึดพิกัดเป้าหมาย (`blink`, `selectTargets`, `actualReceiverId`, `isRanged`, `isGapCloser`, `HYBRID_HARMONIZE`) และป้องกันการวาดรอยดาบฟันตัวเองขณะยืนรอคูลดาวน์ ดู [รายงาน](PATCH_REPORTS/COMPLETE_TIER_SUBPATH_EQUIP_VFX_JS2_V2_6_0.md) และ [ทะเบียน](docs/audits/V2_6_0_COMPLETE_TIER_SUBPATH_EQUIP_VFX_REGISTRY.md).

## T6 shared group VFX — earlier visual milestone (JS2-v2.6.0, 2026-11-09)

**T6 selected group art:** 50 ลายรูปทรงต่างกัน ใช้ร่วมกันตามกลุ่ม ครอบคลุม 114 วิชา / 207 ท่าย่อย, พาสซีฟที่เข้าเงื่อนไข 8 วิชา และอุปกรณ์เดิม 117 รายการ / 25 ประเภทจริง (27 raw tags). สเกล 42–47 px / 1,250 ms; ไม่เพิ่มค่าสถานะหรือเปลี่ยนเซฟ. ดู [ทะเบียน](docs/audits/T6_GROUP_VFX_REGISTRY.md) และ [รายงาน](PATCH_REPORTS/T6_GROUP_VFX_JS2_V2_6_0.md). งานถัดไปเมื่อผู้ใช้สั่ง: [T5](docs/handovers/NEXT_T5_VISUAL_PATCH.md).

T6 uses shared silhouette/palette/motion per family, with no per-technique seed or retained Signature core stacked on top. Same family and same actual role reuse exactly the same art; real role/angle/recipient differences remain. There are 169 ordinary T6 records: 132 actual active profiles, 31 passive records and 6 mantras with no active profile. Coverage is selected: 18 active, 23 passive and all 6 mantras retain earlier presentation. No claim that all T6 has new art. Three full T6 forms normally, one Low or alongside a full T7/Legendary scene; one full art per owner, compact shared forms for other activations in the 24-event queue. Low reduces decoration; Reduced Motion freezes it. Rapid same-technique repeats retain their original actual snapshot through 55% presentation life so release is visible. Actual heal/team/enemy targets are not inferred from names. One eligible persistent passive across Common/T3/T6; equipped weapon AND armor conditions still apply.

Equipment uses existing type geometry at 0.82 T7 finish; aliases LIGHT_ARMOR/HEAVY_ARMOR map to LIGHT/HEAVY. Broken/unusable records are excluded, attunement motes retained, no fabricated proc targets. Prior Signature catalog/mappings and every parent/child resolver output match base 3065811. Schema/core/script order unchanged; standalone rebuilt at 18,185,169 UTF-8 bytes. Verification: Final combined regression: **161/162 PASS, 0 FAIL, 1 previously recorded `startup_ui` overlay TIMEOUT**; syntax **239 JavaScript files**. New and existing visual suites pass. Mobile 80-NPC stress: **1.417 ms/tick** in the final combined run; unchanged isolated retry **1.818 ms/tick**. See report for measurements and limits; development Chromium does not certify physical Android FPS.

## Ordinary T7 visual layer (JS2-v2.6.0, 2026-11-09)

T7 now has 71 explicit reviewed ordinary technique compositions, 157 authored move-stage routes and 85 actual equipment templates / 25 current type accents. Existing Signature cores remain inside 24 thematic frames. T7 uses 50–56 px / 1,450 ms without Legendary apparition/bloom layers; 3 full forms normally / 1 Low or alongside a full Legendary scene, one per owner, others compact. Gear accents require actual equipped usable ordinary T7 records and do not create procs. Authoritative named-Legendary flags are retained even where a grade label or `LEG_` ID differs. No native T7 passive records were invented. See [full registry](docs/audits/T7_VISUAL_ASSIGNMENT_REGISTRY.md), [report](PATCH_REPORTS/T7_VISUALS_JS2_V2_6_0.md), and [completed T6 handoff](docs/handovers/NEXT_T6_VISUAL_PATCH.md). T6 is now selected/implemented as described above; T4–T5 remain planned. Verification: schema 0 errors/warnings, standalone rebuilt at 16,290 KB, T7 browser identities pass all quality/motion combinations. Combined run 157/160 pass; isolated lineage/mobile retries passed while the known startup-overlay timeout remains. See report for exact order and limits.

## Legendary Apex — skills and equipment (JS2-v2.6.0, 2026-11-09)

47 active Legendary skill scenes, 3 active-passive crowns and 27 named equipment manifestations now use a four-stage presentation (gather, themed apparition, release, residual fade). Unique old motifs remain the central identity; 27 apparition families add new spectacle. Main scale 60–84 px / 2,100–2,500 ms for arts and 2,100–2,400 ms for real equipment procs. Shared cap: two full scenes normally, one on Low, at most one per owner; other activations remain compact, total queue 24. Skill recipient paths use real cast snapshots; equipment stays owner-bound because its current proc event has no victim coordinates. Reduced Motion keeps static identities and expiry fade. No gameplay/save changes. Validation: all 47/27 scene identities pass High/Low × normal/Reduced Motion; schema 0 errors/warnings, standalone rebuilt at 16,264 KB. Combined regression 155/158 pass; v400/v410 timing failures passed isolated retries, startup overlay timeout remains; mobile stress 1.452 ms/tick. Exact run order/limits are in the report. See [complete Legendary Apex registry](docs/audits/LEGENDARY_APEX_VISUAL_REGISTRY.md), [animated preview](docs/visuals/legendary-apex/manifestation-demo.gif) and [validation report](PATCH_REPORTS/LEGENDARY_APEX_JS2_V2_6_0.md).

## T3 skill VFX and future tier scale (JS2-v2.6.0, 2026-11-09)

24 new modest forms cover 26 selected T3 techniques, 8 eligible passive arts and 6 named live statuses. T3 casts use 16–20 px / 680 ms with one subtle echo, no elemental/weapon stacking; healing and team support retain actual recipient anchors. Existing low-tier and Signature identities remain. The actual ordinary maximum is T7; new-effect scale reservations are T4 24–29 px, T5 32–39, T6 42–47 and T7 50–56, all below the new Legendary main-scene minimum scale of 60. **T3 originally reserved T4–T7; the later T7 refinement now implements T7. T4–T5 remain planned; selected T6 is now implemented.** T3/old visual checks, schema (0 errors/warnings) and standalone (16,246 KB) pass. Combined audit: 155/156 pass, zero failures, one existing startup-overlay timeout; mobile 1.553 ms/tick. See the report for final targeted rechecks. Earlier named Signature effects remain preserved exceptions. See [T3 assignment registry and tier contract](docs/audits/T3_SKILL_VFX_AND_TIER_SCALE.md) and [validation report](PATCH_REPORTS/T3_SKILL_VFX_JS2_V2_6_0.md).

## Common low-tier VFX refinement (JS2-v2.6.0, 2026-11-09)

30 compact common forms now cover 66 existing T1/T2 techniques, 12 eligible passive arts and 22 real timed statuses. Common casts are 540 ms / 11–15 px without large elemental/weapon overlays; explicit Signature and Legendary visuals retain precedence. Persistent symbols bind to actual status owners, expire with game status and require active passive eligibility. See [full common-art registry](docs/audits/COMMON_SKILL_VFX_REGISTRY.md) and [patch report](PATCH_REPORTS/COMMON_SKILL_VFX_JS2_V2_6_0.md). The 45 Signature shapes and 256 direct Signature mappings remain intact. Latest checks: common 30/30 and old Signature 45/45 browser forms pass; schema 0 errors/warnings; standalone rebuilt at 16,233 KB. Full parallel run: 152/154 pass, one startup-overlay timeout and one concurrent v410 tick-budget failure; isolated v410 retry passed 121 assertions at 1.685 ms/tick. Mobile performance passed at 1.465 ms/tick. See the common patch report for exact run order and limits.

## VFX refinement on JS2-v2.6.0 main — 15 new skill Signature motifs (2026-11-09)

The Signature skill catalog now has **45 distinct forms**: the 30 earlier forms plus 15 motifs assigned to techniques that had no direct or resolver-selected effect on the v2.6.0 base. The new set spans XIAN, BODY, GOD, HEART_SOUL, BEAST_SOVEREIGN, SPIRIT_HUSBANDRY, and ARENA_GLORY, with motifs built around each technique's actual mechanic: bamboo parry, magnetic weapon draw, rhino rush, ground-quake stomp, twin hammers, mind-ringing bell, stone tortoise, faith links, landscape scroll, seven dream masks, telekinetic blade, beast pack, Gu swarm, iron-thorn binding, and crowd roar.

All 15 assignments and the baseline no-duplicate audit are recorded in [Skill VFX Assignment Registry](docs/audits/SKILL_VFX_ASSIGNMENT_REGISTRY.md); the [45-form Canvas gallery](docs/visuals/skill-vfx-expansion/skill-vfx-gallery.png) keeps the previous 30 for comparison. Actual cast anchoring and recipient markers remain driven by `COMBAT.castFx`; the faith web connects only recorded `targetPoints`. Existing persistent buff auras remain actor-bound. Vectors add no combat effects, RNG or save fields; Reduced Motion freezes decorative movement. See [patch report](PATCH_REPORTS/SKILL_VFX_EXPANSION_JS2_V2_6_0.md) and regression coverage in `skill_vfx_expansion_suite.js` plus `signature_vfx_catalog_browser_audit.js`.

**Verification before the common low-tier refinement:** schema validator 0 errors / 0 warnings; standalone build 16,217 KB; `HC.FINGERPRINT=155:2f9c9dd7`, `human_core.js` unchanged from base, 40 script tags preserved. The full parallel runner registered 152 groups (151 suites + syntax across 229 JS files): 150 pass, `startup_ui` timed out on clicks intercepted by the startup overlay, and the 8× `browser_mobile_perf` sample briefly exceeded its pending-tick threshold (18.73 vs <16). Re-running that performance suite alone passed at 1.4 ms/tick / 178.6× cap. New VFX/browser suites, v2.5 and v5.3 catalog regressions, legendary desktop/mobile, build, and schema checks passed.

## JS2-v2.5.0 — All Equipment Tier Art Expansion (2026-11-09)

ภาพไอเท็ม painterly wuxia ขยายเป็น **9 แผ่น / 576 ช่องที่เตรียมไว้** เพิ่มภาพแยก T1–T7 ครบ **28 กลุ่มอุปกรณ์ที่ตัวแสดงผลรองรับ** (17 อาวุธ, 5 กลุ่มเกราะ/ชุด/รองเท้า/หมวก, 6 เครื่องประดับ/เครื่องมือ) ตรวจจับคู่ภาพกับอุปกรณ์จริงครบ 898 records แล้ว รวมแก้ subType ของ ORNAMENT และ AUX_TOOL ให้ได้ภาพหยกประดับ/เครื่องมือที่ตรงประเภท คงภาพเฉพาะของคัมภีร์ตำนาน 50 บทและอุปกรณ์ตำนาน 27 ชิ้นจากแพตช์ก่อน

เพิ่มภาพตาม Tier อีก 13 กลุ่ม: โอสถหลัก 6 กลุ่ม, วัตถุดิบทั่วไป 6 กลุ่ม และปลา โดยกลุ่มวัตถุดิบเฉพาะเช่นโสม เห็ด อวัยวะ และผลึกระบุธาตุยังคงรูปที่เหมาะกับชนิดนั้น เกรด Common/Refined/Rare/Exceptional/Legendary ต่างกันที่ผิวภาพ/ออร่า/กรอบและป้ายเดิม อุปกรณ์ตำนานทั่วไปไม่มีชื่อเฉพาะใช้ภาพสูงสุดตามกลุ่มและการตกแต่งเกรด ส่วน named relic ใช้ภาพเฉพาะก่อนเสมอ

คัมภีร์ใช้ม้วนคัมภีร์ แยกประเภทด้วยตราและแยกมหาวิถีจากข้อมูลวิชาจริง; ม้วนตำรับแยกสายผลิต ผลึกยังเป็นผลึก โอสถแยกภาพตามหน้าที่ วัตถุดิบแยกเนื้อ เขี้ยว กรงเล็บ หนัง ขน กระดูก เลือด แก่นอสูร สมุนไพร แร่ ผลึก และอวัยวะ โดยชนิดทางกายภาพสำคัญกว่าคำบอกธาตุ เช่น โสมโลหิตไม่ใช่ชามเลือด ผลึกโลหิตไม่ใช่อวัยวะ

`UI.resolveItemArt` ใช้ catalog จริง + templateId/eq/gear/P:/T:/S: ไม่เปลี่ยนของในคลังหรือ RNG; `UI.resolveItemAtlasCell` และ atlas เก่ายังเป็น semantic API/fallback สำหรับผ้าคาดศีรษะ ขยะและชนิดที่ยังไม่วาดใหม่ ไฟล์ออฟไลน์ฝัง WebP ครบ 9 แผ่น ใช้ภาพเดียวกับ modular build โดยไม่ต้องมีโฟลเดอร์ assets อยู่ข้างไฟล์เดี่ยว

ดู [รายงาน All Equipment Tier Art](PATCH_REPORTS/ALL_EQUIPMENT_TIER_ART_JS2_V2_5_0.md) และ `GAME_SOURCE/docs/ITEM_ART_CATALOG.json` สำหรับ mapping คงที่และวิธีเพิ่มภาพ ไม่ได้เพิ่มไอเท็มหรือเปลี่ยนบาลานซ์ และยังไม่ได้ทำใบสั่งงาน JS2-v2.6.0


## JS2-v2.5.0 — Legendary Visual Identity refinement (2026-11-09)

> Historical snapshot: the 1,500 ms / 34–53 wrapper below is superseded by the Legendary Apex section above; exact identities are retained as inner motifs.

ฐานพัฒนาต่อจาก `main e048b5f`: เพิ่มภาพเฉพาะสำหรับ **วิชาตำนาน 50 บท (47 บทที่ร่ายได้ + 3 พาสซีฟ)** และ **อุปกรณ์ตำนาน 27 ชิ้น (20 อาวุธ + 3 เกราะ + 4 เครื่องประดับ)** โดยไม่เปลี่ยนสูตรต่อสู้หรือ save schema และยังไม่ได้ดำเนินงาน JS2-v2.6.0

- วิชาตำนานมีจังหวะรวมพลัง/สำแดง/จางหาย 1,500 ms และรัศมีหลัก 34–53 หน่วย เทียบ Signature ทั่วไป 920 ms และรัศมี 18–31; Motif เฉพาะบทมีลำดับเหนือ Signature VFX ส่วนวิชาตำนานมหาวิถีรุ่นใหม่มีสัญลักษณ์วิถีประกอบ Signature จึงต่างกันแม้ใช้ Signature เดียวกัน
- อุปกรณ์ทั้ง 27 ชิ้นมี glyph ตามธีมเฉพาะชิ้น; แยกตำแหน่งอาวุธ/เกราะ/เครื่องประดับ มี burst 1,250 ms จาก `lastWeaponProc` จริง ภาพนี้สงวนสำหรับไอเท็มตำนานที่สวมอยู่และใช้งานได้ ของ T7 ทั่วไปใช้ภาพ Tier เดิม
- ครบทรงถืออาวุธตำนาน 20 ชิ้น แก้ทรงทั่วไปวาดทับทรงเฉพาะ เปลี่ยนดาบบิน/ดวงวิญญาณทั่วไปของอาวุธตำนานเป็น glyph ของชิ้นนั้น มีตราเฉพาะใน portrait และแสดงใน diorama ผ่าน renderer เดียวกัน
- ภาพทั้งหมดอ่านสถานะจริง ไม่เปลี่ยนโลกหรือ RNG; คิวรวมร่าย/อุปกรณ์ไม่เกิน 24 รายการ หยุดเวลาแล้วภาพหยุด โหลดโลกแล้วไม่ฉาย event เก่า โหมด Low ลดเครื่องประดับและ Reduced Motion คงรูปทรงโดยไม่หมุนอนุภาค
- การเพิ่ม legend ใหม่ต้องเพิ่ม Motif หรือการสำแดงตามวิถี และเพิ่มธีมอุปกรณ์ใน `Render.LEGENDARY_GEAR_VISUALS` ตาม catalog จริง พร้อมทดสอบความต่างของภาพ ไม่รับรองว่า legend ที่เพิ่มในอนาคตจะมีภาพเฉพาะโดยอัตโนมัติ

ผลตรวจและภาพ: [รายงาน refinement](PATCH_REPORTS/LEGENDARY_VISUAL_IDENTITY_JS2_V2_5_0.md). ใบสั่งงานที่กล่าวถึงในส่วนนี้เป็นประวัติ ก่อนฉายาและ260c repair.


**ชื่อโครงการ**: JianghuSect Evolution (JHEvo) — เกมจำลองบริหารสำนักยุทธภพและบำเพ็ญเพียรแนวเทพเซียน (Wuxia/Xianxia Sect Management & Autonomous NPC Life Simulation)  
**ยุคและภาคปัจจุบัน**: **JianghuSect 2 (ภาค 2: The Grand Dao Epoch)**  
**เวอร์ชันแพ็กเกจ**: **`JS2-v2.6.0`** (runtime patch identifier `2.6.0` | SIM Version `1.10.11` | Save Schema `2.6.0-living-chronicle-and-reporting` | Human Core Fingerprint `155:2f9c9dd7` | Status: `JS2-v2.6.0 Release Ready — พงศาวดารมีชีวิต การรายงานยุทธภพ 12 รูปแบบ สรุปประจำรอบ และตัวกรองการรับข่าว ครบสมบูรณ์ ผ่านชุดทดสอบ 148/148 กลุ่ม (147 test suites + 1 syntax check across 225 JS files)`)
**รูปแบบการทำงาน**: Vanilla JavaScript (ES6+ IIFE Modules) + HTML5 Canvas 2D + CSS3 รันบนเบราว์เซอร์แบบ 100% Offline-First (ไม่ต้องพึ่งพาเซิร์ฟเวอร์ภายนอก)

> 💡 **โครงสร้างเวอร์ชันของเกม (Franchise Versioning Architecture):**  
> - **JianghuSect 1 (ภาค 1):** มีวิวัฒนาการตั้งแต่ ยุค 1 ถึง ยุคที่ 5 (สิ้นสุดที่แพตช์สมบูรณ์ `v5.8.0`)  
> - **JianghuSect 2 (ภาค 2 — The Grand Dao Epoch):** คือเกมภาคใหม่ที่ยกเครื่องโครงสร้างระบบและมหาวิถีทั้งหมด จึงเริ่มนับวงรอบการพัฒนาใหม่ที่ Season 2 โดยใช้รหัสแพตช์ทางการว่า **`JS2-v...`** หรือ **`JianghuSect 2 v...`** (ปัจจุบันคือฐาน **`JS2-v2.5.0`** และกำลังมุ่งสู่ **`JS2-v2.6.0`**)  
> - *หมายเหตุสำหรับ AI:* เลขเวอร์ชัน `v2.x.x` ในปัจจุบันคือของ **"ภาค 2"** มิใช่การนับเลขย้อนหลังของภาค 1

> **คำแนะนำสำหรับ AI ที่ได้รับไฟล์นี้หรือไฟล์ ZIP ของโครงการ**:
> เอกสารนี้คือ **สรุประบบปัจจุบันสำหรับตอบคำถามภาพรวม** ให้อ่านก่อนตอบว่าเกมมีอะไรหรือเสนอแนวทางพัฒนาต่อ เพื่อหลีกเลี่ยงการเสนอระบบที่มีอยู่แล้ว เมื่อจะลงมือแก้ไขหรือต้องการยืนยันรายละเอียดที่แน่นอน ให้ตรวจซอร์สและชุดทดสอบที่เกี่ยวข้องด้วย

> **อัปเดตการตรวจและแก้บั๊ก v2.4.0 (Release Ready — 9 พฤศจิกายน 2026):** ดำเนินการแก้ไขบั๊กทั้งหมดจากรายงาน QA ทั้ง 7 ฉบับ + รายงาน Save/Load & Combat ชุดใหม่ + รายงานตรวจบั๊กเชิงตรรกะ และบั๊กที่ตรวจพบเพิ่มเองครบ 100% ผ่านชุดทดสอบรวม **141/141 กลุ่ม (100% PASS)** และสคริปต์จำลองบั๊ก QA ทั้ง 6 ชุด (0 บั๊กหลงเหลือ) ดู [`docs/audits/JS2_V2_4_0_FIX_TRACKER_TH.md`](docs/audits/JS2_V2_4_0_FIX_TRACKER_TH.md)

> **สถานะปัจจุบันของแพตช์ JS2-v2.4.0 และผลการตรวจรับรอง (8 พฤศจิกายน 2026):**
> 1. `node tools/validate_data_schema.js` ผ่าน 100% (`0 errors, 0 warnings`) และสร้างไฟล์เดี่ยว `GAME_SOURCE/JianghuSect_single.html` ครบสมบูรณ์
> 2. `node test/core_lock.js` ผ่าน fingerprint `155:2f9c9dd7` และไฟล์ `GAME_SOURCE/js/human_core.js` ถูกรักษาให้ byte-identical 100% กับฐานต้นฉบับ (`SHA-256: a0d393284fb4b136848e5b80e12f3edd2c4f9437c419c793c2a7e75d881c0542`)
> 3. ชุดทดสอบรวมผ่านครบ **141/141 กลุ่ม (100% PASS)** ครอบคลุม 43 มหาวิถี, 286 สายย่อย, 1,243 วรยุทธ์, 1,177 ไอเทม, 1,402 ตำรับ
> 4. **ใบสั่งงานในประวัติ (ทำแล้ว/ไม่ใช่งานปัจจุบัน):** [`LEGACY_JS2_V2_6_0_PROMPT_POINTER.md`](docs/historical_prompts/LEGACY_JS2_V2_6_0_PROMPT_POINTER.md) (JS2-v2.6.0: Emergent NPC Authorship, Peer Barter Economy & Named Relic Biography)
> 5. **📑 รายงานการพัฒนาแพตช์ล่าสุด:** [`PATCH_REPORTS/PATCH_IMPLEMENTATION_REPORT_JIANGHUSECT2_V2_4_0.md`](PATCH_REPORTS/PATCH_IMPLEMENTATION_REPORT_JIANGHUSECT2_V2_4_0.md) (Release (1) ฉบับสมบูรณ์หลังแก้บั๊ก) และ [`PATCH_REPORTS/PATCH_IMPLEMENTATION_REPORT_JIANGHUSECT2_V2_4_0_INITIAL.md`](PATCH_REPORTS/PATCH_IMPLEMENTATION_REPORT_JIANGHUSECT2_V2_4_0_INITIAL.md) (Initial Release) | **🗺️ แผนที่นำทางและไอเดีย:** [`FUTURE_ROADMAP_AND_IDEAS.md`](ideas/FUTURE_ROADMAP_AND_IDEAS.md)

---

## 1. ข้อกำหนดและกฎเหล็กสำหรับ AI (Core Architectural Invariants)

| กฎเหล็ก (Invariant) | รายละเอียดและเหตุผลทางเทคนิค | วิธีตรวจสอบ |
| :--- | :--- | :--- |
| **1. ห้ามแก้ไข `js/human_core.js`** | ไฟล์ `GAME_SOURCE/js/human_core.js` ถูกล็อกลายนิ้วมือ `HC.FINGERPRINT === '155:2f9c9dd7'` ห้ามแก้ไขแม้แต่อักขระเดียวหรือช่องว่างเดียว หากต้องการปรับพฤติกรรม NPC ให้แก้ที่ `js/cognition.js` หรือ `js/ai.js` | `node test/core_lock.js` และ `git diff GAME_SOURCE/js/human_core.js` |
| **2. ลำดับแท็กสคริปต์ 40 แท็ก** | ลำดับการโหลด `<script>` ใน `GAME_SOURCE/index.html` ต้องตรงกับลำดับใน `GAME_SOURCE/test/load.js` อย่างแม่นยำ (ปัจจุบันมี 40 แท็กสคริปต์) | ตรวจสอบไฟล์ `index.html` และ `test/load.js` |
| **3. โครงสร้างสำนักในยุทธภพ (`6 Active / 19 Total`)** | โลกใหม่ปัจจุบันมี **6 สำนักคู่แข่งหลัก** ใน `W.world.sects` ส่วนสำนักทั้งหมด **19 สำนัก** อยู่ใน `W.world.allSects` และ `W.world.mapTopology` | `node test/world_atlas.js` |
| **4. ความสมบูรณ์ของ Schema และ Dual-ID** | ข้อมูลไอเทม โอสถ วิชายุทธ์ และตำรับทั้งหมดต้องผ่านการตรวจ Schema โดยไม่มีข้อผิดพลาด รองรับทั้ง Dual-ID format (`BT_XIAN_1` และ `P:BT_XIAN_1`) | `node tools/validate_data_schema.js` |
| **5. การรวมไฟล์เดี่ยว (`Single-File Build`)** | ทุกครั้งที่แก้ไฟล์ใน `data/`, `js/` หรือ `css/` ต้องรันคำสั่งรวมไฟล์เดี่ยวเสมอเพื่อให้ผู้เล่นออฟไลน์เล่นได้ | `node tools/build_single.js` |
| **6. คลังรายงานแพตช์ (`PATCH_REPORTS/`)** | เอกสารรายงานการอัปเดตแพตช์ทั้งหมดถูกรวมไว้ในโฟลเดอร์ `PATCH_REPORTS/` ที่รูทโปรเจกต์ ลิงก์ทั้งหมดต้องชี้ไปยังโฟลเดอร์นี้ | ตรวจสอบ `PATCH_REPORTS/README.md` |
| **7. ข้อความผู้เล่นเป็นภาษาไทย (Thai First)** | ข้อความทั้งหมดที่ผู้เล่นมองเห็น ชื่อวิชา ชื่อไอเทม เนื้อเรื่อง พงศาวดาร และ UI ต้องเป็นภาษาไทยที่สละสลวยตามสำนวนยุทธภพเทพเซียน | ตรวจทานคำแปลและข้อความในโค้ด |

---

## 2. สารบัญระบบที่มีอยู่จริงในเกมปัจจุบัน (Feature Inventory — v3.2.0)

> ตารางด้านล่างแสดงระบบที่มีอยู่จริงและตรวจยืนยันแล้วในโค้ด `v3.2.0` (รวมระบบจากฐาน `v3.1.1`, `v3.1.0`, `v3.0.0`, และ `v2.0.35`):

| หมวดระบบ | ปริมาณเนื้อหาปัจจุบัน (v3.2.0) | รายละเอียดกลไกที่มีอยู่แล้วในเกม |
| :--- | :--- | :--- |
| **การขยายผืนดินสำนัก 8 ยอดเขาศักดิ์สิทธิ์ & วิวัฒนาการสถาปัตยกรรม (`Phase 7: Living Sect Expansion & 8-Peak Sanctuary v4.1.0`)** | 5 เสาหลักใหม่ (`Pillar 1` ถึง `Pillar 5`) | **Pillar 1 (`MAP.PEAK_LAYOUTS` & `MAP.BTYPES`)**: อาคารประจำ 8 ยอดเขาบนแผนที่สำนัก (`peak_sword`, `peak_body`, `peak_chaos`, `peak_alchemy`, `peak_magic`, `peak_array`, `peak_scholar`, `peak_beast`) พร้อมสถานีย่อย 18 จุดต่อยอดเขา (`6 bed, 2 pantry, 6 practice, 4 meditate`) และถนนปราณความเร็ว `1.8×`; **Pillar 2 (`Render.drawPeakMist` & `MAP.syncPeakSanctuaries`)**: หมอกปราณบรรพกาลปกคลุมยอดเขาที่ยังไม่ก่อตั้งและสลายตัวเมื่อสถาปนา พร้อมปุ่ม `🔍 ส่องดูกล้อง` (`focus-peak-camera`); **Pillar 3 (`Render.buildBuildingSprite`)**: วิวัฒนาการสถาปัตยกรรมอาคาร 3 ขั้นตามเลเวล (Tier 1 Lv.1–2, Tier 2 Lv.3–4, Tier 3 Lv.5+ วิมานเซียน); **Pillar 4 (`Render.computeSunShadow`)**: เงาตกกระทบตามดวงอาทิตย์ เช้า/เที่ยง/เย็น, หมอกเมฆลอยเอื่อย, ประกายแดดบนผิวน้ำ, ควันโอสถหลากสี & ประกายไฟโรงหลอม; **Pillar 5 (`Render.drawSectBarrierDome` & `Render.drawLeylineVeins`)**: โดมม่านพลังค่ายกล 5 ธาตุลายรวงผึ้งหกเหลี่ยม (`#f1c40f`, `#2ecc71`, `#3498db`, `#e74c3c`, `#e67e22`) และเส้นแสงชีพจรปฐพีเชื่อม 8 ยอดเขาสู่ลานกลาง |
| **พรมแดนมีชีวิต รอยชำนาญสนามรบ & ธรรมนูญสำนัก (`Phase 6: Living Frontier & Sect Charter v4.0.0`)** | 5 เสาหลักใหม่ (`Pillar 1` ถึง `Pillar 5`) | **Pillar 1 (`SECT.OUTPOSTS_LOGISTICS`)**: ค่ายพักยุทธศาสตร์ 4 ชนิด (`CAMP_REST`, `CAMP_GUARD`, `CAMP_SUPPLY`, `CAMP_MEDIC`), ขบวนส่งเสบียงและโอสถแบบ Closed-Loop (`dispatchSupplyConvoy`) และตรวจเสบียงรายวัน (`tickOutpostLogistics`); **Pillar 2 (`COMBAT.ACTION_MASTERY_TRAITS`)**: ปลดล็อก 4 เทรตถาวรจากสถิติสนามรบ (`TRAIT_PARRY_COUNTER` ปัดป้อง 15 ครั้ง, `TRAIT_VANGUARD_GUARD` เข้าขวาง 20 ครั้ง, `TRAIT_COMBAT_MEDIC` ฮีลฉุกเฉิน 10 ครั้ง, `TRAIT_FORMATION_STRATEGIST` คุมค่ายกล 30 เทิร์น) พร้อมจารึกใน `W.chronicle`; **Pillar 3 (`SECT.CHARTER_DOCTRINE`)**: ธรรมนูญสำนัก 5 แนวทาง (`CHARTER_MERITOCRACY`, `CHARTER_BROTHERHOOD_SANCTUARY`, `CHARTER_SCHOLASTIC_DAO`, `CHARTER_OPEN_MERCHANT`, `CHARTER_RECLUSIVE_HERMIT`); **Pillar 4 (`SECT.STRATEGIC_COUNCIL`)**: สภาแผนยุทธศาสตร์ 6 ขุนนางใหญ่ (`conveneCouncil`, `resolveCouncilAgenda`); **Pillar 5 (`EXPLORE.MICRO_LOCATIONS`)**: 4 จุดสำรวจย่อยบนแผนที่โลก (`LOC_NAMELESS_SWORD_TOMB`, `LOC_ANCIENT_MECH_RUINS`, `LOC_MYRIAD_VENOM_FOREST`, `LOC_MOON_MIRROR_VALLEY`) เชื่อมกับ `EXPLORE.dispatchExploration` |
| **การปลุกระบบแฝงและเชื่อมโยงฐานราก (`Phase 1: Dormant Code Awakening v3.2.0`)** | 11 ข้อเสนอหลัก (`PROP-01, 02, 07, 12, 15, 17, 18, 20, 25, 30, 33`) | **PROP-01**: ชีพจรพิสดาร 8 เส้น พาสซีฟครบ 4/8 เส้น ระเบิดชีพจรอัตโนมัติในศึกและผลสะท้อนกลับ `ชีพจรปกครองร้าว (-30% cult rate)`; **PROP-02**: สัตย์สาบานเต๋า 4 ประเภทเร่งความเร็วบำเพ็ญ `+20%..+28%`, ผิดคำสาบานเกิดจิตมารตีกลับ, ตราประทับมรรคาถาวรใน `npc.ext.daoSeals`; **PROP-07**: ขบวนหอก `SPEAR_ZOC_PHALANX (+0.35 ZoC)`, นโยบายรบ `OFFENSIVE/DEFENSIVE`, เพดานรับดาเมจแทน `85%`; **PROP-12**: ด้ายชะตา 3 สี (`GOLD/RED/BLACK` สูงสุด 5 เส้น, ด้ายดำ `+25%` ดาเมจล้างแค้น) & บัญชีกรรม `SIN_KARMA_HIGH` / `KARMIC_DEBT_POSITIVE`; **PROP-15**: ปราณค่ายกลเฉพาะทางครบ 8 ยอดเขา (`auraBonus`) และอัปเกรดค่ายกล Lv.1–5; **PROP-17**: วิกฤตสืบทอดเจ้าสำนักอัตโนมัติเมื่อเจ้าสำนักสิ้นชีพ; **PROP-18**: คูลดาวน์เบี้ยหวัดรายเดือนและบัฟขุนนาง `+20%`; **PROP-20**: แผงคำสั่งยุทธภพบนแผนที่โลก 5 คำสั่ง; **PROP-25**: ประตูกลธาตุในดันเจี้ยนลึกและโบนัสวิชาชีพเสริม; **PROP-30**: ศาสตราวิวัฒน์/เกราะปรับธาตุ/ศาสตราคู่ประสาน/ผูกจิต/รูนธาตุ/ยันต์กับดัก (E01–E06); **PROP-33**: เสาโทเท็มสำนัก (`npc.sectTotems`) และสถิตร่างอสูรวิญญาณจริง (`bond >= 80`) ข้ามเซฟ/โหลด |
| **การต่อสู้เชิงยุทธวิธีและระยะอาวุธ (`Tactical Combat & Spatial Positioning v3.1.0`)** | 5 ช่วงระยะ (`SK.RANGE_BANDS`), 7 โปรไฟล์อาวุธ (`SK.WEAPON_TACTICS`), 5 บุคลิก AI สนามรบ, 5 บทบาทการรบ | **5-Band Spatial Range Model**: `POINT_BLANK`, `MELEE_REACH`, `EXTENDED_REACH`, `MID_TACTICAL`, `LONG_BALLISTIC` พร้อม `SK.resolveMoveSpatialSpec`; **Line-of-Sight & Safe Projection**: `COMBAT.checkLineOfSight` และ `COMBAT.projectSafePosition`; **Defensive Interception & ZoC**: `COMBAT.resolveDefensiveInterception`; **Weapon Tactics**: `COMBAT.resolveWeaponTactics`; **Tactical AI**: `COMBAT.resolveCognitiveArchetype` แบ่ง AI สนามรบ 5 แบบ และเชื่อม `COMBAT.evaluateTacticalBoutSummary` เข้ากับทุกสมรภูมิ |
| **พงศาวดารมีชีวิตและทะเบียนประวัติบุคคล (`Living Chronicle & Historical People v3.1.0`)** | 11 รูปแบบรายงาน (`EXPED.CHRONICLE_REPORT_FORMATS`), สายโซ่เหตุ–ผล 4 มิติ, ทะเบียนผู้ล่วงลับ | `EXPED.recordChronicle(W, entry)` บันทึกเหตุการณ์สำคัญพร้อมสายโซ่เหตุ–ผล 4 มิติ; `COMBAT.buildFightChroniclePayload` สรุปสถิติยุทธวิธีเข้าสู่พงศาวดาร; `SIM.snapshotPerson(W, n, statusOverride)` บันทึกประวัติศิษย์และบุคคลสำคัญลงใน `W.sect.historicalPeople` |
| **แกนจิตวิทยาและชีวิต NPC (`Human Core & Cognition`)** | บุคลิกภาพ 14 ด้าน, คุณค่า 8 ด้าน, ความถนัด 6 ด้าน, ปณิธาน 9 สาย | เกมอัปเดต NPC ตามเวลา (`SIM.tick`); มีความหิว การพักผ่อน ความเครียด มารในใจ (`heartDemon`) ความทรงจำระยะสั้น 24 เหตุการณ์ เป้าหมายระยะสั้น-ยาว ความสัมพันธ์ การประจบผู้มีอำนาจ การยื่นคำร้อง และระบบจำลองคนนอกลำดับชั้น (`X.hydrateFigureToNpc`) |
| **12 มหาวิถี & 132 สายย่อย (`Cultivation Paths & Subpaths`)** | 12 มหาวิถีหลัก, **132 สายย่อย** ใน `CULT.PATHS`, 69 เส้นทางเชี่ยวชาญ (`TRACKS`), 99 ซินเนอร์จี (`SYNERGIES`) | ครบทั้ง `XIAN`, `BODY`, `GOD`, `DEMON`, `HEART_SOUL`, `MECH_PUPPET`, `KARMA_SAMSARA`, `BEAST_SOVEREIGN`, `SAGE_SUPPORT`, `CRAFT_CREATION`, `ARRAY_TALISMAN`, `STRATEGY_GOVERNANCE` |
| **ระบบการผสานมหาธาตุขั้นสูง (`Multi-Tier Elemental Fusion Engine`)** | 12 ธาตุหลัก/ย่อย, **34 ปฏิกิริยาผสานธาตุ** (16 ทวิธาตุ, 12 ตรีธาตุประสาน, 6 จตุรธาตุบรรพกาล) | ระบบ Elemental Gauge Engine (`COMBAT.COMPOSABLE_ENGINE.FUSIONS`): Primer Aura 1.0–3.0U GU, อัตราสลาย 0.2U ต่อรอบ, ICD 0.5s; เชื่อมต่อข้ามระบบกับโอสถผสานธาตุ อาวุธสั่นพ้อง ประตูแดนลับ และม่านพิทักษ์สำนัก |
| **เครื่องจักรกลไกการต่อสู้ 8 เสาหลัก (`8-Pillar Combat Remediation Engine`)** | 29 เงื่อนไขกลาง, 18 คู่ทริกเกอร์/ฮุก, 7 ท่าร่าง, 8 แอ็กชัน, 8 เขตแดน, 129 Effect IDs | **Central Condition Evaluator** (29 เงื่อนไข + เงื่อนไขกรรม), **Trigger Normalization** (18 คู่), **Active Stances** (7 ท่วงท่า), **Composable Actions**, **129 Item Effect IDs**, และ **Battlefield Domains** (8 เขตแดน) |
| **การบริหารสำนัก 6 ทำเนียบ 25 ตำแหน่ง & 8 ยอดเขา (`Sect Governance & Peaks`)** | 8 ยอดเขามาตรฐาน (`SECT.PEAKS`), 6 ทำเนียบฝ่าย 25 ตำแหน่งบริหาร, 4 ก๊กการเมือง, ระบบคุกใต้ดิน | ขุนนางทั้ง 25 ตำแหน่งตัดสินใจอัตโนมัติจริง (`SECT.runOfficerJurisdictionSingle`), จ่ายเบี้ยหวัดจริงพร้อมระบบอนุรักษ์เศษศิลาปราณ (`SECT.payOfficeStipends`), แยกแท็บ `⛰️ หุบเขา/ยอดเขา` (`UI.rSectPeaks`) และคุกใต้ดิน (`RANSOM` / `INTERROGATE` / `RECRUIT_DEFECTOR`) |

---

## 3. แผนแม่บท 5 ระยะสำหรับข้อเสนอสร้างสรรค์ 36 ข้อ (5-Phase Master Roadmap: PROP-01 ถึง PROP-36)

> หมายเหตุ: ตาราง v3.x ด้านล่างเป็น roadmap รุ่นก่อนและใช้เป็นข้อมูลประวัติ ไม่ใช่งาน active ปัจจุบัน งานปัจจุบันดูที่ `START_HERE_FOR_AI.md` และ `ACTIVE_PATCH_PROMPT_V3_1_0.md`

| ระยะ (Phase) | เวอร์ชันเป้าหมาย | ข้อเสนอที่ครอบคลุม | หัวใจสำคัญของระบบ | สถานะ |
| :---: | :---: | :--- | :--- | :---: |
| **Phase 0** | **v3.1.1** | แก้ไข 21 ข้อค้นพบจากการ Audit | ระบบเศรษฐกิจแบบปิด, ปิดช่องโหว่เสกศิลา/โอสถ, คูลดาวน์ขุนนาง, เชื่อม Vanguard | **✅ สำเร็จแล้ว** |
| **Phase 1** | **v3.2.0** | `PROP-01, 02, 07, 12, 15, 17, 18, 20, 25, 30, 33` | ปลุกโค้ดที่หลับใหล 80%: ชีพจร 8 เส้น, สัตย์สาบานเต๋า, ด้ายชะตา 3 สี, โบนัส 8 ยอดเขา, วิกฤตสืบทอดเจ้าสำนัก, ปุ่มยุทธภพ UI, ประตูธาตุดันเจี้ยน, ศาสตราเติบโต E01–E06, เสาโทเท็มและสถิตร่างอสูร | **✅ สำเร็จแล้ว** |
| **Phase 2** | **v3.3.0** | `PROP-04, 11, 16, 19, 21, 31, 35` | ยกระดับวงจรชีวิตสำนัก: เข้าฌานกักตนคอขวด, แค้นเชลยศึกแปรพักตร์, ทัพสำรวจประจำยอดเขา, ศาลไต่สวนหอวินัย, สงครามเสาชีพจรปฐพี, จิตศาสตราขั้น 5, แดชบอร์ดอัตโนมัติ QoL | **✅ สำเร็จแล้ว (Baseline ปัจจุบัน)** |
| **Phase 3** | **v3.4.0** | `PROP-03, 05, 06, 08, 09, 10, 32` | ยุทธวิธีและความลึกการต่อสู้: เกจพลังงานรองเฉพาะวิถี, 7 สายย่อยใหม่, สกิลร่ายคู่ประสานวิชา (Duet), ม่านพิทักษ์สำนัก 5 ธาตุ, สกิลชาร์จและขัดจังหวะ, เล็งทำลายชิ้นส่วนบอสอสูร, หอสมบัติบรรพชน | **ข้อมูล roadmap ในประวัติ ไม่ใช่ใบสั่งงานปัจจุบัน** |
| **Phase 4** | **v3.5.0** | `PROP-13, 14, 22, 23, 24, 26, 29` | โลกาภิวัตน์และยุทธภพกว้างใหญ่: กบฏก๊กการเมือง, ศิษย์ปมชาติกำเนิดลึกลับ 3 บท, ศิษย์แลกเปลี่ยนข้ามสำนัก, กระดานล่าค่าหัวโรงเตี๊ยม, ประมูลลับตลาดมืด, ปรากฏการณ์ฟ้าดิน, โรงหลอมโอสถ 48 ชนิด | ⏳ รอเริ่มต่อ (Daisy Chain) |
| **Phase 5** | **v3.6.0** | `PROP-27, 28, 34, 36` | มรดกตระกูลและเนื้อหาระดับ Endgame: สุสานเซียนขุดค้น 3 ชั้น, มหากาพย์วิกฤตยุทธภพหลายบท, มรดกสายเลือดตระกูลรุ่นที่ 2–3, ปรับจูน 80-NPC Tick Budget & Resilient Save Whitelist | ⏳ รอเริ่มต่อ (Daisy Chain) |

---

## 4. คำแนะนำสำหรับ AI ในการเริ่มงานรอบถัดไป (Active AI Guidance for Next Turn)

> **ส่วนอ้างอิงในประวัติ:** ข้อความต่อไปนี้อธิบายแพตช์ภาพเก่า; จุดส่งต่องานปัจจุบันอยู่ใน START_HERE_FOR_AI.md

1. อ่าน START_HERE_FOR_AI.md, AGENTS.md และใบสั่งงาน active ให้ครบ แล้วตรวจซอร์ส/ชุดทดสอบจาก ZIP ล่าสุดก่อนเริ่ม
2. ทำออร่าขั้นสูงสุดของ 43 วิถีและเอฟเฟกต์วิชาระดับสูงตามข้อมูลจริง โดยใช้ maxStage ของแต่ละวิถี ตรวจเอกลักษณ์ การต่อเข้าระบบ และประสิทธิภาพตามใบสั่งงาน
3. ก่อนแก้โค้ด ให้อ่านสกิลที่เกี่ยวข้องใน .agents/skills/ และรักษา human_core.js, ลำดับสคริปต์, save/load และกฎใน AGENTS.md
4. เมื่อแพตช์เสร็จ ให้อัปเดตเอกสารสถานะ สกิลที่ได้รับผล รายงานแพตช์ สารบัญเอกสาร และ Current Pointer ตามใบสั่งงาน โดยระบุจำนวน coverage และผลตรวจจริง
5. ตาราง v3.x และคำสั่งเก่าที่อ้าง ACTIVE_PATCH_PROMPT_V3_5_0.md ด้านล่างเป็นข้อมูลประวัติ ไม่ใช้แทนใบสั่งงาน Carbon ปัจจุบัน

---
*เอกสารนี้ได้รับการปรับปรุงสมบูรณ์ตามสถานะแพตช์ v4.0.0 (ครบ 36 ข้อเสนอ + 5 เสาหลัก Phase 6, ผ่านการทดสอบ 124/124 ชุดทดสอบ) ณ วันที่ 6 พฤศจิกายน 2026*


### 🌟 ไฮไลต์ระบบใหม่ล่าสุดใน JianghuSect 2 (`v2.0.0: The 27 Grand Dao Epoch`)
- **Pillar 1 — ระบบวัฏจักรคนธรรมดาสู่ผู้บ่มเพาะ (`CULT.MORTAL_INITIATION`):** ยกเลิกการสุ่มตื่นรู้รายเดือน คนธรรมดาต้องศึกษาคัมภีร์วิถี (`study_dao`) สะสม `daoComprehension` (0..100) และฝึกหายใจรับปราณ (`gather_qi`) สะสม `qiFoundation` (0..100) จนทะลวงจุดตันเถียนขึ้นเป็นศิษย์ขั้นที่ 1 ในวิถีที่ศึกษามา
- **Pillar 2 — ระบบเริ่มเกม 1 วิถีประจำสำนักและหอคัมภีร์วิถี (`SECT.PATH_LIBRARY`):** เริ่มเกมด้วย 1 วิถีตาม Archetype สำนัก ขยายวิถีเพิ่มด้วยคัมภีร์ต้นกำเนิด 27 เล่ม (`MANUAL_PATH_*`) และผลึกมรดกวิถี 27 ชิ้น (`CRYSTAL_PATH_*`)
- **Pillar 3 — 43 มหาวิถีหลัก (`3³`), 286 สายย่อย, Realm Traits & Composable Combat Keywords:** เพิ่ม 15 มหาวิถีใหม่ (6 Core Expansion + 5 World-System + 4 Argon Original: `CHRONO_EPOCH`, `INK_LITERATI`, `SOUL_PUPPETRY`, `PRIMORDIAL_CHAOS`), 90 สายย่อยใหม่, 15 Triggers ใหม่, 15 Actions ใหม่ และ 18 Buffs/Debuffs ใหม่
- **Pillar 4 — อาวุธใหม่ 6 ประเภท (`ROSARY`, `CLAW`, `NEEDLE`, `FAN`, `ASTROLABE`, `ABACUS`):** 42 อาวุธประจำระดับ T1–T7, 42 ตำรับหลอม, 6 แม่แบบสุ่ม, 6 ทักษะความชำนาญใหม่ (รวม 38 ทักษะ) และ 6 อาวุธในตำนานใหม่ (รวม 20 ชิ้น)
- **Pillar 5 — Cross-Path Synergies & หอเจดีย์เก้าเต๋า 27 ชั้น:** ระบบสั่นพ้องข้ามวิถี `COMBAT.CROSS_PATH_SYNERGIES`, หอเจดีย์ 27 ชั้น และเซ็ตอุปกรณ์ `RES_NINE_DAO_*` ครบ 27 วิถี (รวม 46 เซ็ต)


### 🌟 ไฮไลต์ระบบใหม่และการแก้ไขจุดบกพร่องรอบด้านใน JianghuSect 2 (`v2.3.0`)
- **Pillar A — งานชุมนุมวิสัชนาธรรม 43 มหาวิถี (`SECT.GRAND_DAO_DEBATE`):** จัดประชันความเข้าใจเต๋าข้ามสำนัก เพิ่ม `daoComprehension` ให้คนธรรมดาและชิงคัมภีร์วิถี (`MANUAL_PATH_*`) / ผลึกวิถี (`CRYSTAL_PATH_*`)
- **Pillar B — บททดสอบจอมราชัน 43 มหาวิถี (`CULT.APEX_DAO_TRIALS` & `EXPLORE.NINE_DAO_PAGODA.attemptApexTrial`):** มอบฉายาเซียนสูงสุดประจำวิถี (`apexDaoTitle`) และโบนัสถาวร
- **การแก้ไขจุดบกพร่องครบทั้ง 20 ข้อ (`B-01` ถึง `B-20`):** ปรับสมดุลเวลาเปิดตันเถียนคนธรรมดา (~60 วันเกม), แก้ไขการใช้ `MANUAL_PATH_*` และ `CRYSTAL_PATH_*` ครบ 54 ชิ้น, ผูก 15 วิถีใหม่เข้ากับ 8 ยอดเขา (`SECT.PEAKS`), เพิ่ม 17 Archetype สำนักใหม่ (รวม 32 Archetypes ครบ 27 วิถี), เพิ่ม `PATH_MANUAL`/`PATH_CRYSTAL` ใน Item Spawner พร้อมกรอง Innate Tech ออก (4,815 รายการเสกผ่าน 100%), เชื่อมต่อ `evaluateCrossPathSynergies`, `monthlyAutonomousTick`, `CULT.rate` บัฟอาหาร, `ECO.spend` สมุดบัญชีสำนัก และตัด `Math.random()` ออกจากโมดูลจำลอง 100%


### 🌟 ไฮไลต์ระบบใหม่ล่าสุดใน JianghuSect 2 (`JS2-v2.5.0`: Pathbound Ascendant Visuals & Signature Arts)
- **P0 — ออร่าขั้นสูงสุดประจำวิถีครบ 43/43 มหาวิถี (`R.PATH_VISUAL_SIGNATURES`, `R.resolveCultivationVisualState`, `drawPathApexCrownGeometry` ใน `js/render.js`):**
  - ขยาย `R.PATH_VISUAL_SIGNATURES` จาก 12 คีย์ยุคเก่าให้ครอบคลุมรหัสวิถีจริงใน `Object.keys(CULT.PATHS)` ครบทั้ง **43/43 มหาวิถี** (พร้อม `R.LEGACY_PATH_VISUAL_SIGNATURES` และ `R.resolvePathVisualSignature` สำหรับคีย์เก่า) ไม่มีวิถีใดตกไปใช้ fallback ลายกระบี่เริ่มต้นอีกต่อไป
  - ตรวจเพดานขั้นสูงสุดตาม `CULT.PATHS[pathId].maxStage` จริงครบทั้ง 4 เพดาน ได้แก่ ขั้น 4 (`GOD`), ขั้น 5 (`BODY`), ขั้น 8 (38 มหาวิถี), และขั้น 9 (`XIAN`, `DEMON`, `HEART_SOUL`) เมื่อศิษย์บรรลุ `stage >= maxStage` จะแสดงมณฑลออร่าขั้นสูงสุดเฉพาะวิถี (`drawPathApexCrownGeometry` 43 รูปทรงเรขาคณิตที่ไม่ซ้ำกัน) พร้อมแพรทิพย์เซียน (`hasSilkRibbon = true`) ทั้งในฉากแผนที่โลก (`drawNpc`), รูปโปรไฟล์ (`Render.portrait`), และฉากจำลองตัวละคร (`Render.diorama`)
- **P2 — การไล่ระดับละอองปราณและรัศมีหลายช่วงขั้น (`INITIATE` ➔ `MID` ➔ `PENULTIMATE` ➔ `APEX`):**
  - แยกความหนาแน่นและโครงสร้างของละอองปราณเอกลักษณ์ (`drawSinglePathMoteShape` ใน `drawPathSignatureMotes`) และวงรัศมีด้านหลังตามสัดส่วนความก้าวหน้าในวิถี พร้อมรองรับโหมด `reducedMotion` และ `effectiveQuality === 'low'`
- **P1 — เอฟเฟกต์วิชาระดับสูง/ตำนาน/วิชาต้องห้ามครบ 43 วิถี (`SK.SIGNATURE_VFX_CATALOG` 30 รูปแบบ & `SK.TECH_TO_SIGNATURE_VFX` 241 รายการ ใน `js/skills.js`, `js/combat.js`, `js/render.js`):**
  - ขยาย `SK.SIGNATURE_VFX_CATALOG` จาก 22 เป็น **30 รูปแบบ** (เพิ่ม 8 รูปแบบสำหรับบทบาทรักษา/ชุบชีวา `sig_shennong_emerald_lotus`, พิชัยสงคราม/ธงบัญชาทัพ `sig_imperial_eight_gates_banner`, โทเท็มอัญเชิญอสูร `sig_primordial_beast_totem`, พู่กันจารึกจานดารา/กาลเวลา `sig_heaven_brush_astrolabe`, ลูกคิดทองและกงล้อเดิมพัน `sig_golden_abacus_wheel`, บัวโลหิตอเวจีต้องห้าม `sig_blood_lotus_apocalypse`, เตาหลอมสวรรค์เก้ามังกร `sig_divine_crucible_forge`, และวังวนคลื่นสมุทรมังกรปฐพี `sig_tidal_maelstrom_anchors`)
  - เชื่อมโยงรหัสวิชาจริง 241 รายการใน `SK.TECH_TO_SIGNATURE_VFX` และ `SK.PATH_PRIMARY_SIGNATURE_VFX` ให้ทำงานผ่านสายพานการรบจริง `COMBAT.attack / useSkill ➔ a.castFx ➔ Render.updateCastEffects ➔ Render.drawCastEffects ➔ drawSignatureSkillVfx` (ครอบคลุมครบทั้ง 43/43 วิถี อย่างน้อยวิถีละ 4–49 วิชาจริง)
- **การตรวจรับรอง (`142/142 PASS`):** เพิ่มชุดทดสอบ `GAME_SOURCE/test/v250_pathbound_visuals_suite.js` ยืนยันความบริสุทธิ์แบบ Read-Only 100% (`SIM.serialize(W)` และ `W.rng` ไม่เปลี่ยนก่อน/หลังวาด), สมดุล `ctx.save()/restore()`, และการตรวจภาพด้วย Headless Chromium จริง ดูรายงานฉบับเต็มที่ [`PATCH_REPORTS/PATCH_IMPLEMENTATION_REPORT_JIANGHUSECT2_V2_5_0.md`](PATCH_REPORTS/PATCH_IMPLEMENTATION_REPORT_JIANGHUSECT2_V2_5_0.md)

- **Patch JS2-v2.6.0 (Bugfix Categories 02–03: NPC Brain & Martial Arts)**: Remediated confirmed findings across `02A`–`02C` (Epistemic Knowledge, 16-Weapon Parity, Goal/Utility Loops, Autonomous Executive & Mentorship Sync) and `03A`–`03G` (Move Profiles, Active Mantra Moves, Composable/Elemental Normalization, Mantra/Formation/Defensive/Support/Forbidden Combat Guards & Lifespan Sacrifice). See `PATCH_REPORTS/BUGFIX_CATEGORIES_02_03_JS2_V2_6_0.md` and `GAME_SOURCE/test/v260_bugfix_categories_02_03_suite.js`.

## อัปเดตล่าสุด: แพตช์แก้บัคเชิงลึก หมวด 02–03 และ หมวด 04–05–06 (`JS2-v2.6.0`)
- รายงานหมวด 02–03: `PATCH_REPORTS/BUGFIX_CATEGORIES_02_03_JS2_V2_6_0.md` (`GAME_SOURCE/test/v260_bugfix_categories_02_03_suite.js`)
- รายงานหมวด 04–05–06: `PATCH_REPORTS/BUGFIX_CATEGORIES_04_05_06_JS2_V2_6_0.md` (`GAME_SOURCE/test/v260_bugfix_categories_04_05_06_suite.js`)
- รักษา `GAME_SOURCE/js/human_core.js` (`155:2f9c9dd7`) และลำดับ `<script>` 40 ไฟล์ครบถ้วน 100%


## Update: Bugfix Categories 07 & 08 Completed (JS2-v2.6.0)
- **Categories 07–08 (`07A`–`07E` Sect Governance & `08A`–`08F` Outside World/Ecology)**: All confirmed root-cause bugs fixed on top of the Categories 01–06 codebase.
- **Regression Suite**: `GAME_SOURCE/test/v260_bugfix_categories_07_08_suite.js` (registered in `GAME_SOURCE/test/run_all.js`).
- **Patch Report**: `PATCH_REPORTS/BUGFIX_CATEGORIES_07_08_JS2_V2_6_0.md`.


## อัปเดตแพตช์แก้บัคหมวด 09–10 (JS2-v2.6.0)
- แก้ไขบัคหมวด 09 (Combat Engine & Tactical Simulation: `09A`–`09F`) และหมวด 10 (Economy & Supply Chain: `10A`–`10E`) ครบถ้วน
- รายงานฉบับเต็ม: `PATCH_REPORTS/BUGFIX_CATEGORIES_09_10_JS2_V2_6_0.md`
- ชุดทดสอบถดถอย: `GAME_SOURCE/test/v260_bugfix_categories_09_10_suite.js`

- **Wave 5 (Categories 11–12 Human Core Bridge, Psychology, Social/Karma, UI, Visuals, Sect Map Layout & Build Pipeline)**: See `PATCH_REPORTS/BUGFIX_CATEGORIES_11_12_JS2_V2_6_0.md` and `GAME_SOURCE/test/v260_bugfix_categories_11_12_suite.js`.


## อัปเดตสถานะล่าสุด: แก้ไขครบหมวด 01–13 (V2.6.0 Complete Audit Remediation)
- แก้ไขและตรวจสอบครบทุกหมวด **01 ถึง 13** (รวมหมวด 13 `13_JS2_Deep_Audit_Lore_Cosmology_CanonSync_Terminology_and_Worldbuilding.pdf` และ `13B_JS2_Deep_Audit_Lore_Part2_LowerWorldCeiling_StageTitles_PowerScaling_SubpathBoilerplate_and_CanonCrises.pdf`)
- ชุดทดสอบถดถอยใหม่: `GAME_SOURCE/test/v260_bugfix_category_13_suite.js` และรายงานฉบับสมบูรณ์ `PATCH_REPORTS/BUGFIX_CATEGORY_13_JS2_V2_6_0.md`
- ผลรันชุดทดสอบทั้งหมดในโปรเจกต์: **ผ่านครบ 100% (0 errors, 0 warnings)** โดยรักษา `AGENTS.md` และ `human_core.js` (`155:2f9c9dd7`) ไม่เปลี่ยนแปลง


## สถานะปล่อยตัวเต็ม (Final Release Ready — 174/174 Test Suites PASS)
- ตรวจสอบและเก็บรายละเอียดครบทุกหมวด **01 ถึง 13** พร้อมชุดทดสอบตรวจสอบขั้นสุดท้าย `GAME_SOURCE/test/v260_final_release_audit_suite.js` และรายงานสรุป `PATCH_REPORTS/FINAL_RELEASE_MASTER_AUDIT_01_13_JS2_V2_6_0.md`
- ชุดทดสอบทั้งหมด **174/174 ชุด** (`node tools/run_parallel_tests.js` และ `node tools/validate_data_schema.js`) ผ่านครบ 100% (`0 errors, 0 warnings, 0 failures`)

## Post-13 review — 2026-11-15
ตรวจฐาน `9a61f6a`: แก้ป้ายของเสกหายระหว่างบริจาค 4 เส้นทาง, จุดทรัพยากรจ่ายศิลาเกินกองกลางที่หมด/เหลือเศษ และกิจกรรม counsel เรียก helper ผิดทำให้ปมจิตมารไม่คลาย เพิ่ม regression `GAME_SOURCE/test/post13_economy_review_suite.js` และ build single ใหม่ รายละเอียดหลักฐาน ขอบเขตที่ยังไม่ยืนยัน และงานออกแบบค้างอยู่ใน `after debug/02_POST13_REVIEW_AND_NEXT_PATCH.md` การตรวจรอบนี้ไม่รับรองว่าข้อค้นพบใน PDF ทั้ง 13 หมวดปิดครบทุกข้อ

แก้เพิ่ม: ปุ่มโหลดเกมก่อนเริ่มโลกซ่อนหน้าเลือกเจ้าสำนักชั่วคราว เพื่อให้กดเมนูโหลดได้จริง และคืนตัวเลือกเดิมเมื่อยกเลิก ตรวจด้วย startup_ui ใน Chromium ผ่าน HTTP


อัปเดต 2026-11-15: ถอดคำสั่ง NPC 157 action เพิ่มทางเลือกอัตโนมัติ 31 กลุ่มและเหตุการณ์โลกที่เลือกไม่เกิดได้ แก้สูตรโรงหลอมที่เข้าไม่ถึง 8 สูตร/รหัสผลผลิต ดู [รายงานและข้อจำกัด](after%20debug/04_OBSERVER_AUTONOMY_AND_REACHABILITY.md). เครื่องมือแก้สถานะ/เสกของยังใช้ได้ตาม AGENTS.md; ผลทดสอบปัจจุบันอยู่ท้ายรายงาน.

Checkpoint ส่งต่อ Agy: [งานที่ทำแล้วและสิ่งที่ต้องตรวจต่อ](after%20debug/05_CHECKPOINT_FOR_AGY.md). ยังต้องรัน full sweep บน snapshot สุดท้ายเดียวกัน.

### Update Note (JS2-v2.6.0 Prose, Wuxia Naming Polish & Lore Canon Masterhaul)
- Added `SIM.PROSE` (Zero-RNG), `UI.TERM_TH`, `UI.formatNpcInnerThought`, `metrics28` (28 hidden metrics), `memorialSections` (6-Hall Officer-Voiced Court Memorials), `EXPED.TAVERN_BALLAD_TEMPLATES` (10 ballads), `applyV260NamingAndLoreCanonSync()` (43 paths, 286 subpaths, 360 procTraits, 31 path relics verified against `gearType`, 27 legendary items, 33 scriptures, 12 Gate Worlds), and `STORY-SYNC-01..12` (`test/v260_prose_naming_and_lore_canon_suite.js` — 178 suites passing).

## Living Hunt — ประชากรและความหลากหลาย (2026-11-16)

อสูรทั่วไปมีทุก T1–T7 และศึกยาวขึ้นโดยลดแรงโจมตีของอสูร ขั้นสูงทั่วไปอาจมีผู้ร่วมล่า 2–3 คน ใช้กำลังรบจริงแยกจากตบะเทียบเคียงในการเลือกเหยื่อ อัตราดรอปวัตถุดิบทั่วไป 11% หลังรางวัลครั้งแรก อสูรแม่น้ำใช้แหล่งน้ำและตลิ่งที่เดินถึง อสูรทั้งแผนที่มีเพดาน 60 ตัว

มินิบอส T1–T6 เปิดศึกเมื่อมีผู้พร้อม 2–3 คนตามขั้น บอส T7/ตำนาน/เหนือตำนานต้องพร้อมอย่างน้อย 4/12/51 คนตามลำดับ NPC เดินมารวมเองและคณะใช้คนไม่เกิน 75% ของผู้พำนักในสำนัก บอสมีพื้นที่เตือนคลื่นปราณในศึกและสงบเมื่อไม่มีใครท้าทาย เมื่อล่าสำเร็จมีโอกาสได้วัตถุดิบมูลค่าสูงสุดจากดรอปเดิมของชนิดนั้นเพียงครั้งเดียว ปราณยังแบ่งตามผลงานและลดตามช่องว่างตบะผู้รับ ดู [กลไกและหลักฐาน](PATCH_REPORTS/VALLEY_BEAST_RAIDS_JS2_V2_6_0.md).

ดู `PATCH_REPORTS/LIVING_HUNT_VARIETY.md` สำหรับกลไก/ผลตรวจ/ข้อจำกัด และ `PATCH_REPORTS/LIVING_HUNT_PHASE1.md` สำหรับสูตรตั้งต้น รายงานรุ่นนั้นอ้างถึงแผนที่ 240×192 และช่วงก่อนมีการเข้าช่วยล่า; ค่า1.2เป็นเป้าหมายสูตรปราณ ยังไม่ยืนยันบาลานซ์ระยะยาวทุกเซฟ Chromium80NPCวัด3.328ms/tick แต่cold Node benchmarkยังแกว่งและเทสต์โอกาสอัตโนมัติเดิมยังไม่ผ่านตามรายงาน ไม่ได้อ้างว่าfull suiteผ่านทั้งหมด


## Living Jianghu Epithets, Sobriquets, Daoist Styles, Group Titles, Moveable Crowns & Posthumous Honorifics (`JS2-v2.6.0`)
- **Catalog & Audit**: `JD.EPITHETS` (`274` active runtime epithets: `258` from PDF volumes `EPITHET_01A/01B/01C` + `16` codebase-grounded originals `EPI_NEW_261..276`). Full 260-row decision ledger in `docs/handovers/EPITHET_260_REVIEW_TRACKER.csv` (`0 UNREVIEWED`, `0 BLOCKED`), with audits in `docs/audits/EPITHET_FEATURE_OPPORTUNITIES.md` and `docs/audits/EPITHET_ACTIVE_REGISTRY.md`.
- **Runtime Engine (`CULT.EPITHETS` / `SECT.EPITHETS` / `g.EPITHETS`)**:
  - **Evidence & Anti-Farming (`npc.deedStats`)**: `recordDeed(W, npc, deedKey, amount, meta)` with `receiptId` idempotency and 6 anti-farming guards (blocks non-serious sparring, trivial targets >2 stages below, overhealing >=90% HP, zero-contribution AFK tag-alongs, and cauldron-explosion stat farming).
  - **Witness & Epistemic Propagation (`VERIFIED` / `OBSERVED` / `RUMOR`)**: Unwitnessed wilderness feats stay in `npc.deedStats.unwitnessedDeeds` until verified via `verifySecretDeedWithProof`. `propagateRumor` (hooked into `COG.shareKnowledgeOnInteract`) deduplicates `originEventId` in `rumorLedger` to prevent echo-chamber `witnessCount` inflation. Supports `seedAccusationRumor` and `clearFalseAccusation`.
  - **Multi-Perspective Perception (`evaluatePerception(W, observer, target)`)**: Pure zero-RNG, zero-mutation evaluation returning `attitudeDelta`, `trustDelta`, `fearDelta`, `respectDelta`, and `perceptionLabelTh`.
  - **Shame Stigma & Autonomous Redemption (`wash_shame_epithet`)**: Shame epithets (`polarity === "SHAME"`) cannot be suppressed by stealth; upright/prideful NPCs activate `npc.epithets.redemptionDrive` and cognition goal `wash_shame_epithet`, redeeming stigma through real heroic deeds (`redeemShameEpithet`) with a 30-day `residualSkepticUntilDay` window.
  - **12 One-in-the-World Moveable Crowns (`W.world.uniqueCrowns`, `EPI_CRN_235..246`)**: Strictly 1 holder across `W.npcs`, `W.world.figuresById`, and `W.world.wanderingFigures`; supports direct duel transfer (`checkCrownDuelTransfer`), Tianji ranking reconciliation (`reconcileUniqueCrowns`) with tie-keeps-incumbent and >8% margin, age-28 vacation (`EPI_CRN_245`), immediate vacation on death (`vacateCrownOnDeath`), 2-day rumor lag (`publicKnownHolderId`), and max 1 Sovereign Aura in `ST._applyDaoTraits`.
  - **Collective Group Epithets (`W.sect.collectiveEpithets`, `EPI_GRP_173..188`), Daoist Names (`EPI_DAO_077..084`), Lineage Seniority (`EPI_DAO_085..092`), Posthumous Tablets (`EPI_PST_247..260`) & Snapshot Immutability**: `bestowDaoName` preserves birth names; `bestowPosthumousTitle` engraves posthumous honorifics onto `W.sect.legacyTablets`; `SIM.snapshotPerson` and `EXPED.buildFactSnapshot` freeze `epithetAtEventTh` immutably.
  - **Verification Suite**: `node GAME_SOURCE/test/epithets_living_jianghu_suite.js`.


## สถานะล่าสุด: 260c repair บน JS2-v2.6.0

นำชุด Gemini `260c.zip` มารวมบน `main-debug` และแก้เส้นทางเหตุการณ์/ค่าสถานะที่ตรวจพบแล้ว ระบบฉายา274รายการอยู่ในซอร์สแล้ว ไม่ต้องเริ่มแพตช์ฉายาซ้ำ มีวาสนาภายหลัง27 ประสบการณ์36 รอยชำนาญ24 (ทะเบียนข้อเสนอ88แถว รวมหนึ่งข้อที่รวมกับของเดิม) แผนที่360×304 วันยาว1.5เท่า และปุ่ม96×

ประสบการณ์ให้ผลครั้งเดียว รอยชำนาญออกฤทธิ์เฉพาะสามช่องที่ NPC เลือกเอง การฟื้นภาระเก็บภูมิปัญญาและไม่แจกผลซ้ำ เชื่อมเหตุการณ์จริงด้านต่อสู้ รักษา ผลิต เดินทาง สำรวจ ตกปลา และชีวิตสำนัก เพิ่ม guard ของนาฬิกาเพื่อไม่ให้เหตุการณ์ซ้ำในนาทีค้าง และเก็บ workSteps/timePhase/หลักฐานระหว่างศึกในเซฟปัจจุบัน

ทิศทางการต่อสู้ตามผู้ใช้: คล้ายจังหวะ Dungeon Village ของ Kairosoft ในแง่เห็นสมาชิกออกจากสำนักไปปะทะอสูร แล้วกลับพัก รักษา และใช้ชีวิตต่อ โดย NPC เลือกเองตามนิสัย ความสามารถ ความพร้อม และสถานการณ์ ผู้เล่นติดตามได้ ไม่สั่งทีม/เป้าหมาย อ้างอิงความรู้สึกของวงจรการเล่น ไม่ต้องคัดลอกเกมนั้นทั้งระบบหรือภาพ

หลักฐานและข้อจำกัดปัจจุบันอยู่ใน [รายงาน260c repair](PATCH_REPORTS/260C_REPAIR_JS2_V2_6_0.md), [ทะเบียนคุณลักษณะ](docs/audits/LIFE_TRAITS_ACTIVE_REGISTRY.md), [สัญญาเวลา/ผัง](docs/audits/TIME_AND_MAP_CONTRACT.md) และ [จุดส่งต่องาน](docs/handovers/archive/JS2_V2_6_0_260C_REPAIR_CHECKPOINT_ARCHIVE.md) ตัวเลขผลตรวจเก่าในประวัติไม่ใช่ผลของชุดปัจจุบัน; 96× เป็นความเร็วที่ขอ ประมวลผลได้จริงขึ้นกับเครื่อง

## Carbon Compendia Integration (`JS2-v2.6.0-CARBON-COMPENDIA` — 31 PDFs)

- **Gen-7 Sect Master & Neutral Patriarch Regalia (`LORE_05B`, `LORE_05`, `TRANSCENDENT_01A–01C`)**: `W.sect.masterGeneration = 7`, 6 Gen 1–6 Pre-History Ancestral Plaques (`W.sect.patriarchPreHistory` with 0 Upper-World spoilers), `REGALIA_ORIGIN_FORMLESS_STONE` (Stages 0–5, 24 polymorphic forms, 11 elements + dual-element Stage 4+, 12 imprints, 10 `KW_SOV_*` keywords), and Valley Spirit-Beast Qi Crucible with non-lethal `VOW_NO_KILL`/capture parity.
- **Transcendent World Pantheon (`TRANSCENDENT_02A–04B`)**: World-singleton Armor (`ARM_TRANSCENDENT_LOOM_OF_SCARS`), Accessory (`ACC_TRANSCENDENT_OUROBOROS_SUNDIAL` with non-strike healer/support proc hook), and World-Roaming Weapon (`WPN_TRANSCENDENT_MYRIAD_ARSENAL_COFFIN`), plus 3-Piece Pantheon Convergence with `0.75×` soft-cap past `+55%` combined breakthrough bonus.
- **Strict Domain-Separated Wildcards, Pure Elixirs & Pure-Forged Genesis Trinity (`TRANSCENDENT_ALC_01A–01B`, `TRANSCENDENT_MAT_01A–02B`)**: 10 Alchemy-only wildcards (`MAT_TR_ALC_01..10`, composite `P:<pillId>@TR:<matId>` keys, 2–3× yield, 7-day Pill-Cloud, permanent `npc.ext.transcendentElixirMarks`, 50%–75% child inheritance), 3 Pure Elixirs (`PILL_TR_PURE_01..03`), 10 Equipment-only wildcards (`MAT_TR_SOV_01..10`, non-destructive `_basePreTranscendent` snapshot, 100% abort refund), and 3 Pure-Forged Genesis Artifacts (`EQ_TR_PURE_WPN/ARM/ACC_GENESIS` + `RES_TR_MORTAL_FORGED_GENESIS`).
- **352 Carbon Scriptures & Sovereign Codices (`NONCMB_LOW_01A–01D`, `NONCMB_TECH_01A–01D`, `TRANSCENDENT_TECH_01A–02D`)**: `170` Low-Tier (`*_LOW_*`), `144` Mid-to-High Expansion (`*_EXP_*`), and `38` Sovereign Codices (`TCMB/TMNT/TQGG/TDEF/TSUP/TAUX/TFRB/TPAS_SOV_*` with Linked 3-Verse Flow, deterministic Self-Authored 4th Verse, Battlefield Dao-Scars, Off-Turn Clash Cut-In, and `+2` Constellation Star Keystones).
- **Verification**: `184 / 184` suites passing (`run_parallel_tests.js`), `0 errors / 0 warnings` (`validate_data_schema.js`), `155:2f9c9dd7` (`core_lock.js`).
## Full Release Audit & Human Behavior Review (`185 / 185 PASS`)
- **Audit Report**: `PATCH_REPORTS/FULL_RELEASE_AUDIT_AND_HUMAN_BEHAVIOR_REVIEW_V2_6_0.md` and `docs/handovers/FULL_RELEASE_AUDIT_AND_HUMAN_BEHAVIOR_REVIEW_V2_6_0.md`.
- **Release Audit Suite**: `GAME_SOURCE/test/full_release_audit_and_behavior_suite.js` (`185 / 185` suites passing in `run_parallel_tests.js`, `0` failures, `263` JS files syntax-checked).
- **Fixed Defects (`REL-DEF-01`..`REL-DEF-12`)**: Wired `CULT.lifespan` elixir/mantra bonuses, `CULT.rate` 7-day Pill-Cloud (`1.28×`), `CULT.breakthroughChance` Pantheon Convergence (`0.75×` soft-cap past `+55%`), `MARTIAL.canActivateMantra` unlocked extra/sovereign mantras, `SECT.EDITOR.catalog` & `spawnItem` Transcendent items/pills, `COMBAT.strike` & `COMBAT.tick` automatic Transcendent Armor/Weapon/Cut-In/Dao-Scar hooks, `AI.kill` Pill-Relic crystallization, `SECT.electSuccessor` Regalia succession, `SECT.spawnCompanionOffspring` bloodline inheritance, `SIM.serialize` mid-combat `_lastStepTick` persistence, and `CONTENT.ensure` external sect leader epithet preservation.
