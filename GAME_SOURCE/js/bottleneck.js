/* bottleneck.js — ระบบคอขวด/เตรียมทะลวง/โอสถเฉพาะขั้น/สมบัติประจำด่านใหญ่ (v1.3)
 * แนวคิด (ประกอบจากขนบนิยายบำเพ็ญเพียรและเกมแนวเดียวกัน):
 *  1) ตบะเต็มแล้วไม่ใช่ทะลวงได้ทันที — เป็น "คอขวด" ตบะอัดเพิ่มช้ามาก (เหลือ 15%) ต้องเตรียมตัว
 *  2) เตรียมได้ 3 ทาง: ตั้งจิตตกผลึก (ฐานมั่น), โอสถทะลวงเฉพาะขั้น/สาย (ผิดขั้นผลลดและพิษสะสม), สมบัติประจำด่านใหญ่
 *  3) NPC ตัดสินใจเองว่าจะ "ลุยเลย / รอเตรียม" จากบุคลิก (ระวัง กล้า ทะเยอทะยาน อดทน) และอายุขัยที่เหลือ
 *  4) ล้มเหลว → ตบะถอยเหลือ 50–70% ของด่าน ได้ประสบการณ์เล็กน้อย (โอกาสรอบหน้าเพิ่มนิด)
 *  5) เจ้าสำนัก/ผู้ใหญ่จัดสรรโอสถและสมบัติตามนโยบาย (ยึดความสามารถ/ลำเอียง/เห็นแก่ตัว) */
(function (g) {
  'use strict';
  const U = g.U, HC = g.HC, CULT = g.CULT, ECO = g.ECO, SECT = g.SECT, AI = g.AI, X = g.EXPED, JD = g.JD;
  const clamp = U.clamp, E = (n, p) => HC.eff(n, p);
  const BN = {}; const TR = JD.BT.TREASURES;
  const GRAND_DAO_BT_LINEAGE = {
    BUDDHA_DHARMA: 'GOD', CELESTIAL_WEATHER: 'XIAN', SONIC_HARMONY: 'HEART_SOUL', INK_LITERATI: 'ARRAY_TALISMAN',
    ASTRO_DIVINATION: 'ARRAY_TALISMAN', DRAGON_VEIN_GEOMANCY: 'ARRAY_TALISMAN', GRAVITY_DAO: 'XIAN', CHRONO_EPOCH: 'KARMA_SAMSARA',
    MERCANTILE_DAO: 'STRATEGY_GOVERNANCE', VENOM_GU: 'DEMON', SOUL_PUPPETRY: 'MECH_PUPPET', VOID_SPACE: 'XIAN',
    PRIMORDIAL_SHIFTER: 'BEAST_SOVEREIGN', PRIMORDIAL_CHAOS: 'DEMON', SHADOW_SAMURAI: 'BODY', WANDERING_DAO: 'XIAN',
    CULINARY_SPIRIT: 'CRAFT_CREATION', SPIRIT_FARMING: 'SAGE_SUPPORT',ABYSSAL_SEAFARER: 'BODY', SWORD_DOMAIN: 'XIAN',
    SPEAR_DOMAIN: 'BODY', BLADE_DOMAIN: 'DEMON', FIST_DOMAIN: 'BODY', BOW_DOMAIN: 'XIAN',
    NECRO_CORPSE: 'DEMON', BLOOD_LINEAGE: 'DEMON', ILLUSION_MIRAGE: 'HEART_SOUL', FIVE_ELEMENTS_CYCLE: 'XIAN',
    YIN_YANG_DUALITY: 'XIAN', HEAVENLY_THUNDER: 'XIAN', STARLIGHT_MONARCH: 'GOD',
    DEVOURING_FLESH: 'DEMON', NETHER_GRAVE: 'DEMON', VOID_HERETIC_PACT: 'DEMON', OCCULT_MAGE: 'DEMON',
    DIVINE_SUMMONER: 'GOD', DIVINE_POSSESSION: 'GOD', DIVINE_CHANNELER: 'GOD',
    NINPO_SHADOW: 'BODY', NINPO_ELEMENTAL: 'XIAN', ANCESTRAL_RITUAL: 'GOD', TIDE_VOYAGER: 'BODY',
    LORE_ARCHIVIST: 'ARRAY_TALISMAN', FORTUNE_GAMBLER: 'STRATEGY_GOVERNANCE', SPIRIT_HUSBANDRY: 'SAGE_SUPPORT', ARENA_GLORY: 'BODY',
    LEG_READ_FORM_BLADE: 'SHADOW_SAMURAI', LEG_TRIAGE_MERIDIAN: 'SAGE_SUPPORT', LEG_STORM_CALLER_TEMPEST: 'CELESTIAL_WEATHER', LEG_JADE_CARAVAN_VOYAGER: 'MERCANTILE_DAO', LEG_OATH_JUDGE_WARDEN: 'STRATEGY_GOVERNANCE', LEG_ASHEN_KILN_ALCHEMY: 'CRAFT_CREATION', TRANS_CONSTELLATION_RELAY: 'SAGE_SUPPORT', TRANS_FIELD_CLAUSE_SOVEREIGN: 'STRATEGY_GOVERNANCE', TRANS_TEMPO_SOVEREIGN: 'CHRONO_EPOCH', TRANS_SEALKEEPER_FORBIDDEN_KEY: 'ARRAY_TALISMAN', TRANS_PRIMAL_VORTEX_MIRROR: 'LORE_ARCHIVIST', TRANS_DYNASTIC_MANDATE_WEAVER: 'STRATEGY_GOVERNANCE',
    CORPSE_SOVEREIGN: 'NETHER_GRAVE', WRAITH_GRIEVANCE: 'NETHER_GRAVE', DEATHLESS_CADAVER: 'DEVOURING_FLESH',
    FALLEN_STAR_DEFIANCE: 'STARLIGHT_MONARCH'
  };
  BN.resolveBreakthroughPillKey = c => {
    if (!c) return null;
    const st = Math.max(1, c.stage || 1);
    const exact = 'P:BT_' + c.path + '_' + st;
    if (ECO && ECO.pillInfo && ECO.pillInfo(exact)) return exact;
    // Follow GRAND_DAO_BT_LINEAGE transitively (up to 4 hops) for an existing pill at target stage (capped at 5)
    let cur = c.path;
    const stCap = Math.min(5, st);
    for (let hop = 0; hop < 4; hop++) {
      const next = GRAND_DAO_BT_LINEAGE[cur];
      if (!next || next === cur) break;
      cur = next;
      const candExact = 'P:BT_' + cur + '_' + st;
      if (ECO && ECO.pillInfo && ECO.pillInfo(candExact)) return candExact;
      const candCap = 'P:BT_' + cur + '_' + stCap;
      if (ECO && ECO.pillInfo && ECO.pillInfo(candCap)) return candCap;
    }
    // Fallback to XIAN universal breakthrough pill at stage (or capped stage)
    const xianExact = 'P:BT_XIAN_' + st;
    if (ECO && ECO.pillInfo && ECO.pillInfo(xianExact)) return xianExact;
    return 'P:BT_XIAN_' + stCap;
  };
  BN.treasureOf = c => TR[c.path + ':' + c.stage] || null;
  BN.pillKey = c => 'P:BT_' + c.path + '_' + c.stage;
  BN.heldPill = (n) => {
    if (!n || !n.cult || !n.inv || !n.inv.pills) return null;
    const k1 = BN.pillKey(n.cult);
    if (n.inv.pills[k1] > 0) return k1;
    const k2 = BN.resolveBreakthroughPillKey(n.cult);
    if (k2 && n.inv.pills[k2] > 0) return k2;
    return null;
  };

  /* ผลของโอสถต่อผู้ใช้: ตรงขั้น/สาย (หรือสายตระกูลมรรคา) = เต็ม; ขั้นต่ำกว่า 30%; ขั้นสูงกว่า 60% (พิษ ×1.8); ผิดสาย 20% ; ดื้อยาลง 30% ต่อเม็ดที่กินในขั้นนี้ */
  BN.pillMult = (c, f) => {
    if (!c || !f) return 1;
    if (typeof f === 'string') {
      const info = ECO && ECO.pillInfo ? ECO.pillInfo(f) : null;
      f = info && info.effect && info.effect.btFor;
      if (!f) return 1;
    }
    const st = Math.max(1, c.stage || 1);
    const resolvedKey = BN.resolveBreakthroughPillKey(c);
    const resolvedInfo = resolvedKey && ECO && ECO.pillInfo ? ECO.pillInfo(resolvedKey) : null;
    const resolvedBt = resolvedInfo && resolvedInfo.effect && resolvedInfo.effect.btFor;
    const isResolvedExact = !!(resolvedBt && resolvedBt.path === f.path && resolvedBt.stage === f.stage);
    let pathMatches = f.path === c.path;
    let cur = c.path;
    if (!pathMatches) {
      for (let hop = 0; hop < 4; hop++) {
        const next = GRAND_DAO_BT_LINEAGE[cur];
        if (!next || next === cur) break;
        cur = next;
        if (f.path === cur) { pathMatches = true; break; }
      }
      if (!pathMatches && f.path === 'XIAN') {
        if ((c.path === 'GOD' && st >= 4) || (c.path === 'BODY' && st >= 5) || (cur === 'GOD' && st >= 4) || (cur === 'BODY' && st >= 5) || isResolvedExact) {
          pathMatches = true;
        }
      }
    }
    let m;
    if (isResolvedExact) m = 1;
    else if (!pathMatches) m = 0.2;
    else if (f.stage === st) m = 1;
    else if (f.stage < st) m = 0.3;
    else m = 0.6;
    return m * Math.pow(0.7, c.btTaken || 0);
  };
  /* ตัวปรับโอกาสทะลวง (เรียกจาก CULT.breakthroughChance) */
  BN.chanceMod = npc => {
    const c = npc.cult; let m = (c.found || 0) + (c.failExp || 0);
    const tr = BN.treasureOf(c);
    if (tr) m += c.treasure === tr.id ? 0.16 : -0.30;
    return m;
  };
  BN.onResult = (W, npc, ok) => {
    const c = npc.cult;
    c.btBonus = 0;
    npc._btBonusPct = 0;
    if (npc.ext) npc.ext.btBonusPct = 0;
    if (ok) { c.found = 0; c.failExp = 0; c.btTaken = 0; c.treasure = null; c.bn = null; c.failN = 0; }
    else { c.failN = (c.failN || 0) + 1; c.failExp = Math.min(0.1, (c.failExp || 0) + 0.02); c.found = (c.found || 0) * 0.4; if (c.treasure && W.rng.chance(0.4)) c.treasure = null; c.bn = null; }
  };

  /* ---- แผนตัดสินใจของ NPC ---- */
  function estimate(W, n) {
    const c = n.cult, S = W.sect;
    const heldKey = BN.heldPill(n);
    const heldInfo = heldKey ? ECO.pillInfo(heldKey) : null;
    const rawP0 = CULT.breakthroughChance(n, { env: 0.05, pill: c.btBonus || 0 }) + ((heldInfo && heldInfo.effect && heldInfo.effect.breakthroughBonus) || (heldKey ? 0.18 : 0));
    const p0 = (g.COG && g.COG.perceivedBreakthroughChance) ? g.COG.perceivedBreakthroughChance(W, n, rawP0) : rawP0;
    const key = BN.resolveBreakthroughPillKey(c) || BN.pillKey(c), tr = BN.treasureOf(c);
    const keyInfo = ECO.pillInfo(key);
    const abstaining = !!(CULT.isAbstainingFromPills && CULT.isAbstainingFromPills(n));
    const pillObt = (!abstaining && !heldKey && ECO.count(W, key) > 0) ? ((keyInfo && keyInfo.effect && keyInfo.effect.breakthroughBonus) || 0.18) : 0;
    const trObt = tr && c.treasure !== tr.id && ECO.count(W, tr.id) > 0 ? 0.46 : 0;
    return { p0, potential: p0 + pillObt + trObt, obtainable: pillObt + trObt > 0 };
  }
  BN.decide = (W, n) => {
    const c = n.cult, bn = c.bn;
    const left = (n.lifespanMax || CULT.lifespan(n)) - HC.ageYears(n);
    const urgent = left < Math.max(4, (n.lifespanMax || 100) * 0.12);
    const target = clamp(0.55 + (E(n, 'personality.caution') - 50) / 200 - (E(n, 'personality.courage') - 50) / 300 - (E(n, 'personality.ambition') - 50) / 400 - (urgent ? 0.25 : 0), 0.3, 0.8);
    const patience = (E(n, 'personality.discipline') + E(n, 'personality.composure') + E(n, 'intellect.willpower')) / 3 - E(n, 'personality.ambition') * 0.3;
    const limit = urgent ? 3 : clamp(8 + patience * 0.8, 6, 75);
    const est = estimate(W, n), waited = W.day - bn.since;
    const tr = BN.treasureOf(c);
    let plan, why;
    if (est.p0 >= target) { plan = 'go'; why = 'มั่นใจ ' + Math.round(est.p0 * 100) + '%'; }
    else if (waited >= limit) { plan = 'go'; why = urgent ? 'อายุขัยใกล้หมด จึงเสี่ยง' : 'รอนานพอแล้ว ตัดสินใจเสี่ยง'; }
    else { plan = 'wait'; why = est.obtainable ? 'รอโอสถ/สมบัติจากสำนัก' : tr && c.treasure !== tr.id ? 'ยังไม่มี' + tr.nameTh : 'ยังไม่มั่นใจ ขอตกผลึกก่อน'; }
    bn.target = target; bn.p0 = est.p0; bn.why = why; bn.limit = limit;
    if (plan !== bn.plan) {
      bn.plan = plan;
      const bnThreadId = 'thread:cult:' + n.id + ':' + c.stage;
      const bnThreadTitle = 'เส้นเรื่องการทะลวงด่านของ ' + HC.fullName(n);
      const p0Pct = Math.round((est.p0 || 0) * 100);
      const tgtPct = Math.round((target || 0) * 100);
      if (plan === 'go') {
        W.log('breakthrough', n.h.name.given + ' ตัดสินใจทะลวงคอขวดของ' + CULT.stageName(n) + ' (' + why + ')', [n.id], {
          storyThreadId: bnThreadId,
          storyThreadTitleTh: bnThreadTitle,
          originCauseTh: 'ประเมินโอกาสสำเร็จปัจจุบัน ' + p0Pct + '% เทียบเกณฑ์ความมั่นใจ ' + tgtPct + '% (' + why + ')',
          consequenceTh: 'เข้าสู่ขั้นตอนเตรียมทะลวงด่าน',
          followUpTh: 'เจ้าตัวเตรียมเข้าปิดด่านท้าทายคอขวดและมีหอหมอยาคอยเฝ้าระวังหากเกิดตบะย้อนกลับ',
          factDeltas: { chancePct: p0Pct, targetPct: tgtPct, waitedDays: waited },
          promoteChronicle: true
        });
      } else if (waited === 0) {
        W.log('breakthrough', n.h.name.given + ' ตบะเต็มแล้วแต่ติดคอขวด — ' + why, [n.id], {
          storyThreadId: bnThreadId,
          storyThreadTitleTh: bnThreadTitle,
          originCauseTh: 'โอกาสทะลวงด่านปัจจุบัน (' + p0Pct + '%) ยังต่ำกว่าเกณฑ์ที่ยอมรับได้ (' + tgtPct + '%) — ' + why,
          consequenceTh: 'ชะลอการทะลวงด่านเพื่อรอโอสถหรือสะสมความเข้าใจเต๋าเพิ่ม',
          followUpTh: 'เจ้าตัวชะลอการฝ่าด่านเพื่อรอรับการจัดสรรโอสถทะลวงด่านและสมบัติหนุนตบะจากคลังสำนัก',
          factDeltas: { chancePct: p0Pct, targetPct: tgtPct, obtainableHelp: !!est.obtainable },
          promoteChronicle: true
        });
      }
    }
  };

  /* ---- รายวัน: คัดคนติดคอขวด จัดสรรของ ---- */
  const scoreFor = (W, n) => {
    const S = W.sect, mer = S.policy.meritocracy / 100, m = W.byId[S.masterId];
    let s = (n.merit || 0) / 60 * (0.3 + mer) + n.rank * 0.25 + (n.id === S.masterId ? (E(n, 'values.powerStatus') - 40) / 60 : 0);
    s += HC.derived(n).cultivationTalent / 100 * mer;
    if (m && n.id !== m.id) { const rm = SECT.rel(n, m.id); if (rm) s += (rm.a || 0) / 200 * (1 - mer); }
    return s;
  };
  BN.daily = W => {
    const S = W.sect; const demand = {}, rawDemand = {}, needTr = {};
    const stuck = [];
    W.npcs.forEach(n => {
      if (n.dead || !n.cult) return; const c = n.cult;
      if (CULT.ready(n)) {
        if (!c.bn) c.bn = { since: W.day, plan: null };
        stuck.push(n);
        if (!n.away) BN.decide(W, n);
        const abstains = CULT.isAbstainingFromPills ? CULT.isAbstainingFromPills(n) : !!(n.voluntaryVows && n.voluntaryVows.VOW_NO_MEDICINE && n.voluntaryVows.VOW_NO_MEDICINE.active);
        if ((c.bn.plan === 'wait' || !c.bn.plan) && !abstains) {
          if (!BN.heldPill(n)) {
            const rawK = c.path + ':' + c.stage;
            rawDemand[rawK] = (rawDemand[rawK] || 0) + 1;
            const pk = BN.resolveBreakthroughPillKey(c);
            const pInfo = pk && ECO.pillInfo ? ECO.pillInfo(pk) : null;
            const btFor = pInfo && pInfo.effect && pInfo.effect.btFor;
            const resK = btFor ? (btFor.path + ':' + btFor.stage) : rawK;
            demand[resK] = (demand[resK] || 0) + 1;
            if (rawK !== resK) demand[rawK] = (demand[rawK] || 0) + 1;
          }
        }
        const tr = BN.treasureOf(c); if (tr && c.treasure !== tr.id) needTr[tr.id] = (needTr[tr.id] || 0) + 1;
      } else if (c.bn) c.bn = null;
    });
    S.btDemand = demand; S.trDemand = needTr;
    // จัดสรรสมบัติ/โอสถจากคลังให้ผู้ที่คู่ควรที่สุด
    stuck.forEach(() => { });
    Object.keys(needTr).forEach(id => {
      if (ECO.count(W, id) <= 0) return;
      const cands = stuck.filter(n => { const t = BN.treasureOf(n.cult); return t && t.id === id && n.cult.treasure !== id && !n.away; });
      if (!cands.length) return; cands.sort((a, b) => scoreFor(W, b) - scoreFor(W, a));
      const w = cands[0]; ECO.take(W, id, 1); w.cult.treasure = id; w.merit = (w.merit || 0) - 8;
      const m = W.byId[S.masterId];
      W.log('breakthrough', (m && m.id === w.id ? '' : (m ? m.h.name.given : 'เจ้าสำนัก') + ' มอบ') + (m && m.id === w.id ? w.h.name.given + ' เก็บ' : ' ') + TR[w.cult.path + ':' + w.cult.stage].nameTh + (m && m.id === w.id ? 'ไว้ใช้เอง' : 'ให้ ' + w.h.name.given + ' เพื่อทะลวง'), [w.id]);
    });
    Object.keys(rawDemand).forEach(k => {
      const [path, st] = k.split(':'); const key = BN.resolveBreakthroughPillKey({ path, stage: +st }) || ('P:BT_' + path + '_' + st);
      if (ECO.count(W, key) <= 0) return;
      const cands = stuck.filter(n => {
        const abst = CULT.isAbstainingFromPills ? CULT.isAbstainingFromPills(n) : !!(n.voluntaryVows && n.voluntaryVows.VOW_NO_MEDICINE && n.voluntaryVows.VOW_NO_MEDICINE.active);
        return !abst && n.cult.path === path && n.cult.stage === +st && !BN.heldPill(n) && !n.away;
      }).sort((a, b) => scoreFor(W, b) - scoreFor(W, a));
      const w = cands[0]; if (!w || scoreFor(W, w) < 0.35) return; // ที่เหลือไปซื้อเองที่ตลาด
      const q = ECO.pillQuality ? ECO.pillQuality(W, key) : 1;
      ECO.take(W, key, 1);
      if (ECO.addPersonalPill) ECO.addPersonalPill(w, key, q, 1);
      else { w.inv.pills = w.inv.pills || {}; w.inv.pills[key] = (w.inv.pills[key] || 0) + 1; w.inv.pillQuality = w.inv.pillQuality || {}; w.inv.pillQuality[key] = q; }
      w.merit = (w.merit || 0) - 4;
      W.log('breakthrough', 'สำนักมอบ' + ECO.name(key) + 'ให้ ' + w.h.name.given + ' ก่อนทะลวง', [w.id], {
        storyThreadId: 'thread:cult:' + w.id + ':' + w.cult.stage,
        storyThreadTitleTh: 'เส้นเรื่องการทะลวงด่านของ ' + HC.fullName(w),
        originCauseTh: 'จัดสรรโอสถทะลวงด่านจากคลังให้ศิษย์ที่ติดคอขวดตามคะแนนคุณูปการ',
        consequenceTh: w.h.name.given + ' ได้รับ ' + ECO.name(key) + ' ×1 (หักคุณูปการ 4 แต้ม)',
        followUpTh: 'เมื่อได้รับโอสถหนุนนำแล้ว เจ้าตัวพร้อมเข้าปิดด่านทะลวงขั้นด้วยความมั่นใจที่สูงขึ้น',
        promoteChronicle: true
      });
    });
    // พ่อค้าเร่เสนอขายสมบัติ ถ้ามีคนต้องการ
    if (W.day % 15 === 0 && Object.keys(needTr).length && W.rng.chance(0.4)) {
      const id = W.rng.pick(Object.keys(needTr)); const t = Object.values(TR).find(x => x.id === id), price = Math.round(t.value * 1.7);
      if (S.stones > price * 1.3) { ECO.pay(W, price, 'ซื้อสมบัติจากพ่อค้าเร่: ' + t.nameTh); ECO.add(W, id, 1); W.log('finance', 'พ่อค้าเร่นำ' + t.nameTh + 'มาเสนอ สำนักซื้อไว้ ' + price + ' ศิลา', []); }
    }
  };

  /* ---- การทะลวงจริง: เตรียมของ ---- */
  BN.prepare = (W, n) => {
    if (CULT.isAbstainingFromPills && CULT.isAbstainingFromPills(n)) return;
    const c = n.cult, k = BN.heldPill(n);
    if (k) {
      const q = (n.inv && n.inv.pillQuality && n.inv.pillQuality[k]) || 1;
      n.inv.pills[k]--;
      if (n.inv.pills[k] <= 0) {
        delete n.inv.pills[k];
        if (n.inv.pillQuality) delete n.inv.pillQuality[k];
      }
      const r = ECO.applyQualityPill ? ECO.applyQualityPill(W, n, k, q) : ECO.applyPill(W, n, k, q);
      if (r) AI.mem(W, n, 'กิน' + r.info.name + 'ก่อนทะลวงขั้น', 0.6);
    } else if ((c.btBonus || 0) < 0.1 && !n.away && W && W.sect && W.sect.stock) {
      // โอสถหนุนทะลวงทั่วไปจากกระเป๋าส่วนตัวหรือคลังสำนัก (เรียงตาม breakthroughBonus สูงสุด)
      const personalGen = Object.keys((n.inv && n.inv.pills) || {}).filter(key => {
        if (!((n.inv.pills[key] || 0) > 0)) return false;
        const info = ECO.pillInfo(key);
        return !!(info && info.effect && info.effect.breakthroughBonus && !info.effect.btFor);
      }).sort((a, b) => (ECO.pillInfo(b).effect.breakthroughBonus || 0) - (ECO.pillInfo(a).effect.breakthroughBonus || 0));
      if (personalGen.length > 0) {
        const gk = personalGen[0];
        const gq = (n.inv.pillQuality && n.inv.pillQuality[gk]) || 1;
        n.inv.pills[gk]--;
        if (n.inv.pills[gk] <= 0) { delete n.inv.pills[gk]; if (n.inv.pillQuality) delete n.inv.pillQuality[gk]; }
        ECO.applyQualityPill(W, n, gk, gq);
        return;
      }
      if ((n.rank || 0) >= 1) {
        const sectGen = Object.keys(W.sect.stock).filter(key => {
          if (!(W.sect.stock[key] > 0) || !ECO.isPill(key)) return false;
          const info = ECO.pillInfo(key);
          return !!(info && info.effect && info.effect.breakthroughBonus && !info.effect.btFor && info.tier <= CULT.effectiveTechStage(n) + 1);
        }).sort((a, b) => (ECO.pillInfo(b).effect.breakthroughBonus || 0) - (ECO.pillInfo(a).effect.breakthroughBonus || 0));
        if (sectGen.length > 0) ECO.usePill(W, n, sectGen[0]);
      }
    }
  };

  /* ---- กิจกรรม: ตั้งจิตตกผลึก ---- */
  AI.ACTS.consolidate = {
    nameTh: 'ตั้งจิตตกผลึกก่อนทะลวง', icon: '🧿', color: '#c9a7ff',
    can: (n, W) => !!(n.cult && n.cult.bn && n.cult.bn.plan === 'wait') && n.h.state.energy > 25 && n.h.state.satiety > 25 && !(n.inj && n.inj.length),
    score(n, W, S) { S.add('ติดคอขวด ต้องเตรียมตัว', 1.7); S.add('ความอดทน', (E(n, 'personality.discipline') - 50) / 120); S.add('ฐานยังไม่มั่น', ((0.1 - (n.cult.found || 0)) * 3)); },
    where(W, n) {
      if (CULT && CULT.resolvePathStations) {
        const res = CULT.resolvePathStations(W, n, 'consolidate');
        if (res && res.st) return { st: res.st };
      }
      const fallback = AI.freeStation(W, n, 'meditate', 'meditation_hall') || AI.freeStation(W, n, 'relax', 'spirit_pond');
      if (fallback) return { st: fallback };
      return n.bed != null ? { st: W.map.stations[n.bed] } : null;
    },
    dur: () => 240,
    tick(n, W) { n.h.state.energy = Math.max(10, n.h.state.energy - 0.012); },
    done(n, W) { const c = n.cult; c.found = Math.min(0.1, (c.found || 0) + 0.012 * (0.7 + E(n, 'intellect.focus') / 150)); n.h.state.heartDemon = Math.max(0, n.h.state.heartDemon - (c.path === 'HEART_SOUL' ? 5 : 3)); HC.experience(n, 'insight', 0.1); },
    inside: true
  };
  // ทะลวงได้เฉพาะเมื่อแผนคือ "ลุย"; start ใหม่ใช้ BN.prepare
  const AB = AI.ACTS.breakthrough, origCan = AB.can, origStart = AB.start, origDone = AB.done;
  AB.can = (n, W) => origCan(n, W) && !!n.cult.bn && n.cult.bn.plan === 'go';
  AB.start = (n, W, ctx) => { BN.prepare(W, n); const ok = origStart ? origStart(n, W, ctx) : true; n.cult.lastTry = W.day; n.sealedBt = true; return ok !== false; };

  /* ---- ของวิเศษ: ผจญภัยพบสมบัติ ---- */
  const origResolve = X.resolve;
  X.resolve = (W, ex, members) => {
    if (ex.done || ex.settlement || !members.length) return;
    const r = origResolve(W, ex, members);
    try {
      const k = ex.kind; if (k !== 'delve' && k !== 'realm' && k !== 'fortune') return r;
      if (!members.some(m => !m.dead)) return r;
      const depth = ex.target || 1;
      const ch = k === 'delve' ? 0.03 + 0.018 * depth : k === 'realm' ? 0.09 : 0.025;
      if (!W.rng.chance(ch)) return r;
      const maxT = k === 'delve' ? 2 + depth / 1.6 : k === 'realm' ? 7 : 4;
      const dem = W.sect.trDemand || {};
      const list = Object.values(TR).filter(t => t.tier <= maxT);
      if (!list.length) return r;
      const t = W.rng.weighted(list, t => (1 / Math.pow(t.tier, 2.2)) * (dem[t.id] ? 2.2 : 1));
      ECO.add(W, t.id, 1); W.log('explore', 'คณะสำรวจพบสมบัติ「' + t.nameTh + '」— ' + t.hint, members.map(m => m.id));
    } catch (e) { /* ไม่ให้ระบบเสริมล้มเกม */ }
    return r;
  };

  /* ---- ชื่อ/ราคาของสมบัติ ---- */
  const oName = ECO.name, oBase = ECO.base;
  const trById = {}; Object.values(TR).forEach(t => trById[t.id] = t);
  ECO.name = id => trById[id] ? '✦ ' + trById[id].nameTh : oName(id);
  ECO.base = id => trById[id] ? trById[id].value : oBase(id);
  BN.TR_BY_ID = trById;

  /* ---- โอสถทะลวงเฉพาะขั้น: ผลตอนกิน (รวมศูนย์ใน ECO.applyPill พร้อมคูณคุณภาพโอสถแล้ว) ---- */
  BN.inspectBottleneck = (W, n) => CULT.inspectProgressionBottleneck ? CULT.inspectProgressionBottleneck(W, n) : null;
  g.BN = BN;
  if (typeof module === 'object' && module.exports) module.exports = BN;
})(typeof globalThis !== 'undefined' ? globalThis : this);
