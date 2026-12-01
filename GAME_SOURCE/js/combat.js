/* combat.js — การต่อสู้: ประลองเบา (spar) ดวลจริง ท้าชิงตำแหน่ง ประลองยุทธ์สำนัก และการบุกของศัตรู
 * หน่วยรบ (unit) = NPC หรือศัตรู (foe) ผลลัพธ์มาจากกำลังรบ (CULT.power) + สภาพร่างกาย + ความคล่องตัว + นิสัย (กล้า/ยอมแพ้/หนี) ไม่ใช่ลูกเต๋าล้วน ๆ */
(function (g) {
  'use strict';
  const U = g.U || require('./util.js'), HC = g.HC, MAP = g.MAP, CULT = g.CULT, ECO = g.ECO, SECT = g.SECT, AI = g.AI, JD = g.JD;
  const clamp = U.clamp;
  const C = {};
  const E = (n, p) => HC.eff(n, p);
  const landRecovery = { hpThreshold: .46, qiThreshold: .26 };

  /* ---------- หน่วยรบทั่วไป ---------- */
  C.unit = (W, id) => W.byId[id] || (W.foeById && W.foeById[id]) || null;
  C.alive = u => !!u && !u.dead && !u.fled && !u.yield;
  C.power = u => g.STATS.rating(u);
  C.hpMax = u => u.foe ? u.hpMax : CULT.hpMax(u);
  C.stageRefHp = u => {
    if (!u) return 100;
    if (u._statOverride && Number.isFinite(u._statOverride.hpMax)) return u._statOverride.hpMax;
    if (u.foe) return u.hpMax || 100;
    const hm = CULT.hpMax(u);
    const d = g.MARTIAL ? g.MARTIAL.derived(u) : HC.derived(u);
    const baseHp = Math.max(80, Math.round((d ? d.hpMax : 100) * (CULT && CULT.hpMult ? CULT.hpMult(u) : 1)));
    return Math.min(hm, baseHp);
  };
  C.hp = u => u.foe ? u.hp : u.h.state.hp;
  C.setHp = (u, v) => {
    if (!u.foe) { u.h.state.hp = v; return; }
    const profile = u.fighting && v < u.hp && g.WILD?.landCombatProfile(u);
    // Direct HP deductions (e.g. equipment follow-up effects) must respect the same beast barrier.
    u.hp = profile ? Math.max(v, u.hp - g.WILD.landHitLimit(u, profile)) : v;
  };
  C.name = u => u.foe ? u.name : u.h.name.given;
  C.agi = u => u.foe ? 50 + u.tier * 3 : (E(u, 'physiology.agility') + E(u, 'physiology.reflex')) / 2;

  /* ---------- ประลองเบา (คู่ฝึกยุทธ์) ---------- */
  C.sparRound = (W, a, b, d) => {
    d.sc = d.sc || { a: 0, b: 0 };
    const pa = CULT.power(a) * (0.7 + W.rng.next() * 0.6) * (0.9 + C.agi(a) / 500), pb = CULT.power(b) * (0.7 + W.rng.next() * 0.6) * (0.9 + C.agi(b) / 500);
    if (pa > pb) d.sc.a += pa / (pa + pb); else d.sc.b += pb / (pa + pb);
    d.rounds++;
    [a, b].forEach(x => {
      const skl = (g.SK && g.SK.list) ? g.SK.list(x) : [];
      const mv = skl && skl.length ? W.rng.pick(skl) : null;
      x.fx = { t: W.t, text: mv ? ((mv.icon || '⚔') + ' ' + (mv.nameTh || 'กระบวนท่า')) : '⚔' };
      if (mv && g.SK && g.SK.gainMastery) g.SK.gainMastery(W, x, mv.tech || mv.id, 0.45);
      x.h.state.energy = Math.max(0, x.h.state.energy - 0.9);
      HC.trainBody(x, 'reflex', 0.5);
      HC.trainBody(x, 'agility', 0.4);
      (g.MARTIAL && g.MARTIAL.skillPractice ? g.MARTIAL.skillPractice : HC.practice)(x, g.AI.pickTeachSkill(x, x), 1 / 30, 1.2);
      if (x.cult) CULT.gain(x, x.cult.path === 'BODY' ? 0.525 : 0.15);
    });
    if (a.h.state.energy < 12 || b.h.state.energy < 12) return 'end';
    if (d.rounds >= 14) return 'end';
  };
  C.sparEnd = (W, a, b, d) => {
    const sc = d.sc || { a: 0, b: 0 }; if (d.rounds < 2) return;
    const aw = sc.a >= sc.b; const w = aw ? a : b, l = aw ? b : a;
    const close = Math.abs(sc.a - sc.b) / Math.max(0.01, sc.a + sc.b) < 0.18;
    const ra = SECT.rel(a, b.id), rb = SECT.rel(b, a.id);
    // ผู้แพ้ที่ทิฐิสูงเก็บความแค้น; ผู้ชนะที่ใจกว้างได้ความเคารพ
    const sore = (E(l, 'personality.pride') - 50) / 100 + (E(l, 'personality.aggression') - 50) / 200 - (close ? 0.3 : 0);
    SECT.rel(l, w.id).v += Math.max(0, sore) * 5; SECT.rel(l, w.id).r += close ? 2 : 4; SECT.rel(w, l.id).r += close ? 2 : 1;
    HC.feel(w, { mood: 4 }); HC.feel(l, { mood: close ? 1 : -3, stress: sore > 0.2 ? 3 : 0 });
    HC.experience(w, 'duel_win', 0.25); HC.experience(l, 'duel_lose', 0.2);
    if (w && w.h && w.h.state) w.h.state.confidence = clamp((w.h.state.confidence == null ? 50 : w.h.state.confidence) + 4, 10, 98);
    if (l && l.h && l.h.state) l.h.state.confidence = clamp((l.h.state.confidence == null ? 50 : l.h.state.confidence) - 3, 10, 98);
    [a, b].forEach(u => {
      if (u && !u.dead && u.cult && u.cult.path === 'HEART_SOUL') {
        u.h.state.heartDemon = Math.max(0, (u.h.state.heartDemon || 0) - 2.5);
        u.h.state.stress = Math.max(0, (u.h.state.stress || 0) - 3);
        HC.gainWisdom(u, 0.08);
        CULT.gain(u, 0.8);
      }
    });
    if (W.rng.chance(0.04 + (E(l, 'personality.aggression') - 50) / 800)) { AI.injure(W, l, 1, 'ได้รับบาดเจ็บขณะประลอง'); }
    AI.mem(W, w, 'ประลองกับ ' + l.h.name.given + (close ? ' เสมอกันหวุดหวิด' : ' และเป็นฝ่ายชนะ'), 0.3, l.id);
    AI.mem(W, l, 'ประลองกับ ' + w.h.name.given + (close ? ' เสมอกันหวุดหวิด' : ' และพ่ายแพ้'), 0.3, w.id);
    w.stats = w.stats || {}; l.stats = l.stats || {}; w.stats.sparWin = (w.stats.sparWin || 0) + 1; w.stats.sparStreak = (w.stats.sparStreak || 0) + 1; l.stats.sparStreak = 0; l.stats.sparLoss = (l.stats.sparLoss || 0) + 1;
    if (!close && (CULT.power(w) > CULT.power(l) * 1.5 || W.rng.chance(0.15))) W.log('spar', w.h.name.given + ' ประลองชนะ ' + l.h.name.given, [w.id, l.id]);
  };

  /* ---------- การต่อสู้จริง (Patch v3.0.0: Tactical State & Safe Side Resolution) ---------- */
  C.ensureUnitTac = u => {
    if (!u) return null;
    if (!u.tac || typeof u.tac !== 'object') {
      u.tac = {
        closedOnBy: null,
        gapClosedOn: null,
        procCds: {},
        reactionCharges: 1,
        reactionReadyAt: 0,
        zocReadyAt: 0,
        targetLockUntil: 0,
        lastTargetId: null,
        lastMoveBand: null,
        pacingUntil: 0,
        kiteStepCooldownUntil: 0,
        stuckTicks: 0,
        coveringAllyId: null,
        interceptCount: 0,
        archetype: null
      };
    } else {
      if (!u.tac.procCds || typeof u.tac.procCds !== 'object') u.tac.procCds = {};
      if (u.tac.reactionCharges == null) u.tac.reactionCharges = 1;
      if (u.tac.reactionReadyAt == null) u.tac.reactionReadyAt = 0;
      if (u.tac.zocReadyAt == null) u.tac.zocReadyAt = 0;
      if (u.tac.targetLockUntil == null) u.tac.targetLockUntil = 0;
      if (u.tac.pacingUntil == null) u.tac.pacingUntil = 0;
      if (u.tac.kiteStepCooldownUntil == null) u.tac.kiteStepCooldownUntil = 0;
      if (u.tac.stuckTicks == null) u.tac.stuckTicks = 0;
      if (u.tac.interceptCount == null) u.tac.interceptCount = 0;
    }
    return u.tac;
  };

  C.ensureFightTac = (f, now) => {
    if (!f) return null;
    const tNow = now != null ? now : ((g.STATS && g.STATS.now) || f.t0 || 0);
    if (!f.tac || typeof f.tac !== 'object') {
      f.tac = {
        combatStartedAt: f.state === 'gather' ? null : tNow,
        roundStartFired: !!f._roundStartFired,
        firstStrikeUsed: Object.assign({}, f._firstStrikeUsed || {}),
        unitFirstStrikeDone: Object.assign({}, f._unitFirstStrikeDone || {}),
        phoenixRebirthUsed: Object.assign({}, f._phoenixRebirthUsed || {}),
        mechDecoyUsed: Object.assign({}, f._mechDecoyUsed || {}),
        phoenixClauseUsed: Object.assign({}, f._phoenixClauseUsed || {}),
        breachTicks: 0,
        outcome: null,
        concluded: false,
        highlights: [],
        stats: { intercepts: 0, losBlocks: 0, zocStrikes: 0, interrupts: 0, targetSwitches: 0, reactions: 0 }
      };
    } else {
      if (!f.tac.firstStrikeUsed) f.tac.firstStrikeUsed = {};
      if (!f.tac.unitFirstStrikeDone) f.tac.unitFirstStrikeDone = {};
      if (!f.tac.phoenixRebirthUsed) f.tac.phoenixRebirthUsed = {};
      if (!f.tac.mechDecoyUsed) f.tac.mechDecoyUsed = {};
      if (!f.tac.phoenixClauseUsed) f.tac.phoenixClauseUsed = {};
      if (!Array.isArray(f.tac.highlights)) f.tac.highlights = [];
      if (!f.tac.stats) f.tac.stats = { intercepts: 0, losBlocks: 0, zocStrikes: 0, interrupts: 0, targetSwitches: 0, reactions: 0 };
    }
    return f.tac;
  };

  C.recordTacticalHighlight = (W, f, type, textTh, meta) => {
    if (!f) return;
    const ft = C.ensureFightTac(f, W && W.t);
    const tNow = (W && W.t != null) ? W.t : 0;
    if (ft.highlights.length < 36) {
      ft.highlights.push(Object.assign({ t: tNow, type, kind: type, textTh }, meta || {}));
    }
    if (Array.isArray(f.log) && f.log.length < 60) {
      f.log.push({ t: tNow, relation: type, text: textTh, a: meta && meta.actorId, d: meta && meta.targetId, p: meta && meta.protectorId });
    }
  };

  C.startFight = (W, A, B, kind, opts) => {
    opts = opts || {};
    W.fights = W.fights || []; W.fightSeq = (W.fightSeq || 0) + 1;
    const cbKind = opts.cbKind || (kind === 'raid' ? 'raid' : (kind === 'leadership' || kind === 'grudge' || kind === 'duel') ? 'duel' : kind === 'tourney' ? 'tourney' : kind === 'wild' ? 'wild' : null);
    const f = {
      id: W.fightSeq,
      kind,
      cbKind,
      serious: !!opts.serious,
      A: A.slice(),
      B: B.slice(),
      t0: W.t,
      state: opts.gather ? 'gather' : 'fight',
      arena: opts.arena || null,
      cb: opts.cb || null,
      ctx: opts.ctx || {},
      over: false,
      log: []
    };
    C.ensureFightTac(f, W.t);
    W.fights.push(f);
    [].concat(A, B).forEach(id => C.enter(W, f, id));
    if (C.assignCombatRows) C.assignCombatRows(W, f);
    return f;
  };
  C.isUnitInActiveFight = (W, u) => {
    const curF = C.fightOf(W, u);
    return !!(curF && !curF.over);
  };
  C.isBossUnit = u => {
    if (!u) return false;
    if (u.boss || u.isBoss || u.isBossUnit || u.rank === 'BOSS' || u.anatomyParts || (u.foe && (u.tier || 1) >= 7)) return true;
    const sp = String(u.speciesId || u.sp || u.id || '');
    if (sp.startsWith('KING_')) return true;
    return u.raidGrade === 'legendary' || u.huntType === 'miniboss';
  };
  C.healMultiplier = (u, tNow) => {
    const ST = STs();
    if (!u || !ST) return 1.0;
    if (ST.has(u, 'stygianFreeze', tNow)) return 0;
    if (ST.has(u, 'healBlock', tNow)) return 0.25;
    if (ST.has(u, 'ashenToxin', tNow)) return 0.50;
    return 1.0;
  };
  C.enter = (W, f, id) => {
    const u = C.unit(W, id); if (!u) return;
    u.hidden = false;
    if (W && Array.isArray(W.fights)) {
      for (const oldF of W.fights) {
        if (!oldF || oldF.id === (f && f.id) || oldF.over) continue;
        const inA = Array.isArray(oldF.A) && oldF.A.includes(id);
        const inB = Array.isArray(oldF.B) && oldF.B.includes(id);
        if (inA || inB) {
          if (inA) oldF.A = oldF.A.filter(x => x !== id);
          if (inB) oldF.B = oldF.B.filter(x => x !== id);
          if (!oldF.A.length || !oldF.B.length) {
            if (C.conclude) C.conclude(W, oldF);
            else oldF.over = true;
          }
        }
      }
    }
    const side = (f && Array.isArray(f.A) && f.A.includes(id)) ? 'A' : (f && Array.isArray(f.B) && f.B.includes(id)) ? 'B' : (u.side || null);
    if (side) u.side = side;
    C.ensureUnitTac(u);
    u.tac.closedOnBy = null;
    u.tac.gapClosedOn = null;
    u.tac.reactionCharges = 1;
    u.tac.reactionReadyAt = 0;
    u.tac.zocReadyAt = 0;
    u.tac.targetLockUntil = 0;
    u.tac.lastTargetId = null;
    u.tac.pacingUntil = 0;
    u.tac.stuckTicks = 0;
    u.tac.archetype = C.resolveCognitiveArchetype ? C.resolveCognitiveArchetype(u) : 'BALANCED';
    if (u.foe && (!u.skl || !u.skl.length)) u.skl = SKs().foeSkills(u);
    if (W && g.SECT && g.SECT.PEAKS) g.SECT.PEAKS._activeWorld = W;
    if (!u.foe && f.serious) STs().preFight(W, u, f.kind === 'raid');
    if (!u.foe && g.ECO && g.ECO.triggerArmedConsumables) {
      g.ECO.triggerArmedConsumables(W, f, u, 'COMBAT_START');
    }
    if (!u.foe && u.cult && u.cult.path === 'BEAST_SOVEREIGN' && (f.serious || f.kind === 'raid' || f.kind === 'duel' || f.kind === 'leadership') && g.CULT && g.CULT.BEAST_SYMBIOSIS && g.CULT.BEAST_SYMBIOSIS.activatePossession) {
      g.CULT.BEAST_SYMBIOSIS.activatePossession(W, u, null, 36);
    }
    if (!u.foe) {
      AI.interruptFor(W, u);
      u.hidden = false;
      u.act = { id: 'fight', stage: 'do', left: 9999, total: 9999, ctx: { fid: f.id, target: null, cd: 0, cds: {} }, why: [['เข้าต่อสู้', 9]] };
      u.why = u.act.why;
      u.path = null;
      u.run = true;
    } else {
      u.act = { id: 'fight', ctx: { fid: f.id, target: null, cd: 0, cds: {} } };
    }
  };
  C.join = (W, f, id, side) => {
    if (!f || (side !== 'A' && side !== 'B')) return;
    const other = side === 'A' ? 'B' : 'A';
    if (Array.isArray(f[other]) && f[other].includes(id)) return;
    if (f[side].includes(id)) return;
    f[side].push(id);
    const u = C.unit(W, id);
    if (u) u.side = side;
    C.enter(W, f, id);
  };
  C.fightOf = (W, u) => u && u.act && u.act.ctx && u.act.ctx.fid ? (W.fights || []).find(f => f.id === u.act.ctx.fid) : null;
  C.sideOf = (f, id) => {
    if (!f || !id) return null;
    if (Array.isArray(f.A) && f.A.includes(id)) return 'A';
    if (Array.isArray(f.B) && f.B.includes(id)) return 'B';
    if (!f.A && !f.B && Array.isArray(f.units) && f.units.includes(id)) return 'A';
    return null;
  };
  C.isAlly = (f, id1, id2) => {
    const s1 = C.sideOf(f, id1), s2 = C.sideOf(f, id2);
    return !!(s1 && s2 && s1 === s2);
  };
  C.isHostile = (f, id1, id2) => {
    const s1 = C.sideOf(f, id1), s2 = C.sideOf(f, id2);
    return !!(s1 && s2 && s1 !== s2);
  };
  C.enemies = (W, f, id) => {
    const s = C.sideOf(f, id);
    if (!s) return [];
    return (s === 'A' ? (f.B || []) : (f.A || [])).map(i => C.unit(W, i)).filter(C.alive);
  };
  C.alliesOf = (W, f, id) => {
    const s = C.sideOf(f, id);
    if (!s) {
      const u = C.unit(W, id);
      return u && C.alive(u) ? [u] : [];
    }
    const list = s === 'A' ? (f.A || f.units || []) : (f.B || []);
    return list.map(i => C.unit(W, i)).filter(C.alive);
  };

  function yieldThreshold(u) {
    if (u.foe) return Number.isFinite(u.fleeAt) ? u.fleeAt : 0.2;
    return clamp(0.34 - (E(u, 'personality.pride') - 50) / 400 - (E(u, 'personality.courage') - 50) / 500, 0.12, 0.45);
  }
  function fleeThreshold(u) { // เมื่อสู้จริงจัง
    if (u.foe) return Number.isFinite(u.fleeAt) ? u.fleeAt : 0.2;
    return clamp(0.22 - (E(u, 'personality.courage') - 50) / 260 - (E(u, 'personality.loyalty') - 50) / 400 + (E(u, 'personality.caution') - 50) / 400, 0.0, 0.3);
  }
  const FX_WORDS = ['ฟัน', 'แทง', 'ปะทะ', 'ฝ่ามือ', 'หลบ'];
  function techMove(W, u) {
    if (u.foe || !u.cult || !u.cult.techs.length) return null;
    const t = CULT.tech(W.rng.pick(u.cult.techs)); if (!t || !t.moves || !t.moves.length) return null; return W.rng.pick(t.moves);
  }
  /* ---------- Patch v3.0.0: Battlefield Geometry, Safe Displacement, LoS & Zone of Control ---------- */
  C.distSq = (x1, y1, x2, y2) => {
    const dx = (x1 || 0) - (x2 || 0), dy = (y1 || 0) - (y2 || 0);
    return dx * dx + dy * dy;
  };

  C.unitDist = (a, b) => {
    if (!a || !b || !Number.isFinite(a.x) || !Number.isFinite(b.x)) return 2.0;
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  /* Deterministic hash noise in [0, 1) that NEVER touches W.rng */
  C.tacHash01 = (W, f, uId, tId, salt) => {
    const str = String((W && W.seed) || 'jh') + ':' + String((f && f.id) || 0) + ':' + String(uId || '') + ':' + String(tId || '') + ':' + String(salt || 0);
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return ((h >>> 0) % 10000) / 10000;
  };

  /* ตรวจสอบเส้นทางและการกระแทกสิ่งกีดขวางอย่างปลอดภัย */
  C.projectSafePosition = (W, x0, y0, x1, y1) => {
    const M = W && W.map;
    const minX = 1.0, maxX = (M && M.W ? M.W - 1.5 : 238);
    const minY = 1.0, maxY = (M && M.H ? M.H - 1.5 : 190);
    const dx = x1 - x0, dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.01) return { x: clamp(x0, minX, maxX), y: clamp(y0, minY, maxY), hitObstacle: false };
    const steps = Math.max(2, Math.ceil(dist / 0.35));
    let lastX = clamp(x0, minX, maxX), lastY = clamp(y0, minY, maxY);
    let hitObstacle = false;
    for (let i = 1; i <= steps; i++) {
      const r = i / steps;
      const nx = clamp(x0 + dx * r, minX, maxX);
      const ny = clamp(y0 + dy * r, minY, maxY);
      if (M && MAP && MAP.blocked && MAP.blocked(M, nx, ny)) {
        hitObstacle = true;
        break;
      }
      lastX = nx;
      lastY = ny;
    }
    return { x: +lastX.toFixed(2), y: +lastY.toFixed(2), hitObstacle, wallSlammed: hitObstacle };
  };

  /* ตรวจสอบ Line-of-Sight ระหว่างผู้โจมตีและเป้าหมาย (ทั้งภูมิประเทศ/อาคาร และยูนิตที่ยืนขวาง) */
  C.checkLineOfSight = (W, f, a, d, moveSpec) => {
    if (!a || !d || !Number.isFinite(a.x) || !Number.isFinite(d.x)) {
      return { clear: true, terrainBlocked: false, blockerUnit: null };
    }
    const spec = moveSpec || (SKs() && SKs().resolveMoveSpatialSpec ? SKs().resolveMoveSpatialSpec(null, a) : { requiresLoS: false });
    if (spec.ignoresObstacles) return { clear: true, terrainBlocked: false, blockerUnit: null };
    const dx = d.x - a.x, dy = d.y - a.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= 1.55) return { clear: true, terrainBlocked: false, blockerUnit: null };

    // 1. Check map terrain / building walls along ray if requiresLoS
    const M = W && W.map;
    let terrainBlocked = false;
    if (spec.requiresLoS && M && MAP && MAP.blocked) {
      const steps = Math.max(2, Math.min(12, Math.ceil(dist / 0.65)));
      for (let i = 1; i < steps; i++) {
        const r = i / steps;
        const sx = a.x + dx * r, sy = a.y + dy * r;
        if (MAP.blocked(M, sx, sy)) {
          terrainBlocked = true;
          break;
        }
      }
    }

    // 2. Check if a frontline defender of target's side stands directly in the line of fire
    let blockerUnit = null;
    if (spec.requiresLoS && f && dist >= 2.0) {
      const defenders = C.alliesOf(W, f, d.id).filter(u => u && u.id !== d.id && C.alive(u) && C.canUnitIntercept(W, f, u));
      const lenSq = dx * dx + dy * dy;
      let bestProj = Infinity;
      for (const u of defenders) {
        if (!Number.isFinite(u.x)) continue;
        const ux = u.x - a.x, uy = u.y - a.y;
        const tProj = (ux * dx + uy * dy) / lenSq;
        if (tProj <= 0.12 || tProj >= 0.88) continue;
        const px = a.x + tProj * dx, py = a.y + tProj * dy;
        const perpDist = Math.hypot(u.x - px, u.y - py);
        const blockRad = C.unitZoCRadius(u) * 0.72;
        if (perpDist <= Math.max(0.65, blockRad) && tProj < bestProj) {
          bestProj = tProj;
          blockerUnit = u;
        }
      }
    }
    return {
      clear: !terrainBlocked && !blockerUnit,
      terrainBlocked,
      blockerUnit
    };
  };

  C.unitZoCRadius = (u, W) => {
    if (!u || !C.alive(u)) return 0;
    const ST = STs();
    if (ST && (ST.has(u, 'stun') || ST.has(u, 'paralyze') || ST.has(u, 'fear') || ST.has(u, 'cryoStasis'))) return 0;
    const wp = (SKs() && SKs().weaponTacticalProfile) ? SKs().weaponTacticalProfile(u) : null;
    if (!wp) return 1.1;
    if (wp.reachClass === 'RANGED_KITE') return 0;
    let r = wp.reachClass === 'LONG_POLEARM' ? 1.65 : wp.reachClass === 'HEAVY_BREAKER' ? 1.45 : 1.25;
    if (u._activeStance === 'VAJRA_BASTION_STANCE' || u._activeStance === 'IRON_VAJRA_GUARD' || (ST && ST.has(u, 'guardUp'))) r += 0.30;
    if (!u.foe && u.cult && (u.cult.path === 'BODY' || u.cult.path === 'GOD')) r += 0.15;
    if (!u.foe && u.cult && u.cult.sub === 'TITAN_MOUNTAIN_BODY') r += 0.35;
    const wRef = W || (g.SECT && g.SECT.PEAKS && g.SECT.PEAKS._activeWorld) || g.W || (g.G && g.G.W);
    if (!u.foe && wRef && wRef.sect && wRef.sect.vanguardPosture === 'SPEAR_ZOC_PHALANX' && (wp.reachClass === 'LONG_POLEARM' || wp.weaponType === 'SPEAR' || wp.weaponType === 'STAFF')) {
      r += 0.35;
    }
    if (u.isGateBeast && (u.fourSymbol === 'BLACK_TORTOISE' || u.bloodlineTrait === 'IRON_CARAPACE')) r += 0.35;
    return +r.toFixed(2);
  };

  C.canUnitIntercept = (W, f, u) => {
    if (!u || !C.alive(u)) return false;
    const ST = STs();
    const tNow = (W && W.t != null) ? W.t : 0;
    if (ST && (ST.has(u, 'stun', tNow) || ST.has(u, 'paralyze', tNow) || ST.has(u, 'root', tNow) || ST.has(u, 'fear', tNow) || ST.has(u, 'cryoStasis', tNow))) return false;
    if (hpFrac(u) < 0.22) return false;
    const tac = C.ensureUnitTac(u);
    if (tac.reactionReadyAt > tNow || (tac.reactionCharges != null && tac.reactionCharges <= 0)) return false;
    if (!u.foe && u.h && u.h.state && (u.h.state.energy || 0) < 6) return false;
    return true;
  };

  function moveToward(W, u, tx, ty, run, fOpt) {
    if (!u || u.aquaticHunt || !Number.isFinite(tx) || !Number.isFinite(ty)) return;
    const ST = STs();
    const tNow = (W && W.t != null) ? W.t : 0;
    if (ST && (ST.has(u, 'stun', tNow) || ST.has(u, 'paralyze', tNow) || ST.has(u, 'root', tNow) || ST.has(u, 'grounded', tNow) || ST.has(u, 'cryoStasis', tNow))) {
      u.path = null;
      return;
    }
    const dx = tx - u.x, dy = ty - u.y, d = Math.hypot(dx, dy);
    if (d < 0.01) return;
    const f = fOpt || C.fightOf(W, u);
    const tac = C.ensureUnitTac(u);
    const oldX = u.x, oldY = u.y;

    // Zone of Control (ZoC) check: if moving past a hostile frontline guardian without targeting them
    let zocSlowMult = 1.0;
    if (f && !u.fled && !u.yield && (f.A.length + f.B.length) > 2) {
      const curTargetId = u.act && u.act.ctx && u.act.ctx.target;
      const enemies = C.enemies(W, f, u.id);
      for (const en of enemies) {
        if (!en || en.id === curTargetId || Math.abs(u.x - en.x) > 2.6 || Math.abs(u.y - en.y) > 2.6) continue;
        const zRad = C.unitZoCRadius(en);
        if (zRad <= 0) continue;
        const distNow = C.unitDist(u, en);
        if (distNow <= zRad) {
          zocSlowMult = Math.min(zocSlowMult, 0.52);
          const enTac = C.ensureUnitTac(en);
          if (enTac.zocReadyAt <= tNow && C.canUnitIntercept(W, f, en)) {
            enTac.zocReadyAt = tNow + 10;
            const ft = C.ensureFightTac(f, tNow);
            ft.stats.zocStrikes = (ft.stats.zocStrikes || 0) + 1;
            en.fx = { t: tNow, text: '🛡️ สกัดกั้น!' };
            C.recordTacticalHighlight(W, f, 'ZOC_INTERCEPT', C.name(en) + ' แผ่รัศมีศาสตราคุมพื้นที่ สกัดกั้นจังหวะบุกทะลวงของ ' + C.name(u) + ' อย่างเฉียบขาด', {
              actorId: en.id, targetId: u.id
            });
            C.strike(W, f, en, u, { M: 0.68, type: 'p', noCounter: true, noReflect: true, silent: true, label: 'สกัดกั้น' });
            if (ST && C.alive(u) && C.tacHash01(W, f, en.id, u.id, tNow) < 0.40) {
              ST.addStatus(u, 'slow', 6, null, tNow);
            }
            break;
          }
        }
      }
    }

    const isGravCrushed = !!((ST && ST.has && ST.has(u, 'gravityCrush', tNow)) || (u.gravityCrush || 0) > 0);
    if (isGravCrushed) tac.gravitySlowedAt = tNow;
    if (u.foe) {
      const gravMult = isGravCrushed ? 0.45 : 1.0;
      const sp = (u.speed || 0.6) * (run ? 1.0 : 0.8) * clamp(ST.get(u).move / 100, 0.35, 2.0) * zocSlowMult * gravMult;
      const s = Math.min(d, sp);
      const nx = u.x + dx / d * s, ny = u.y + dy / d * s;
      if (!MAP.blocked(W.map, nx, ny)) {
        u.x = nx; u.y = ny;
      } else {
        const ax = u.x + (dx > 0 ? s : -s) * (Math.abs(dx) > Math.abs(dy) ? 1 : 0.25);
        const ay = u.y + (dy > 0 ? s : -s) * (Math.abs(dy) >= Math.abs(dx) ? 1 : 0.25);
        if (!MAP.blocked(W.map, ax, ay)) {
          u.x = ax; u.y = ay;
        } else {
          // Deterministic tangential slide without consuming W.rng
          const perpX = u.x + (-dy / d) * s * 0.75;
          const perpY = u.y + (dx / d) * s * 0.75;
          if (!MAP.blocked(W.map, perpX, perpY)) {
            u.x = perpX; u.y = perpY;
          }
        }
      }
      u.face = dx >= 0 ? 1 : -1;
    } else {
      const gx = Math.floor(tx), gy = Math.floor(ty); if (!u.path || (((W.t + (u.n || 0)) % 6 === 0) && (u._pathGx !== gx || u._pathGy !== gy))) { u._pathGx = gx; u._pathGy = gy; AI.goTo(W, u, gx, gy); }
      const gravMult = isGravCrushed ? 0.45 : 1.0;
      const moveStatMult = ST ? clamp(ST.get(u).move / 100, 0.35, 2.0) : 1.0;
      const combatStepMult = moveStatMult * zocSlowMult * gravMult;
      if (f && f.state === 'fight' && d <= 3.8) {
        const los = C.checkLineOfSight ? C.checkLineOfSight(W, f, u, { x: tx, y: ty }, { requiresLoS: true }) : null;
        if (!los || !los.terrainBlocked) {
          const stepLen = Math.min(Math.max(0, d - 0.15), 0.72 * combatStepMult);
          const nx = u.x + (dx / Math.max(0.01, d)) * stepLen;
          const ny = u.y + (dy / Math.max(0.01, d)) * stepLen;
          if (!MAP.blocked(W.map, Math.floor(nx), Math.floor(ny))) {
            u.x = nx; u.y = ny; u.path = null; u.face = dx >= 0 ? 1 : -1;
            tac.stuckTicks = 0;
            return;
          }
        }
      }
      const prevX = u.x, prevY = u.y;
      if (!isGravCrushed || ((W.t + (u.n || 0)) % 2 === 0)) {
        AI.stepMove(W, u);
        if (Math.abs(combatStepMult - 1.0) > 0.05 && Number.isFinite(u.x) && Number.isFinite(u.y)) {
          const mx = prevX + (u.x - prevX) * combatStepMult;
          const my = prevY + (u.y - prevY) * combatStepMult;
          if (!MAP.blocked(W.map, mx, my)) { u.x = mx; u.y = my; }
        }
      }
      u.face = dx >= 0 ? 1 : -1;
    }

    if (Math.hypot(u.x - oldX, u.y - oldY) < 0.04) {
      tac.stuckTicks = (tac.stuckTicks || 0) + 1;
    } else {
      tac.stuckTicks = 0;
    }
  }
  /* =====================================================================
   * ระบบสู้ใหม่ (v1.4 + v1.10 Overhaul): สเตตัสจริง (STATS) + วิชาหลายกระบวนท่า (SK) + วิชาติดตัว (PASSIVE)
   * ===================================================================== */
  const STs = () => g.STATS, SKs = () => g.SK;
  const FX_PHYS = ['ฟัน', 'แทง', 'ปะทะ', 'ฝ่ามือ'], FX_MAG = ['ปราณพุ่ง', 'คลื่นวิชา', 'แสงปราณ'];
  C.stats = u => STs().get(u);
  function hpFrac(u) { return clamp(C.hp(u) / Math.max(1, C.hpMax(u)), 0, 1); }
  function shieldOf(u) { const x = STs().statusOf(u, 'shield'); if (x && x.amt > 0) return x; if (u && u.shieldBp > 0) return { k: 'shield', isLegacyBp: true, get amt() { return u.shieldBp; }, set amt(v) { u.shieldBp = Math.max(0, v); } }; return null; }

  /* ---------- Weapon Reach, Kiting & Guard-Shatter Tactical Engine (v2.0.5 Pillar B) ---------- */
  C.resolveWeaponTactics = (a, d, o, f) => {
    o = o || {};
    const SK = SKs(), ST = STs();
    if (!a || !d || !SK || !SK.weaponTacticalProfile) {
      return { relation: 'NEUTRAL', dmgMult: 1, accAdd: 0, critAdd: 0, penAdd: 0, shieldBreakMult: 1, shatterGuard: false, noteTh: '' };
    }
    const pa = SK.weaponTacticalProfile(a);
    const pd = SK.weaponTacticalProfile(d);
    const rawDist = (Number.isFinite(a.x) && Number.isFinite(d.x) && (a.x !== d.x || a.y !== d.y)) ? Math.hypot(a.x - d.x, a.y - d.y) : 2.1;
    const dist = o.dist != null ? o.dist : rawDist;
    const moveArch = o.arch || (o.skill && o.skill.arch) || '';
    const isGapCloserMove = ['charge', 'evade', 'blink', 'flurry', 'pierce'].includes(moveArch) || !!(o.isGapCloser);
    const aHasLightness = isGapCloserMove || !!(ST && ST.has(a, 'evadeUp')) || !!(a.qinggongState && ['LEAP_BOUND', 'SHADOW_BLINK', 'SWORD_FLIGHT', 'CELESTIAL_LEVITATION'].includes(a.qinggongState.activeMode));
    const dHasLightness = pd.hasLightness || (ST && ST.has(d, 'evadeUp'));
    const dShielded = !!shieldOf(d) || (ST && ST.has(d, 'guardUp')) || pd.hasDefenseTech;

    let relation = 'NEUTRAL', dmgMult = 1, accAdd = 0, critAdd = 0, penAdd = 0, shieldBreakMult = 1, shatterGuard = false, noteTh = '';

    const aTac = C.ensureUnitTac(a), dTac = C.ensureUnitTac(d);
    const fTac = f ? C.ensureFightTac(f) : null;
    const moveSpec = (o.skill && SK.resolveMoveSpatialSpec) ? SK.resolveMoveSpatialSpec(o.skill, a) : null;

    // 0. Technique-driven range & min-range dynamics (v3.0.0)
    if (moveSpec && moveSpec.bandIndex >= 4 && dist >= 2.8) {
      relation = 'FLYING_ART_LONG_RANGE';
      dmgMult *= 1.10;
      accAdd += 6;
      noteTh = C.name(a) + ' ใช้วิชาระยะไกล「' + (o.skill.nameTh || 'กระบี่บิน/ศรปราณ') + '」โจมตีข้ามสมรภูมิ';
    }
    if ((pa.weaponType === 'BOW' || (moveSpec && moveSpec.minRangePenalty > 0)) && dist <= 1.15 && (!moveSpec || moveSpec.max > 1.8)) {
      relation = 'MIN_RANGE_HARASSED';
      dmgMult *= 0.88;
      accAdd -= 18;
      noteTh = C.name(a) + ' ถูกคลุกวงในประชิดตัว เสียเปรียบระยะยิงขั้นต่ำ';
    }

    // 1. Long-reach polearms (SPEAR, STAFF, WHIP) vs short-reach weapons (FIST, BLADE, SWORD)
    if (pa.reachClass === 'LONG_POLEARM' && (pd.reachClass === 'SHORT_SWIFT' || pd.reachClass === 'HEAVY_BREAKER')) {
      const firstStrikeWindow = fTac ? !fTac.firstStrikeUsed[a.id] : (!f || !f._firstStrikeUsed || !f._firstStrikeUsed[a.id]);
      const dClosed = dTac.gapClosedOn === a.id || d._gapClosedOn === a.id;
      if (dHasLightness && ((ST && ST.has(d, 'evadeUp')) || dClosed)) {
        relation = 'POLEARM_COUNTERED_BY_LIGHTNESS';
        dmgMult = 0.96;
        noteTh = 'วิชาตัวเบาของ ' + C.name(d) + ' พุ่งฝ่าระยะ' + (pa.weaponType === 'SPEAR' ? 'หอก' : 'พลอง') + 'สลายความได้เปรียบเปิดศึก';
      } else if (firstStrikeWindow || dist >= 1.85) {
        relation = 'POLEARM_FIRST_STRIKE';
        // In abstract bouts (!f), blend opening first-strike advantage across multi-exchange bout (1.06x) instead of permanent full opening mult unless explicitly testing opening dist
        const rawMult = pa.spec.firstStrikeMult || 1.12;
        dmgMult = (!f && o.abstractBout) ? +(1 + (rawMult - 1) * 0.55).toFixed(3) : rawMult;
        accAdd += pa.spec.firstStrikeAcc || 10;
        if (fTac) fTac.firstStrikeUsed[a.id] = true;
        if (f) { f._firstStrikeUsed = f._firstStrikeUsed || {}; f._firstStrikeUsed[a.id] = true; }
        noteTh = C.name(a) + ' อาศัยระยะ' + (pa.weaponType === 'SPEAR' ? 'ทวนยาว' : pa.weaponType === 'WHIP' ? 'แส้และด้ายปราณ' : 'พลองยาว') + 'ชิงลงมือก่อนอาวุธสั้น';
      }
    }

    // 2. Ranged weapons (BOW, FOCUS, ZITHER, BRUSH) kiting distance advantage vs melee until closed on by dash/leap
    if (pa.reachClass === 'RANGED_KITE') {
      const closedOn = (aTac.closedOnBy === d.id) || (a._closedOnBy === d.id) || (dist < 1.45 && (dHasLightness || pd.reachClass === 'SHORT_SWIFT' || pd.reachClass === 'HEAVY_BREAKER'));
      if (!closedOn && dist >= 1.65) {
        relation = 'RANGED_KITING_ADVANTAGE';
        const rawKite = pa.spec.kiteDmgMult || 1.12;
        dmgMult *= (!f && o.abstractBout) ? +(1 + (rawKite - 1) * 0.60).toFixed(3) : rawKite;
        critAdd += (pa.spec.kiteCritAdd || 5);
        accAdd += (pa.spec.kiteAccAdd || 8);
        noteTh = C.name(a) + ' รักษาระยะห่างยิงสกัดด้วย' + (pa.weaponType === 'BOW' ? 'ธนู' : pa.weaponType === 'ZITHER' ? 'พิณคีตเวทย์' : pa.weaponType === 'BRUSH' ? 'พู่กันอาคม' : 'สื่อปราณ');
      } else if (closedOn) {
        if (moveSpec && moveSpec.max <= 1.55) {
          relation = 'RANGED_CLOSE_DEFENSE_TECH';
          dmgMult *= 1.05;
          noteTh = C.name(a) + ' ใช้วิชาป้องกันตัวระยะประชิดรับมือการบุกคลุกวงใน';
        } else {
          relation = 'RANGED_CLOSED_ON';
          dmgMult *= 0.92;
          accAdd -= 8;
          noteTh = C.name(a) + ' ถูกประชิดตัว เสียเปรียบระยะยิงสกัด';
        }
      }
    }

    // 3. Melee fighter using gap-closer / lightness art to counter RANGED_KITE or LONG_POLEARM
    if ((pa.reachClass === 'SHORT_SWIFT' || pa.reachClass === 'HEAVY_BREAKER') && (pd.reachClass === 'RANGED_KITE' || pd.reachClass === 'LONG_POLEARM')) {
      if (aHasLightness) {
        dTac.closedOnBy = a.id; d._closedOnBy = a.id;
        aTac.gapClosedOn = d.id; a._gapClosedOn = d.id;
        if (relation === 'NEUTRAL' || relation === 'FLYING_ART_LONG_RANGE') {
          relation = pd.reachClass === 'RANGED_KITE' ? 'DASH_CLOSE_COUNTER' : 'GAP_CLOSER_COUNTER';
          dmgMult *= (pa.spec.gapCloserMult || 1.10);
          accAdd += (pa.spec.gapCloserAcc || 8);
          noteTh = C.name(a) + ' ใช้วิชาตัวเบา/ท่าพุ่งประชิดทะลวงระยะของ ' + C.name(d);
        }
      }
    }

    // 4. Heavy weapons (BLADE, FIST Vajra/Titan/Body) guard-shatter bonus against shields & DEFENSIVE_TECHNIQUE
    if (pa.reachClass === 'HEAVY_BREAKER' && dShielded) {
      relation = 'HEAVY_GUARD_SHATTER';
      dmgMult *= (pa.spec.guardShatterDmgMult || 1.15);
      penAdd += (pa.spec.guardShatterPenAdd || 14);
      shieldBreakMult = pa.spec.shieldBreakMult || 1.45;
      shatterGuard = true;
      noteTh = C.name(a) + ' ใช้' + (pa.weaponType === 'BLADE' ? 'ดาบหนัก' : 'หมัดวัชระ') + 'ทลายโล่และกระบวนท่าตั้งรับของ ' + C.name(d);
    }

    return {
      relation,
      attackerReach: pa.reachClass,
      defenderReach: pd.reachClass,
      attackerWeapon: pa.weaponType,
      defenderWeapon: pd.weaponType,
      dmgMult: Math.round(dmgMult * 1000) / 1000,
      accAdd,
      critAdd,
      penAdd,
      shieldBreakMult,
      shatterGuard,
      noteTh
    };
  };

  C.explainTactics = (u, target) => {
    const SK = SKs();
    const prof = (SK && SK.weaponTacticalProfile) ? SK.weaponTacticalProfile(u) : null;
    if (!prof) return null;
    const vs = target ? C.resolveWeaponTactics(u, target, { dist: (Number.isFinite(u.x) && Number.isFinite(target.x)) ? Math.hypot(u.x - target.x, u.y - target.y) : 2.0 }) : null;
    const res = (g.MARTIAL && g.MARTIAL.evaluateResonanceSet && !u.foe) ? g.MARTIAL.evaluateResonanceSet(u) : null;
    return {
      weaponType: prof.weaponType,
      reachClass: prof.reachClass,
      engageRange: prof.engageRange,
      nameTh: prof.nameTh,
      stanceTh: prof.stanceTh,
      counteredByTh: prof.counteredByTh,
      descTh: prof.descTh,
      hasLightness: prof.hasLightness,
      hasDefenseTech: prof.hasDefenseTech,
      lastTacticalEvent: u.lastTacticalEvent || null,
      lastResonanceTrigger: u.lastResonanceTrigger || null,
      resonanceSet: res,
      matchup: vs
    };
  };

  /* Bounded Passive Procs (with strict internal cooldown, trigger normalization, and condition evaluator) */
  function runPassiveProcs(W, f, actor, target, triggerKind, dmgDealt) {
    if (f && f._inProc) return;
    if (!actor || actor.dead) return;
    if (actor.foe && !actor.cult && !actor.equip) return;
    if (f) f._inProc = true;
    try {
      const SK = SKs(), ST = STs();
      const normTrigger = (SK && SK.normalizeTrigger) ? SK.normalizeTrigger(triggerKind) : triggerKind;
      if (C.applyLineageCompanion) C.applyLineageCompanion(W, f, actor, target, normTrigger);
      if (C.processNewSovereignGear) C.processNewSovereignGear(W, f, actor, target, normTrigger);
      const aTac = C.ensureUnitTac(actor);
      if (actor.cult && g.MARTIAL && g.MARTIAL.passiveStats) {
        const ps = g.MARTIAL.passiveStats(actor);
        if (ps && Array.isArray(ps.procs) && ps.procs.length) {
          actor._procCds = actor._procCds || aTac.procCds;
          for (const proc of ps.procs) {
            const pKind = (SK && SK.normalizeTrigger) ? SK.normalizeTrigger(proc.kind || proc.trigger) : (proc.kind || proc.trigger);
            const trigOk = (C.COMPOSABLE_ENGINE && C.COMPOSABLE_ENGINE.checkTraitTriggerCondition)
              ? C.COMPOSABLE_ENGINE.checkTraitTriggerCondition(W, f, actor, target, pKind, normTrigger)
              : (pKind === normTrigger);
            if (!trigOk) continue;
            const cdUntil = Math.max(aTac.procCds[proc.techId] || 0, actor._procCds[proc.techId] || 0);
            if (cdUntil > W.t) continue;
            if (proc.condition && C.COMPOSABLE_ENGINE && C.COMPOSABLE_ENGINE.evaluateCondition) {
              if (!C.COMPOSABLE_ENGINE.evaluateCondition(proc.condition, actor, target, { W, f, triggerKind: normTrigger, dmgDealt })) continue;
            }
            const nextCd = W.t + Math.max(1, proc.icdTicks || 6);
            aTac.procCds[proc.techId] = nextCd;
            actor._procCds[proc.techId] = nextCd;
            if (proc.qiRestorePct && actor.cult && actor.h && actor.h.state) {
              const qm = CULT.qiMax(actor);
              actor.h.state.qi = Math.min(qm, (actor.h.state.qi == null ? qm : actor.h.state.qi) + qm * proc.qiRestorePct);
            }
            if (proc.hpRestorePct && !actor.dead) {
              const hm = C.hpMax(actor);
              C.setHp(actor, Math.min(hm, C.hp(actor) + Math.max(1, Math.round(hm * proc.hpRestorePct))));
            }
            if (proc.addStatus && !actor.dead) {
              if (ST.BUFF_CATALOG && ST.BUFF_CATALOG[proc.addStatus] && ST.applyNamedBuff) {
                ST.applyNamedBuff(actor, proc.addStatus, proc.dur || 12, W.t, { casterId: actor.id });
              } else {
                ST.addStatus(actor, proc.addStatus, proc.dur || 6, null, W.t);
              }
            }
            if (proc.counterStatus && target && C.alive(target)) {
              ST.addStatus(target, proc.counterStatus, proc.dur || 8, null, W.t);
            }
            if (proc.bonusPen && target && C.alive(target)) {
              ST.addStatus(target, 'armorbreak', 8, null, W.t);
            }
            if (proc.applyMark && target && C.alive(target)) {
              C.COMPOSABLE_ENGINE.applyMark(W, f, actor, target, proc.applyMark, proc.markStacks || 1, proc.dur || 14);
            }
            if (proc.detonateMarks && target && C.alive(target)) {
              C.COMPOSABLE_ENGINE.detonateMarks(W, f, actor, target, { bonusPerStack: proc.detonateBonus || 0.28 });
            }
            if (proc.grantBuff && ST.applyNamedBuff && !actor.foe) {
              ST.applyNamedBuff(actor, proc.grantBuff, proc.dur || 16, W.t, { casterId: actor.id });
            }
            if (proc.cleanseDebuff && !actor.dead) {
              ST.clearStatus(actor, x => ['burn', 'bleed', 'poison', 'slow', 'weaken', 'blind', 'chill', 'fear', 'paralyze', 'root', 'curse'].includes(x.k));
            }
            if (proc.shieldPct && !actor.dead) {
              ST.addStatus(actor, 'shield', proc.dur || 10, { amt: Math.round(C.hpMax(actor) * proc.shieldPct) }, W.t);
            }
            if (proc.action && C.COMPOSABLE_ENGINE && C.COMPOSABLE_ENGINE.executeAction) {
              C.COMPOSABLE_ENGINE.executeAction(W, f, actor, target, proc.action, proc, { triggerKind: normTrigger, dmgDealt });
            }
            actor.lastPassiveProc = { t: W.t, techId: proc.techId, kind: normTrigger };
            if (proc.techId.startsWith('TPAS_SOV_07_')) C.noteTranscendentVisual(W, actor, 'heron');
          }
        }
      }
      if (!actor.foe && actor.cult && CULT && CULT.GRAND_DAO_MECHANICS && CULT.GRAND_DAO_MECHANICS.getActiveTraits) {
        const traitsObj = CULT.GRAND_DAO_MECHANICS.getActiveTraits(actor);
        const traitList = (traitsObj && traitsObj.allTraits) || [];
        actor._traitCds = actor._traitCds || {};
        for (let ti = 0; ti < traitList.length; ti++) {
          const tr = traitList[ti];
          if (!tr) continue;
          const trTrig = (SK && SK.normalizeTrigger) ? SK.normalizeTrigger(tr.trigger) : tr.trigger;
          const trigMatch = (C.COMPOSABLE_ENGINE && C.COMPOSABLE_ENGINE.checkTraitTriggerCondition)
            ? C.COMPOSABLE_ENGINE.checkTraitTriggerCondition(W, f, actor, target, trTrig, normTrigger)
            : (trTrig === normTrigger);
          if (!trigMatch) continue;
          if ((actor._traitCds[tr.id] || 0) > W.t) continue;
          actor._traitCds[tr.id] = W.t + 8;
          if (tr.grantBuff && ST.applyNamedBuff) {
            ST.applyNamedBuff(actor, tr.grantBuff, 18, W.t, { casterId: actor.id });
          }
          let traitTarget = target && C.alive(target) && (!f || C.isHostile(f, actor.id, target.id)) ? target : null;
          if (!traitTarget && (tr.applyDebuff || tr.applyStatus || tr.action) && f) {
            const wProf = (SK && SK.weaponTacticalProfile) ? SK.weaponTacticalProfile(actor) : null;
            const maxR = Math.max(2.5, (wProf && wProf.prefMax) || 2.5, (actor.tac && actor.tac.cachedEngageRange) || 2.5);
            const range = { max: maxR, requiresLoS: false };
            let closest = Infinity;
            for (const enemy of C.enemies(W, f, actor.id)) {
              const distance = C.unitDist(actor, enemy);
              if (enemy.hidden || enemy.away || distance > range.max + 1.5 || distance >= closest) continue;
              if (C.checkLineOfSight && !C.checkLineOfSight(W, f, actor, enemy, range).clear) continue;
              traitTarget = enemy;
              closest = distance;
            }
          }
          if (traitTarget) {
            const statuses = [tr.applyStatus, tr.applyDebuff];
            for (let si = 0; si < statuses.length; si++) {
              const status = statuses[si];
              if (!status || (si && status === statuses[0])) continue;
              const sDef = SK && SK.STATUS && SK.STATUS[status];
              const dur = tr.debuffDur || (sDef && sDef.dur) || 12;
              const isDot = !!(sDef && sDef.dot);
              ST.addStatus(traitTarget, status, dur, isDot ? { per: sDef.per || 0.016, src: actor.id } : { src: actor.id }, W.t);
            }
          }
          const actionTgt = (normTrigger === 'onRoundStart' && tr.action !== 'APPLY_MARK') ? target : (traitTarget || target);
          if (tr.action && C.COMPOSABLE_ENGINE && C.COMPOSABLE_ENGINE.executeAction && !(actor.act && actor.act.ctx && actor.act.ctx.channeling) && (!f || f.kind !== "spar" || !actionTgt || C.hp(actionTgt) > C.hpMax(actionTgt) * 0.55)) {
            C.COMPOSABLE_ENGINE.executeAction(W, f, actor, actionTgt, tr.action, tr, { triggerKind: trTrig, dmgDealt });
          }
          actor.lastRealmTraitProc = { t: W.t, traitId: tr.id, nameTh: tr.nameTh, trigger: trTrig, action: tr.action };
        }
      }
      if (C.runItemEffectProcs) {
        C.runItemEffectProcs(W, f, actor, target, normTrigger, dmgDealt);
      }
    } finally { if (f) f._inProc = false; }
  }
  C.runPassiveProcs = runPassiveProcs;

  /* รับความเสียหาย: โล่ → เลือด → ยอมแพ้/หนี/ตาย */
  C.applyDamage = (W, f, a, d, dmg, note, opts) => {
    if (W && (W.h || W.foe) && typeof f === "number" && d === undefined) {
      d = W;
      dmg = f;
      a = null;
      W = { t: (g.STATS && g.STATS.now) || 0, rng: { chance: () => false, next: () => 0.5 }, byId: {} };
      f = { id: 0, serious: false, A: [d.id], B: [] };
    }
    const valley = f?.kind === 'wild' && g.WILD;
    const landDefense = valley && valley.landCombatProfile(d);
    const landOffense = valley && valley.landCombatProfile(a);
    if (landOffense && dmg > 0) dmg *= landOffense.damageOut;
    if (dmg > 0 && f && C.evaluateRowTacticalBonus && !(opts && opts.isProcDamage)) {
      if (a && C.alive(a)) {
        const rowAtk = C.evaluateRowTacticalBonus(W, f, a);
        if (rowAtk && rowAtk.dmgOutMult && rowAtk.dmgOutMult !== 1) dmg *= rowAtk.dmgOutMult;
      }
      if (d && C.alive(d)) {
        const rowDef = C.evaluateRowTacticalBonus(W, f, d);
        if (rowDef && rowDef.dmgTakenMult && rowDef.dmgTakenMult !== 1) dmg *= rowDef.dmgTakenMult;
      }
    }
    // Patch v2.2.0: Shadow Clone 1-HP Decoy Interception runs before armor, shields, or posture mitigations
    if (d && dmg > 0 && note !== 'สะท้อนคมดาบอิไอ') {
      const ST = STs();
      const isAoeHit = !!(opts && opts.isAoeMultiTarget);
      if ((d._shadowClones && d._shadowClones > 0) || (ST.hasBuff && ST.hasBuff(d, 'shadowClone', W.t)) || (ST.has && ST.has(d, 'shadowClone'))) {
        if (d._shadowClones && d._shadowClones > 0) d._shadowClones = isAoeHit ? 0 : (d._shadowClones - 1);
        if (!d._shadowClones) {
          if (ST.clearBuff) ST.clearBuff(d, 'shadowClone');
          if (ST.clearStatus) ST.clearStatus(d, x => x.k === 'shadowClone');
          if (ST.addStatus) ST.addStatus(d, 'exposed', 10, null, W.t);
        }
        if (isAoeHit) {
          const negated = Math.round(dmg * 0.55);
          dmg = Math.max(1, Math.round(dmg * 0.45));
          d.lastShadowCloneIntercept = { t: W.t, negatedDmg: negated, aoeThrough: true };
          d.fx = { t: W.t, text: '👥 ร่างแยกเงาซับแรงวงกว้าง!' };
        } else {
          d.lastShadowCloneIntercept = { t: W.t, negatedDmg: dmg };
          d.fx = { t: W.t, text: '👥 ร่างแยกเงารับดาเมจแทน!' };
          return 0;
        }
      }
    }
    if (dmg > 0 && d && !d.foe && d.equip && d.equip.ARMOR && (!g.MARTIAL || !g.MARTIAL.gearUsable || g.MARTIAL.gearUsable(d, d.equip.ARMOR)) && g.ECO && g.ECO.adaptArmorToElement) {
      const incEl = (f && f._lastAttackElement) || (a && a.element) || (a && a.h && a.h.root && a.h.root.primaryElement) || null;
      if (incEl && incEl !== 'NEUTRAL') {
        const prevElem = d.equip.ARMOR.adaptiveState && d.equip.ARMOR.adaptiveState.lastElement;
        const prevResist = (d.equip.ARMOR.adaptiveState && prevElem === String(incEl).toUpperCase()) ? (d.equip.ARMOR.adaptiveState.resistBonusPct || 0) : 0;
        const adState = g.ECO.adaptArmorToElement(d, d.equip.ARMOR, incEl);
        const resist = Math.max(prevResist, (adState && adState.stacks > 1) ? adState.resistBonusPct : 0);
        if (resist > 0) {
          dmg *= (1 - clamp(resist, 0, 0.30));
        }
      }
    }
    if (dmg > 0 && C.COMPOSABLE_ENGINE && f && (f._composableDepth || 0) < 3) {
      dmg = C.COMPOSABLE_ENGINE.interceptPreDamage(W, f, a, d, dmg, note);
    }
    const sh = shieldOf(d);
    if (sh) {
      const ab = Math.min(sh.amt, dmg);
      sh.amt -= ab;
      dmg -= ab;
      if (sh.amt <= 0) {
        STs().clearStatus(d, x => x.k === 'shield');
        if (a && !a.dead) runPassiveProcs(W, f, a, d, 'onShieldBreak', ab);
      }
    }
    if (dmg > 0 && !d.foe && d.pets && d.pets.length && CULT.activePets) {
      const actPets = CULT.activePets(d);
      const guardPet = actPets.find(pt => (pt.fourSymbol === 'BLACK_TORTOISE' || pt.bloodlineTrait === 'BLACK_TORTOISE' || pt.role === 'IRON_GUARDIAN' || (d.cult && d.cult.sub === 'COLOSSUS_SHIELD_TAMER')) && (pt.hp == null || pt.hp > 15) && (pt.fatigue || 0) < 90);
      if (guardPet) {
        const isBlackTortoise = guardPet.fourSymbol === 'BLACK_TORTOISE' || guardPet.bloodlineTrait === 'BLACK_TORTOISE';
        const share = isBlackTortoise ? 0.45 : ((d.cult && d.cult.sub === 'COLOSSUS_SHIELD_TAMER') ? 0.38 : 0.28);
        const curPetHp = guardPet.hp != null ? guardPet.hp : (guardPet.hpMax || 100);
        const intercepted = Math.min(dmg * share, Math.max(0, curPetHp - 10));
        if (intercepted >= 1) {
          dmg -= intercepted;
          guardPet.hp = Math.max(5, Math.round(curPetHp - intercepted * (isBlackTortoise ? 0.28 : 0.45)));
          const prevFatigue = guardPet.fatigue || 0;
          guardPet.fatigue = clamp(prevFatigue + (isBlackTortoise ? 2.0 : 3.5), 0, 100);
          if ((prevFatigue < 90 && guardPet.fatigue >= 90) || (prevFatigue < 95 && guardPet.fatigue >= 95)) {
            if (g.STATS && g.STATS.dirty) g.STATS.dirty(d);
          }
          d.lastPetIntercept = { t: W.t, petId: guardPet.uid || guardPet.petId, petName: guardPet.nameTh, fourSymbol: guardPet.fourSymbol || null, intercepted: Math.round(intercepted) };
          if (isBlackTortoise && a && !a.dead && note !== 'สะท้อนเกราะเสวียนอู่') {
            const btRef = Math.max(1, Math.round(intercepted * 0.22));
            C.applyDamage(W, f, d, a, btRef, 'สะท้อนเกราะเสวียนอู่');
          }
        }
      }
    }
    const isDotTick = note === 'พิษ/แผลต่อเนื่อง';
    const isReflectOrRec = isDotTick || note === 'สะท้อนคัมภีร์ปราณ' || note === 'สะท้อนวิชาคุ้มกาย' || note === 'สะท้อนเกราะเสวียนอู่' || note === 'สะท้อนคมดาบอิไอ' || note === 'ระเบิดมหาวิชาต้องห้าม';
    const fightIdCur = (f && f.id) || 1;
    if (d && d._cheatDeathFightId !== fightIdCur) { d._cheatDeathFightId = fightIdCur; d._cheatDeathSavesCount = 0; }
    const hitDist = (a && d && Number.isFinite(a.x) && Number.isFinite(d.x)) ? C.unitDist(a, d) : 1.5;

    // Patch v5.5.0: Mantra Combat Dharma Manifestations & Grand Formation Warfare
    if (dmg > 0 && !isReflectOrRec && CULT && CULT.MANTRA_SYSTEM) {
      // 1. Attacker Mantra Dharma Bonus
      if (a && !a.foe && a.cult && (a.mantraState || a.cult.mantra)) {
        const amSt = a.mantraState || CULT.MANTRA_SYSTEM.ensureState(a);
        const amr = CULT.MANTRA_SYSTEM.resolveNpcMantra(W, a);
        if (amr) {
          const stMult = amr.stanceSpec ? (amr.stanceSpec.combatPowerMult || 1.0) : 1.0;
          const hMultA = C.healMultiplier ? C.healMultiplier(a, W.t) : 1.0;
          if (amr.archetypeId === 'PRIMORDIAL_YANG_FURNACE') {
            dmg = Math.round(dmg * (1 + (amr.spec.combatBurnBonusPct || 0.15) * stMult));
            a.lastMantraCombatProc = { t: W.t, kind: 'SOLAR_FURNACE_BURN', textTh: '🔥 ปราณเตาหลอมสุริยันแผดเผา!', targetX: d ? d.x : a.x, targetY: d ? d.y : a.y, originX: a.x, originY: a.y };
          } else if (amr.archetypeId === 'DEVOURING_NETHER_VORTEX') {
            const ls = Math.max(0, Math.round(dmg * (amr.spec.combatLifestealPct || 0.14) * hMultA));
            const qs = Math.max(1, Math.round(dmg * (amr.spec.combatQistealPct || 0.18)));
            if (ls > 0) C.setHp(a, Math.min(C.hpMax(a), C.hp(a) + ls));
            if (a.h && a.h.state && a.cult.path !== 'SHADOW_SAMURAI') a.h.state.qi = Math.min(CULT.qiMax(a), (a.h.state.qi || 0) + qs);
            a.lastMantraCombatProc = { t: W.t, kind: 'NETHER_VORTEX_SIPHON', textTh: '🩸 วังวนมารสูบปราณ!', healedHp: ls, siphonedQi: qs, targetX: d ? d.x : a.x, targetY: d ? d.y : a.y, originX: a.x, originY: a.y };
          } else if (amr.archetypeId === 'EVERGREEN_LONGEVITY_SPRING') {
            const nowT = (W && W.t) || 0;
            if (!a._evergreenHealIcd || nowT >= a._evergreenHealIcd) {
              a._evergreenHealIcd = nowT + 3;
              const regenHp = Math.max(0, Math.round(C.hpMax(a) * (amr.spec.combatRegenHpPct || 0.035) * hMultA));
              if (regenHp > 0) C.setHp(a, Math.min(C.hpMax(a), C.hp(a) + regenHp));
              a.lastMantraCombatProc = { t: W.t, kind: 'EVERGREEN_SPRING_HEAL', textTh: '🌿 น้ำพุพฤกษาฟื้นฟูชีพจร!', healedHp: regenHp };
            }
          } else if (amr.archetypeId === 'SWORD_QI_MERIDIAN') {
            dmg = Math.round(dmg * (1 + (amr.spec.combatPenBonusPct || 0.18) * 0.5 * stMult));
          }
          amSt.totalCombatProcs = (amSt.totalCombatProcs || 0) + 1;
        }
      }
      // 2. Defender Mantra Dharma Protection & Counter-Reaction
      if (d && !d.foe && d.cult && (d.mantraState || d.cult.mantra)) {
        const dmSt = d.mantraState || CULT.MANTRA_SYSTEM.ensureState(d);
        const dmr = CULT.MANTRA_SYSTEM.resolveNpcMantra(W, d);
        if (dmr) {
          const maxMantraRef = Math.max(8, Math.round(C.hpMax(d) * 0.18));
          if (dmr.archetypeId === 'VAJRA_IMMORTAL_BODY_BELL') {
            const red = dmr.spec.combatDamageRedPct || 0.22;
            dmg = Math.max(1, Math.round(dmg * (1 - red)));
            const refDmg = Math.min(maxMantraRef, Math.max(1, Math.round(dmg * (dmr.spec.combatReflectPct || 0.16))));
            d.lastMantraCombatProc = { t: W.t, kind: 'VAJRA_BELL_REFLECT', textTh: '🔔 ระฆังทองวัชระสะท้อนศึก!', reflected: refDmg };
            if (a && C.alive(a) && hitDist <= 2.8) C.applyDamage(W, f, d, a, refDmg, 'สะท้อนคัมภีร์ปราณ');
          } else if (dmr.archetypeId === 'ABYSSAL_FROST_MIRROR') {
            dmg = Math.max(1, Math.round(dmg * (1 - (dmr.spec.combatDamageRedPct || 0.15))));
            d.lastMantraCombatProc = { t: W.t, kind: 'FROST_MIRROR_SHIELD', textTh: '❄️ เกราะกระจกเหมันต์คุ้มกาย!' };
          } else if (dmr.archetypeId === 'SWORD_QI_MERIDIAN' && a && C.alive(a) && hitDist <= 4.2) {
            const counterDmg = Math.min(maxMantraRef, Math.max(1, Math.round(dmg * (dmr.spec.combatCounterSlashPct || 0.12))));
            d.lastMantraCombatProc = { t: W.t, kind: 'SWORD_QI_COUNTER', textTh: '🗡️ ปราณกระบี่คุ้มกายสวนกลับ!', counterDmg, targetX: a ? a.x : d.x, targetY: a ? a.y : d.y, originX: d.x, originY: d.y };
            C.applyDamage(W, f, d, a, counterDmg, 'สะท้อนคัมภีร์ปราณ');
          } else if (dmr.archetypeId === 'PRIMORDIAL_YANG_FURNACE' && a && C.alive(a) && hitDist <= 2.6) {
            const burnBack = Math.min(maxMantraRef, Math.max(1, Math.round(dmg * (dmr.spec.combatBacklashPct || 0.08))));
            C.applyDamage(W, f, d, a, burnBack, 'สะท้อนคัมภีร์ปราณ');
          }
          dmSt.totalCombatProcs = (dmSt.totalCombatProcs || 0) + 1;
        }
      }
      // 3. Grand Sect Formation Warfare Stance Bonuses & Feng Shui Grand Array & Endgame Mandate (Sect defense battles only)
      if (W && W.sect) {
        const isSectDefenseFight = !f || f.kind === 'raid';
        const aIsSectSide = !!(isSectDefenseFight && a && ((f && C.sideOf(f, a.id) === 'A') || (!f && !a.foe)));
        const dIsSectSide = !!(isSectDefenseFight && d && ((f && C.sideOf(f, d.id) === 'A') || (!f && !d.foe)));
        if (W.sect.formationWarfare) {
          const fwStance = W.sect.formationWarfare.activeStance;
          if (fwStance === 'SWORD_NET_SLAUGHTER') {
            if (aIsSectSide) dmg = Math.round(dmg * 1.22);
            if (dIsSectSide) dmg = Math.max(1, Math.round(dmg * 0.95));
          } else if (fwStance === 'IMMORTAL_AEGIS_DOME') {
            if (aIsSectSide) dmg = Math.round(dmg * 1.05);
            if (dIsSectSide) dmg = Math.max(1, Math.round(dmg * 0.78));
          } else if (fwStance === 'FIVE_ELEMENT_NURTURE') {
            if (dIsSectSide) dmg = Math.max(1, Math.round(dmg * 0.92));
          }
        }
        if (dIsSectSide && W.sect.fengShui && W.sect.fengShui.activeGrandArray && W.sect.fengShui.activeGrandArray.defenseBonus > 0) {
          const fsDef = clamp(W.sect.fengShui.activeGrandArray.defenseBonus, 0, 0.50);
          dmg = Math.max(1, Math.round(dmg * (1 - fsDef)));
        }
        if (a && !a.foe && W.sect.endgameMandate && W.sect.endgameMandate.sectAtkBonusPct > 0) {
          dmg = Math.round(dmg * (1 + clamp(W.sect.endgameMandate.sectAtkBonusPct, 0, 0.50)));
        }
      }
    }
    // Patch v5.6.0: Defensive Kungfu & Protective Aegis (CULT.DEFENSIVE_ARTS)
    if (dmg > 0 && !isDotTick && note !== 'สะท้อนคัมภีร์ปราณ' && note !== 'สะท้อนวิชาคุ้มกาย' && CULT && CULT.DEFENSIVE_ARTS && d && !d.foe) {
      // A. Check if a nearby ally with CELESTIAL_AEGIS_DOME / FORTRESS_BASTION_LOCK intercepts part of the damage
      if (W && (W._hasActiveDefSupportAura || f)) {
        const defAllies = f ? C.alliesOf(W, f, d.id) : (W.npcs || []);
        for (let i = 0; i < defAllies.length; i++) {
          const guardian = defAllies[i];
          if (!guardian || guardian.foe || !C.alive(guardian) || guardian.away || guardian.id === d.id || !guardian.defensiveArtState || !guardian.cult) continue;
          if (C.hp(guardian) <= Math.max(2, Math.round(C.hpMax(guardian) * 0.15))) continue;
          const gSt = guardian.defensiveArtState;
          if (gSt._lastAegisInterceptTick != null && W.t != null && W.t < gSt._lastAegisInterceptTick + 2) continue;
          const gDef = CULT.DEFENSIVE_ARTS.resolveNpcDefense(W, guardian);
          if (gDef && gDef.allyInterceptActive && gDef.qiSufficient !== false && Math.hypot((guardian.x || 0) - (d.x || 0), (guardian.y || 0) - (d.y || 0)) <= gDef.allyInterceptRadius) {
            const interceptAmt = Math.max(1, Math.round(dmg * gDef.allyInterceptPct));
            const guardianCost = Math.max(1, Math.round(interceptAmt * 0.5));
            if (C.hp(guardian) <= guardianCost) continue;
            dmg = Math.max(1, dmg - interceptAmt);
            C.setHp(guardian, C.hp(guardian) - guardianCost);
            if (guardian.h && guardian.h.state && gDef.qiPerHit > 0) {
              if (guardian.cult.path === 'SHADOW_SAMURAI') guardian.h.state.energy = Math.max(0, (guardian.h.state.energy || 0) - gDef.qiPerHit * 0.35);
              else guardian.h.state.qi = Math.max(0, (guardian.h.state.qi || 0) - gDef.qiPerHit);
            }
            gSt._lastAegisInterceptTick = (W && W.t) || 0;
            gSt.totalAllyIntercepts = (gSt.totalAllyIntercepts || 0) + 1;
            guardian.lastDefensiveArtProc = { t: W.t, kind: 'ALLY_AEGIS_INTERCEPT', textTh: '👑 ม่านสวรรค์รับเคราะห์แทนสหาย!', protectedId: d.id, intercepted: interceptAmt, targetX: d.x, targetY: d.y, originX: guardian.x, originY: guardian.y };
            break;
          }
        }
      }
      // B. Defender's Own Defensive Kungfu Mitigation, Redirection, Counter-Slash & Cicada Molt
      if (d.defensiveArtState && d.cult && !d._phoenixClauseReady) {
        const df = CULT.DEFENSIVE_ARTS.resolveNpcDefense(W, d);
        if (df && df.qiSufficient) {
          const dSt = d.defensiveArtState;
          const rawBefore = Math.round(dmg);
          dmg = Math.max(1, Math.round(dmg * (1 - df.effDmgRedPct)));
          const mitigated = Math.max(0, rawBefore - dmg);
          dSt.totalDamageMitigated = (dSt.totalDamageMitigated || 0) + mitigated;

          // Deduct defensive Qi/Stamina cost per direct hit
          if (!isDotTick && d.h && d.h.state && df.qiPerHit > 0) {
            if (d.cult.path === 'SHADOW_SAMURAI') d.h.state.energy = Math.max(0, (d.h.state.energy || 0) - df.qiPerHit * 0.35);
            else d.h.state.qi = Math.max(0, (d.h.state.qi || 0) - df.qiPerHit);
          }

          const maxDefRef = Math.max(10, Math.round(C.hpMax(d) * 0.20));
          // Taiji Soft Redirection (ยืมแรงสะท้อนกลับ + ฟื้นฟูปราณ) — direct hits only
          if (!isReflectOrRec && df.effRedirectPct > 0 && a && C.alive(a) && hitDist <= 3.5) {
            const redirDmg = Math.min(maxDefRef, Math.max(1, Math.round(dmg * df.effRedirectPct)));
            dSt.totalDamageRedirected = (dSt.totalDamageRedirected || 0) + redirDmg;
            if (d.h && d.h.state && df.spec.qiRestoreOnHit && d.cult.path !== 'SHADOW_SAMURAI') {
              d.h.state.qi = Math.min(CULT.qiMax(d), (d.h.state.qi || 0) + df.spec.qiRestoreOnHit);
            }
            d.lastDefensiveArtProc = { t: W.t, kind: 'TAIJI_REDIRECT', textTh: '☯️ ปราณอ่อนยืมแรงสะท้อนกลับ!', redirected: redirDmg, targetX: a ? a.x : d.x, targetY: a ? a.y : d.y, originX: d.x, originY: d.y };
            C.applyDamage(W, f, d, a, redirDmg, 'สะท้อนวิชาคุ้มกาย');
          } else if (!isReflectOrRec && df.effCounterPct > 0 && a && C.alive(a) && hitDist <= 2.6) {
            // Sword Curtain Ward / Elemental Thorn Armor / Iron Vajra Counter (melee range only)
            const cntDmg = Math.min(maxDefRef, Math.max(1, Math.round(dmg * df.effCounterPct)));
            dSt.totalDamageRedirected = (dSt.totalDamageRedirected || 0) + cntDmg;
            d.lastDefensiveArtProc = { t: W.t, kind: df.archetypeId + '_COUNTER', textTh: df.spec.icon + ' ' + df.spec.shortTh + 'สวนกลับ!', counterDmg: cntDmg, targetX: a ? a.x : d.x, targetY: a ? a.y : d.y, originX: d.x, originY: d.y };
            C.applyDamage(W, f, d, a, cntDmg, 'สะท้อนวิชาคุ้มกาย');
          }

          // Mirage Cicada Shell (จักจั่นลอกคราบเร้นเงา เมื่อเลือดจะลดต่ำกว่า 25%)
          const fightIdNow = (f && f.id) || 1;
          if (df.archetypeId === 'MIRAGE_CICADA_SHELL' && (!f || f.serious || f.kind === 'raid' || f.kind === 'wild') && !d._phoenixClauseReady && !(STs().has && STs().has(d, 'phoenixCovenant', W.t)) && dSt.cicadaMoltUsedFightId !== fightIdNow && (d._cheatDeathSavesCount || 0) < 2 && (C.hp(d) - dmg) <= C.hpMax(d) * 0.25) {
            dSt.cicadaMoltUsedFightId = fightIdNow;
            d._cheatDeathSavesCount = (d._cheatDeathSavesCount || 0) + 1;
            dmg = 0;
            const hMultD = C.healMultiplier ? C.healMultiplier(d, W.t) : 1.0;
            const healMolt = Math.max(1, Math.round(C.hpMax(d) * (df.spec.cicadaMoltHealPct || 0.22) * hMultD));
            C.setHp(d, Math.min(C.hpMax(d), C.hp(d) + healMolt));
            d.lastDefensiveArtProc = { t: W.t, kind: 'CICADA_MOLT_SAVE', textTh: '🦋 จักจั่นทองลอกคราบเร้นเงา!', healedHp: healMolt };
          }
        }
      }
    }
    // Patch v5.7.0: Support & Auxiliary Arts Battlefield Aura (CULT.SUPPORT_ARTS)
    if (dmg > 0 && !isDotTick && note !== 'สะท้อนคัมภีร์ปราณ' && note !== 'สะท้อนวิชาคุ้มกาย' && CULT && CULT.SUPPORT_ARTS && W && (W._hasActiveDefSupportAura || (a && a.supportState) || (d && d.supportState))) {
      const ST = STs();
      // 1. Check if attacker `a` is buffed by own or nearby ally's Support Art (Qimen Banner / Zither Melody)
      if (a && !a.foe) {
        const aSupList = f ? C.alliesOf(W, f, a.id) : (W.npcs || []);
        for (let i = 0; i < aSupList.length; i++) {
          const supNpc = aSupList[i];
          if (!supNpc || supNpc.foe || supNpc.dead || supNpc.away || !supNpc.supportState || !supNpc.cult) continue;
          if (ST && (ST.has(supNpc, 'stun') || ST.has(supNpc, 'paralyze') || ST.has(supNpc, 'silence'))) continue;
          const sup = CULT.SUPPORT_ARTS.resolveNpcSupport(W, supNpc);
          if (sup && Math.hypot((supNpc.x || 0) - (a.x || 0), (supNpc.y || 0) - (a.y || 0)) <= sup.auraRadius) {
            dmg = Math.round(dmg * (1 + sup.effAtkBonusPct));
            supNpc.supportState.totalCommandBuffs = (supNpc.supportState.totalCommandBuffs || 0) + 1;
            supNpc.lastSupportArtProc = { t: W.t, kind: sup.archetypeId + '_BUFF', textTh: sup.spec.icon + ' ' + sup.spec.shortTh + 'หนุนศึก!' };
            break;
          }
        }
      }
      // 2. Check if defender `d` is protected/healed by own or nearby ally's Support Art (Acupoint Therapy / Bodhi Sanctuary / Alchemical Mist)
      if (d && !d.foe) {
        const dSupList = f ? C.alliesOf(W, f, d.id) : (W.npcs || []);
        for (let i = 0; i < dSupList.length; i++) {
          const supNpc = dSupList[i];
          if (!supNpc || supNpc.foe || supNpc.dead || supNpc.away || !supNpc.supportState || !supNpc.cult) continue;
          if (ST && (ST.has(supNpc, 'stun') || ST.has(supNpc, 'paralyze') || ST.has(supNpc, 'silence'))) continue;
          const sup = CULT.SUPPORT_ARTS.resolveNpcSupport(W, supNpc);
          if (sup && Math.hypot((supNpc.x || 0) - (d.x || 0), (supNpc.y || 0) - (d.y || 0)) <= sup.auraRadius) {
            dmg = Math.max(1, Math.round(dmg * (1 - sup.effDefBonusPct)));
            const nowT = (W && W.t) || 0;
            supNpc._supHealIcd = supNpc._supHealIcd || {};
            const postHitHp = C.hp(d) - dmg;
            const needHeal = !isDotTick && postHitHp < C.hpMax(d) * 0.92;
            const canHealNow = needHeal && (!supNpc._supHealIcd[d.id] || nowT >= supNpc._supHealIcd[d.id]) && (!supNpc.h || !supNpc.h.state || (supNpc.h.state.qi || 0) >= 2 || supNpc.cult.path === 'SHADOW_SAMURAI');
            if (canHealNow) {
              supNpc._supHealIcd[d.id] = nowT + 3;
              if (supNpc.h && supNpc.h.state && supNpc.cult.path !== 'SHADOW_SAMURAI') {
                supNpc.h.state.qi = Math.max(0, (supNpc.h.state.qi || 0) - 2);
              }
              const hMultD = C.healMultiplier ? C.healMultiplier(d, nowT) : 1.0;
              const healAmt = Math.max(0, Math.round(C.hpMax(d) * sup.effHealPct * hMultD));
              if (healAmt > 0) {
                dmg = Math.max(0, dmg - Math.min(dmg - 1, healAmt));
                C.setHp(d, Math.min(C.hpMax(d), C.hp(d) + Math.max(0, healAmt - dmg)));
              }
              supNpc.supportState.totalAlliesHealed = (supNpc.supportState.totalAlliesHealed || 0) + healAmt;
              supNpc.lastSupportArtProc = { t: nowT, kind: sup.archetypeId + '_HEAL', textTh: sup.spec.icon + ' ' + sup.spec.shortTh + 'สมานชีพ!', healedHp: healAmt };
            }
            break;
          }
        }
      }
    }
    // Patch v5.8.0 [Pillar 1, 2 & 4]: Forbidden Arts Blood-Sacrifice Surge, Desperation Nova & Passive Constellation Bonuses
    if (dmg > 0 && !isDotTick && note !== 'สะท้อนคัมภีร์ปราณ' && note !== 'สะท้อนวิชาคุ้มกาย' && note !== 'ระเบิดมหาวิชาต้องห้าม' && CULT) {
      // 1. Attacker Passive Constellation Bonus
      if (a && !a.foe && a.passiveResonanceState && CULT.PASSIVE_RESONANCE) {
        const pr = CULT.PASSIVE_RESONANCE.resolveNpcConstellation(W, a);
        if (pr && pr.atkBonusPct > 0) dmg = Math.round(dmg * (1 + pr.atkBonusPct));
      }
      // 2. Defender Passive Constellation Mitigation
      if (d && !d.foe && d.passiveResonanceState && CULT.PASSIVE_RESONANCE) {
        const prD = CULT.PASSIVE_RESONANCE.resolveNpcConstellation(W, d);
        if (prD && prD.dmgRedPct > 0) dmg = Math.max(1, Math.round(dmg * (1 - prD.dmgRedPct)));
      }
      // 3. Attacker Unsealed Forbidden Art Surge & Blood Sacrifice (only in serious/real combat & once per action tick)
      const isSeriousTabooFight = !f || f.serious || f.kind === 'raid' || f.kind === 'leadership' || f.kind === 'wild';
      if (!isReflectOrRec && isSeriousTabooFight && a && !a.foe && a.forbiddenArtState && a.cult && CULT.FORBIDDEN_ARTS) {
        const fb = CULT.FORBIDDEN_ARTS.resolveNpcForbidden(W, a);
        if (fb && fb.isUnsealed) {
          if (a.voluntaryVows && a.voluntaryVows.VOW_ASCETIC_PRECEPT && a.voluntaryVows.VOW_ASCETIC_PRECEPT.active && CULT.VOLUNTARY_VOWS && CULT.VOLUNTARY_VOWS.violateVow) {
            CULT.VOLUNTARY_VOWS.violateVow(W, a, 'VOW_ASCETIC_PRECEPT', 'โคจรปราณวิชาต้องห้ามในการต่อสู้');
          }
          const fSt = a.forbiddenArtState;
          dmg = Math.round(dmg * (1 + fb.effAtkBonusPct));
          const nowTabooT = (W && W.t) || 0;
          if (a._lastTabooCostTick !== nowTabooT) {
            a._lastTabooCostTick = nowTabooT;
            const hpCost = Math.max(1, Math.round(C.hpMax(a) * fb.effHpCostPct));
            if (C.hp(a) > hpCost + 5) {
              C.setHp(a, C.hp(a) - hpCost);
              fSt.totalBloodSacrificed = (fSt.totalBloodSacrificed || 0) + hpCost;
            }
            fSt.totalTabooStrikes = (fSt.totalTabooStrikes || 0) + 1;
            fSt.tabooStrain = Math.min(100, +((fSt.tabooStrain || 0) + (fb.sealSpec.strainRate || 0.2)).toFixed(2));
            if (fb.archetypeId === 'LIFESPAN_HEAVEN_DEFIANCE' && a._lifespanBurnFightId !== fightIdCur) {
              a._lifespanBurnFightId = fightIdCur;
              a.ext = a.ext || {};
              a.ext.burnedLifespanYears = (a.ext.burnedLifespanYears || 0) + 1;
              if (CULT.refreshLifespan) CULT.refreshLifespan(a);
            }
            if (CULT.FORBIDDEN_ARTS.checkTabooStrainBacklash) {
              CULT.FORBIDDEN_ARTS.checkTabooStrainBacklash(W, a);
            }
          }
          if (fb.archetypeId === 'SOUL_DEVOURING_ABYSS') {
            const hMultA = C.healMultiplier ? C.healMultiplier(a, W.t) : 1.0;
            const devourHp = Math.max(0, Math.round(dmg * (fb.spec.lifestealPct || 0.24) * hMultA));
            const devourQi = Math.max(1, Math.round(dmg * (fb.spec.qistealPct || 0.28)));
            if (devourHp > 0) C.setHp(a, Math.min(C.hpMax(a), C.hp(a) + devourHp));
            if (a.h && a.h.state && a.cult.path !== 'SHADOW_SAMURAI') a.h.state.qi = Math.min(CULT.qiMax(a), (a.h.state.qi || 0) + devourQi);
            fSt.totalSoulsDevoured = (fSt.totalSoulsDevoured || 0) + 1;
          }
          a.lastForbiddenArtProc = { t: W.t, kind: fb.archetypeId + '_STRIKE', textTh: fb.spec.icon + ' สำแดง' + fb.spec.shortTh + '!', targetX: d ? d.x : a.x, targetY: d ? d.y : a.y, originX: a.x, originY: a.y };
        }
      }
      // Patch v2.2.0: Substitution Log Swap, Samurai Parry Counter & Bone Armor (Shadow Clone runs earlier in applyDamage)
      if (d && dmg > 0 && note !== 'สะท้อนคมดาบอิไอ') {
        const ST = STs();
        // 2) BONE_ARMOR (เกราะกระดูกวิญญาณ ดูดซับดาเมจกายภาพ 25% Max HP)
        if ((ST.hasBuff && ST.hasBuff(d, 'boneArmor', W.t)) || (ST.has && ST.has(d, 'boneArmor'))) {
          if (d._boneArmorHp == null) d._boneArmorHp = Math.max(15, Math.round(C.hpMax(d) * 0.25));
          if (d._boneArmorHp > 0) {
            const absorbed = Math.min(dmg, d._boneArmorHp);
            d._boneArmorHp -= absorbed;
            dmg = Math.max(1, dmg - absorbed);
            if (d._boneArmorHp <= 0) {
              if (ST.clearBuff) ST.clearBuff(d, 'boneArmor');
              if (ST.clearStatus) ST.clearStatus(d, x => x.k === 'boneArmor');
            }
          }
        }
        // 3) PARRY_COUNTER (ปัดป้องสะท้อนคม ซามูไรไร้เงาสวนกลับระยะประชิด หรือปัดอาวุธระยะไกล)
        if (!isDotTick && ((ST.hasBuff && ST.hasBuff(d, 'parryCounter', W.t)) || (ST.has && ST.has(d, 'parryCounter'))) && a && C.alive(a)) {
          const pDist = (Number.isFinite(a.x) && Number.isFinite(d.x)) ? C.unitDist(a, d) : 1.0;
          if (ST.clearBuff) ST.clearBuff(d, 'parryCounter');
          if (ST.clearStatus) ST.clearStatus(d, x => x.k === 'parryCounter');
          if (pDist <= 2.5) {
            dmg = Math.max(1, Math.round(dmg * 0.50));
            const sd = ST.get(d);
            const counterDmg = Math.min(Math.round(C.hpMax(d) * 0.25), Math.max(12, Math.round((sd.atk || 50) * 0.48)));
            d.lastParryCounter = { t: W.t, counterDmg, targetX: a ? a.x : d.x, targetY: a ? a.y : d.y, originX: d.x, originY: d.y };
            d.fx = { t: W.t, text: '⚔️ อิไอปัดป้องสะท้อนคม!' };
            C.applyDamage(W, f, d, a, counterDmg, 'สะท้อนคมดาบอิไอ');
          } else {
            dmg = Math.max(1, Math.round(dmg * 0.70));
            d.lastParryCounter = { t: W.t, rangedDeflect: true, counterDmg: 0, targetX: a ? a.x : d.x, targetY: a ? a.y : d.y, originX: d.x, originY: d.y };
            d.fx = { t: W.t, text: '⚔️ ปัดป้องอาวุธระยะไกล!' };
          }
        }
        // 4) SUBSTITUTION (สลับร่างท่อนไม้ เมื่อได้รับความเสียหายถึงตาย พร้อมถอยฉากและล้างสถานะประชิด)
        if ((C.hp(d) - dmg) <= 0) {
          const fightIdSub = (f && f.id) || 1;
          const hasSubBuff = (ST.hasBuff && ST.hasBuff(d, 'substitutionReady', W.t)) || (ST.has && ST.has(d, 'substitutionReady')) || (d.cult && d.cult.sub === 'SUBSTITUTION_ESCAPE');
          if (hasSubBuff && !d._phoenixClauseReady && d._substitutionUsedFightId !== fightIdSub && (d._cheatDeathSavesCount || 0) < 2) {
            d._substitutionUsedFightId = fightIdSub;
            d._cheatDeathSavesCount = (d._cheatDeathSavesCount || 0) + 1;
            dmg = 0;
            const subHeal = Math.max(10, Math.round(C.hpMax(d) * 0.25));
            C.setHp(d, Math.min(C.hpMax(d), Math.max(1, C.hp(d)) + subHeal));
            if (ST.clearBuff) ST.clearBuff(d, 'substitutionReady');
            if (ST.clearStatus) ST.clearStatus(d, x => x.k === 'substitutionReady');
            if (a && Number.isFinite(d.x) && Number.isFinite(d.y) && Number.isFinite(a.x) && Number.isFinite(a.y)) {
              const ux0 = d.x - a.x, uy0 = d.y - a.y;
              const ud0 = Math.hypot(ux0, uy0);
              const ux = ud0 > 0.05 ? ux0 / ud0 : 1;
              const uy = ud0 > 0.05 ? uy0 / ud0 : 0;
              const pos = C.projectSafePosition ? C.projectSafePosition(W, d.x, d.y, d.x + ux * 2.2, d.y + uy * 2.2) : { x: d.x + ux * 2.2, y: d.y + uy * 2.2 };
              d.x = pos.x;
              d.y = pos.y;
            }
            d._closedOnBy = null; d._gapClosedOn = null;
            if (d.tac) { d.tac.closedOnBy = null; d.tac.gapClosedOn = null; }
            if (a && a._gapClosedOn === d.id) {
              a._gapClosedOn = null;
              if (a.tac && a.tac.gapClosedOn === d.id) a.tac.gapClosedOn = null;
            }
            d.lastSubstitutionSave = { t: W.t, healedHp: subHeal, escapedTo: { x: d.x, y: d.y } };
            d.fx = { t: W.t, text: '🪵 สลับร่างท่อนไม้หนีตาย!' };
            return 0;
          }
        }
      }
      // 4. Defender Cataclysmic Taboo Desperation Nova (when BLOOD_TABOO_UNLEASHED and HP drops below 30% in serious combat)
      if (!isReflectOrRec && isSeriousTabooFight && d && !d.foe && d.forbiddenArtState && d.cult && CULT.FORBIDDEN_ARTS) {
        const dfb = CULT.FORBIDDEN_ARTS.resolveNpcForbidden(W, d);
        const fStD = d.forbiddenArtState;
        const fightIdNow = (f && f.id) || 1;
        if (dfb && dfb.isFullTaboo && fStD.desperationNovaUsedFightId !== fightIdNow && (d._cheatDeathSavesCount || 0) < 2 && (C.hp(d) - dmg) <= C.hpMax(d) * 0.30) {
          fStD.desperationNovaUsedFightId = fightIdNow;
          d._cheatDeathSavesCount = (d._cheatDeathSavesCount || 0) + 1;
          fStD.totalDesperationNovas = (fStD.totalDesperationNovas || 0) + 1;
          dmg = Math.max(1, Math.round(dmg * 0.35)); // Absorbs 65% of the lethal blow in a blood-void explosion!
          const hMultD = C.healMultiplier ? C.healMultiplier(d, W.t) : 1.0;
          const novaHeal = Math.max(0, Math.round(C.hpMax(d) * 0.25 * hMultD));
          if (novaHeal > 0) C.setHp(d, Math.min(C.hpMax(d), C.hp(d) + novaHeal));
          const novaDmg = Math.max(15, Math.round(C.hpMax(d) * (dfb.spec.desperationNovaMult || 0.40)));
          d.lastForbiddenArtProc = { t: W.t, kind: 'TABOO_DESPERATION_NOVA', textTh: '🌑 ระเบิดมหาวิชาต้องห้ามฝืนชะตาสวรรค์!', novaDmg, healedHp: novaHeal };
          if (a && C.alive(a)) {
            C.applyDamage(W, f, d, a, novaDmg, 'ระเบิดมหาวิชาต้องห้าม');
          }
        }
      }
    }
    if (f && f.kind === 'raid' && (C.sideOf(f, d.id) === 'A' || (!d.foe && !C.sideOf(f, d.id))) && W && W.sect && W.sect.elementalBarrier && W.sect.elementalBarrier.active && W.sect.elementalBarrier.barrierHp > 0 && dmg > 0) {
      const bar = W.sect.elementalBarrier;
      const absDmg = Math.min(bar.barrierHp, Math.max(1, Math.round(dmg * (bar.absorbRatio || 0.35))));
      bar.barrierHp = Math.max(0, bar.barrierHp - absDmg);
      bar.totalAbsorbed = (bar.totalAbsorbed || 0) + absDmg;
      dmg = Math.max(1, dmg - absDmg);
      d.lastBarrierAbsorb = { t: W.t, absorbed: absDmg, remainingBarrierHp: bar.barrierHp };
      if (bar.barrierHp <= 0) bar.active = false;
    }
    if (!d.foe && dmg > 0 && g.CULT && g.CULT.gainPathGauge) {
      const pSpec = g.CULT.PATH_GAUGES && d.cult ? g.CULT.PATH_GAUGES[d.cult.path] : null;
      g.CULT.gainPathGauge(d, (pSpec && pSpec.gainOnHurt) || 15);
    }
    const nonlethal = !f.serious, hm = C.hpMax(d);
    if (dmg > 0 && !d.foe && d.cult && d.cult.path === 'KARMA_SAMSARA' && note !== 'สะท้อนจิต' && note !== 'วิบากสะท้อน' && CULT.ensureKarmaState) {
      const ks = CULT.ensureKarmaState(d);
      const debtRate = (d.cult.sub === 'REVERSED_RETRIBUTION' || d.cult.sub === 'FATE_SEVERING_THREAD' || d.cult.sub === 'RED_THREAD_ARBITER') ? 0.65 : 0.48;
      const addDebt = Math.max(1, Math.round(dmg * debtRate));
      ks.debtPool = clamp((ks.debtPool || 0) + addDebt, 0, ks.maxDebt || Math.max(50, Math.round(hm * 0.45)));
      ks.karmicDebt = ks.debtPool;
      ks.lastHarmSourceId = a ? a.id : ks.lastHarmSourceId;
      ks.lastHarmAt = W.t;
    }
    if (!d.foe && d.cult && d.cult.path === 'CHRONO_EPOCH' && g.CULT && g.CULT.GRAND_DAO_MECHANICS && g.CULT.GRAND_DAO_MECHANICS.recordTemporalHpSnapshot) {
      g.CULT.GRAND_DAO_MECHANICS.recordTemporalHpSnapshot(W, d, C.hp(d));
    }
    if (landDefense && a !== d && dmg > 0) {
      dmg = Math.min(dmg, valley.landHitLimit(d, landDefense));
    }
    if (landOffense && !d.foe && dmg > 0) {
      dmg = Math.min(dmg, hm * (.11 + Math.min(a.tier || 1, 7) * .018));
    }
    if (landDefense && a && !a.foe && dmg > 0) {
      f.ctx.landContributions = f.ctx.landContributions || {};
      f.ctx.landContributions[a.id] = (f.ctx.landContributions[a.id] || 0) + Math.min(C.hp(d), dmg);
    }
    if (dmg > 0 && f && a && opts?.sovereignIncoming && C.tryTranscendentCutIn) {
      const clash = C.tryTranscendentCutIn(W, f, d, a, opts.sovereignIncoming);
      if (clash.triggered) dmg *= clash.mitigationMult;
    }
    if (dmg > 0 && f && f.serious && C.processTranscendentArmorHit &&
        d.equip?.ARMOR?.id === 'ARM_TRANSCENDENT_LOOM_OF_SCARS') {
      const guard = C.processTranscendentArmorHit(W, f, d, a, dmg);
      if (guard.cocoonTriggered) return false;
      dmg = guard.dmg;
    }
    // Deep Round B: Secret Sub-Path Incoming Damage Mitigation (SHADOW_RADIANCE_SUBPATH / PENDING_REGISTRY_PATH)
    if (dmg > 0 && !d.foe && d.secretSubPathId && g.CULT && g.CULT.secretSubPathMods) {
      const spm = g.CULT.secretSubPathMods(d);
      if (spm.dmgMitigation > 0) {
        dmg = Math.max(1, Math.round(dmg * (1 - spm.dmgMitigation)));
      }
    }
    let hp = C.hp(d) - dmg;
    if (hp <= 0 && d.isGateBeast && (d.fourSymbol === 'VERMILION_PHOENIX' || d.fourSymbol === 'BLACK_TORTOISE' || d.bloodlineTrait === 'SOVEREIGN_AWAKENED' || d.bloodlineTrait === 'VERMILION_PHOENIX' || d.bloodlineTrait === 'BLACK_TORTOISE') && !d.sovereignGuardUsed) {
      d.sovereignGuardUsed = true;
      const isPhoenix = d.fourSymbol === 'VERMILION_PHOENIX' || d.bloodlineTrait === 'VERMILION_PHOENIX';
      hp = Math.max(1, Math.round(hm * (isPhoenix ? 0.42 : 0.28)));
      d.fx = { t: W.t, text: isPhoenix ? '🔥 เพลิงนิพพานหงส์อมตะ!' : '👑 สายเลือดราชันย์คุ้มชีพ' };
    }
    const fTac = f ? C.ensureFightTac(f, W.t) : null;
    if (f.kind !== 'spar' && !(f.kind === 'duel' && f.serious === false) && hp <= hm * 0.15 && !d.foe && (d._cheatDeathSavesCount || 0) < 2 && d.pets && d.pets.length && CULT.activePets) {
      f._phoenixRebirthUsed = f._phoenixRebirthUsed || (fTac ? fTac.phoenixRebirthUsed : {});
      const usedMap = fTac ? fTac.phoenixRebirthUsed : f._phoenixRebirthUsed;
      const phoenixPet = !usedMap[d.id] && !f._phoenixRebirthUsed[d.id] && CULT.activePets(d).find(pt => pt && (pt.fourSymbol === 'VERMILION_PHOENIX' || pt.bloodlineTrait === 'VERMILION_PHOENIX'));
      if (phoenixPet) {
        usedMap[d.id] = true; f._phoenixRebirthUsed[d.id] = true;
        d._cheatDeathSavesCount = (d._cheatDeathSavesCount || 0) + 1;
        hp = Math.max(Math.round(hm * 0.42), hp);
        STs().addStatus(d, 'shield', 12, { amt: Math.round(hm * 0.25) }, W.t);
        STs().clearStatus(d, x => ['burn', 'bleed', 'poison'].includes(x.k));
        d.fx = { t: W.t, text: '🔥 เพลิงนิพพานหงส์ชาดคุ้มชีพ!' };
        d.lastPhoenixRebirth = { t: W.t, petId: phoenixPet.uid || phoenixPet.id, fightId: f ? f.id : 0 };
        STs().dirty(d);
      }
    }
    if (f.kind !== 'spar' && !(f.kind === 'duel' && f.serious === false) && hp <= hm * 0.12 && !d.foe && (d._cheatDeathSavesCount || 0) < 2 && d.cult && d.cult.path === 'MECH_PUPPET' && CULT.ensureMechState) {
      f._mechDecoyUsed = f._mechDecoyUsed || (fTac ? fTac.mechDecoyUsed : {});
      const usedMap = fTac ? fTac.mechDecoyUsed : f._mechDecoyUsed;
      const ms = CULT.ensureMechState(d);
      if (!usedMap[d.id] && !f._mechDecoyUsed[d.id] && (d.cult.sub === 'SOUL_VESSEL_AVATAR' || ms.decoyAvailable || ms.vesselDecoyReady || (d.cult.techs && (d.cult.techs.includes('ART_MECH_PUPPET_005') || d.cult.techs.includes('ART_MECH_PUP_005')))) && ms.integrity >= 25) {
        usedMap[d.id] = true; f._mechDecoyUsed[d.id] = true;
        d._cheatDeathSavesCount = (d._cheatDeathSavesCount || 0) + 1;
        ms.decoyAvailable = false;
        ms.vesselDecoyReady = false;
        ms.integrity = Math.max(5, ms.integrity - 35);
        ms.constructReadiness = ms.integrity;
        hp = Math.max(Math.round(hm * 0.38), hp);
        STs().addStatus(d, 'evadeUp', 10);
        STs().addStatus(d, 'shield', 10, { amt: Math.round(hm * 0.22) });
        d.fx = { t: W.t, text: '🪆 หุ่นเชิดสลับร่าง!' };
        d.lastDecoySave = { t: W.t, fightId: f.id };
        STs().dirty(d);
      }
    }
    if (f.kind !== 'spar' && !(f.kind === 'duel' && f.serious === false) && hp <= hm * 0.12 && !d.foe && (d._cheatDeathSavesCount || 0) < 2 && d.cult && d.cult.path === 'KARMA_SAMSARA' && CULT.ensureKarmaState) {
      const ks = CULT.ensureKarmaState(d);
      if (ks && ks.echoReady) {
        ks.echoReady = false;
        d._cheatDeathSavesCount = (d._cheatDeathSavesCount || 0) + 1;
        hp = Math.max(Math.round(hm * 0.35), hp);
        STs().addStatus(d, 'shield', 10, { amt: Math.round(hm * 0.20) });
        d.fx = { t: W.t, text: '☸️ กายาอดีตชาติคุ้มชีพ!' };
        STs().dirty(d);
      }
    }
    if (f.kind !== 'spar' && !(f.kind === 'duel' && f.serious === false) && hp <= hm * 0.12 && !d.foe && (d._cheatDeathSavesCount || 0) < 2 && STs().hasBuff && STs().hasBuff(d, 'nirvanaGrace', W.t)) {
      STs().clearBuff(d, 'nirvanaGrace');
      d._cheatDeathSavesCount = (d._cheatDeathSavesCount || 0) + 1;
      hp = Math.max(Math.round(hm * 0.36), hp);
      STs().addStatus(d, 'shield', 10, { amt: Math.round(hm * 0.20) }, W.t);
      d.fx = { t: W.t, text: '🏮 โคมวิญญาณคุ้มชีพ!' };
      d.lastNirvanaSave = { t: W.t, fightId: f ? f.id : 0 };
      STs().dirty(d);
    }
    // Deep Round B: BREATH_RELAY_DAO Cheat-Death Relay (ผลัดลมสุดท้ายยืมปลายทาง)
    if (f.kind !== 'spar' && !(f.kind === 'duel' && f.serious === false) && hp <= hm * 0.14 && !d.foe && (d._cheatDeathSavesCount || 0) < 2 && d.secretSubPathId === 'BREATH_RELAY_DAO') {
      f._breathRelayUsed = f._breathRelayUsed || {};
      if (!f._breathRelayUsed[d.id]) {
        f._breathRelayUsed[d.id] = true;
        d._cheatDeathSavesCount = (d._cheatDeathSavesCount || 0) + 1;
        hp = Math.max(Math.round(hm * 0.38), hp);
        STs().addStatus(d, 'shield', 10, { amt: Math.round(hm * 0.22) }, W.t);
        STs().addStatus(d, 'evadeUp', 10, {}, W.t);
        STs().clearStatus(d, x => ['poison', 'bleed'].includes(x.k));
        d.fx = { t: W.t, text: '🌬️ ผลัดลมสุดท้ายยืมปลายทาง!' };
        d.lastBreathRelaySave = { t: W.t, fightId: f ? f.id : 0 };
        if (W.world && W.world.witnessesAndShards && W.world.witnessesAndShards.breathRelay) {
          W.world.witnessesAndShards.breathRelay.relayPassCount = (W.world.witnessesAndShards.breathRelay.relayPassCount || 0) + 1;
        }
        STs().dirty(d);
      }
    }
    // Deep Round B: SHADOW_RADIANCE_SUBPATH Non-Lethal Disarming Counter (เงาจำคมเดิม — ลมหายใจข้ามภพ)
    if (hp > 0 && hp <= hm * 0.35 && !d.foe && d.secretSubPathId === 'SHADOW_RADIANCE_SUBPATH' && a && C.alive(a) && note !== 'เงาจำคมเดิม') {
      f._shadowRadianceCounterUsed = f._shadowRadianceCounterUsed || {};
      if (!f._shadowRadianceCounterUsed[d.id]) {
        f._shadowRadianceCounterUsed[d.id] = true;
        const counterDmg = Math.max(8, Math.round(hm * 0.14));
        C.applyDamage(W, f, d, a, counterDmg, 'เงาจำคมเดิม');
        STs().addStatus(a, 'weak', 10, {}, W.t);
        d.fx = { t: W.t, text: '✨ เงาจำคมเดิม — ลมหายใจข้ามภพ!' };
        d.lastShadowRadianceCounter = { t: W.t, fightId: f ? f.id : 0, attackerId: a.id, counterDmg };
        STs().dirty(d);
      }
    }
    // Deep Round B: PENDING_REGISTRY_PATH Third-Side Seal Survival (ท่าประทับตราด้านที่สาม)
    if (f.kind !== 'spar' && !(f.kind === 'duel' && f.serious === false) && hp <= hm * 0.20 && !d.foe && (d._cheatDeathSavesCount || 0) < 2 && d.secretSubPathId === 'PENDING_REGISTRY_PATH') {
      f._pendingSealUsed = f._pendingSealUsed || {};
      if (!f._pendingSealUsed[d.id]) {
        f._pendingSealUsed[d.id] = true;
        d._cheatDeathSavesCount = (d._cheatDeathSavesCount || 0) + 1;
        hp = Math.max(Math.round(hm * 0.28), hp);
        STs().addStatus(d, 'shield', 10, { amt: Math.round(hm * 0.16) }, W.t);
        STs().clearStatus(d, x => ['curse', 'fear'].includes(x.k));
        d.fx = { t: W.t, text: '📜 ท่าประทับตราด้านที่สาม — ชื่อยังไม่ขาด!' };
        d.lastPendingSealSave = { t: W.t, fightId: f ? f.id : 0, tier: d.pendingCountdownTier == null ? 5 : d.pendingCountdownTier };
        STs().dirty(d);
      }
    }
    if (hp <= 0 && (d._cheatDeathSavesCount || 0) < 2 && (f.serious || d._phoenixClauseReady || STs().has(d, 'phoenixCovenant', W.t)) && (STs().has(d, 'phoenixCovenant', W.t) || (STs().hasBuff && STs().hasBuff(d, 'phoenixCovenant', W.t)) || d._phoenixClauseReady)) {
      f._phoenixClauseUsed = f._phoenixClauseUsed || (fTac ? fTac.phoenixClauseUsed : {});
      const usedMap = fTac ? fTac.phoenixClauseUsed : f._phoenixClauseUsed;
      if (!usedMap[d.id] && !f._phoenixClauseUsed[d.id]) {
        usedMap[d.id] = true; f._phoenixClauseUsed[d.id] = true;
        d._cheatDeathSavesCount = (d._cheatDeathSavesCount || 0) + 1;
        d._phoenixClauseReady = false;
        STs().clearBuff(d, 'phoenixCovenant');
        hp = Math.max(1, Math.round(hm * 0.48));
        C.setHp(d, hp);
        STs().addStatus(d, 'shield', 12, { amt: Math.round(hm * 0.22) }, W.t);
        STs().clearStatus(d, x => ['burn', 'bleed', 'poison', 'chill', 'curse'].includes(x.k));
        d.fx = { t: W.t, text: '🔥 เพลิงนิพพานหงส์คืนชีพ!' };
        d.lastPhoenixClause = { t: W.t, fightId: f ? f.id : 0, restoredHp: hp };
        if (a && C.alive(a) && note !== 'ระเบิดเพลิงนิพพาน') {
          const novaDmg = Math.max(10, Math.round(hm * 0.18));
          C.applyDamage(W, f, d, a, novaDmg, 'ระเบิดเพลิงนิพพาน');
          STs().addStatus(a, 'burn', 12, { per: 0.018, src: d.id }, W.t);
        }
        STs().dirty(d);
      }
    }
    if (d.act && d.act.ctx && d.act.ctx.channeling) {
      const ch = d.act.ctx.channeling;
      if (ch.isChargedSkill && Number.isFinite(ch.poiseShield)) {
        ch.poiseShield = Math.max(0, ch.poiseShield - Math.max(10, Math.round(dmg)));
        if (ch.poiseShield <= 0) {
          C.interruptChannel(W, f, d, 'เกราะปราณชาร์จวิชาถูกทำลาย', a);
        }
      } else if (dmg >= hm * 0.12) {
        C.interruptChannel(W, f, d, 'ถูกโจมตีหนัก', a);
      }
    }
    if (!d.foe) { d.lastHurtBy = a ? a.id : d.lastHurtBy; d.h.state.stress += 0.8; d.h.state.fear = clamp(d.h.state.fear + 1.5 * (1 - E(d, 'personality.courage') / 130), 0, 100); HC.trainBody(d, 'toughness', 0.15); if (W.rng.chance(0.02 * (dmg / hm * 10))) AI.injure(W, d, hp < hm * .3 ? 2 : 1, 'บาดแผลจากการต่อสู้'); }
    if (hp <= 0 && !d.isSummon && !nonlethal && g.NECRO && g.NECRO.tryDeathlessFrame(W, f, d)) hp = 1;
    if (hp <= 0 && !d.isSummon && !nonlethal && (d._cheatDeathSavesCount || 0) < 2) {
      const kwDef = C.keywordsOf ? C.keywordsOf(d) : null;
      const fId = (f && f.id) || 1;
      if (kwDef && kwDef.lastBreath && d._lastBreathUsedFightId !== fId) {
        d._lastBreathUsedFightId = fId;
        d._cheatDeathSavesCount = (d._cheatDeathSavesCount || 0) + 1;
        hp = 1;
        STs().addStatus(d, 'shield', 10, { amt: Math.max(15, Math.round(hm * 0.22)) }, W.t);
        if (!d.foe && d.h && d.h.state) {
          d.h.state.heartDemon = clamp((d.h.state.heartDemon || 0) + 10, 0, 100);
        }
        d.fx = { t: W.t, text: '🩸 ปราการเฮือกสุดท้ายฝืนชะตา!' };
        d.lastBreathTriggered = { t: W.t, fightId: fId, shieldAmt: Math.max(15, Math.round(hm * 0.22)) };
      }
    }
    if (hp <= 0) {
      if (d.isSummon) {
        C.setHp(d, 0); d.dead = true; d.gone = true;
        d.fx = { t: W.t, text: '💨 สลายร่าง' };
        return true;
      }
      const aMasteryMercy = !!(a && !a.foe && !d.wild && d.kind!=='beast' && C.ACTION_MASTERY_TRAITS.isActiveTrait(a,'TRAIT_NONLETHAL_SUBDUER'));
      const aPacifistOath = !!(a && !a.foe && ((a.daoOath && a.daoOath.upheld && (a.daoOath.id === 'VOW_NO_KILL' || a.daoOath.id === 'VEGETARIAN_PACIFIST')) || (a.voluntaryVows && a.voluntaryVows.VOW_NO_KILL && a.voluntaryVows.VOW_NO_KILL.active)) && ((a.h && a.h.state && a.h.state.heartDemon) || 0) < 70 && !d.wild && d.kind !== 'beast');
      if (nonlethal || (!d.foe && !f.serious) || aPacifistOath || aMasteryMercy || ((f.ctx && f.ctx.tameIntent) && (d.wild || d.kind === 'beast'))) {
        hp = Math.max(1, Math.round(hm * 0.04));
        d.yield = true;
        if ((f.ctx && f.ctx.tameIntent) && (d.wild || d.kind === 'beast')) {
          f.subdued = true;
          d.subdued = true;
        }
        if (aPacifistOath || aMasteryMercy) {
          if (d.foe) d.fled = true;
          a.fx = { t: W.t, text: '🙏 ยั้งมือไว้ชีวิต!' };
        }
      }
      else if (f && f.kind === 'wild' && !d.foe && (f.ctx?.valleyRaid || (!(a && a.legendary) && ((d.inj ? d.inj.length : 0) < 3)))) {
        hp = Math.max(1, Math.round(hm * 0.06));
        C.setHp(d, hp);
        d.fled = true; d.run = true; f.fled = true;
        d.fx = { t: W.t, text: 'ล่าถอย!' };
        AI.injure(W, d, 2, 'บาดเจ็บสาหัสจากการล่าอสูร');
        AI.mem(W, d, 'บาดเจ็บหนักต้องล่าถอยจากการล่าอสูร', 0.6);
        HC.experience(d, 'near_death', 0.5);
        return false;
      }
      else { C.setHp(d, 0); C.slay(W, f, (a && a !== d) ? a : null, d); return true; }
    }
    C.setHp(d, hp);
    const ratio = hp / hm;
    const hasNoRetreatVow = !!(d && !d.foe && d.voluntaryVows && d.voluntaryVows.VOW_NO_RETREAT && d.voluntaryVows.VOW_NO_RETREAT.active && ((d.h && d.h.state && d.h.state.fear) || 0) < 88);
    const landBoss = landDefense?.partySize > 1;
    const fleeAt = landDefense?.grade ? 0 : landBoss ? Math.min(fleeThreshold(d), .05) : fleeThreshold(d);
    if (ratio < (nonlethal ? yieldThreshold(d) : fleeAt) && !d.yield && !d.fled) {
      if (nonlethal) d.yield = true; else if (!hasNoRetreatVow && W.rng.chance(d.foe ? 0.7 : 0.5)) {
        d.fled = true; d.fx = { t: W.t, text: 'ถอย!' };
        if (!d.foe) {
          d.run = true; AI.mem(W, d, 'ถอยหนีจากการต่อสู้', 0.5); HC.experience(d, 'near_death', 0.4);
          if (d.voluntaryVows && d.voluntaryVows.VOW_NO_RETREAT && g.CULT && g.CULT.VOLUNTARY_VOWS && g.CULT.VOLUNTARY_VOWS.violateVow) {
            g.CULT.VOLUNTARY_VOWS.violateVow(W, d, 'VOW_NO_RETREAT', 'ถอยหนีจากการต่อสู้ขณะถือสัตย์ห้ามถอย');
          }
        }
      }
    }
    return false;
  };
  /* ---------- Patch v3.0.0: Active Defensive Interception (LoS Bodyblock & Bodyguard Cover Dash) ---------- */
  C.resolveDefensiveInterception = (W, f, a, d, o) => {
    if (!W || !f || !a || !d || !C.alive(a) || !C.alive(d)) return null;
    if (o && (o.noIntercept || o.forced || o.isPetAssist || o.noProc)) return null;
    // AoE skills hit multiple targets directly; single-target or line-of-fire skills can be intercepted
    if (o && o.isAoeMultiTarget && (!o.moveSpec || o.moveSpec.shape !== 'LINE')) return null;
    const tNow = (W && W.t != null) ? W.t : 0;
    const moveSpec = (o && o.moveSpec) || ((o && o.skill && SKs() && SKs().resolveMoveSpatialSpec) ? SKs().resolveMoveSpatialSpec(o.skill, a) : { requiresLoS: C.unitDist(a, d) >= 2.2 });

    // 0. Check Row / Bodyblock Grid (C03: FRONT_ROW blocks melee attacks targeting BACK_ROW)
    if (C.resolveRowBodyblock && f && f.rows) {
      const rowBlk = C.resolveRowBodyblock(W, f, a, d, o);
      if (rowBlk && rowBlk.interceptor && C.alive(rowBlk.interceptor)) {
        return rowBlk;
      }
    }
    // 1. Check Line-of-Sight Bodyblock (Tank standing in line of fire for ranged/line attack)
    if (moveSpec.requiresLoS && C.unitDist(a, d) >= 2.0) {
      const los = C.checkLineOfSight(W, f, a, d, moveSpec);
      const blkCand = los.blockerUnit;
      const losGrudge = blkCand && !blkCand.foe && !d.foe && ((Array.isArray(blkCand.destinyThreads) && blkCand.destinyThreads.some(th => th && th.type === 'BLACK_THREAD' && (th.aId === d.id || th.bId === d.id))) || (SECT && SECT.rel && ((SECT.rel(blkCand, d.id).a || 0) <= -30 || (SECT.rel(blkCand, d.id).v || 0) >= 45)));
      if (blkCand && C.alive(blkCand) && blkCand.id !== d.id && !losGrudge) {
        const blk = blkCand;
        const bTac = C.ensureUnitTac(blk);
        bTac.reactionReadyAt = tNow + 8;
        bTac.coveringAllyId = d.id;
        bTac.interceptCount = (bTac.interceptCount || 0) + 1;
        if (!blk.foe && C.ACTION_MASTERY_TRAITS) C.ACTION_MASTERY_TRAITS.recordAction(W, blk, 'coverCount', 1);
    if (!blk.foe && g.CULT && g.CULT.EXPERIENCE_TRAITS && g.CULT.EXPERIENCE_TRAITS.recordExperienceEvent) {
      g.CULT.EXPERIENCE_TRAITS.emit(W, blk, 'PROTECTED_SECLUSION_OR_ALLY');
    }
        const ft = C.ensureFightTac(f, tNow);
        ft.stats.losBlocks = (ft.stats.losBlocks || 0) + 1;
        ft.stats.intercepts = (ft.stats.intercepts || 0) + 1;
        const reasonTh = 'ในเสี้ยวพริบตาเป็นตาย ' + C.name(blk) + ' พุ่งทะยานเข้าขวางแนวยิง คุ้มกันรับคมศาสตราแทน ' + C.name(d) + ' อย่างไม่คิดชีวิต!';
        blk.fx = { t: tNow, text: '🛡️ ขวางแนวยิง!' };
        blk.lastInterceptEvent = { t: tNow, kind: 'LOS_COVER', protectedId: d.id, attackerId: a.id, reasonTh };
        C.recordTacticalHighlight(W, f, 'LOS_COVER', reasonTh, {
          actorId: a.id, targetId: d.id, protectorId: blk.id
        });
        if (hpFrac(d) < 0.25 && !blk.foe && !d.foe && g.SECT && g.SECT.DESTINY_KARMA && g.SECT.DESTINY_KARMA.bindThread) {
          g.SECT.DESTINY_KARMA.bindThread(W, blk, d, 'GOLD_THREAD', C.name(blk) + ' ยืนขวางแนวยิงช่วยชีวิต ' + C.name(d) + ' ยามวิกฤต');
        }
        let losDmgMult = 0.78;
        if (!blk.foe && W.sect && W.sect.vanguardPosture === 'IRON_SHIELD_WALL') {
          losDmgMult = 0.65;
        }
        return { interceptor: blk, kind: 'LOS_COVER', dmgMult: losDmgMult, reasonTh, interceptCap: 0.85, interceptChance: 0.85 };
      }
    }

    // 2. Check Active Bodyguard Dash (Protector dashes in to shield vulnerable/low-HP/bonded ally)
    const dHpFrac = hpFrac(d);
    const dRole = C.inferCombatRole ? C.inferCombatRole(d) : 'FIGHTER';
    const needsCover = dHpFrac <= 0.60 || dRole === 'HEALER' || dRole === 'CASTER' || (d.act && d.act.ctx && d.act.ctx.channeling);
    if (!needsCover) return null;

    const allies = C.alliesOf(W, f, d.id).filter(u => u && u.id !== d.id && C.alive(u) && C.canUnitIntercept(W, f, u));
    if (!allies.length) return null;

    let bestGuard = null, bestScore = 0;
    for (const al of allies) {
      const distToAlly = C.unitDist(al, d);
      if (distToAlly > 2.85) continue;
      if (hpFrac(al) < dHpFrac - 0.05) continue;
      const alRole = C.inferCombatRole ? C.inferCombatRole(al) : 'FIGHTER';
      const wp = (SKs() && SKs().weaponTacticalProfile) ? SKs().weaponTacticalProfile(al) : null;
      let sc = 0;
      if (alRole === 'TANK' || (wp && (wp.reachClass === 'HEAVY_BREAKER' || wp.reachClass === 'LONG_POLEARM' || wp.hasDefenseTech))) sc += 1.8;
      if (!al.foe && al.cult && al.cult.sub === 'TITAN_MOUNTAIN_BODY') sc += 1.4;
      if (al.isGateBeast && (al.fourSymbol === 'BLACK_TORTOISE' || al.bloodlineTrait === 'IRON_CARAPACE')) sc += 2.2;
      if (al.isSwornAlly) sc += 1.6;
      // Check personal bond (companion, mentor/disciple, destiny thread, high loyalty/affection)
      let bondLabel = 'สหายร่วมรบ';
      if (!al.foe && !d.foe) {
        if (W.sect && W.sect.vanguardInterceptBonus) {
          sc += (W.sect.vanguardInterceptBonus || 0) * 5.0;
        }
        if (al.companionId === d.id) { sc += 2.5; bondLabel = 'คู่บำเพ็ญ'; }
        else if (al.mentorId === d.id || al.mentor === d.id) { sc += 2.2; bondLabel = 'อาจารย์'; }
        else if (d.mentorId === al.id || d.mentor === al.id) { sc += 2.2; bondLabel = 'ศิษย์สายตรง'; }
        else if (Array.isArray(al.destinyThreads) && al.destinyThreads.some(th => th && (th.type === 'RED_THREAD' || th.type === 'GOLD_THREAD') && (th.aId === d.id || th.bId === d.id))) {
          sc += 2.0; bondLabel = 'ผู้มีด้ายชะตาผูกพัน';
        }
        const rel = SECT && SECT.rel ? SECT.rel(al, d.id) : null;
        const hasBlackGrudge = Array.isArray(al.destinyThreads) && al.destinyThreads.some(th => th && th.type === 'BLACK_THREAD' && (th.aId === d.id || th.bId === d.id));
        if ((rel && (rel.a || 0) <= -35) || hasBlackGrudge) continue;
        if (rel && ((rel.a || 0) >= 30 || (rel.t || 0) >= 30)) sc += 1.0;
        sc += (E(al, 'personality.loyalty') - 45) / 80 + (E(al, 'personality.courage') - 45) / 90;
      }
      // Awakened Soul Weapon Avatar autonomous guard (Stage >= 3)
      if (!d.foe && d.weaponSoul && d.weaponSoul.stage >= 3) {
        sc += 0.5;
      }
      sc -= distToAlly * 0.35;
      const hasCompGuard = !al.foe && g.CULT && g.CULT.EXPERIENCE_TRAITS && g.CULT.EXPERIENCE_TRAITS.hasTrait && g.CULT.EXPERIENCE_TRAITS.hasTrait(al, 'EXP_TRAIT_COMPANION_GUARDIAN');
      const bbBonus = hasCompGuard ? ((g.CULT.EXPERIENCE_TRAITS.CATALOG && g.CULT.EXPERIENCE_TRAITS.CATALOG.EXP_TRAIT_COMPANION_GUARDIAN && g.CULT.EXPERIENCE_TRAITS.CATALOG.EXP_TRAIT_COMPANION_GUARDIAN.bodyblockBonusChance) || 0.15) : 0;
      if (hasCompGuard) sc += 0.65;
      const cappedChance = Math.min(0.85, clamp(sc / 4.2 + bbBonus, 0.15, 0.85));
      sc = Math.min(sc, 3.85);
      if (sc > bestScore && sc >= 1.35) {
        bestScore = sc;
        bestGuard = { unit: al, bondLabel, dist: distToAlly, interceptChance: cappedChance, sc };
      }
    }

    if (bestGuard) {
      const gUnit = bestGuard.unit;
      const gTac = C.ensureUnitTac(gUnit);
      gTac.reactionCharges = Math.max(0, (gTac.reactionCharges || 1) - 1);
      gTac.reactionReadyAt = tNow + 10;
      gTac.coveringAllyId = d.id;
      gTac.interceptCount = (gTac.interceptCount || 0) + 1;
      if (!gUnit.foe && C.ACTION_MASTERY_TRAITS) C.ACTION_MASTERY_TRAITS.recordAction(W, gUnit, 'coverCount', 1);
      if (!gUnit.foe && g.CULT && g.CULT.EXPERIENCE_TRAITS && g.CULT.EXPERIENCE_TRAITS.recordExperienceEvent) {
        g.CULT.EXPERIENCE_TRAITS.emit(W, gUnit, 'PROTECTED_SECLUSION_OR_ALLY');
      }
      if (!gUnit.foe && gUnit.h && gUnit.h.state) {
        gUnit.h.state.energy = Math.max(0, (gUnit.h.state.energy || 20) - 2.5);
      }
      // Move protector next to protected ally
      if (Number.isFinite(d.x) && Number.isFinite(a.x)) {
        const dx = a.x - d.x, dy = a.y - d.y, distAD = Math.max(0.1, Math.hypot(dx, dy));
        const proj = C.projectSafePosition(W, d.x, d.y, d.x + (dx / distAD) * 0.65, d.y + (dy / distAD) * 0.65);
        gUnit.x = proj.x;
        gUnit.y = proj.y;
      }
      // PROP-12: Bind GOLD_THREAD when rescuing a critically wounded ally (HP < 25%)
      if (dHpFrac < 0.25 && !gUnit.foe && !d.foe && g.SECT && g.SECT.DESTINY_KARMA && g.SECT.DESTINY_KARMA.bindThread) {
        g.SECT.DESTINY_KARMA.bindThread(W, gUnit, d, 'GOLD_THREAD', C.name(gUnit) + ' พุ่งเข้ารับคมศาสตราช่วยชีวิต ' + C.name(d) + ' ยามปางตาย');
      }
      const ft = C.ensureFightTac(f, tNow);
      ft.stats.intercepts = (ft.stats.intercepts || 0) + 1;
      const reasonTh = 'ในเสี้ยวพริบตาเป็นตาย ' + C.name(gUnit) + ' พุ่งทะยานเข้าขวางคมศาสตราคุ้มกัน' + bestGuard.bondLabel + ' ' + C.name(d) + ' อย่างไม่คิดชีวิต!';
      gUnit.fx = { t: tNow, text: '🛡️ คุ้มกัน ' + C.name(d) + '!' };
      gUnit.lastInterceptEvent = { t: tNow, kind: 'BODYGUARD_INTERCEPT', protectedId: d.id, attackerId: a.id, bondLabel: bestGuard.bondLabel, reasonTh, interceptChance: bestGuard.interceptChance };
      C.recordTacticalHighlight(W, f, 'BODYGUARD_INTERCEPT', reasonTh, {
        actorId: a.id, targetId: d.id, protectorId: gUnit.id, bondLabel: bestGuard.bondLabel
      });
      let dmgMult = 0.82;
      if (!gUnit.foe && W.sect && W.sect.vanguardPosture === 'IRON_SHIELD_WALL') {
        dmgMult = 0.70;
      }
      if (!gUnit.foe && g.CULT && g.CULT.EXPERIENCE_TRAITS && g.CULT.EXPERIENCE_TRAITS.hasTrait && g.CULT.EXPERIENCE_TRAITS.hasBurden(gUnit, 'EXP_TRAIT_COMPANION_GUARDIAN')) {
        dmgMult = +(dmgMult * 1.10).toFixed(3);
      }
      return { interceptor: gUnit, kind: 'BODYGUARD_INTERCEPT', dmgMult, reasonTh, interceptChance: bestGuard.interceptChance, interceptCap: 0.85 };
    }
    return null;
  };

  /* หนึ่งการโจมตี: o = {M, type:'p'|'m', pen, dotHalf, forced, noCounter, noProc, crit+} */
  C.tryTransferStatusOnParry = (W, defender, attacker) => {
    if (!defender || !attacker || defender.dead || !C.alive(attacker) || !Array.isArray(defender.sx)) return false;
    const kwDef = C.keywordsOf ? C.keywordsOf(defender) : EMPTY_KW_PROFILE;
    if (!kwDef.statusTransfer || (defender._statusTransferCd && W.t < defender._statusTransferCd)) return false;
    const ST = STs();
    const debuffIdx = defender.sx.findIndex(x => x && x.until > W.t && ['burn', 'bleed', 'poison', 'slow', 'weaken', 'blind', 'chill', 'curse', 'armorbreak', 'mdefbreak', 'exposed'].includes(x.k));
    if (debuffIdx < 0) return false;
    const moved = defender.sx.splice(debuffIdx, 1)[0];
    ST.dirty(defender);
    ST.addStatus(attacker, moved.k, Math.max(4, moved.until - W.t), { per: moved.per, src: defender.id }, W.t);
    defender._statusTransferCd = W.t + 10;
    defender.lastStatusTransfer = { t: W.t, status: moved.k, targetId: attacker.id, onParry: true };
    return true;
  };
  C.hit = C.strike = (W, f, a, d, o) => {
    o = Object.assign({}, o || {});
    o.lifeBeforeHp=C.hp(d); o.lifeShield=(shieldOf(d)||{}).amt||0;
    o.lifeBroken=d.anatomyParts?Object.values(d.anatomyParts).filter(x=>x&&x.broken).length:0;
    let originalTarget = d;
    const moveSpecCheck = o.moveSpec || ((o.skill && SKs() && SKs().resolveMoveSpatialSpec) ? SKs().resolveMoveSpatialSpec(o.skill, a) : null);
    if (f && !o.forced && moveSpecCheck && moveSpecCheck.requiresLoS && !moveSpecCheck.ignoresObstacles && a && d && Number.isFinite(a.x) && Number.isFinite(d.x)) {
      const losCheck = C.checkLineOfSight(W, f, a, d, moveSpecCheck);
      if (losCheck.terrainBlocked) {
        a.fx = { t: W.t, text: '🧱 ติดสิ่งกีดขวาง!' };
        return { hit: false, terrainBlocked: true, actualReceiverId: d.id, originalTargetId: d.id };
      }
    }
    let interceptInfo = null;
    if (f && !f._inIntercept && !o.noIntercept && !o.isPetAssist) {
      f._inIntercept = true;
      try {
        interceptInfo = C.resolveDefensiveInterception(W, f, a, d, o);
        if (interceptInfo && interceptInfo.interceptor && C.alive(interceptInfo.interceptor)) {
          d = interceptInfo.interceptor;
          o = Object.assign({}, o, { M: (o.M || 1) * (interceptInfo.dmgMult || 0.82) });
        }
      } finally {
        f._inIntercept = false;
      }
    }
    const ST = STs(), sa = ST.get(a), sd = ST.get(d), nonlethal = !f.serious;
    const kwA = C.keywordsOf ? C.keywordsOf(a) : EMPTY_KW_PROFILE;
    const kwD = C.keywordsOf ? C.keywordsOf(d) : EMPTY_KW_PROFILE;
    const distAD = (Number.isFinite(a.x) && Number.isFinite(d.x)) ? Math.hypot(a.x - d.x, a.y - d.y) : 1.8;
    let mfStacks = 0;
    if (kwA.marksmanFocus && distAD >= 2.2) {
      const prevMf = a._marksmanFocus;
      const movedFar = prevMf && Number.isFinite(a.x) && Number.isFinite(prevMf.lastX) && Math.hypot(a.x - prevMf.lastX, a.y - prevMf.lastY) > 1.2;
      mfStacks = (prevMf && prevMf.targetId === d.id && !movedFar) ? Math.min(5, (prevMf.stacks || 1) + 1) : 1;
      a._marksmanFocus = { targetId: d.id, stacks: mfStacks, lastX: a.x, lastY: a.y, t: W.t };
    } else if (a._marksmanFocus && distAD < 2.2) {
      a._marksmanFocus = null;
    }
    const marksmanBonusAcc = mfStacks > 0 ? (6 + mfStacks * 2) : 0;
    const trA = (!a.foe && CULT && CULT.trackRealm) ? CULT.trackRealm(a) : null;
    const senseBonus = (trA && trA.capacityMultipliers && trA.capacityMultipliers.senseBonus) || 0;
    const dUsesStealth = !!(ST.has(d, 'evadeUp') || (!d.foe && d.cult && ['SHADOW_ASSASSIN', 'SHADOW_SAMURAI', 'PHANTOM_SOUL', 'DREAM_ILLUSION_WEAVER'].includes(d.cult.sub || d.cult.path)) || (d.h && d.h.skills && (d.h.skills.stealth || 0) >= 35));
    const senseRevealAcc = (dUsesStealth && senseBonus > 0) ? Math.round(senseBonus * 1.15) : 0;
    if (dUsesStealth && senseBonus >= 12) d._stealthSpottedAt = W.t;
    const evaRevealFactor = (dUsesStealth && senseBonus > 0) ? clamp(1 - senseBonus * 0.008, 0.72, 1) : 1;
    const effectiveAcc = Math.max(1, sa.acc + (Number.isFinite(o.accAdd) ? o.accAdd : 0) + clamp((kwA.accAdd || 0) + marksmanBonusAcc, 0, 60) + senseRevealAcc);
    let hitP = o.forced ? 1 : clamp(effectiveAcc / (effectiveAcc + 0.55 * (sd.eva * evaRevealFactor)), 0.12, 0.97);
    if (!o.forced && !d.foe && d.cult && d.cult.sub === 'DREAM_ILLUSION_WEAVER') {
      const aSub = a && a.cult && a.cult.sub;
      const skEl = (o.skill && o.skill.element) || a.element;
      const isSaint = ['SWORD_IMMORTAL', 'MIND_SWORD_TELEKINESIS', 'THUNDER_BODY', 'ZEN_VOID_MIND'].includes(aSub) || ['LIGHTNING', 'ASTRAL'].includes(skEl) || senseBonus >= 25;
      hitP = clamp(hitP - (isSaint ? 0.14 * 0.65 : 0.14), 0.10, 0.97);
    }
    if (W.rng.next() > hitP) {
      d.fx = { t: W.t, text: 'หลบ' };
      d._lastDodgeOrParryAt = W.t;
      if (!d.foe) HC.trainBody(d, 'reflex', 0.3);
      runPassiveProcs(W, f, d, a, 'onDodge', 0);
      if (C.noteMastery) C.noteMastery(W,f,d,'dodgeCount',1,a);
      return { hit: false };
    }
    if (!o.forced && !d.foe && d.cult && d.cult.sub === 'TIME_VOID') {
      const dStress = (d.h && d.h.state && d.h.state.stress) || 0;
      if (dStress > 70) {
        d._timeVoidBacklash = W.t;
      } else if ((!d._timeVoidDodgeAt || W.t - d._timeVoidDodgeAt >= 18) && d.h && d.h.state && (d.h.state.qi || 0) >= 8) {
        if (W.rng.next() < clamp(0.18 + ((d.cult.stage || 1) * 0.015), 0.18, 0.32)) {
          d.h.state.qi = Math.max(0, d.h.state.qi - 8);
          d._timeVoidDodgeAt = W.t;
          d._lastDodgeOrParryAt = W.t;
          d.fx = { t: W.t, text: '⏳ พับมิติหลบ!' };
          return { hit: false, timeVoidDodge: true };
        }
      }
    }
    // ท่าสวนกลับ & เงาดาราซ้อนมิติ (astralMirage): ปัดทิ้ง/หลบมิติแล้วสวน (ป้องกันลูปสะท้อน/สวนซ้ำ)
    if (!o.noCounter) {
      const am = ST.statusOf(d, 'astralMirage') || (ST.hasBuff && ST.hasBuff(d, 'astralMirage', W.t));
      if (am && !d.dead && (!d._astralMirageUsedAt || W.t - d._astralMirageUsedAt >= 6)) {
        d._astralMirageUsedAt = W.t;
        d._lastDodgeOrParryAt = W.t;
        d.fx = { t: W.t, text: '🌌 เงาดาราหลบสวน!' };
        if (!d.foe && C.ACTION_MASTERY_TRAITS) C.ACTION_MASTERY_TRAITS.recordAction(W, d, 'parryCount', 1);
        C.tryTransferStatusOnParry(W, d, a);
        runPassiveProcs(W, f, d, a, 'onParry', 0);
        const parryBonusM = (!d.foe && C.ACTION_MASTERY_TRAITS && C.ACTION_MASTERY_TRAITS.isActiveTrait(d, 'TRAIT_PARRY_COUNTER')) ? 1.15 : 1.0;
        C.strike(W, f, d, a, { M: 1.45 * parryBonusM, type: 'm', pen: 25, forced: true, noCounter: true, noReflect: true, noProc: true });
        return { hit: false, countered: true, astralMirage: true };
      }
      const cs = ST.statusOf(d, 'counter');
      if (cs && !d.dead) {
        ST.clearStatus(d, x => x.k === 'counter');
        d._lastDodgeOrParryAt = W.t;
        d.fx = { t: W.t, text: '↩ ปัดสวน!' };
        if (!d.foe && C.ACTION_MASTERY_TRAITS) C.ACTION_MASTERY_TRAITS.recordAction(W, d, 'parryCount', 1);
        C.tryTransferStatusOnParry(W, d, a);
        runPassiveProcs(W, f, d, a, 'onParry', 0);
        const parryBonusM = (!d.foe && C.ACTION_MASTERY_TRAITS && C.ACTION_MASTERY_TRAITS.isActiveTrait(d, 'TRAIT_PARRY_COUNTER')) ? 1.15 : 1.0;
        C.strike(W, f, d, a, { M: cs.M * parryBonusM, type: cs.type, pen: cs.pen, forced: true, noCounter: true, noReflect: true, noProc: true });
        return { hit: false, countered: true };
      }
    }
    const tb = (!a.foe && g.MARTIAL && g.MARTIAL.combatTargetBonus) ? g.MARTIAL.combatTargetBonus(a, d) : null;
    const tac = C.resolveWeaponTactics ? C.resolveWeaponTactics(a, d, o, f) : null;
    const resSet = (!a.foe && g.MARTIAL && g.MARTIAL.evaluateResonanceSet) ? g.MARTIAL.evaluateResonanceSet(a) : null;
    const resRiderMult = (resSet && resSet.active && resSet.pieces >= 3 && resSet.rider && resSet.rider.bonusDmgMult) ? resSet.rider.bonusDmgMult : 1;
    if (tac && tac.relation !== 'NEUTRAL') {
      a.lastTacticalEvent = { t: W.t, relation: tac.relation, noteTh: tac.noteTh, targetId: d.id };
      if (f && Array.isArray(f.log) && f.log.length < 40 && (!f._lastTacLogAt || W.t - f._lastTacLogAt >= 3)) {
        f._lastTacLogAt = W.t;
        f.log.push({ t: W.t, relation: tac.relation, text: tac.noteTh, a: a.id, d: d.id });
      }
    }
    if (tac && tac.shatterGuard) {
      const sh = shieldOf(d);
      if (sh && sh.amt > 0) {
        sh.amt = Math.max(0, Math.round(sh.amt * (o.isSkill ? 0.35 : 0.55)));
        if (sh.amt <= 0) ST.clearStatus(d, x => x.k === 'shield');
      }
      if (ST.has(d, 'guardUp')) ST.clearStatus(d, x => x.k === 'guardUp');
      ST.addStatus(d, 'armorbreak', 8);
    }
    const type = o.type || (sa.atk >= sa.matk ? 'p' : 'm'), A0 = type === 'p' ? sa.atk : sa.matk;
    const fgGd = a.grandDaoState || (a.cult && a.cult.grandDaoState);
    const fortuneCritPct = (a.cult && a.cult.path === 'FORTUNE_GAMBLER' && fgGd && typeof fgGd.critVarianceBonus === 'number')
      ? (fgGd.critVarianceBonus * 100)
      : 0;
    const rawCritPct = (sa.crit || 0) + (o.critAdd || 0) + (tb ? tb.critAdd : 0) + (tac ? tac.critAdd : 0) + (mfStacks > 0 ? (3 + mfStacks * 2) : 0) + fortuneCritPct;
    const critChance = rawCritPct / 100;
    const crit = !o.noCrit && W.rng.chance(clamp(critChance, 0, 0.90));
    const critOverflowBonus = (kwA.critOverflow && rawCritPct > 90) ? Math.min(45, (rawCritPct - 90) * 1.5) : 0;
    const critBreakPen = (crit && kwA.critBreak) ? 14 : 0;
    const armorReadPen = (kwA.armorRead && ((type === 'p' ? sd.def : sd.mdef) >= A0 * 0.85 || C.inferCombatRole(d) === 'TANK')) ? 14 : 0;
    const penTot = clamp((sa.pen || 0) + (o.pen || 0) + (tb ? tb.penAdd : 0) + (tac ? tac.penAdd : 0) + (kwA.penAdd || 0) + critBreakPen + armorReadPen, 0, 82);
    let D = (type === 'p' ? sd.def : sd.mdef) * (o.dotHalf ? 0.5 : 1) * (1 - clamp(penTot / 100, 0, 0.82));
    let kwMult = clamp((kwA.dmgMult || 1.0) * (mfStacks > 0 ? (1 + 0.04 + mfStacks * 0.02) : 1.0), 0.5, 1.60);
    if (a._absorbReleaseStored && a._absorbReleaseStored > 0 && kwA.absorbRelease) {
      const relBonus = clamp(a._absorbReleaseStored / Math.max(1, C.hpMax(a)), 0.05, 0.40);
      kwMult = clamp(kwMult * (1 + relBonus), 0.5, 1.60);
      a.lastAbsorbRelease = { t: W.t, releasedDmg: a._absorbReleaseStored, bonusMult: +(1 + relBonus).toFixed(3) };
      a._absorbReleaseStored = 0;
    }
    const atkElem = (o.skill && o.skill.element) || a.element || (a.h && a.h.root && a.h.root.primaryElement) || 'NEUTRAL';
    if (kwD.adaptiveResist && d._kwAdaptiveUntil != null && W.t > d._kwAdaptiveUntil) {
      d._kwAdaptiveStacks = 0;
      d._kwAdaptiveElem = null;
    }
    const sameAdaptiveElem = !d._kwAdaptiveElem || d._kwAdaptiveElem === atkElem;
    const kwMit = clamp((kwD.dmgMit || 0) + ((kwD.lastBreath && hpFrac(d) <= 0.35) ? 0.18 : 0) + ((kwD.adaptiveResist && d._kwAdaptiveStacks && sameAdaptiveElem) ? Math.min(0.18, d._kwAdaptiveStacks * 0.06) : 0), 0, 0.60);
    if (kwD.adaptiveResist) {
      if (d._kwAdaptiveElem && d._kwAdaptiveElem !== atkElem) {
        d._kwAdaptiveElem = atkElem;
        d._kwAdaptiveStacks = 1;
      } else {
        d._kwAdaptiveElem = atkElem;
        d._kwAdaptiveStacks = Math.min(3, (d._kwAdaptiveStacks || 0) + 1);
      }
      d._kwAdaptiveUntil = W.t + 20;
    }
    let effSynMult = o.synDmgMult;
    if (!Number.isFinite(effSynMult) && (o.skill || (a.foe && a.element)) && g.ELEM && g.ELEM.resolveCombatInteraction) {
      const eInter = g.ELEM.resolveCombatInteraction(a, d, o.skill || { element: atkElem });
      if (eInter && Number.isFinite(eInter.totalDamageMult)) effSynMult = eInter.totalDamageMult;
    }
    const strikeDenom = Math.max(1, A0 + 0.8 * Math.max(0, D));
    let frac = 0.2 * (A0 / strikeDenom) * (o.M || 1) * (effSynMult || 1) * (tb ? tb.dmgMult : 1) * (tac ? tac.dmgMult : 1) * resRiderMult * kwMult * (1 - kwMit) * (0.85 + W.rng.next() * 0.3);
    if (!Number.isFinite(frac) || frac < 0) frac = 0;
    if (crit) frac *= ((sa.critDmg || 150) + (o.critDmgAdd || 0) + (tb ? tb.critDmgAdd : 0) + critOverflowBonus) / 100;
    if (a.isGateBeast) {
      if (a.fourSymbol === 'WHITE_TIGER' || a.bloodlineTrait === 'WHITE_TIGER') frac *= 1.35;
      else if (a.fourSymbol === 'AZURE_DRAGON' || a.bloodlineTrait === 'AZURE_DRAGON') frac *= 1.28;
      else if (a.fourSymbol === 'VERMILION_PHOENIX' || a.bloodlineTrait === 'VERMILION_PHOENIX') frac *= 1.25;
      else if (a.fourSymbol === 'BLACK_TORTOISE' || a.bloodlineTrait === 'BLACK_TORTOISE') frac *= 1.18;
      else if (a.bloodlineTrait === 'ALPHA_FANG') frac *= 1.18;
      else if (a.bloodlineTrait === 'SOVEREIGN_AWAKENED') frac *= 1.10;
    }
    if (d.isGateBeast) {
      if (d.fourSymbol === 'BLACK_TORTOISE' || d.bloodlineTrait === 'BLACK_TORTOISE') frac *= 0.62;
      else if (d.fourSymbol) frac *= 0.82;
      else if (d.bloodlineTrait === 'IRON_CARAPACE') frac *= 0.72;
      else if (d.bloodlineTrait === 'SOVEREIGN_AWAKENED') frac *= 0.90;
    }
    if (!a.foe && a.pets && a.pets.length && CULT.activePets) {
      const aPets = CULT.activePets(a);
      if (aPets.some(pt => pt.fourSymbol === 'WHITE_TIGER' || pt.bloodlineTrait === 'WHITE_TIGER')) frac *= 1.15;
      else if (aPets.some(pt => pt.fourSymbol === 'AZURE_DRAGON' || pt.bloodlineTrait === 'AZURE_DRAGON')) frac *= 1.10;
    }
    if (!d.foe && d.pets && d.pets.length && CULT.activePets) {
      const dPets = CULT.activePets(d);
      if (dPets.some(pt => pt.fourSymbol === 'BLACK_TORTOISE' || pt.bloodlineTrait === 'BLACK_TORTOISE')) frac *= 0.82;
    }
    // Major Path Offensive/Defensive Combat Identities
    if (ST.has && ST.has(d, 'contractDefault', W.t)) {
      const aWpnType = (!a.foe && g.MARTIAL && g.MARTIAL.equippedType) ? g.MARTIAL.equippedType(a) : '';
      const isContractEnforcer = aWpnType === 'ABACUS' || (!a.foe && a.cult && (a.cult.path === 'MERCANTILE_DAO' || a.cult.path === 'STRATEGY_GOVERNANCE' || a.cult.path === 'KARMA_SAMSARA'));
      frac *= isContractEnforcer ? 1.16 : 1.08;
    }
    if (!a.foe && a.cult) {
      if (a.cult.path === 'XIAN' && o.isSkill && (a.h.state.qi || 0) >= CULT.qiMax(a) * 0.5) {
        frac *= 1.08; // Meridian Qi Resonance
      } else if (a.cult.path === 'GOD') {
        const isCorrupt = !!(d.foe || (d.cult && d.cult.path === 'DEMON') || (d.h && d.h.state && (d.h.state.heartDemon || 0) >= 30));
        frac *= isCorrupt ? 1.14 : 1.08; // Divine Mandate Verdict
      } else if (a.cult.path === 'MECH_PUPPET' && CULT.ensureMechState) {
        const ms = CULT.ensureMechState(a);
        if (ms.integrity >= 25 && (ms.heat || 0) < 90) {
          frac *= ((ms.mode === 'SIEGE' || ms.mode === 'OVERDRIVE') ? 1.14 : ms.mode === 'SWARM' ? 1.10 : 1.06);
          if (o.isSkill) {
            ms.heat = clamp((ms.heat || 0) + 10, 0, 100);
            ms.charge = clamp((ms.charge || 0) + 12, 0, 100);
            if (ms.charge >= 50) {
              ms.charge -= 40;
              ms.overclockReady = ms.charge >= 50;
              frac *= 1.14;
              a.lastMechOverclock = { t: W.t, targetId: d.id };
            }
          }
        }
      } else if (a.cult.path === 'KARMA_SAMSARA' && !o.noProc && CULT.ensureKarmaState) {
        const ks = CULT.ensureKarmaState(a);
        if (ks.debtPool > 0 && a.cult.sub !== 'LOTUS_MERCY_PURIFIER' && (o.isSkill || a.cult.sub === 'ASURA_JUDGMENT_BLADE' || a.cult.sub === 'REVERSED_RETRIBUTION' || a.cult.sub === 'FATE_SEVERING_THREAD' || a.cult.sub === 'RED_THREAD_ARBITER')) {
          const spent = Math.max(1, Math.round(ks.debtPool * 0.6));
          ks.debtPool = Math.max(0, ks.debtPool - spent);
          ks.karmicDebt = ks.debtPool;
          const bonusMult = 1 + clamp(spent / Math.max(1, C.hpMax(a)) * 0.85, 0.06, 0.42);
          frac *= bonusMult;
          a.lastKarmaRelease = { t: W.t, mode: 'RETALIATION', spent, bonusMult: +bonusMult.toFixed(3), targetId: d.id };
        }
      } else if (a.cult.path === 'BEAST_SOVEREIGN') {
        if (a._beastFusedUntil && a._beastFusedUntil > W.t) frac *= 1.14;
        else if (CULT.activePets && CULT.activePets(a).length > 0) frac *= 1.07;
      } else if (a.cult.path === 'CRAFT_CREATION') {
        const sk = a.h && a.h.skills ? a.h.skills : {};
        const craftMastery = Math.max(sk.ALCHEMY || 0, sk.FORGING || 0, sk.ARRAY || 0, sk.TALISMAN || 0) + Math.min(sk.ALCHEMY || 0, sk.FORGING || 0) * 0.5;
        frac *= 1 + clamp(0.09 + craftMastery / 900, 0.09, 0.22);
      } else if (CULT && CULT.getPathDescriptor && CULT.getPathDescriptor(a.cult.path)) {
        const pd = CULT.getPathDescriptor(a.cult.path);
        const sc = pd.scaling || {};
        let pMult = sc.combatOffenseBaseMult || 1.09;
        if (sc.usesFormationMastery && C.pathFormationMastery) pMult += C.pathFormationMastery(a) * 0.07;
        frac *= pMult;
      } else if (CULT && CULT.PATHS && CULT.PATHS[a.cult.path]) {
        frac *= 1.09;
      }
      // 01C Founding Pillar & Subpath Combat Passives (Attacker)
      const aSub = a.cult.sub;
      if (aSub === 'BLOOD_DEMON' && a.h && a.h.state && (a.h.state.heartDemon || 0) >= 15) {
        frac *= 1.10;
        o._bloodDemonLifesteal = true;
      } else if (aSub === 'TIME_VOID' && a.h && a.h.state) {
        const aStress = a.h.state.stress || 0;
        if (aStress > 70) { frac *= 0.90; o._timeVoidSelfBacklash = true; }
        else if (aStress <= 35) frac *= 1.08;
      } else if (aSub === 'BLOOD_DRAGON') {
        o._bloodDragonRegen = true;
        if (d.kind === 'beast' || d.wild) { frac *= 1.18; o._beastIntimidate = true; }
      } else if (aSub === 'TIGER_SOVEREIGN') {
        const elapsedF = f ? Math.max(0, W.t - ((f.tac && f.tac.combatStartedAt) || f.t0 || W.t)) : 0;
        if (elapsedF > 40) { frac *= 0.92; o._tigerHpBurn = true; }
      } else if (aSub === 'SOLAR_FORGE') {
        const isColdWth = (W && W.weather && /snow|blizzard|frost|ice|hail/i.test(String(W.weather.kind || W.weather || ''))) || (W && W.season === 'winter');
        if (isColdWth) frac *= 0.88;
      } else if (aSub === 'DEVOURING_FIEND') {
        if (tac && tac.shatterGuard) a._devourBloodQi = Math.min(8, (a._devourBloodQi || 0) + 1);
        if ((a._devourBloodQi || 0) > 0) frac *= 1 + Math.min(8, a._devourBloodQi) * 0.04;
      } else if (aSub === 'UNDERWORLD_JUDGE') {
        const aSin = (a.karmicLedger && a.karmicLedger.sinKarma) || 0;
        const dSin = (d.karmicLedger && d.karmicLedger.sinKarma) || (d.foe ? 25 : 0);
        if (dSin > 0) frac *= 1 + clamp(dSin * 0.004, 0.03, 0.24);
        if (aSin >= 40) frac *= 0.88;
      } else if (aSub === 'OCEAN_SOVEREIGN') {
        const isRain = atkElem === 'WATER_ICE' || (W && W.weather && /rain|storm|monsoon/i.test(String(W.weather.kind || W.weather || '')));
        if (isRain) { frac *= 1.14; o._oceanCleanse = true; }
      } else if (aSub === 'TOTEM_BEAST_GOD') {
        if ((CULT.activePets && CULT.activePets(a).length > 0) || (W && W.sect && Array.isArray(W.sect.gateBeasts) && W.sect.gateBeasts.length > 0)) {
          frac *= 1.12;
        }
      }
      if (a.cult.path === 'DEMON' && a.h && a.h.state && ((a.h.state.heartDemon || 0) > 65 || (a.demonicBacklashUntil && a.demonicBacklashUntil > W.t))) {
        frac *= 1.09;
        o._demonFrenzyRecoil = true;
      }
    }
    if (!d.foe && d.cult) {
      if (d.cult.path === 'BODY') {
        const dHpf = hpFrac(d);
        if (dHpf <= 0.65) frac *= (1 - 0.08 * (1 - dHpf)); // Blood-Qi Flesh Crucible unyielding mitigation
      } else if (d.cult.path === 'GOD') {
        frac *= 0.91; // Divine Aegis Faith Ward
      } else if (d.cult.path === 'CRAFT_CREATION') {
        frac *= 0.90; // Tempered Crucible & Artifact Ward
      } else if (CULT && CULT.getPathDescriptor && CULT.getPathDescriptor(d.cult.path) && d.cult.path !== 'MECH_PUPPET') {
        const pd = CULT.getPathDescriptor(d.cult.path);
        const sc = pd.scaling || {};
        let dMult = sc.combatDefenseTakenMult || 0.93;
        if (sc.usesFormationMastery && C.pathFormationMastery) dMult = Math.max(0.84, dMult - C.pathFormationMastery(d) * 0.05);
        frac *= dMult;
      } else if (d.cult.path === 'MECH_PUPPET' && CULT.ensureMechState) {
        const ms = CULT.ensureMechState(d);
        if (ms.integrity > 10) {
          const absRatio = (d.cult.sub === 'HEAVENLY_GOLEM' || d.cult.sub === 'IRON_COLOSSUS' || d.cult.sub === 'FORTRESS_BASTION_ARCHITECT' || ms.mode === 'BASTION' || ms.mode === 'AEGIS') ? 0.26 : 0.18;
          frac *= (1 - absRatio);
          ms.integrity = Math.max(0, ms.integrity - Math.max(1, Math.round(frac * 16)));
          ms.constructReadiness = ms.integrity;
          ms.charge = clamp((ms.charge || 0) + 8, 0, 100);
          ms.overclockReady = ms.charge >= 50;
          d.lastMechAbsorb = { t: W.t, absRatio, integrity: ms.integrity };
        }
      } else if (CULT && CULT.getPathDescriptor && CULT.getPathDescriptor(d.cult.path)) {
        const pd = CULT.getPathDescriptor(d.cult.path);
        const sc = pd.scaling || {};
        let dMult = sc.combatDefenseTakenMult || 0.93;
        if (sc.usesFormationMastery && C.pathFormationMastery) dMult = Math.max(0.84, dMult - C.pathFormationMastery(d) * 0.05);
        frac *= dMult;
      } else if (CULT && CULT.PATHS && CULT.PATHS[d.cult.path]) {
        frac *= 0.93;
      }
      if (d.cult.sub === 'SOLAR_FORGE') {
        const isColdHit = atkElem === 'WATER_ICE' || (W && W.weather && /snow|blizzard|frost|ice|hail/i.test(String(W.weather.kind || W.weather || ''))) || (W && W.season === 'winter');
        if (isColdHit) frac *= 1.16;
      } else if (d.cult.sub === 'TIME_VOID' && d.h && d.h.state && (d.h.state.stress || 0) > 70) {
        frac *= 1.12;
      } else if (d.cult.sub === 'YIN_YANG_HARMONY') {
        frac *= 0.94;
      }
    }
    if (!d.foe && (ST.has(d, 'karmicAegis', W.t) || (ST.hasBuff && ST.hasBuff(d, 'karmicAegis', W.t)))) {
      frac *= 0.85; // วัฏจักรสะท้อนกรรมลดความเสียหายขาเข้า 15%
    }
    if (f && C.ACTION_MASTERY_TRAITS) {
      const dAllies = C.alliesOf(W, f, d.id);
      if (dAllies.some(al => al && al.id !== d.id && !al.foe && C.alive(al) && C.unitDist(al, d) <= 2.8 && C.ACTION_MASTERY_TRAITS.isActiveTrait(al, 'TRAIT_VANGUARD_GUARD'))) {
        frac *= 0.88;
      }
    }
    if (f && C.evaluateFormationSynergy && (f.A.length >= 2 || f.B.length >= 2)) {
      if (!f._partySynCache || f._partySynCache.t !== Math.floor((W.t || 0) / 4)) {
        const unitsA = f.A.map(id => C.unit(W, id)).filter(u => u && C.alive(u) && !u.foe);
        const unitsB = f.B.map(id => C.unit(W, id)).filter(u => u && C.alive(u) && !u.foe);
        f._partySynCache = {
          t: Math.floor((W.t || 0) / 4),
          A: unitsA.length >= 2 ? C.evaluateFormationSynergy(unitsA) : null,
          B: unitsB.length >= 2 ? C.evaluateFormationSynergy(unitsB) : null
        };
      }
      const sideA = C.sideOf(f, a.id);
      const sideD = C.sideOf(f, d.id);
      const synAtt = sideA ? f._partySynCache[sideA] : null;
      const synDef = sideD ? f._partySynCache[sideD] : null;
      if (synAtt && synAtt.powerMultiplier > 1) frac *= (1 + (synAtt.powerMultiplier - 1) * 0.45);
      if (synDef && synDef.damageMitigation > 0) frac *= (1 - synDef.damageMitigation * 0.45);
    }
    if (W && W.celestialEvent && Array.isArray(W.celestialEvent.boostElements)) {
      const skEl = (o.skill && o.skill.element) || (a.element) || (a.h && a.h.root && a.h.root.primaryElement);
      if (skEl && W.celestialEvent.boostElements.includes(skEl)) {
        frac *= (1 + (W.celestialEvent.dmgBoostPct || 0.30));
      }
    }
    if (!a.foe && Array.isArray(a.destinyThreads) && a.destinyThreads.length) {
      if (a.destinyThreads.some(th => th && th.type === 'BLACK_THREAD' && (th.aId === d.id || th.bId === d.id))) {
        frac *= 1.25;
      }
      if (f && a.destinyThreads.some(th => th && th.type === 'RED_THREAD' && (f.A.includes(th.aId) && f.A.includes(th.bId) || f.B.includes(th.aId) && f.B.includes(th.bId)))) {
        frac *= 1.15;
      }
    }
    if (!a.foe && a.karmicLedger) {
      if (a.karmicLedger.aura === 'ASURA_BLOOD_AURA' || (a.karmicLedger.sinKarma || 0) >= 50) frac *= 1.12;
      else if ((a.karmicLedger.virtueKarma || 0) >= 30 && (d.foe || (d.karmicLedger && (d.karmicLedger.sinKarma || 0) >= 30))) frac *= 1.12;
    }
    if (!d.foe && d.karmicLedger && (d.karmicLedger.aura === 'GOLDEN_BODHI_HALO' || (d.karmicLedger.virtueKarma || 0) >= 50)) {
      frac *= 0.90;
    }
    if (f) {
      f._lastAttackElement = (o.skill && o.skill.element) || (a.equip && a.equip.WEAPON && a.equip.WEAPON.element) || a.element || (a.h && a.h.root && a.h.root.primaryElement) || null;
    }
    if (W && g.SECT && g.SECT.LEYLINE_GRID && g.SECT.LEYLINE_GRID.isTerritoryTriangulated && g.SECT.LEYLINE_GRID.isTerritoryTriangulated(W)) {
      if (!d.foe && a.foe) frac *= 0.88;
      else if (!a.foe && d.foe) frac *= 1.10;
    }
    if (ST.has(d, 'poiseBroken', W.t)) frac *= 1.35;
    let avatarAssisted = false;
    if (!a.foe && ((a._weaponAvatar && a._weaponAvatarFightId === (f && f.id)) || (a.lastWeaponAvatar && f && ((Array.isArray(f.A) && f.A.includes(a.lastWeaponAvatar.id)) || (Array.isArray(f.B) && f.B.includes(a.lastWeaponAvatar.id)))))) {
      frac *= 1.18;
      avatarAssisted = true;
      a.lastAvatarStrike = { t: W.t, targetId: d.id, bonusPct: 0.18 };
    }
    const dEqStage = (!d.foe && d.cult && g.CULT && g.CULT.equivalentStage) ? g.CULT.equivalentStage(d) : (d.stage || d.tier || 1);
    if (dEqStage >= 5 && !o.forced) {
      const highRealmResilience = 1 / (1 + Math.min(0.45, (dEqStage - 4) * 0.075));
      frac *= highRealmResilience;
    }
    // S03: Toxin Synergy Matrix evaluated BEFORE final damage so bonusDmgMult takes effect
    let toxSyn = null;
    if (!o.noProc && CULT && CULT.TOXIN_SYNERGY_MATRIX && C.alive(d)) {
      toxSyn = CULT.TOXIN_SYNERGY_MATRIX.evaluateTargetSynergy(W, f, a, d);
      if (toxSyn && toxSyn.triggered) {
        frac *= clamp(toxSyn.bonusDmgMult || 1.0, 1.0, 1.45);
        a.lastToxinSynergy = { t: W.t, reactions: toxSyn.reactions.map(r => r.id), targetId: d.id, bonusDmgMult: toxSyn.bonusDmgMult };
      }
    }
    const aEqStage = (!a.foe && a.cult && g.CULT && g.CULT.equivalentStage) ? g.CULT.equivalentStage(a) : (a.stage || a.tier || 1);
    const minHitFrac = o.forced ? 0.0001 : ((aEqStage <= dEqStage - 3) ? 0.0008 : 0.005);
    const maxSingleHitFrac = (dEqStage >= 5 && !o.forced) ? 0.48 : 1.85;
    frac = clamp(frac, minHitFrac, maxSingleHitFrac);
    if (nonlethal) frac *= 0.55;
    const hm = C.hpMax(d);
    const valley = f?.kind === 'wild' && g.WILD;
    const landDefense = valley && valley.landCombatProfile(d);
    const landOffense = valley && valley.landCombatProfile(a);
    const refHm = landDefense ? valley.landDamageReference(d) : C.stageRefHp(d);
    const beastGuard = !d.foe && g.MARTIAL && g.MARTIAL.isBeast(a) ? g.MARTIAL.skillEffects(d).beastDamage : 1;
    const rawDamage = refHm * frac * beastGuard;
    const dmg = landDefense ? Math.min(rawDamage, valley.landHitLimit(d, landDefense)) : rawDamage;
    a.fx = a.fx || {}; if (!o.silent) { a.fx = { t: W.t, text: o.label || (crit ? 'จุดตาย!' : type === 'p' ? W.rng.pick(FX_PHYS) : W.rng.pick(FX_MAG)) }; }
    const forecastDamage = landOffense ? dmg * landOffense.damageOut : dmg;
    d.fx = { t: W.t, text: (avatarAssisted ? '⚡ ร่างจำแลงศาสตราประสานโจมตี! ' : (crit ? '✦' : '')) + '-' + Math.max(1, Math.round(forecastDamage)) };
    if (!a.foe) { a.h.state.energy = Math.max(0, a.h.state.energy - 0.15); (g.MARTIAL && g.MARTIAL.skillPractice ? g.MARTIAL.skillPractice : HC.practice)(a, (g.MARTIAL ? ({ FIST: 'FIST_PALM' }[g.MARTIAL.equippedType(a)] || g.MARTIAL.equippedType(a)) : g.AI.pickTeachSkill(a, a)), 1 / 90, 1.1); HC.trainBody(a, 'reflex', 0.1); a.lastHurt = null; if (a.cult && a.cult.path === 'BODY') { CULT.gain(a, Math.min(2.4, 0.28 * (1 + (a.cult.stage || 1) * 0.25)), W, 'body_strike'); HC.trainBody(a, 'strength', 0.15); } }
    if (!a.foe && g.CULT && g.CULT.gainPathGauge) {
      const pSpec = g.CULT.PATH_GAUGES && a.cult ? g.CULT.PATH_GAUGES[a.cult.path] : null;
      g.CULT.gainPathGauge(a, (pSpec && pSpec.gainOnHit) || 20);
    }
    if (!a.foe && g.CULT && g.CULT.SECONDARY_RESOURCES && g.CULT.SECONDARY_RESOURCES.canUseResource) {
      if (g.CULT.SECONDARY_RESOURCES.canUseResource(a, 'KILLING_INTENT')) g.CULT.SECONDARY_RESOURCES.gain(a, 'KILLING_INTENT', crit ? 16 : 10);
      if (g.CULT.SECONDARY_RESOURCES.canUseResource(a, 'FROST_QI') && (atkElem === 'WATER_ICE' || ST.has(d, 'chill', W.t))) g.CULT.SECONDARY_RESOURCES.gain(a, 'FROST_QI', 14);
      if (g.CULT.SECONDARY_RESOURCES.canUseResource(a, 'MECH_GEARS')) g.CULT.SECONDARY_RESOURCES.gain(a, 'MECH_GEARS', 12);
    }
    const killed = C.applyDamage(W, f, a, d, dmg, null, {
      isAoeMultiTarget: !!o.isAoeMultiTarget,
      sovereignIncoming: !o.noProc && (o.M >= 1.8 || o.arch === 'burst') ? o : null
    });
    if (!o.noProc && f && C.runLegendaryDaoProc && g.CULT && g.CULT.LEGENDARY_DAO) {
      const sideA = (f.A || []).includes(a.id);
      const alliesA = (sideA ? f.A : f.B || []).map(id => C.unit(W, id)).filter(Boolean);
      const foesA = (sideA ? f.B : f.A || []).map(id => C.unit(W, id)).filter(Boolean);
      if (a && a.cult && g.CULT.LEGENDARY_DAO.PROVENANCE[a.cult.path]) {
        C.runLegendaryDaoProc(W, f, a, d, alliesA, foesA, 'hit', dmg || 0);
      }
      if (!killed && d && C.alive(d) && d.cult && g.CULT.LEGENDARY_DAO.PROVENANCE[d.cult.path]) {
        C.runLegendaryDaoProc(W, f, d, a, foesA, alliesA, 'struck', dmg || 0);
      }
    }
    if (!d.foe && !d.dead && d.cult && d.cult.path === 'BODY' && dmg > 0) {
      CULT.gain(d, Math.min(2.1, 0.22 * (1 + (d.cult.stage || 1) * 0.2)), W, 'body_temper_hit');
      HC.trainBody(d, 'toughness', 0.18);
    }
    if (!a.foe && C.alive(a) && dmg > 0) {
      if (o._bloodDemonLifesteal) {
        const bdHeal = Math.max(1, Math.round(dmg * 0.50));
        C.setHp(a, Math.min(C.hpMax(a), C.hp(a) + bdHeal));
        if (a.h && a.h.state) a.h.state.heartDemon = clamp((a.h.state.heartDemon || 0) + 1.5, 0, 100);
        if (killed) {
          const qm = CULT.qiMax(a);
          if (a.h && a.h.state) a.h.state.qi = Math.min(qm, (a.h.state.qi || 0) + Math.round(qm * 0.20));
          CULT.gain(a, 5, W, 'blood_war_harvest');
        }
      }
      if (o._bloodDragonRegen) {
        const bdr = Math.max(1, Math.round(C.hpMax(a) * 0.018));
        C.setHp(a, Math.min(C.hpMax(a), C.hp(a) + bdr));
        if (o._beastIntimidate && C.alive(d) && W.rng.chance(0.45)) ST.addStatus(d, 'weaken', 8, null, W.t);
      }
      if (o._tigerHpBurn) {
        const burnSelf = Math.max(1, Math.round(C.hpMax(a) * 0.012));
        C.setHp(a, Math.max(1, C.hp(a) - burnSelf));
      }
      if (o._timeVoidSelfBacklash) {
        const tvSelf = Math.max(1, Math.round(C.hpMax(a) * 0.015));
        C.setHp(a, Math.max(1, C.hp(a) - tvSelf));
      }
      if (o._demonFrenzyRecoil) {
        const dmSelf = Math.max(1, Math.round(C.hpMax(a) * 0.02));
        C.setHp(a, Math.max(1, C.hp(a) - dmSelf));
      }
      if (a.cult && a.cult.sub === 'DEVOURING_FIEND' && killed) {
        a._devourBloodQi = Math.min(8, (a._devourBloodQi || 0) + 1);
        const qm = CULT.qiMax(a);
        if (a.h && a.h.state) a.h.state.qi = Math.min(qm, (a.h.state.qi || 0) + Math.round(qm * 0.08));
        C.setHp(a, Math.min(C.hpMax(a), C.hp(a) + Math.round(C.hpMax(a) * 0.06)));
      }
      if (o._oceanCleanse) ST.clearStatus(a, x => x.k === 'burn' || x.k === 'poison');
    }
    if (crit && kwA.critBreak && !o.noProc && C.alive(d)) {
      ST.addStatus(d, 'armorbreak', 10, null, W.t);
    }
    if (!o.isPetAssist && g.ECO && g.ECO.wearGear) {
      const seriousMult = (f && f.serious) ? 1.0 : 0.35;
      const aWearMult = (!a.foe && a.cult && a.cult.path === 'CRAFT_CREATION') ? 0.6 : 1.0;
      const dWearMult = (!d.foe && d.cult && d.cult.path === 'CRAFT_CREATION') ? 0.6 : 1.0;
      if (!a.foe && a.equip && a.equip.WEAPON && a.equip.WEAPON.procedural && !a.equip.WEAPON.broken) {
        g.ECO.wearGear(a.equip.WEAPON, 0.28 * seriousMult * aWearMult, W, a);
      }
      if (!d.foe && d.equip) {
        if (d.equip.ARMOR && d.equip.ARMOR.procedural && !d.equip.ARMOR.broken) {
          g.ECO.wearGear(d.equip.ARMOR, 0.24 * seriousMult * dWearMult, W, d);
        }
        if (d.equip.ACCESSORY && d.equip.ACCESSORY.procedural && !d.equip.ACCESSORY.broken) {
          g.ECO.wearGear(d.equip.ACCESSORY, 0.12 * seriousMult * dWearMult, W, d);
        }
      }
    }
    if (!o.noProc && !a.poisonDisabled && a.isGateBeast && a.bloodlineTrait === 'VENOM_GLAND' && C.alive(d)) {
      ST.addStatus(d, 'poison', 12, { per: 0.012, src: a.id });
      d.lastGateBeastVenom = { t: W.t, sourceId: a.id };
    }
    let lifesteal = 0, reflected = 0;
    const healMultA = C.healMultiplier ? C.healMultiplier(a, W.t) : 1.0;
    if (!a.foe && !a.dead && a.cult && (a.cult.path === 'DEMON' || (a.demonPact && a.demonPact.lifestealBonus > 0)) && dmg > 0) {
      const trA = CULT.trackRealm(a);
      const pactLs = (a.demonPact && a.demonPact.lifestealBonus) ? (a.demonPact.lifestealBonus * 100) : 0;
      const lsPct = clamp(((trA && trA.realmBuffs && trA.realmBuffs.lifestealPct) ? trA.realmBuffs.lifestealPct : (a.cult.path === 'DEMON' ? a.cult.stage * 1.15 : 0)) + pactLs, 1, 22);
      lifesteal = Math.max(0, Math.round(dmg * (lsPct / 100) * healMultA));
      if (lifesteal > 0) C.setHp(a, Math.min(C.hpMax(a), C.hp(a) + lifesteal));
      a.lastLifesteal = lifesteal;
    } else if (!a.foe && !a.dead && a.cult && a.cult.path === 'GOD' && dmg > 0 && o.isSkill) {
      const trGod = CULT.trackRealm ? CULT.trackRealm(a) : null;
      const fpMult = (trGod && trGod.capacityMultipliers && trGod.capacityMultipliers.faithPoolMult)
        ? clamp(1 + (trGod.capacityMultipliers.faithPoolMult - 1) * 0.35, 1, 1.65) : 1;
      const dfA = CULT.getDivineFaith ? CULT.getDivineFaith(W, a) : 55;
      const faithScale = clamp(dfA / 55, 0.35, 1.55) * ((dfA < 20 || a.divineWaning) ? 0.5 : 1) * fpMult;
      const faithHeal = Math.max(0, Math.round(C.hpMax(a) * 0.028 * healMultA * faithScale));
      if (faithHeal > 0) C.setHp(a, Math.min(C.hpMax(a), C.hp(a) + faithHeal));
    }
    // KW_LAST_BREATH + EXP_TRAIT_DEFEAT_VETERAN lifesteal when attacker HP <= 35%
    const hasDefeatVet = !a.foe && g.CULT && g.CULT.EXPERIENCE_TRAITS && g.CULT.EXPERIENCE_TRAITS.hasTrait && g.CULT.EXPERIENCE_TRAITS.hasTrait(a, 'EXP_TRAIT_DEFEAT_VETERAN');
    if ((kwA.lastBreath || hasDefeatVet) && hpFrac(a) <= 0.35 && dmg > 0 && !a.dead) {
      const lbHeal = Math.max(0, Math.round(dmg * 0.12 * healMultA));
      if (lbHeal > 0) C.setHp(a, Math.min(C.hpMax(a), C.hp(a) + lbHeal));
      lifesteal += lbHeal;
    }
    // KW_ABSORB_RELEASE store portion of incoming damage on defender (cap 40% MaxHP)
    if (kwD.absorbRelease && dmg > 0 && !d.dead) {
      d._absorbReleaseStored = Math.min(Math.round(C.hpMax(d) * 0.40), (d._absorbReleaseStored || 0) + Math.max(1, Math.round(dmg * 0.25)));
    }
    // KW_TEMPO_STEAL: steal cast speed / action tempo on crit or channeling target
    if (kwA.tempoSteal && dmg > 0 && !a.dead && C.alive(d) && (crit || (d.act && d.act.ctx && d.act.ctx.channeling) || o.isSkill) && (!a._tempoStealCd || W.t >= a._tempoStealCd)) {
      a._tempoStealCd = W.t + 8;
      ST.addStatus(a, 'haste', 8, null, W.t);
      if (d.act && d.act.ctx) {
        if (d.act.ctx.channeling) C.interruptChannel(W, f, d, 'ถูกช่วงชิงจังหวะร่าย', a);
        if (d.act.ctx.cds) {
          for (const ck of Object.keys(d.act.ctx.cds)) {
            if (d.act.ctx.cds[ck] > W.t) d.act.ctx.cds[ck] += 3;
          }
        }
      }
      a.lastTempoSteal = { t: W.t, targetId: d.id };
    }
    // KW_STATUS_TRANSFER: transfer 1 non-mark debuff from attacker to target on hit (or defender on parry)
    if (kwA.statusTransfer && dmg > 0 && !a.dead && C.alive(d) && Array.isArray(a.sx) && (!a._statusTransferCd || W.t >= a._statusTransferCd)) {
      const debuffIdx = a.sx.findIndex(x => x && x.until > W.t && ['burn', 'bleed', 'poison', 'slow', 'weaken', 'blind', 'chill', 'curse'].includes(x.k));
      if (debuffIdx >= 0) {
        const moved = a.sx.splice(debuffIdx, 1)[0];
        ST.dirty(a);
        ST.addStatus(d, moved.k, Math.max(4, moved.until - W.t), { per: moved.per, src: a.id }, W.t);
        a._statusTransferCd = W.t + 10;
        a.lastStatusTransfer = { t: W.t, status: moved.k, targetId: d.id };
      }
    }
    // JHS-011: Boss Anatomy Part-Breaking on skill or hit against boss units
    if (!o.noProc && dmg > 0 && C.isBossUnit(d) && C.ANATOMY_BREAKER && C.alive(d)) {
      const parts = C.ANATOMY_BREAKER.initBossParts(d);
      let unbrokenKey = o.targetBossPart && parts[o.targetBossPart] && !parts[o.targetBossPart].broken ? o.targetBossPart : null;
      if (!unbrokenKey) {
        const roleId = (!a.foe && C.inferCombatRole) ? C.inferCombatRole(a) : '';
        if ((roleId === 'HEALER' || roleId === 'CASTER' || type === 'm') && parts.VENOM_SAC && !parts.VENOM_SAC.broken) unbrokenKey = 'VENOM_SAC';
        else if (C.unitDist(a, d) >= 2.2 && parts.WING_MEMBRANE && !parts.WING_MEMBRANE.broken) unbrokenKey = 'WING_MEMBRANE';
        else if (roleId === 'TANK' && parts.CORE_SHELL && !parts.CORE_SHELL.broken) unbrokenKey = 'CORE_SHELL';
        else unbrokenKey = Object.keys(parts).find(k => parts[k] && !parts[k].broken);
      }
      if (unbrokenKey) {
        const partDmg = Math.max(5, Math.round(dmg * ((o.isSkill || crit) ? 0.85 : 0.30)));
        C.ANATOMY_BREAKER.damageBossPart(W, f, a, d, unbrokenKey, partDmg, { fromStrike: true });
      }
    }
    // Consolidated single-pass reflection (KW_REFLECT_CONSOLIDATE)
    if (!o.noReflect && dmg > 0 && !a.dead) {
      reflected += C.reflectOf(W, f, d, a, dmg, o);
    }
    let resonanceTriggered = false;
    if (!o.noProc && dmg > 0) {
      if (resSet && resSet.active && resSet.pieces >= 3 && resSet.rider) {
        const rd = resSet.rider;
        const icdOk = !a._resRiderCd || W.t >= a._resRiderCd;
        if (icdOk && W.rng.chance(rd.chance || 0.35)) {
          a._resRiderCd = W.t + 5;
          resonanceTriggered = true;
          const tgt = rd.selfBuff ? a : d;
          if (C.alive(tgt)) {
            if (rd.status === 'burn' || rd.status === 'bleed' || rd.status === 'poison') {
              ST.addStatus(tgt, rd.status, rd.dur || 10, { per: 0.012, src: a.id });
            } else if (rd.status === 'leech') {
              C.setHp(a, Math.min(C.hpMax(a), C.hp(a) + Math.max(1, Math.round(dmg * 0.12))));
            } else {
              ST.addStatus(tgt, rd.status, rd.dur || 8);
            }
          }
          a.lastResonanceTrigger = { t: W.t, setId: resSet.setId, nameTh: resSet.nameTh, status: rd.status, descTh: rd.descTh, targetId: d.id, targetX: (!rd.selfBuff && d && Number.isFinite(d.x)) ? d.x : a.x, targetY: (!rd.selfBuff && d && Number.isFinite(d.y)) ? d.y : a.y, originX: a.x, originY: a.y, selfBuff: !!rd.selfBuff };
        }
      }

      if (!o.isPetAssist && !a.foe && a.pets && a.pets.length && C.alive(d) && CULT.activePets) {
        const actPets = CULT.activePets(a);
        if (actPets.length > 0 && (!a._petStrikeCd || W.t >= a._petStrikeCd || o.isSkill)) {
          a._petStrikeCd = W.t + 3;
          const allocs = CULT.petCommandAllocation ? CULT.petCommandAllocation(a) : actPets.map(p => ({ pet: p, share: 1 / actPets.length }));
          let assistM = 0;
          let hasVenom = !!(a.cult && (a.cult.sub === 'SWARM_GU_HIVE_MASTER' || a.cult.sub === 'SWARM_INSECT_EMPEROR'));
          let hasWhiteTiger = false, hasPhoenix = false, hasAzureDragon = false;
          for (let pi = 0; pi < allocs.length; pi++) {
            const pt = allocs[pi].pet, sh = allocs[pi].share || (1 / actPets.length);
            const fs = pt.fourSymbol || (CULT.FOUR_SYMBOL_BLOODLINES && CULT.FOUR_SYMBOL_BLOODLINES[pt.bloodlineTrait] ? pt.bloodlineTrait : null);
            const awkMult = fs ? 1.45 : (pt.sovereignAwakened ? 1.25 : 1.0);
            const pMult = (0.18 + 0.035 * (pt.tier || 1) + 0.012 * (pt.level || 1)) * awkMult * sh;
            const lineage = CULT.lineageCompanionSpec(pt.speciesId);
            assistM += pMult * (lineage ? C.lineageAssistPower(lineage, C.unitDist(a, d), d, W.t) : 1);
            if (pt.role === 'VENOM_SWARM' || pt.role === 'VENOM_STALKER') hasVenom = true;
            if (fs === 'WHITE_TIGER') hasWhiteTiger = true;
            if (fs === 'VERMILION_PHOENIX') hasPhoenix = true;
            if (fs === 'AZURE_DRAGON') hasAzureDragon = true;
            pt.exp = (pt.exp || pt.bondXp || 0) + 4;
            pt.bondXp = pt.exp;
            const prevFat = pt.fatigue || 0;
            pt.fatigue = clamp(prevFat + 1.2, 0, 100);
            if ((prevFat < 90 && pt.fatigue >= 90) || (prevFat < 95 && pt.fatigue >= 95)) ST.dirty(a);
            if (!CULT.isCuratedCompanion(pt) && pt.exp >= (pt.level || 1) * 25 && (pt.level || 1) < 9) {
              pt.level = (pt.level || 1) + 1;
              if (!pt.sovereignAwakened && !pt.fourSymbol) pt.growthStage = Math.min(3, Math.max(1, Math.ceil(pt.level / 3)));
              ST.dirty(a);
            }
          }
          if (a.cult && a.cult.path === 'BEAST_SOVEREIGN') assistM *= (a.cult.sub === 'MYRIAD_BEAST_PACK' ? 1.38 : 1.22);
          assistM = clamp(assistM, 0.12, 0.95);
          const petType = (sa.matk > sa.atk * 1.05) ? 'm' : 'p';
          const petElem = (actPets[0] && actPets[0].element) || 'NEUTRAL';
          const pRes = C.strike(W, f, a, d, { M: assistM, type: petType, pen: hasWhiteTiger ? 22 : 0, forced: true, noCounter: true, noReflect: true, noProc: true, isPetAssist: true, silent: true, skill: { element: petElem } });
          if (hasVenom && C.alive(d)) {
            ST.addStatus(d, 'poison', 10, { per: 0.012, src: a.id });
          }
          if (hasWhiteTiger && C.alive(d)) {
            ST.addStatus(d, 'bleed', 10, { per: 0.015, src: a.id });
            ST.addStatus(d, 'armorbreak', 10);
          }
          if (hasPhoenix && C.alive(d)) {
            ST.addStatus(d, 'burn', 10, { per: 0.015, src: a.id });
          }
          if (hasAzureDragon && a.cult && a.h && a.h.state) {
            const qm = CULT.qiMax(a);
            a.h.state.qi = Math.min(qm, (a.h.state.qi || 0) + qm * 0.04);
          }
          a.lastPetAssist = { t: W.t, count: actPets.length, petNames: actPets.map(x => x.nameTh), dmg: pRes.dmg || 0 };
        }
      }
      const aStance = ST.getActiveStanceSpec ? ST.getActiveStanceSpec(a) : null;
      if (aStance && aStance.lifestealBonus && dmg > 0 && !a.dead && !ST.has(a, 'stygianFreeze', W.t)) {
        const stMult = (ST.hasStanceFlowAmplifier && ST.hasStanceFlowAmplifier(a)) ? 1.15 : 1.0;
        const stLs = Math.max(1, Math.round(dmg * aStance.lifestealBonus * stMult));
        C.setHp(a, Math.min(C.hpMax(a), C.hp(a) + stLs));
        lifesteal += stLs;
      }

      if (f) {
        const fTac = C.ensureFightTac(f, W.t);
        f._unitFirstStrikeDone = f._unitFirstStrikeDone || fTac.unitFirstStrikeDone;
        if (!fTac.unitFirstStrikeDone[a.id] && !f._unitFirstStrikeDone[a.id]) {
          fTac.unitFirstStrikeDone[a.id] = true;
          f._unitFirstStrikeDone[a.id] = true;
          runPassiveProcs(W, f, a, d, 'onFirstStrike', dmg);
        }
      }
      runPassiveProcs(W, f, a, d, 'onHit', dmg);
      if (crit) runPassiveProcs(W, f, a, d, 'onCrit', dmg);
      if (!o.noReflect && !o.noCounter) runPassiveProcs(W, f, d, a, 'onStruck', dmg);
      if (killed) {
        runPassiveProcs(W, f, a, d, 'onKill', dmg);
        if (C.COMPOSABLE_ENGINE && C.COMPOSABLE_ENGINE.spreadContagionOnDeath) {
          C.COMPOSABLE_ENGINE.spreadContagionOnDeath(W, f, a, d);
        }
      }
      if (C.hp(d) <= C.hpMax(d) * 0.35 && C.alive(d)) runPassiveProcs(W, f, d, a, 'onLowHp', dmg);
    }
    C.observeLifeHit(W,f,a,d,o,{hit:true,dmg,crit,killed});
    return {
      hit: true, dmg, crit, killed, lifesteal, reflected,
      actualReceiverId: d.id,
      originalTargetId: originalTarget ? originalTarget.id : d.id,
      intercepted: !!interceptInfo,
      interceptKind: interceptInfo ? interceptInfo.kind : null,
      tacticalRelation: tac ? tac.relation : 'NEUTRAL',
      resonanceTriggered
    };
  };
  /* ---------- Patch v3.0.0: Cognitive Role Inference, 5 Archetypes & Tactical Priority Score (TPS) ---------- */
  C.inferCombatRole = u => {
    if (!u) return "FIGHTER";
    const tl = (u.cult && Array.isArray(u.cult.techs)) ? u.cult.techs.length : 0;
    const eqW = u.equip ? u.equip.WEAPON : (u.weaponType || null);
    const pVer = u._passVer || 0;
    if (u._roleCache && u._roleCache.pVer === pVer && u._roleCache.tl === tl && u._roleCache.eqW === eqW && u._roleCache.path === (u.cult && u.cult.path)) return u._roleCache.role;
    const SK = SKs();
    const list = SK && SK.list ? SK.list(u) : (u.skl || []);
    let role = "FIGHTER";
    const hasHeal = list.some(p => p && (p.arch === 'heal' || p.arch === 'harmonize' || p.heal > 0));
    if (hasHeal || (u.cult && ['SAGE_SUPPORT', 'LEG_TRIAGE_MERIDIAN', 'TRANS_CONSTELLATION_RELAY'].includes(u.cult.path))) {
      role = 'HEALER';
    } else {
      const wp = SK && SK.weaponTacticalProfile ? SK.weaponTacticalProfile(u) : null;
      const isTankSub = u.cult && ['BODY', 'GOD'].includes(u.cult.path) && (wp && wp.reachClass !== 'RANGED_KITE');
      const hasGuard = list.some(p => p && (p.arch === 'guard' || p.arch === 'shield' || p.taunt || p.action === 'APPLY_TAUNT'));
      if (isTankSub || hasGuard || (u.isGateBeast && (u.fourSymbol === 'BLACK_TORTOISE' || u.bloodlineTrait === 'IRON_CARAPACE'))) role = 'TANK';
      else if (wp && wp.reachClass === 'RANGED_KITE') role = 'CASTER';
      else if (u.cult && ['ASTRAL_STAR', 'ARRAY_TALISMAN', 'HEART_SOUL'].includes(u.cult.path)) role = 'CASTER';
      else if (u.cult && u.cult.path === "DEMON") role = "ASSASSIN";
    }
    u._roleCache = { pVer, tl, eqW, path: u.cult && u.cult.path, role };
    return role;
  };

  C.resolveCognitiveArchetype = u => {
    if (!u) return 'HONORABLE_DUELLIST';
    if (u.kind === 'beast' || u.wild || (u.isGateBeast && !u.fourSymbol)) return 'INSTINCTIVE_BEAST';
    if (u.foe) {
      const nm = String(u.name || u.nameTh || '');
      if (/มือสังหาร|เงา|ลอบ|มาร|โจร/.test(nm)) return 'CUNNING_ASSASSIN';
      if (/คลั่ง|อสูร|โลหิต/.test(nm)) return 'BLOODTHIRSTY_BERSERKER';
      if (u.boss || /หัวหน้า|แม่ทัพ|ผู้อาวุโส|ค่ายกล/.test(nm)) return 'GRAND_TACTICIAN';
      return 'HONORABLE_DUELLIST';
    }
    const aggr = E(u, 'personality.aggression');
    const inte = E(u, 'personality.integrity');
    const tact = (E(u, 'intellect.planning') * 0.40 + E(u, 'intellect.judgement') * 0.35 + E(u, 'personality.rationality') * 0.25) || 50;
    const path = u.cult && u.cult.path;
    const stealthSk = (u.h && u.h.skills && u.h.skills.stealth) || 0;
    if (['STRATEGY_GOVERNANCE', 'ARRAY_TALISMAN', 'ASTRO_DIVINATION', 'CHRONO_EPOCH'].includes(path) || tact >= 72) return 'GRAND_TACTICIAN';
    if (['SHADOW_SAMURAI', 'NINPO_SHADOW', 'VENOM_GU', 'VOID_SPACE'].includes(path) || stealthSk >= 25 || (inte < 42 && tact >= 52)) return 'CUNNING_ASSASSIN';
    if (aggr >= 72 || ['DEMON', 'DEVOURING_FLESH', 'ARENA_GLORY'].includes(path)) return (tact >= 62 ? 'CUNNING_ASSASSIN' : 'BLOODTHIRSTY_BERSERKER');
    return 'HONORABLE_DUELLIST';
  };

  /* คำนวณคะแนนความสำคัญของเป้าหมาย (Tactical Priority Score - TPS) โดยไม่กิน W.rng */
  C.computeTargetPriorityScore = (W, f, a, cand, opts) => {
    if (!a || !cand || !C.alive(cand)) return -9999;
    opts = opts || {};
    const ST = STs(), tNow = (W && W.t != null) ? W.t : 0;
    const aTac = C.ensureUnitTac(a);
    const arch = aTac.archetype || C.resolveCognitiveArchetype(a);
    const role = C.inferCombatRole(cand);
    const dist = Number.isFinite(opts.dist) ? opts.dist : C.unitDist(a, cand);
    const candHpR = hpFrac(cand);
    const candDef = (ST.get(cand).def + ST.get(cand).mdef) * 0.5;
    const isChanneling = !!((cand.act && cand.act.ctx && cand.act.ctx.channeling) || ST.has(cand, 'channeling', tNow));
    const hasBleedOrMark = !!(cand.sx && cand.sx.some(x => x.until > tNow && (['bleed', 'burn', 'poison'].includes(x.k) || (C.COMPOSABLE_ENGINE && C.COMPOSABLE_ENGINE.MARK_KEYS.includes(x.k)))));

    // 1. Active Taunt Check (Forced engagement or heavy priority multiplier)
    const tauntSx = ST.statusOf(a, 'taunted', tNow) || ST.statusOf(a, 'taunt', tNow);
    if (tauntSx && tauntSx.taunterId === cand.id) {
      return 9500 - dist * 10;
    }

    // 2. Role Base Value weighted by Cognitive Archetype
    let roleScore = role === 'HEALER' ? 165 : role === 'CASTER' ? 140 : role === 'ASSASSIN' ? 130 : role === 'FIGHTER' ? 105 : 65;
    if (arch === 'CUNNING_ASSASSIN') {
      if (role === 'HEALER' || role === 'CASTER') roleScore += 55;
      if (role === 'TANK') roleScore -= 25;
    } else if (arch === 'BLOODTHIRSTY_BERSERKER') {
      roleScore = 100 + (1 - candHpR) * 140 + (hasBleedOrMark ? 45 : 0);
    } else if (arch === 'HONORABLE_DUELLIST') {
      const myPow = C.power(a), cPow = C.power(cand);
      const parity = 1 - Math.min(1, Math.abs(myPow - cPow) / Math.max(20, myPow));
      roleScore = 110 + parity * 75;
    } else if (arch === 'GRAND_TACTICIAN') {
      if (isChanneling) roleScore += 110;
      if (hasBleedOrMark || (C.COMPOSABLE_ENGINE && C.COMPOSABLE_ENGINE.getActiveElementalAuras(cand, tNow).length > 0)) roleScore += 55;
    } else if (arch === 'INSTINCTIVE_BEAST') {
      roleScore = 100 + (hasBleedOrMark ? 40 : 0);
    }

    // 3. Current Threat & Channel Interrupt Priority
    let threatScore = isChanneling ? 120 : 0;
    if (cand.lastHurtBy === a.id || a.lastHurtBy === cand.id) threatScore += 28;
    if (!a.foe && Array.isArray(a.destinyThreads) && a.destinyThreads.some(th => th && th.type === 'BLACK_THREAD' && (th.aId === cand.id || th.bId === cand.id))) {
      threatScore += 65; // คู่อาฆาตด้ายดำ
    }

    // 4. Vulnerability Score (Low HP Focus Fire & Low Defense)
    let vulnScore = (1 - candHpR) * 85 + (candHpR < 0.30 ? 75 : 0) + clamp(120 - candDef * 0.4, 0, 50);

    // 5. Obstruction & Pathing Cost (Preserving the Tank Role in Chokepoints)
    // If a Tank with active ZoC stands between attacker and a backline target, bypassing the tank incurs a heavy pathing penalty
    let obstructionPenalty = 0;
    if (f && role !== 'TANK' && dist > 1.85) {
      const los = C.checkLineOfSight(W, f, a, cand, { requiresLoS: true });
      if (los.terrainBlocked) obstructionPenalty += 1.4;
      if (los.blockerUnit) {
        // If attacker only has melee/LoS moves, the tank blocking the corridor makes the backliner much harder to reach
        obstructionPenalty += 1.25;
      }
    }
    // Conversely, if candidate IS the Tank standing right in front of attacker (blocking the way), boost its score so AI clears the blocker!
    if (role === 'TANK' && dist <= 1.85 && C.unitZoCRadius(cand) > 0) {
      roleScore += 55;
    }

    // 6. Hysteresis bonus to prevent erratic every-tick target ping-pong
    const curTargetBonus = (aTac.lastTargetId === cand.id && aTac.targetLockUntil > tNow) ? 42 : 0;
    const distWeight = arch === 'INSTINCTIVE_BEAST' ? 0.65 : arch === 'CUNNING_ASSASSIN' ? 0.22 : 0.35;
    const denom = 1.0 + dist * distWeight + obstructionPenalty;
    const noise = (C.tacHash01(W, f, a.id, cand.id, Math.floor(tNow / 4)) - 0.5) * 6.0;
    return ((roleScore + threatScore + vulnScore + curTargetBonus) / denom) + noise;
  };

  /* ประเมินช่วงระยะของวิชาที่พร้อมใช้ในปัจจุบัน และเลือกเป้าหมายที่ดีที่สุด */
  C.evaluateTacticalEngagement = (W, f, u, ctx) => {
    const SK = SKs(), ST = STs(), tNow = (W && W.t != null) ? W.t : 0;
    if (u && u._sameTickEval && u._sameTickEval.t === tNow && u._sameTickEval.fid === (f && f.id) && u._sameTickEval.out && u._sameTickEval.out.target && C.alive(u._sameTickEval.out.target)) return u._sameTickEval.out;
    const uTac = C.ensureUnitTac(u);
    const enemies = C.enemies(W, f, u.id).filter(x => !x.hidden && !x.away && C.alive(x));
    if (!enemies.length) return { target: null, desiredRange: 1.7, readyMoves: [], canHealAlly: false };

    // Check if unit is forced by active taunt
    const tauntSx = ST.statusOf(u, 'taunted', tNow) || ST.statusOf(u, 'taunt', tNow);
    let taunter = (tauntSx && (tauntSx.taunterId || tauntSx.src)) ? enemies.find(e => e.id === (tauntSx.taunterId || tauntSx.src)) : enemies.find(e => ST.has(e, 'taunt', tNow));

    // Gather ready moves & their spatial ranges
    const list = SK && SK.list ? SK.list(u) : (u.skl || []);
    const qi = u.foe ? 1e9 : (u.h && u.h.state && u.h.state.qi != null ? u.h.state.qi : 1e9);
    const cds = (ctx && ctx.cds) || {};
    const readyMoves = [];
    let canHealAlly = false;
    let maxOffRange = 0, minOffRange = Infinity;

    if (!ST.has(u, 'silence', tNow)) {
      for (const p of list) {
        if ((cds[p.id] || 0) > tNow) continue;
        if (p.tech && p.tech !== p.id && (cds['TECH_GCD:' + p.tech] || 0) > tNow) continue;
        if (!u.foe && g.MARTIAL && g.MARTIAL.skillEfficiency(u, p) <= 0) continue;
        const cost = u.foe ? 0 : SK.qiCost(u, p);
        if (qi < cost) continue;
        const sp = p.range || (SK.resolveMoveSpatialSpec ? SK.resolveMoveSpatialSpec(p, u) : { min: 0, max: 1.8 });
        if (uTac.pacingUntil > tNow && sp.bandIndex >= 4) continue; // AI Tactical Pacing Rhythm
        readyMoves.push({ move: p, spec: sp });
        if (p.arch === 'heal' || p.arch === 'harmonize') {
          const ally = lowestAlly(W, f, u);
          const lowR = ally ? Math.min(hpFrac(u), hpFrac(ally)) : hpFrac(u);
          if (lowR < 0.72) canHealAlly = true;
        } else if (!p.self && !p.team) {
          if (sp.max > maxOffRange) maxOffRange = sp.max;
          if (sp.min < minOffRange) minOffRange = sp.min;
        }
      }
    }

    // Select target: keep locked target unless expired, dead, unreachable/stuck, or critical interrupt/taunt appears
    let chosen = taunter || null;
    if (!chosen && enemies.length === 1) {
      chosen = enemies[0];
    }
    if (!chosen) {
      let bestCand = null, bestTps = -Infinity, curT = null, curTps = -Infinity;
      const curTid = ctx && ctx.target;
      for (const en of enemies) {
        const d = C.unitDist(u, en);
        const tps = C.computeTargetPriorityScore(W, f, u, en, { dist: d });
        if (en.id === curTid) { curT = en; curTps = tps; }
        if (tps > bestTps) {
          bestTps = tps;
          bestCand = en;
        }
      }
      if (curT && uTac.targetLockUntil > tNow && uTac.stuckTicks < 4) {
        // Switch early only if new candidate is significantly higher priority (e.g. channeling ultimate or low HP execute)
        chosen = (bestCand && bestCand.id !== curT.id && bestTps > curTps + 55) ? bestCand : curT;
      } else {
        chosen = bestCand || enemies[0];
      }
    }

    if (chosen && ctx) {
      if (ctx.target && ctx.target !== chosen.id) {
        const ft = C.ensureFightTac(f, tNow);
        ft.stats.targetSwitches = (ft.stats.targetSwitches || 0) + 1;
        const whySwitch = taunter ? 'ถูกยั่วยุดึงความสนใจ'
          : ((chosen.act && chosen.act.ctx && chosen.act.ctx.channeling) ? 'พุ่งเป้าขัดจังหวะการร่ายวิชา'
          : (hpFrac(chosen) < 0.30 ? 'มุ่งปิดฉากเป้าหมายที่บาดเจ็บหนัก' : 'ปรับเป้าหมายตามยุทธวิธี'));
        u.lastTargetSwitch = { t: tNow, fromId: ctx.target, toId: chosen.id, reasonTh: whySwitch };
        if (ft.stats.targetSwitches <= 8) {
          C.recordTacticalHighlight(W, f, 'TARGET_SWITCH', C.name(u) + ' เบนเป้าหมายไปหา ' + C.name(chosen) + ' (' + whySwitch + ')', {
            actorId: u.id, targetId: chosen.id, reasonTh: whySwitch
          });
        }
      }
      ctx.target = chosen.id;
      if (uTac.lastTargetId !== chosen.id || uTac.targetLockUntil <= tNow) {
        if (uTac.lastTargetId !== chosen.id) uTac.stuckTicks = 0;
        uTac.lastTargetId = chosen.id;
        uTac.targetLockUntil = tNow + 8;
      }
    }

    const wp = (SK && SK.weaponTacticalProfile) ? SK.weaponTacticalProfile(u) : null;
    const baseEngage = (wp && uTac.closedOnBy !== (chosen && chosen.id)) ? (wp.engageRange || 1.7) : 1.7;
    const desiredRange = maxOffRange > 0 ? Math.max(baseEngage, maxOffRange) : baseEngage;
    return {
      target: chosen,
      desiredRange,
      minReadyRange: Number.isFinite(minOffRange) ? minOffRange : 0,
      readyMoves,
      canHealAlly
    };
  };

  /* ---------- เลือกท่า ---------- */
  function chooseSkill(W, f, a, d, ctx, opts) {
    opts = opts || {};
    const SK = SKs(), ST = STs(); if (ST.has(a, 'silence')) return null;
    const list = SK.list(a); if (!list.length) return null;
    const sa = ST.get(a), hpR = hpFrac(a), nonlethal = !f.serious, qi = a.foe ? 1e9 : (a.h.state.qi == null ? 1e9 : a.h.state.qi);
    const en = C.enemies(W, f, a.id), near = en.filter(x => d && Math.hypot(x.x - d.x, x.y - d.y) < 2.6).length;
    const aggr = a.foe ? 0.2 : (E(a, 'personality.aggression') - 50) / 200, caut = a.foe ? 0 : (E(a, 'personality.caution') - 50) / 200;
    const basicStat = Math.max(sa.atk, sa.matk), self = C.power(a), td = d ? ST.get(d) : sa, tdp = d ? C.power(d) : self;
    const targetShielded = d ? (!!shieldOf(d) || ST.has(d, 'guardUp')) : false;
    const paTac = SK.weaponTacticalProfile ? SK.weaponTacticalProfile(a) : null;
    const pdTac = (d && SK.weaponTacticalProfile) ? SK.weaponTacticalProfile(d) : null;
    const aTac = C.ensureUnitTac(a);
    const curDist = (d && Number.isFinite(a.x) && Number.isFinite(d.x)) ? Math.hypot(a.x - d.x, a.y - d.y) : 1.5;
    let best = null, bs = 0.78; ctx.cds = ctx.cds || {};
    for (const p of list) {
      if ((ctx.cds[p.id] || 0) > W.t) continue;
      if (p.tech && (ctx.cds['TECH_GCD:' + p.tech] || 0) > W.t) continue;
      if (!a.foe && g.MARTIAL && g.MARTIAL.skillEfficiency(a, p) <= 0) continue;
      const isZeroQiSamurai = !!(CULT.isZeroQiSamurai && CULT.isZeroQiSamurai(a));
      const spareQi = (!a.foe && a.ext && a.ext.spareQiReserve) || 0;
      const cost = (a.foe || isZeroQiSamurai) ? 0 : SK.qiCost(a, p); if (qi + spareQi < cost) continue;
      const samStaminaCost = (!a.foe && isZeroQiSamurai && (p.costPct || 0) > 0) ? Math.min(4, Math.max(1, Math.round((p.costPct || 0) * 0.25))) : 0;
      if (samStaminaCost > 0 && ((a.h && a.h.state && a.h.state.energy) || 0) < samStaminaCost) continue;
      const mSpec = (SK.resolveMoveSpatialSpec ? SK.resolveMoveSpatialSpec(p, a) : null) || p.range || { min: 0, max: 2.0, bandIndex: 1 };
      // AI Tactical Pacing Rhythm: prevent back-to-back Band 4 spam on foes
      if (a.foe && aTac.pacingUntil > W.t && mSpec.bandIndex >= 4) continue;
      // Enforce spatial range boundaries when positions are live on the battlefield
      const isSelfOrTeam = !!(p.self || p.team || ['heal', 'support', 'buff', 'summon', 'guard', 'shield', 'counter', 'evade', 'stanceShift'].includes(p.arch));
      if (!isSelfOrTeam && d && Number.isFinite(a.x) && Number.isFinite(d.x) && !opts.ignoreRange) {
        if (curDist > mSpec.max + 0.45 && !mSpec.isGapCloser) continue;
        if (mSpec.min >= 1.2 && curDist < mSpec.min * 0.75 && list.length > 1) continue;
        if (mSpec.requiresLoS && !mSpec.ignoresObstacles && C.checkLineOfSight(W, f, a, d, mSpec).terrainBlocked) continue;
      }
      if (p.arch === 'forbid' && (nonlethal || (hpR > 0.45 && !(tdp > self * 1.5)))) continue;
      if (p.drawback && p.drawback.staminaCost && !a.foe && (a.h.state.energy || 0) < samStaminaCost + p.drawback.staminaCost + 8) continue;
      const syn = (!a.foe && g.MARTIAL && g.MARTIAL.skillSynergy) ? g.MARTIAL.skillSynergy(a, p) : null;
      const effWind = Math.max(2, (p.wind || 4) + (syn ? syn.windDelta : 0));
      const elemInter = g.ELEM ? g.ELEM.resolveCombatInteraction(a, d, p) : null;
      const elemDmgMult = elemInter ? elemInter.totalDamageMult : 1;
      let sc = 0; const stat = p.type === 'p' ? sa.atk : sa.matk, rel = stat / Math.max(1, basicStat), mas = a.foe ? 1 : SK.mastery(a, p);
      if (p.M) { const dmgEq = p.M * elemDmgMult * (p.hits || 1) * rel * mas * (p.aoe ? Math.max(1, near) : 1) + (p.dot || 0) * elemDmgMult * (syn ? syn.dotMult : 1) * rel * 0.8; sc = dmgEq * (4 / Math.max(3, effWind)) * 0.62; sc += aggr * 0.5; }
      if (p.arch === 'pierce') sc += clamp(td.def / Math.max(1, td.mdef), 0.5, 2) * 0.4;
      if (p.arch === 'control') sc += (ST.has(d, 'stun') || ST.has(d, 'silence') || ST.has(d, 'slow') ? 0.15 : 1.35) * (tdp > self * 0.5 ? 1 : 0.5);
      if (p.arch === 'dot') sc += (d.sx && d.sx.some(x => SK.STATUS[x.k] && SK.STATUS[x.k].dot && x.until > W.t) ? -1.5 : 0.7) + (hpFrac(d) > 0.5 ? 0.4 : -0.4);
      if (p.arch === 'drain') sc += (1 - hpR) * 1.6;
      if (p.arch === 'burst') sc += (hpFrac(d) > 0.35 ? 0.4 : -0.6) + aggr;
      if (p.arch === 'counter') sc = ST.has(a, 'counter') ? 0 : (1.1 + caut) * (hpR < 0.95 ? 1.15 : 0.5) + (tdp > self * 0.8 ? 0.55 : 0);
      if (p.arch === 'guard' || p.arch === 'shield') sc = (ST.has(a, 'guardUp') ? 0 : (1 - hpR) * 4.2 + caut * 1.4 - 0.5);
      if (p.arch === 'execute') sc += (hpFrac(d) < 0.45 ? 1.4 : -0.2) + aggr * 0.6;
      if (p.arch === 'snipe' || p.arch === 'charge') sc += clamp(td.def / Math.max(1, td.mdef), 0.5, 1.8) * 0.35;
      if (p.arch === 'heal') {
        const maxHealR = p.globalRange ? 999 : Math.max(6.5, (mSpec.max || 4.5) * 1.8);
        const ally = lowestAlly(W, f, a, maxHealR);
        const lowestRatio = ally ? Math.min(hpR, hpFrac(ally)) : hpR;
        sc = lowestRatio < 0.72 ? (0.72 - lowestRatio) * 11 : 0;
        if (lowestRatio < 0.38) sc += 3.5;
      }
      if (p.arch === 'support' || p.arch === 'buff') {
        const allies = C.alliesOf(W, f, a.id);
        const buffKind = p.grantBuff || (p.support && p.support.kind) || 'morale';
        const needBuff = allies.some(u => !(ST.has(u, buffKind) || (ST.hasBuff && ST.hasBuff(u, buffKind, W.t))));
        sc = needBuff ? (allies.length > 1 ? 2.8 : 1.2) + aggr * 0.4 : 0.2;
      }
      if (p.arch === 'summon') {
        const allies = C.alliesOf(W, f, a.id);
        const hasSummon = allies.some(u => u.summonerId === a.id);
        sc = hasSummon ? 0 : (2.4 + (en.length > 1 ? 1.0 : 0.3) + caut * 0.8);
      }
      if (p.arch === 'channel') {
        sc = ctx.channeling ? 0 : (sc * 0.5 + 1.8 + (hpR > 0.4 ? 0.5 : -0.5) + aggr * 0.5);
      }
      if (p.arch === 'evade') sc = (ST.has(a, 'evadeUp') ? 0 : (hpR < 0.5 ? (0.5 - hpR) * 5 : 0) + (en.length > 2 ? 0.8 : 0) + caut);
      if (p.arch === 'blink') sc += (ST.has(a, 'astralMirage') ? 0.4 : 1.8) + (hpR < 0.65 ? 1.2 : 0.5) + aggr * 0.5;
      if (p.arch === 'command') {
        const allies = C.alliesOf(W, f, a.id);
        sc += 1.4 + Math.min(2.2, allies.length * 0.55) + (targetShielded && p.shatterShield ? 1.8 : 0);
      }
      if (p.arch === 'harmonize') {
        const maxHealR = p.globalRange ? 999 : Math.max(7.5, (mSpec.max || 4.5) * 2.0);
        const ally = lowestAlly(W, f, a, maxHealR);
        const lowestRatio = ally ? Math.min(hpR, hpFrac(ally)) : hpR;
        sc += 1.5 + (lowestRatio < 0.85 ? (0.85 - lowestRatio) * 6.5 : 0.6);
      }
      if (p.arch === 'karmaReversal') {
        const hasDebuff = a.sx && a.sx.some(x => ['burn', 'bleed', 'poison', 'slow', 'weaken', 'blind', 'armorbreak', 'mdefbreak', 'exposed'].includes(x.k) && x.until > W.t);
        sc += (hasDebuff ? 2.6 : 1.2) + (1 - hpR) * 2.2 + aggr * 0.6;
      }
      if (p.arch === 'forbid' || p.arch === 'sacrificeOverdrive') sc += (hpR < 0.45 ? 2.2 : 0.65) + aggr + (tdp > self * 1.3 ? 1.1 : 0);
      if (p.arch === 'markPrimer') {
        const curMarks = C.COMPOSABLE_ENGINE ? C.COMPOSABLE_ENGINE.totalMarksOn(d, W.t) : 0;
        sc += curMarks < 3 ? (1.85 - curMarks * 0.35) : 0.25;
      }
      if (p.arch === 'markDetonate') {
        const curMarks = C.COMPOSABLE_ENGINE ? C.COMPOSABLE_ENGINE.totalMarksOn(d, W.t) : 0;
        const hasDots = d.sx && d.sx.some(x => ['burn', 'bleed', 'poison', 'curse', 'venomSeed'].includes(x.k) && x.until > W.t);
        sc += curMarks >= 2 ? (1.4 + curMarks * 0.65) : (hasDots ? 1.55 : -0.4);
      }
      if (p.arch === 'elementalFusion') {
        const hasReactable = (C.COMPOSABLE_ENGINE && C.COMPOSABLE_ENGINE.getActiveElementalAuras && C.COMPOSABLE_ENGINE.getActiveElementalAuras(d, W.t).length > 0) || (d.sx && d.sx.some(x => ['burn', 'chill', 'slow', 'poison', 'bleed', 'mdefbreak', 'armorbreak', 'paralyze'].includes(x.k) && x.until > W.t));
        sc += hasReactable ? 2.15 : 0.55;
      }
      if (p.arch === 'stanceShift') {
        sc += (ST.has(a, 'comboReady') ? -0.8 : 1.75) + aggr * 0.4;
      }
      if (p.arch === 'chainRicochet' || p.arch === 'wave') {
        sc += Math.min(2.2, Math.max(0.5, near * 0.65));
      }
      if (p.arch === 'tetherLink') {
        const allies = C.alliesOf(W, f, a.id);
        sc += (allies.length > 1 || en.length > 1) ? 1.85 : 0.75;
      }
      if (p.arch === 'statusTransmute') {
        const enemyHasBuff = d.sx && d.sx.some(x => SK.STATUS[x.k] && SK.STATUS[x.k].isBuff && x.until > W.t);
        const selfHasDebuff = a.sx && a.sx.some(x => ['burn', 'bleed', 'poison', 'slow', 'weaken', 'curse'].includes(x.k) && x.until > W.t);
        sc += (enemyHasBuff ? 1.8 : 0.4) + (selfHasDebuff ? 1.6 : 0.3);
      }
      if (ST.has(a, 'comboReady') && (p.M || 0) > 0 && p.arch !== 'stanceShift') {
        sc += 1.25;
      }
      // Tactical role bonuses & Counter-Weapon AI (v2.0.5 Pillar B)
      if (p.shatterShield && targetShielded) sc += 3.2;
      if (paTac && pdTac) {
        const pa = paTac, pd = pdTac;
        if ((pd.reachClass === 'RANGED_KITE' || pd.reachClass === 'LONG_POLEARM') && ['charge', 'evade', 'flurry'].includes(p.arch)) {
          sc += 1.45; // Prioritize gap-closers & lightness techniques against polearms and ranged kiters
        }
        if (pa.reachClass === 'HEAVY_BREAKER' && (targetShielded || pd.hasDefenseTech) && ['strike', 'execute', 'pierce', 'burst'].includes(p.arch)) {
          sc += 1.65; // Heavy weapon prioritizes guard-shattering strikes against shielded/defensive foes
        }
        if (pa.reachClass === 'LONG_POLEARM' && (pd.reachClass === 'SHORT_SWIFT' || pd.reachClass === 'HEAVY_BREAKER') && ['pierce', 'sweep', 'control'].includes(p.arch)) {
          sc += 0.95; // Polearm prioritizes reach control & first-strike thrusts
        }
        if (pa.reachClass === 'RANGED_KITE' && a._closedOnBy !== d.id && ['snipe', 'barrage', 'blast', 'channel'].includes(p.arch)) {
          sc += 1.15; // Ranged weapon capitalizes on kiting window
        }
      }
      if (p.aiRole === 'anti_armor' && td.def > td.mdef * 1.1) sc += 0.7;
      if (p.aiRole === 'finisher' && hpFrac(d) < 0.45) sc += 1.1;
      if (p.aiRole === 'opener' && hpFrac(d) > 0.75) sc += 0.6;
      if (p.aiRole === 'sustain' && (hpR < 0.65 || (!a.foe && qi < CULT.qiMax(a) * 0.45))) sc += 1.6;
      const archMeta = SK.ARCH && SK.ARCH[p.arch];
      const offensivePayload = archMeta
        ? archMeta.off === true
        : ((p.M || 0) > 0 || (p.dot || 0) > 0 || !!p.ctrl);
      if (offensivePayload && elemInter && elemInter.counterRelation === 'COUNTER_ADVANTAGE') sc += 0.38;
      else if (offensivePayload && elemInter && elemInter.counterRelation === 'RESISTED') sc -= 0.25;
      // v3.0.0 Spatial & Tactical scoring adjustments
      if (mSpec.isGapCloser && curDist > 1.85) sc += 1.65;
      if (mSpec.isRetreat && curDist <= 1.35 && paTac && paTac.reachClass === 'RANGED_KITE') sc += 2.10;
      if (curDist <= 1.30 && paTac && paTac.reachClass === 'RANGED_KITE' && mSpec.max <= 1.65 && (p.knockback || p.ctrl)) sc += 2.25;
      if (d && ((d.act && d.act.ctx && d.act.ctx.channeling) || ST.has(d, 'channeling')) && (p.ctrl === 'stun' || p.ctrl === 'silence' || p.poiseDamage > 0 || p.action === 'POISE_BREAK')) {
        sc += 2.80; // Channel interrupt priority
      }
      // Preserve the existing weapon-type synergy preference for utility/support skills too.
      if (syn && syn.matched) sc += 0.28;
      const noise01 = opts.pureEval ? C.tacHash01(W, f, a.id, p.id, W.t) : (W.rng ? W.rng.next() : 0.5);
      sc *= 0.92 + noise01 * 0.16;
      if (sc > bs) { bs = sc; best = p; }
    }
    return best;
  }
  C.chooseSkill = chooseSkill;
  function lowestAlly(W, f, a, maxRange) {
    const side = C.sideOf(f, a.id) === 'A' ? f.A : f.B;
    let w = null, m = 2;
    const isActiveFight = !!(f && f.id && W && Array.isArray(W.fights) && W.fights.includes(f));
    const lim = (isActiveFight && Number.isFinite(maxRange) && maxRange > 0) ? maxRange : Infinity;
    side.forEach(id => {
      const u = C.unit(W, id);
      if (!C.alive(u) || u.id === a.id) return;
      if (Number.isFinite(a.x) && Number.isFinite(u.x) && C.unitDist(a, u) > lim) return;
      const r = hpFrac(u);
      if (r < m) { m = r; w = u; }
    });
    return w;
  }
  function useSkill(W, f, a, d, p, ctx) {
    const old=C.lifeStatusContext;
    if(W && W.byId && a) C.lifeStatusContext={W,f,actor:a};
    try { return useSkillImpl(W,f,a,d,p,ctx); } finally { C.lifeStatusContext=old; }
  }
  function useSkillImpl(W, f, a, d, p, ctx) {
    if (W && (W.h || W.foe) && f && (f.h || f.foe) && a && a.id && (!p || !p.id)) {
      const realW = d || { t: (g.STATS && g.STATS.now) || 0, rng: { chance: () => false, next: () => 0.5 }, byId: {} };
      const realA = W;
      const realD = f;
      const realP = a;
      W = realW;
      a = realA;
      d = realD;
      p = realP;
      f = { id: 0, serious: false, A: [a.id], B: [d.id] };
    }
    ctx = ctx || (a && a.act && a.act.ctx) || {};
    const SK = SKs(), ST = STs(), sa = ST.get(a);
    const elemInter = g.ELEM ? g.ELEM.resolveCombatInteraction(a, d, p) : null;
    p = Object.assign({}, p, {
      elementAccAdd: elemInter ? elemInter.accBonus : 0,
      elementControlChanceMult: elemInter ? elemInter.controlChanceMult : 1
    });
    const syn = (!a.foe && g.MARTIAL && g.MARTIAL.skillSynergy) ? g.MARTIAL.skillSynergy(a, p) : null;
    const elemDmgMult = elemInter ? elemInter.totalDamageMult : 1;
    const elemHealMult = elemInter && elemInter.healSupportMult ? elemInter.healSupportMult : 1;
    const masBase = a.foe ? 1 : (SK.masteryBase ? SK.masteryBase(a, p) : 1);
    if (!a.foe && g.MARTIAL) {
      const efficiency = g.MARTIAL.skillEfficiency(a, p);
      if (!efficiency) return;
      const dMult = efficiency * (syn ? syn.dmgMult : 1) * elemDmgMult;
      const shMult = efficiency * (syn ? syn.shieldMult : 1) * elemHealMult;
      const hlMult = efficiency * (syn ? syn.healMult : 1) * elemHealMult;
      const dtMult = efficiency * (syn ? syn.dotMult : 1);
      p = Object.assign({}, p, {
        M: p.M * efficiency,
        synDmgMult: (syn ? syn.dmgMult : 1) * elemDmgMult,
        shield: (p.shield || 0) * shMult,
        heal: (p.heal || 0) * hlMult,
        dot: (p.dot || 0) * dtMult * elemDmgMult,
        pen: (p.pen || 0) + (syn ? syn.penAdd : 0),
        critAdd: (p.critAdd || 0) + (syn ? syn.critAdd : 0),
        critDmgAdd: (p.critDmgAdd || 0) + (syn ? syn.critDmgAdd : 0),
        wind: Math.max(2, (p.wind || 3) + (syn ? syn.windDelta : 0)),
        qiRestorePct: (p.qiRestorePct || 0) + (syn ? syn.qiRestorePct : 0)
      });
      if (p.support && syn && syn.extraSupportDur) {
        p.support = Object.assign({}, p.support, { dur: (p.support.dur || 14) + syn.extraSupportDur });
      }
      if (p.channel && typeof p.channel === 'object') {
        p.channel = Object.assign({}, p.channel, { tickM: p.channel.tickM * dMult * masBase, finishM: p.channel.finishM * dMult * masBase });
      }
    } else if (a.foe) {
      // Foes do not use MARTIAL efficiency, but their species/technique element
      // must still modify real damage rather than remaining a UI-only matchup.
      p.synDmgMult = (p.synDmgMult || 1) * elemDmgMult;
      p.dot = (p.dot || 0) * elemDmgMult;
      if (p.shield) p.shield = (p.shield || 0) * elemHealMult;
      if (p.heal) p.heal = (p.heal || 0) * elemHealMult;
      if (p.channel && typeof p.channel === 'object') {
        p.channel = Object.assign({}, p.channel, {
          tickM: p.channel.tickM * elemDmgMult,
          finishM: p.channel.finishM * elemDmgMult
        });
      }
    }
    ctx.cds = ctx.cds || {};
    ctx.cds[p.id] = W.t + Math.max(Math.round(p.cd * 0.5), Math.round(p.cd * 100 / sa.cast));
    if (p.tech) {
      ctx.cds['TECH_GCD:' + p.tech] = W.t + Math.max(2, Math.round((p.wind || 3) * 80 / sa.cast));
    }
    if (!a.foe) {
      const isZeroQiSamurai = !!(CULT.isZeroQiSamurai && CULT.isZeroQiSamurai(a));
      const rawCost = isZeroQiSamurai ? 0 : SK.qiCost(a, p);
      const cost = Math.max(0, Math.round(rawCost * (elemInter ? elemInter.costMult : 1)));
      if (isZeroQiSamurai) {
        a.h.state.qi = 0;
        const samStaminaCost = (p.costPct || 0) > 0 ? Math.min(4, Math.max(1, Math.round((p.costPct || 0) * 0.25))) : 0;
        if (samStaminaCost > 0) a.h.state.energy = Math.max(0, (a.h.state.energy || 0) - samStaminaCost);
      } else {
        const curQi = a.h.state.qi == null ? cost : a.h.state.qi;
        if (curQi < cost && a.ext && a.ext.spareQiReserve > 0) {
          const draw = Math.min(a.ext.spareQiReserve, cost - curQi);
          a.ext.spareQiReserve = Math.max(0, +(a.ext.spareQiReserve - draw).toFixed(2));
          a.h.state.qi = Math.max(0, curQi + draw - cost);
        } else {
          a.h.state.qi = Math.max(0, curQi - cost);
        }
      }
      const techId = p.tech || p.id;
      const masGain = syn ? syn.masteryMult : 1;
      W._inSkillCast = true;
      try {
        if (SK.gainMastery) SK.gainMastery(W, a, techId, masGain);
        else { a.cult.tm = a.cult.tm || {}; a.cult.tm[techId] = (a.cult.tm[techId] || 0) + masGain; }
      } finally { W._inSkillCast = false; }
      if (g.ELEM && g.ELEM.gainMastery) {
        g.ELEM.gainMastery(a, CULT.tech(techId) || p, 'skill_cast', W, { sourceId: techId });
      }
      if (p.qiRestorePct && a.cult && !isZeroQiSamurai) {
        const qm = CULT.qiMax(a);
        a.h.state.qi = Math.min(qm, (a.h.state.qi || 0) + qm * p.qiRestorePct);
      }
      if (syn && syn.cleanseHeartDemon && a.h && a.h.state) {
        a.h.state.heartDemon = Math.max(0, (a.h.state.heartDemon || 0) - syn.cleanseHeartDemon);
      }
      if (p.drawback) {
        if (p.drawback.staminaCost) a.h.state.energy = Math.max(0, (a.h.state.energy || 0) - p.drawback.staminaCost);
        if (p.drawback.exposeTicks) ST.addStatus(a, 'exposed', p.drawback.exposeTicks);
        if (p.drawback.heartDemonAdd) a.h.state.heartDemon = clamp((a.h.state.heartDemon || 0) + p.drawback.heartDemonAdd, 0, 100);
      }
    }
    const label = p.moves && p.moves.length ? W.rng.pick(p.moves) : p.nameTh;
    a.fx = { t: W.t, text: p.icon + ' ' + label };
    // One lightweight visual event per actual activation; text/damage feedback stays independent.
    const tech = p.tech && CULT.tech(p.tech);
    const isOffStrikeArch = ['blink', 'stanceShift', 'tetherLink', 'markPrimer', 'markDetonate', 'elementalFusion'].includes(p.arch) && (p.M || 0) > 0 && !!d;
    const selfAnchoredArch = ['heal', 'support', 'buff', 'summon', 'harmonize', 'guard', 'shield', 'evade', 'counter'].includes(p.arch) || (p.arch === 'blink' && !((p.M || 0) > 0 && d));
    const target = p.arch === 'command' ? (d || a) : (isOffStrikeArch ? d : ((p.self || p.team || selfAnchoredArch) ? a : (d || a)));
    const isForbid = p.arch === 'forbid' || !!(tech && (tech.cat === 'FORBIDDEN_ART' || tech.cat === 'FORBIDDEN_TECHNIQUE' || tech.cat === 'FORBIDDEN_GRAND_DAO'));
    if (isForbid && !a.foe && a.voluntaryVows && a.voluntaryVows.VOW_ASCETIC_PRECEPT && a.voluntaryVows.VOW_ASCETIC_PRECEPT.active && CULT && CULT.VOLUNTARY_VOWS && CULT.VOLUNTARY_VOWS.violateVow) {
      CULT.VOLUNTARY_VOWS.violateVow(W, a, 'VOW_ASCETIC_PRECEPT', 'ร่ายวิชาต้องห้าม「' + (tech ? tech.nameTh : p.nameTh) + '」');
    }
    const _hasWitnessOrSerious = !!(f && (f.serious || f.kind === 'raid' || f.kind === 'tourney' || (Array.isArray(f.B) && f.B.some(uid => { const uu = C.unit(W, uid); return uu && uu.foe; }))));
    if (isForbid && !a.foe && _hasWitnessOrSerious && g.EXPED && g.EXPED.BLACK_LEDGER && g.EXPED.BLACK_LEDGER.reportTransgression && W && W.rng && W.rng.chance(0.22)) {
      g.EXPED.BLACK_LEDGER.reportTransgression(W, a, 'FORBIDDEN_ART', 'ร่ายวิชาต้องห้าม「' + (tech ? tech.nameTh : p.nameTh) + '」ต่อหน้าพยานในศึกยุทธภพ');
    }
    if (!a.foe && CULT && CULT.SECONDARY_RESOURCES && CULT.SECONDARY_RESOURCES.canUseResource) {
      if (CULT.SECONDARY_RESOURCES.canUseResource(a, 'FORMATION_INK')) CULT.SECONDARY_RESOURCES.gain(a, 'FORMATION_INK', 14);
    }
    const fxMotif = p.fxKind || (tech && tech.fxKind) || (isForbid ? 'forbidden' : 'normal');
    const sigVfx = p.signatureVfx || (tech && tech.signatureVfx) || (SK && SK.resolveSignatureVfx ? SK.resolveSignatureVfx(tech || p, p) : null) || null;
    const equippedWeapon = a.equip && a.equip.WEAPON;
    const usableWeapon = !!(equippedWeapon && (!g.MARTIAL || !g.MARTIAL.gearUsable || g.MARTIAL.gearUsable(a, equippedWeapon)));
    const weaponType = (usableWeapon && g.MARTIAL && g.MARTIAL.gearType ? g.MARTIAL.gearType(equippedWeapon) : null) ||
      ((Array.isArray(p.weaponTypes) && p.weaponTypes[0]) || (tech && Array.isArray(tech.weaponTypes) && tech.weaponTypes[0]) ||
        (g.MARTIAL && g.MARTIAL.equippedType ? g.MARTIAL.equippedType(a) : 'FIST'));
    const mSpecPre = (SK.resolveMoveSpatialSpec ? SK.resolveMoveSpatialSpec(p, a) : null) || p.range || { min: 0, max: 2.0, bandIndex: 1, shape: 'SINGLE', radius: 0 };
    const castShape = mSpecPre.shape || (p.aoe ? 'CIRCLE' : 'SINGLE');
    const isRangedCast = !!(mSpecPre.bandIndex >= 2 || (mSpecPre.max || 0) >= 2.6 || ['BOW', 'ZITHER', 'NEEDLE', 'FAN', 'ASTROLABE', 'ABACUS', 'ROSARY', 'BRUSH', 'TALISMAN'].includes(weaponType));
    const isGapCloserCast = !!(mSpecPre.isGapCloser || p.arch === 'charge' || p.arch === 'blink');
    const castRole = (p.arch === 'heal') ? 'HEAL'
      : (['support', 'buff', 'command', 'harmonize'].includes(p.arch) && (p.M || 0) <= 0) ? 'SUPPORT'
      : (['guard', 'shield', 'counter', 'evade'].includes(p.arch)) ? 'DEFENSE'
      : (p.arch === 'summon') ? 'SUMMON'
      : (p.arch === 'harmonize' && (p.M || 0) > 0) ? 'HYBRID_HARMONIZE'
      : (p.aoe || ['CIRCLE', 'CONE', 'LINE', 'RING', 'CHAIN'].includes(castShape)) ? 'AOE_OFFENSE'
      : 'SINGLE_OFFENSE';
    a.castFx = {
      t: W.t,
      kind: isForbid ? 'forbidden' : 'normal',
      motif: fxMotif,
      fxKind: p.fxKind || (tech && tech.fxKind) || null,
      signatureVfx: sigVfx,
      legendary: !!(p.legendary || (tech && tech.legendary)),
      weaponType,
      tier: p.tier || (tech && tech.tier) || 1,
      arch: p.arch || (tech && (tech.combatArch || tech.role)) || null,
      techId: tech ? tech.id : p.id,
      moveId: p.moveId || p.id,
      element: p.element || (tech && tech.element) || (a.cult && a.cult.element) || null,
      path: p.path || (tech && tech.path) || (a.cult && a.cult.path) || null,
      subpath: p.sub || (tech && tech.sub) || (a.cult && a.cult.sub) || null,
      cat: (tech && tech.cat) || p.cat || null,
      bandIndex: mSpecPre.bandIndex || 1,
      rangeShape: castShape,
      isRanged: isRangedCast,
      isGapCloser: isGapCloserCast,
      castRole,
      fromEquipmentGrant: !!p.fromEquipmentGrant,
      originX: a.x,
      originY: a.y,
      x: target.x,
      y: target.y,
      targetPoints: [],
      seq: ((a.castFx && a.castFx.seq) || 0) + 1
    };
    const snapshotCastTargets = (units, merge = false) => {
      const points = (units || []).filter(unit => unit && C.alive(unit) && Number.isFinite(unit.x) && Number.isFinite(unit.y))
        .map(unit => ({ id: unit.id || null, x: unit.x, y: unit.y, team: C.isAlly(f, a.id, unit.id) || unit.id === a.id }));
      a.castFx.targetPoints = (merge ? a.castFx.targetPoints.concat(points) : points)
        .filter((point, index, all) => all.findIndex(other => (point.id && other.id) ? point.id === other.id : point.x === other.x && point.y === other.y) === index)
        .slice(0, 8).map(({ x, y, team }) => ({ x, y, team }));
    };
    snapshotCastTargets([target]);
    if ((p.chargeRelease || p.action === 'CHARGE_RELEASE' || (p.composable && p.composable.action === 'CHARGE_RELEASE')) && !p.channel && C.startChargedSkill) {
      const kwA = C.keywordsOf ? C.keywordsOf(a) : null;
      runPassiveProcs(W, f, a, d, 'onCast', 0);
      C.startChargedSkill(W, f, a, d, p, { ticks: 2, poiseShield: Math.max(40, Math.round(C.hpMax(a) * 0.18)), releaseMult: kwA && kwA.chargeRelease ? 1.85 : 1.65 });
      return;
    }
    if (p.shatterShield && d) {
      ST.clearStatus(d, x => x.k === 'shield' || x.k === 'guardUp');
      if (d.shieldBp) d.shieldBp = 0;
    }
    const hm = C.hpMax(a);
    if (!a.foe && a.cult) {
      if (a.cult.path === 'KARMA_SAMSARA' && CULT.ensureKarmaState) {
        const ks = CULT.ensureKarmaState(a);
        const nextStance = (p.arch === 'heal' || p.arch === 'support' || p.arch === 'buff') ? 'DEVA'
          : (p.arch === 'execute' || p.arch === 'burst' || p.arch === 'forbid') ? 'ASURA'
          : (p.arch === 'guard' || p.arch === 'shield' || p.arch === 'counter') ? 'HUMAN'
          : (p.arch === 'drain' || p.arch === 'dot') ? 'PRETA'
          : (p.arch === 'pierce' || p.arch === 'control') ? 'NARAKA' : 'ANIMAL';
        if (ks.stance !== nextStance) { ks.stance = nextStance; ks.activeRealmStance = nextStance; ST.dirty(a); }
        if (ks.debtPool > 0 && (p.arch === 'heal' || p.arch === 'guard' || p.arch === 'shield' || a.cult.sub === 'LOTUS_MERCY_PURIFIER' || a.cult.sub === 'BODHI_VOW_GUARDIAN')) {
          const spent = ks.debtPool;
          ks.debtPool = 0;
          ks.karmicDebt = 0;
          const bonusHeal = Math.max(2, Math.round(spent * 0.85));
          C.setHp(a, Math.min(hm, C.hp(a) + bonusHeal));
          ST.addStatus(a, 'shield', 12, { amt: Math.round(spent * 0.65) });
          if (a.h && a.h.state) a.h.state.heartDemon = Math.max(0, (a.h.state.heartDemon || 0) - 4);
          a.lastKarmaRelease = { t: W.t, mode: 'MERCY_LOTUS', spent, bonusHeal };
        }
      }
      if (a.cult.path === 'BEAST_SOVEREIGN') {
        if ((a.cult.sub === 'SYMBIOTIC_BEAST_WARRIOR' || a.cult.sub === 'SYMBIOTIC_FANG_FUSION' || p.tech === 'ART_BEAST_SOV_005' || p.tech === 'INNATE_SYMBIOTIC_CLAW_FUSION') && CULT.activePets && CULT.activePets(a).length > 0) {
          a._beastFusedUntil = W.t + 16;
          a.lastBeastFusion = { t: W.t, until: a._beastFusedUntil };
          ST.dirty(a);
        }
        if (d && d.wild && !d.captured && (p.tech === 'ART_BEAST_SOV_001' || (f && f.ctx && f.ctx.tameIntent)) && C.hp(d) <= C.hpMax(d) * 0.45 && CULT.attemptTameBeast) {
          const tr = CULT.attemptTameBeast(W, a, d);
          if (tr && tr.ok) {
            d.fx = { t: W.t, text: '🐾 พันธสัญญาสำเร็จ!' };
            a.fx = { t: W.t, text: '🐾 สยบ ' + d.name };
            return;
          }
        }
      }
    }
    ST.now = W.t;
    const buffDur = (p.support && p.support.dur) || (14 + (p.tier || 1) * 2);
    runPassiveProcs(W, f, a, d, 'onCast', 0);
    let comboMult = 1.0;
    if (C.COMPOSABLE_ENGINE) {
      const preRes = C.COMPOSABLE_ENGINE.preExecuteSkill(W, f, a, d, p, ctx);
      if (preRes && preRes.comboMult) comboMult = preRes.comboMult;
      if (preRes && preRes.handledCompletely && !['guard', 'shield', 'evade', 'counter', 'heal', 'support', 'buff', 'command', 'harmonize', 'blink', 'karmaReversal', 'summon'].includes(p.arch)) return;
    }
    if (p.arch === 'guard' || p.arch === 'shield') {
      ST.addStatus(a, 'guardUp', 12, null, W.t);
      if (p.shield > 0 || !p.qiRestorePct) ST.addStatus(a, 'shield', 12, { amt: hm * (p.shield || 0.15) }, W.t);
      if (p.grantBuff && ST.applyNamedBuff) ST.applyNamedBuff(a, p.grantBuff, buffDur, W.t, { casterId: a.id });
      const hMultSelf = C.healMultiplier ? C.healMultiplier(a, W.t) : 1.0;
      if (p.heal > 0 && hMultSelf > 0) C.setHp(a, Math.min(hm, C.hp(a) + Math.max(1, Math.round(hm * p.heal * hMultSelf))));
      return;
    }
    if (p.arch === 'evade') {
      ST.addStatus(a, 'evadeUp', 14, null, W.t);
      if (p.grantBuff && ST.applyNamedBuff) ST.applyNamedBuff(a, p.grantBuff, buffDur, W.t, { casterId: a.id });
      const aGravityEv = (ST.has && ST.has(a, 'gravityCrush', W.t)) || (a.gravityCrush || 0) > 0;
      if (d && !aGravityEv && Number.isFinite(a.x) && Number.isFinite(d.x)) {
        const isRangedKiter = SK.weaponTacticalProfile && SK.weaponTacticalProfile(a).reachClass === 'RANGED_KITE';
        if (mSpecPre.isRetreat || isRangedKiter) {
          const dx = a.x - d.x, dy = a.y - d.y, dist = Math.max(0.1, Math.hypot(dx, dy));
          const proj = C.projectSafePosition(W, a.x, a.y, a.x + (dx / dist) * 1.6, a.y + (dy / dist) * 1.6);
          a.x = proj.x; a.y = proj.y;
          a._closedOnBy = null;
          if (a.tac) a.tac.closedOnBy = null;
        } else {
          d._closedOnBy = a.id; a._gapClosedOn = d.id;
        }
      }
      return;
    }
    if (p.arch === 'counter') {
      ST.addStatus(a, 'counter', 10, { M: p.M || 1.35, type: p.type, pen: p.pen, rider: p.rider || null }, W.t);
      if (p.shield > 0) ST.addStatus(a, 'shield', 10, { amt: Math.round(hm * p.shield) }, W.t);
      if (p.grantBuff && ST.applyNamedBuff) ST.applyNamedBuff(a, p.grantBuff, buffDur, W.t, { casterId: a.id });
      return;
    }
    const aStanceCast = ST.getActiveStanceSpec ? ST.getActiveStanceSpec(a) : null;
    const stanceHealMult = (aStanceCast && aStanceCast.healDoneMult) ? (1 + aStanceCast.healDoneMult) : 1.0;
    const stanceShieldMult = (aStanceCast && aStanceCast.shieldBonus) ? (1 + aStanceCast.shieldBonus) : 1.0;
    if (p.arch === 'heal') {
      const hSpec = (SK.resolveMoveSpatialSpec ? SK.resolveMoveSpatialSpec(p, a) : null) || p.range || { max: 4.5 };
      const maxHealR = p.globalRange ? 999 : Math.max(6.5, (hSpec.max || 4.5) * 1.8);
      const inRangeAllies = C.alliesOf(W, f, a.id).filter(u => C.alive(u) && (!Number.isFinite(a.x) || !Number.isFinite(u.x) || C.unitDist(a, u) <= maxHealR));
      const healTargets = p.aoe ? (inRangeAllies.length ? inRangeAllies : [a]) : [(() => { const ally = lowestAlly(W, f, a, maxHealR); return (ally && hpFrac(ally) < hpFrac(a) - 0.05) ? ally : a; })()];
      snapshotCastTargets(healTargets);
      const sageBonus = ((!a.foe && a.cult && ['SAGE_SUPPORT', 'LEG_TRIAGE_MERIDIAN', 'TRANS_CONSTELLATION_RELAY'].includes(a.cult.path)) ? 1.18 : 1.0) * stanceHealMult;
      healTargets.forEach((tgt, idx) => {
        if (!tgt || !C.alive(tgt)) return;
        if (idx === 0) { a.castFx.x = tgt.x; a.castFx.y = tgt.y; }
        const thm = C.hpMax(tgt);
        const beforeFrac = C.hp(tgt) / Math.max(1, thm);
        const medicMult = (!a.foe && C.ACTION_MASTERY_TRAITS && C.ACTION_MASTERY_TRAITS.isActiveTrait(a, 'TRAIT_COMBAT_MEDIC')) ? 1.20 : 1.0;
        const ashenMult = C.healMultiplier ? C.healMultiplier(tgt, W.t) : (ST.has(tgt, 'ashenToxin', W.t) ? 0.5 : (ST.has(tgt, 'stygianFreeze', W.t) ? 0 : 1.0));
        const healingBase = f?.kind === 'wild' && g.WILD?.landCombatProfile(tgt) ? g.WILD.landDamageReference(tgt) : thm;
        const healAmt = Math.max(0, Math.round(healingBase * (p.heal || 0.22) * sageBonus * medicMult * ashenMult));
        if (a.wild && p.beastNativeAbility && p.overhealBarrier) {
          const excess = Math.max(0, healAmt - thm * (1-beforeFrac));
          if (excess > 0) ST.addStatus(tgt,'shield',12,{amt:Math.round(Math.min(thm*0.12,excess*0.5))},W.t);
        }
        if (healAmt > 0) {
          const actual=Math.min(healAmt,Math.max(0,thm-C.hp(tgt)));
          C.setHp(tgt, Math.min(thm, C.hp(tgt) + healAmt));
          if(actual>0) { const ft=C.ensureFightTac(f,W.t);(f.lifeSupport||(f.lifeSupport={}))[a.id]=true; CULT.EXPERIENCE_TRAITS.onHealed(W,a,tgt,actual,beforeFrac); }
        }
        if (p.shield > 0) ST.addStatus(tgt, 'shield', 12, { amt: Math.round(thm * p.shield * stanceShieldMult) }, W.t);
        const beforeSx = tgt.sx ? tgt.sx.length : 0;
        ST.clearStatus(tgt, x => { const S = SK.STATUS[x.k]; return S && (S.dot || ['slow', 'weaken', 'blind', 'armorbreak', 'mdefbreak', 'silence', 'stun'].includes(x.k)); });
        const cleansedCount = Math.max(0, beforeSx - (tgt.sx ? tgt.sx.length : 0));
        if (cleansedCount > 0 && p.cleanseToPower) {
          ST.addStatus(tgt, 'shield', 12, { amt: Math.round(thm * 0.10 * cleansedCount) }, W.t);
        }
        const bKind = p.grantBuff || ((!a.foe && a.cult && ['SAGE_SUPPORT', 'LEG_TRIAGE_MERIDIAN', 'TRANS_CONSTELLATION_RELAY'].includes(a.cult.path)) ? 'vitalRegen' : null);
        if (bKind && ST.applyNamedBuff) ST.applyNamedBuff(tgt, bKind, buffDur, W.t, { casterId: a.id });
        const effectiveLandHeal = Math.min(healAmt, Math.max(0, thm * (1-beforeFrac)));
        if (f && f.kind === 'wild' && !a.foe && effectiveLandHeal > 0 && f.A.includes(a.id)) {
          f.ctx.landContributions = f.ctx.landContributions || {};
          f.ctx.landContributions[a.id] = (f.ctx.landContributions[a.id] || 0) + effectiveLandHeal;
        }
        tgt.fx = { t: W.t, text: '💚 +' + healAmt };
        runPassiveProcs(W, f, a, tgt, 'onHeal', healAmt);
      });
      return;
    }
    if (p.arch === 'support' || p.arch === 'buff') {
      const sSpec = p.range || (SK.resolveMoveSpatialSpec ? SK.resolveMoveSpatialSpec(p, a) : { max: 4.5 });
      const maxSupR = p.globalRange ? 999 : Math.max(7.5, (sSpec.max || 4.5) * 2.0);
      const rawAllies = C.alliesOf(W, f, a.id).filter(u => C.alive(u) && (!Number.isFinite(a.x) || !Number.isFinite(u.x) || C.unitDist(a, u) <= maxSupR));
      const allies = rawAllies.length ? rawAllies : [a];
      snapshotCastTargets(allies);
      const buffKind = p.grantBuff || (p.support && p.support.kind) || 'morale';
      const dur = buffDur;
      allies.forEach(ally => {
        if (!C.alive(ally)) return;
        const ahm = C.hpMax(ally);
        const hMult = C.healMultiplier ? C.healMultiplier(ally, W.t) : 1.0;
        if (p.heal > 0 && hMult > 0) C.setHp(ally, Math.min(ahm, C.hp(ally) + Math.max(1, Math.round(ahm * p.heal * hMult))));
        if (p.shield > 0) ST.addStatus(ally, 'shield', dur, { amt: Math.round(ahm * p.shield) }, W.t);
        if (a.wild && p.beastNativeAbility === 'ABIL_BODHI_THORN_SANCTUARY' && d) {
          const linked = C.enemies(W,f,a.id).find(other=>other.id!==d.id && C.alive(other) && C.unitDist(other,d)<=4);
          if (linked) ST.addStatus(d,'tetheredEnemy',12,{linkedToId:linked.id,shareRatio:0.2},W.t);
        }
        if (ST.BUFF_CATALOG && ST.BUFF_CATALOG[buffKind] && ST.BUFF_CATALOG[buffKind].kind !== 'debuff' && ST.applyNamedBuff) {
          ST.applyNamedBuff(ally, buffKind, dur, W.t, { casterId: a.id });
        } else {
          const safeBuff = (ST.BUFF_CATALOG && ST.BUFF_CATALOG[buffKind] && ST.BUFF_CATALOG[buffKind].kind === 'debuff') ? 'morale' : buffKind;
          ST.addStatus(ally, safeBuff, dur, null, W.t);
        }
        ally.fx = { t: W.t, text: '✨ ' + (SK.STATUS[buffKind] ? SK.STATUS[buffKind].nameTh : 'หนุนทัพ') };
      });
      return;
    }
    if (p.grantBuff && ST.applyNamedBuff && !a.foe) {
      ST.applyNamedBuff(a, p.grantBuff, buffDur, W.t, { casterId: a.id });
    }
    if (p.secondaryBuff && ST.applyNamedBuff && !a.foe) {
      ST.applyNamedBuff(a, p.secondaryBuff, buffDur, W.t, { casterId: a.id });
    }
    if (p.arch === 'command') {
      const allies = C.alliesOf(W, f, a.id);
      snapshotCastTargets(allies);
      const bKind = p.grantBuff || 'tacticalCommand';
      allies.forEach(ally => {
        if (!C.alive(ally)) return;
        const ahm = C.hpMax(ally);
        const hMultCmd = C.healMultiplier ? C.healMultiplier(ally, W.t) : 1.0;
        if (p.heal > 0 && hMultCmd > 0) C.setHp(ally, Math.min(ahm, C.hp(ally) + Math.max(1, Math.round(ahm * p.heal * hMultCmd))));
        if (p.shield > 0) ST.addStatus(ally, 'shield', buffDur, { amt: Math.round(ahm * p.shield) }, W.t);
        ST.addStatus(ally, bKind, buffDur, null, W.t);
        if (ST.applyNamedBuff && !ally.foe) {
          ST.applyNamedBuff(ally, bKind, buffDur, W.t, { casterId: a.id });
          if (p.secondaryBuff) ST.applyNamedBuff(ally, p.secondaryBuff, buffDur, W.t, { casterId: a.id });
        }
        ally.fx = { t: W.t, text: '🚩 บัญชาทัพ' };
      });
      if ((p.M || 0) <= 0) return;
    }
    if (p.arch === 'harmonize') {
      const allies = C.alliesOf(W, f, a.id);
      snapshotCastTargets(allies);
      const sageBonus = (!a.foe && a.cult && ['SAGE_SUPPORT', 'LEG_TRIAGE_MERIDIAN', 'TRANS_CONSTELLATION_RELAY'].includes(a.cult.path)) ? 1.20 : 1.0;
      const bKind = p.grantBuff || 'vitalRegen';
      allies.forEach(ally => {
        if (!C.alive(ally)) return;
        const ahm = C.hpMax(ally);
        const hMultHarm = C.healMultiplier ? C.healMultiplier(ally, W.t) : 1.0;
        if (p.heal > 0 && hMultHarm > 0) {
          const healAmt = Math.max(1, Math.round(ahm * p.heal * sageBonus * hMultHarm));
          C.setHp(ally, Math.min(ahm, C.hp(ally) + healAmt));
        }
        if (p.shield > 0) ST.addStatus(ally, 'shield', buffDur, { amt: Math.round(ahm * p.shield * sageBonus) }, W.t);
        if (p.cleanseDebuffs) {
          ST.clearStatus(ally, x => { const S = SK.STATUS[x.k]; return S && (S.dot || ['slow', 'weaken', 'blind', 'armorbreak', 'mdefbreak', 'silence', 'stun', 'exposed'].includes(x.k)); });
        }
        if (ally.h && ally.h.state) {
          ally.h.state.heartDemon = Math.max(0, (ally.h.state.heartDemon || 0) - Math.max(4, p.cleanseHeartDemon || 0));
        }
        if (p.cureInjury && Array.isArray(ally.inj) && ally.inj.length) {
          ally.inj.shift();
        }
        ST.addStatus(ally, bKind, buffDur, null, W.t);
        if (ST.applyNamedBuff && !ally.foe) {
          ST.applyNamedBuff(ally, bKind, buffDur, W.t, { casterId: a.id });
          if (p.secondaryBuff) ST.applyNamedBuff(ally, p.secondaryBuff, buffDur, W.t, { casterId: a.id });
        }
        ally.fx = { t: W.t, text: '🎶 คีตโอสถหนุนนำ' };
      });
      if ((p.M || 0) <= 0) return;
    }
    if (p.arch === 'blink') {
      const bKind = p.grantBuff || 'astralMirage';
      ST.addStatus(a, bKind, buffDur, null, W.t);
      if (ST.applyNamedBuff && !a.foe) ST.applyNamedBuff(a, bKind, buffDur, W.t, { casterId: a.id });
      if (p.shield > 0) ST.addStatus(a, 'shield', buffDur, { amt: Math.round(hm * p.shield) }, W.t);
      const aGravity = (ST.has && ST.has(a, 'gravityCrush', W.t)) || (a.gravityCrush || 0) > 0;
      if (d && !aGravity) {
        if (Number.isFinite(a.x) && Number.isFinite(d.x)) {
          const dx = d.x - a.x, dy = d.y - a.y, dist = Math.hypot(dx, dy);
          if (dist > 1.2) {
            const destX = d.x - (dx / dist) * 0.9, destY = d.y - (dy / dist) * 0.9;
            const proj = C.projectSafePosition(W, a.x, a.y, destX, destY);
            a.x = proj.x; a.y = proj.y;
          }
        }
        d._closedOnBy = a.id; a._gapClosedOn = d.id;
      }
      if ((p.M || 0) <= 0) return;
    }
    if (p.arch === 'karmaReversal') {
      snapshotCastTargets([a, d].filter(Boolean));
      const bKind = p.grantBuff || 'karmicAegis';
      ST.addStatus(a, bKind, buffDur, null, W.t);
      if (ST.applyNamedBuff && !a.foe) ST.applyNamedBuff(a, bKind, buffDur, W.t, { casterId: a.id });
      if (p.heal > 0) C.setHp(a, Math.min(hm, C.hp(a) + Math.max(1, Math.round(hm * p.heal))));
      if (p.shield > 0) ST.addStatus(a, 'shield', buffDur, { amt: Math.round(hm * p.shield) }, W.t);
      {
        const debuffKeys = ['burn', 'bleed', 'poison', 'slow', 'weaken', 'blind', 'armorbreak', 'mdefbreak', 'exposed', 'silence', 'stun'];
        const removed = (a.sx || []).filter(x => debuffKeys.includes(x.k));
        ST.clearStatus(a, x => debuffKeys.includes(x.k));
        if (d && C.alive(d)) {
          for (const rem of removed) {
            ST.addStatus(d, rem.k, 12, { per: rem.per || 0.015, src: a.id }, W.t);
          }
          ST.addStatus(d, 'exposed', 12, null, W.t);
          ST.addStatus(d, 'armorbreak', 12, null, W.t);
        }
      }
      if ((p.M || 0) <= 0) return;
    }
    if (p.arch === 'summon') {
      const side = C.sideOf(f, a.id);
      const sConf = p.summon || { dur: 18, hpPct: 0.4, statPct: 0.55, nameSuffix: 'ร่างอวตาร' };
      const sId = 'SUM_' + a.id + '_' + W.t;
      const statPct = Number.isFinite(sConf.statPct) ? clamp(sConf.statPct, 0, 1) : 0.55;
      const hpPct = Number.isFinite(sConf.hpPct) ? clamp(sConf.hpPct, 0.05, 1) : 0.4;
      const sHp = Math.max(10, Math.round(C.hpMax(a) * hpPct));
      // Snapshot final caster stats once. The summon receives only its own
      // later statuses/condition modifiers, never the caster's bonuses twice.
      const summonStats = { hp: sHp };
      for (const key of ST.KEYS) {
        if (key === 'hp') continue;
        const neutral = key === 'critDmg' ? 150 : (key === 'cast' || key === 'move') ? 100 : 0;
        const value = Number.isFinite(sa[key]) ? sa[key] : neutral;
        summonStats[key] = neutral + (value - neutral) * statPct;
      }
      const sName = sConf.nameSuffix + 'ของ' + C.name(a);
      const pTier = p.tier || 1;
      const isConst = /หุ่น|กลไก|โครงกระดูก|ศพ|ซาก|กระบี่|ยันต์|ศิลา/.test(sName || p.nameTh || '') || ST.isConstructOrUndead(a);
      const summonUnit = {
        id: sId,
        name: sName,
        isSummon: true,
        isConstruct: isConst,
        summonerId: a.id,
        ownerId: a.id,
        side,
        foe: true,
        element: p.element || a.element || 'NEUTRAL',
        tier: a.cult ? Math.max(pTier, Math.round(CULT.equivalentStage(a))) : Math.max(pTier, a.tier || 1),
        power: Math.max(1, Math.round(Math.max(summonStats.atk, summonStats.matk) / 0.55)),
        summonStats,
        hp: sHp,
        hpMax: sHp,
        speed: 1.0,
        x: a.x + (W.rng.next() - 0.5) * 1.5,
        y: a.y + (W.rng.next() - 0.5) * 1.5,
        px: a.x,
        py: a.y,
        act: { id: 'fight', ctx: { fid: f.id, target: d ? d.id : null, cd: 0 } },
        dur: sConf.dur,
        skl: [
          { id: 'S_' + sId + '_atk', nameTh: 'ฟาดฟัน', tier: pTier, element: p.element || 'NEUTRAL', arch: 'strike', archTh: 'ท่าสังหารเดี่ยว', icon: '🗡️', type: p.type || 'p', cd: 8, wind: 3, hits: 1, M: +(0.80 + 0.08 * pTier).toFixed(2), costPct: 0, moves: ['ฟาดพลัง'] }
        ]
      };
      W.foeById = W.foeById || {};
      W.foeById[sId] = summonUnit;
      W.foes = W.foes || [];
      if (!W.foes.some(x => x.id === sId)) W.foes.push(summonUnit);
      if (!f[side].includes(sId)) f[side].push(sId);
      a.fx = { t: W.t, text: '👥 อัญเชิญ' + sConf.nameSuffix };
      summonUnit.fx = { t: W.t, text: '⚡ ปรากฏกาย' };
      return;
    }
    const mSpec = (SK.resolveMoveSpatialSpec ? SK.resolveMoveSpatialSpec(p, a) : null) || p.range || { min: 0, max: 2.0, bandIndex: 1, shape: 'SINGLE', radius: 0 };
    const aTac = C.ensureUnitTac(a);
    aTac.lastMoveBand = mSpec.band;
    if (mSpec.bandIndex >= 4 || p.arch === 'burst' || p.arch === 'forbid') {
      aTac.pacingUntil = W.t + (a.foe ? 3 : 2); // AI Tactical Pacing Rhythm
    }
    // Gap-closer movement execution: dash into melee range of target
    const aGravity = (ST.has && ST.has(a, 'gravityCrush', W.t)) || (a.gravityCrush || 0) > 0;
    if (!aGravity && (mSpec.isGapCloser || p.arch === 'charge' || p.arch === 'blink') && d && Number.isFinite(a.x) && Number.isFinite(d.x)) {
      const dx = d.x - a.x, dy = d.y - a.y, dist = Math.hypot(dx, dy);
      if (dist > 1.2) {
        const destX = d.x - (dx / dist) * 0.9, destY = d.y - (dy / dist) * 0.9;
        let proj;
        if (mSpec.ignoresObstacles) {
          if (W && W.map && MAP.blocked && MAP.blocked(W.map, destX, destY)) {
            const nf = MAP.nearestFree ? MAP.nearestFree(W.map, destX, destY) : null;
            proj = nf ? { x: nf.x + 0.5, y: nf.y + 0.5 } : C.projectSafePosition(W, a.x, a.y, destX, destY);
          } else {
            proj = { x: +destX.toFixed(2), y: +destY.toFixed(2) };
          }
        } else {
          proj = C.projectSafePosition(W, a.x, a.y, destX, destY);
        }
        a.x = proj.x; a.y = proj.y;
      }
      const dTac = C.ensureUnitTac(d);
      dTac.closedOnBy = a.id; d._closedOnBy = a.id;
      aTac.gapClosedOn = d.id; a._gapClosedOn = d.id;
    } else if (aGravity && (mSpec.isGapCloser || p.arch === 'charge' || p.arch === 'blink')) {
      aTac.gravitySlowedAt = W.t;
    }
    // Disengage / Retreat movement execution
    if (mSpec.isRetreat && d && Number.isFinite(a.x) && Number.isFinite(d.x)) {
      const dx = a.x - d.x, dy = a.y - d.y, dist = Math.max(0.1, Math.hypot(dx, dy));
      const proj = C.projectSafePosition(W, a.x, a.y, a.x + (dx / dist) * 1.6, a.y + (dy / dist) * 1.6);
      a.x = proj.x; a.y = proj.y;
      aTac.closedOnBy = null; a._closedOnBy = null;
    }

    // Composable pre-strike execution already ran before defensive early-return branches.
    if (p.arch === 'channel') {
      const ch = p.channel || { ticks: 3, tickM: 0.5, finishM: 1.0, interruptForce: 15 };
      ctx.channeling = {
        skillId: p.id,
        skill: p,
        targetId: d ? d.id : null,
        lockType: mSpec.lockType || (p.aoe ? 'POINT' : 'UNIT'),
        lockX: d && Number.isFinite(d.x) ? d.x : a.x,
        lockY: d && Number.isFinite(d.y) ? d.y : a.y,
        maxRange: mSpec.max || 4.2,
        startDist: (d && Number.isFinite(a.x) && Number.isFinite(d.x)) ? Math.hypot(a.x - d.x, a.y - d.y) : 0,
        ticksLeft: ch.ticks,
        totalTicks: ch.ticks,
        tickM: +(ch.tickM * comboMult).toFixed(3),
        finishM: +(ch.finishM * comboMult).toFixed(3),
        interruptForce: ch.interruptForce
      };
      ST.addStatus(a, 'channeling', ch.ticks * 4 + 2);
      a.fx = { t: W.t, text: '🌀 เริ่มร่าย ' + p.nameTh };
      return;
    }
    // ท่าโจมตี (รองรับ Target Selector แบบยืดหยุ่น + เคารพผลของ Taunt โดยไม่ยัดเป้าเก่ากลับเข้าหน้าผู้ยั่วยุ)
    const targets = (C.COMPOSABLE_ENGINE && C.COMPOSABLE_ENGINE.selectTargets)
      ? C.COMPOSABLE_ENGINE.selectTargets(W, f, a, d, p)
      : (p.aoe ? C.enemies(W, f, a.id).filter(x => !d || Math.hypot(x.x - d.x, x.y - d.y) < 2.6) : (d ? [d] : []));
    const tauntActive = ST.statusOf(a, 'taunted', W.t) || ST.statusOf(a, 'taunt', W.t);
    const selKind = (p.composable && p.composable.targetSelector) || p.targetSelector || null;
    const isExplicitRedirectSelector = ['ALL_ENEMIES', 'LOWEST_HP_ENEMY', 'HIGHEST_ATK_ENEMY', 'MOST_DEBUFFED_ENEMY', 'ROW_BACK', 'MARKED_ENEMIES'].includes(selKind);
    if (!tauntActive && d && !targets.includes(d) && C.alive(d) && !p.self && !p.team && !isExplicitRedirectSelector) {
      const dInRange = targets.length === 0 || !Number.isFinite(a.x) || !Number.isFinite(d.x) || (C.unitDist(a, d) <= (mSpec.max || 2.0) + 0.45 && (!mSpec.requiresLoS || C.checkLineOfSight(W, f, a, d, mSpec).clear));
      if (dInRange) targets.unshift(d);
    }
    if (targets.length > 0 && targets[0] && C.alive(targets[0]) && !selfAnchoredArch && (!p.self || isOffStrikeArch) && !p.team && p.arch !== 'harmonize' && Number.isFinite(targets[0].x) && Number.isFinite(targets[0].y)) {
      a.castFx.x = targets[0].x;
      a.castFx.y = targets[0].y;
    }
    snapshotCastTargets(targets.slice(0, 6), p.arch === 'command' || p.arch === 'harmonize' || p.arch === 'karmaReversal');
    const isAoeMulti = !!(p.aoe || targets.length > 1);
    const flowMult = (a && a._tcmbFlow && /^TCMB_SOV_/.test(p.tech || p.id || '')) ? (a._tcmbFlow.multBonus || 1) : 1;
    const mas = masBase * comboMult * flowMult; let dealt = 0;
    targets.slice(0, 6).forEach((t, tIdx) => {
      if (!C.alive(t)) return;
      for (let i = 0; i < (p.hits || 1); i++) {
        if (!C.alive(t)) break;
        const wpnAcc = (!a.foe && g.MARTIAL && g.MARTIAL.weaponCompatibility) ? (g.MARTIAL.weaponCompatibility(a, p.tech || p.id).accDelta || 0) : 0;
        const ricochetScale = p.arch === 'chainRicochet' ? Math.pow(0.92, tIdx) * (t.sx && t.sx.length ? 1.18 : 1.0) : (p.aoe && t !== d ? 0.8 : 1);
        const r = C.strike(W, f, a, t, { M: p.M * mas * ricochetScale, synDmgMult: p.synDmgMult || 1, accAdd: (p.elementAccAdd || 0) + wpnAcc, type: p.type, pen: p.pen, forced: p.arch === 'blink', label: i === 0 ? label : null, silent: i > 0, critAdd: p.critAdd || 0, critDmgAdd: p.critDmgAdd || 0, isSkill: true, isAoeMultiTarget: isAoeMulti, moveSpec: mSpec, arch: p.arch, skill: p });
        if (r.hit) {
          dealt += r.dmg;
          const actualT = (r.actualReceiverId && C.unit(W, r.actualReceiverId)) || t;
          if (tIdx === 0 && i === 0 && actualT && actualT !== t && !isAoeMulti && !isExplicitRedirectSelector && p.arch !== 'harmonize' && Number.isFinite(actualT.x) && Number.isFinite(actualT.y)) {
            a.castFx.x = actualT.x;
            a.castFx.y = actualT.y;
            snapshotCastTargets([actualT], false);
          }
          applyRiders(W, f, a, actualT, p, r, sa);
          if (C.COMPOSABLE_ENGINE) {
            dealt += C.COMPOSABLE_ENGINE.postHitSkill(W, f, a, actualT, p, r) || 0;
          }
        }
      }
    });
    if (!a.foe && !a.dead && a.cult && a.cult.path === 'KARMA_SAMSARA' && (a.cult.sub === 'PAST_LIFE_MIRROR' || a.cult.sub === 'PAST_LIFE_CHRONICLER' || p.tech === 'ART_KARMA_SAMSARA_005' || p.tech === 'ART_KARMA_005') && dealt > 0 && d && C.alive(d)) {
      const echoRes = C.strike(W, f, a, d, { M: (p.M || 1) * 0.35, type: p.type || 'm', pen: p.pen || 0, forced: true, noCounter: true, noReflect: true, noProc: true, silent: true });
      if (echoRes.hit) { dealt += echoRes.dmg; a.lastPastLifeEcho = { t: W.t, skillId: p.id, dmg: echoRes.dmg }; }
    }
    if (p.steal && dealt > 0 && !a.dead) C.setHp(a, Math.min(C.hpMax(a), C.hp(a) + dealt * p.steal));
    if (p.recoil && !a.dead) { ST.addStatus(a, 'exposed', 12); const rd = C.hpMax(a) * p.recoil; if (C.hp(a) - rd > 1) C.setHp(a, C.hp(a) - rd); else C.setHp(a, 1); }
  }
  C.useSkill = useSkill;
  function applyRiders(W, f, a, t, p, r, saSnap) {
    const SK = SKs(), ST = STs(), saUse = saSnap || ST.get(a); if (!C.alive(t) && t.dead) return;
    const ratio = clamp(C.power(a) / Math.max(1, C.power(t)), 0.3, 1.8);
    if (p.arch === 'pierce') ST.addStatus(t, 'armorbreak', 12);
    if (p.arch === 'dot') { const k = p.dotKind || 'bleed'; ST.addStatus(t, k, 12, { per: Math.min(0.06, (p.dot || 1) * 0.12 * (saUse[p.type === 'p' ? 'atk' : 'matk'] / Math.max(1, Math.max(saUse.atk, saUse.matk))) / 12), src: a.id }); }
    const elementProcMult = clamp(Number.isFinite(p.elementControlChanceMult) ? p.elementControlChanceMult : 1, 0.75, 1.25);
    if (p.ctrl) {
      if (t._ccImmuneUntil && W.t < t._ccImmuneUntil) {
        t.fx = { t: W.t, text: '🛡️ ต้านทานสะกดสมบูรณ์' };
        runPassiveProcs(W, f, t, a, 'onDebuffResisted', 0);
        return;
      }
      const hasClarity = !t.foe && ST.hasBuff && ST.hasBuff(t, 'clarityLotus', W.t);
      const tStance = ST.getActiveStanceSpec ? ST.getActiveStanceSpec(t) : null;
      const drStacks = (t._ccDrUntil && W.t < t._ccDrUntil) ? (t._ccDrStacks || 0) : 0;
      const ctrlResistMult = (hasClarity ? 0.72 : 1.0) * ((tStance && tStance.ctrlResist) ? (1 - tStance.ctrlResist) : 1.0) * Math.max(0.1, 1 - drStacks * 0.30);
      const ok = W.rng.next() < clamp(((p.statusChance != null) ? p.statusChance : 0.78) * Math.pow(ratio, 0.7) * elementProcMult * ctrlResistMult, 0.08, 0.95);
      if (!ok) {
        t.fx = { t: W.t, text: 'ต้านทาน' };
        runPassiveProcs(W, f, t, a, 'onDebuffResisted', 0);
        return;
      }
      if (['stun', 'paralyze', 'silence', 'root', 'fear'].includes(p.ctrl)) {
        t._ccDrStacks = drStacks + 1;
        t._ccDrUntil = W.t + 18;
        if (t._ccDrStacks >= 3) {
          t._ccImmuneUntil = W.t + 12;
          t._ccDrStacks = 0;
        }
      }
      if (p.ctrl === 'stun' || p.ctrl === 'silence') C.interruptChannel(W, f, t, 'ถูกสะกดขัดจังหวะ');
      let dur = p.statusDur != null ? p.statusDur : ({ stun: 4 + Math.floor(p.tier / 2), slow: 14, silence: 10, weaken: 12, blind: 12 }[p.ctrl] || 8);
      const resolveSubId = id => (CULT && CULT.resolveSubId ? CULT.resolveSubId(id) : id);
      if (p.ctrl === 'blind' && !a.foe && a.cult && resolveSubId(a.cult.sub) === 'DREAM_ILLUSION_WEAVER') {
        const tSub = !t.foe && t.cult ? resolveSubId(t.cult.sub) : '';
        if (['SWORD_IMMORTAL', 'MIND_SWORD_TELEKINESIS', 'THUNDER_BODY', 'ZEN_VOID_MIND'].includes(tSub)) {
          dur = Math.max(2, Math.round(dur * 0.65));
        }
      }
      if (!t.foe && t.cult && (t.cult.path === 'BODY' || (t.cult.path === 'HEART_SOUL' && p.ctrl === 'silence'))) dur = Math.max(2, Math.round(dur * 0.75));
      if (hasClarity) dur = Math.max(2, Math.round(dur * 0.75));
      if (p.ctrl === 'burn' || p.ctrl === 'bleed') ST.addStatus(t, p.ctrl, 12, { per: 0.012 + 0.003 * p.tier, src: a.id });
      else ST.addStatus(t, p.ctrl, dur || 8);
      return;
    }
    const riderChance = p.statusChance != null ? clamp(p.statusChance * elementProcMult, 0.1, 0.95) : clamp(0.38 * elementProcMult, 0.1, 0.65);
    const riderDur = p.statusDur != null ? p.statusDur : 10;
    if (p.rider && W.rng.chance(riderChance)) {
      const k = p.rider;
      const isPositiveBuff = k === 'critUp' || k === 'haste' || k === 'morale' || k === 'holyAura' || (ST.BUFF_CATALOG && ST.BUFF_CATALOG[k] && ST.BUFF_CATALOG[k].kind !== 'debuff');
      if (k === 'burn' || k === 'bleed') ST.addStatus(t, k, riderDur, { per: 0.006 + 0.0015 * p.tier, src: a.id });
      else if (k === 'leech') C.setHp(a, Math.min(C.hpMax(a), C.hp(a) + r.dmg * 0.08));
      else if (isPositiveBuff) {
        if (ST.applyNamedBuff && !a.foe && ST.BUFF_CATALOG && ST.BUFF_CATALOG[k]) ST.applyNamedBuff(a, k, riderDur, W.t, { casterId: a.id });
        else ST.addStatus(a, k, riderDur);
      } else ST.addStatus(t, k, riderDur);
    }
    if (p.sx && p.sx.k && p.sx.k !== p.rider && p.sx.k !== p.ctrl && W.rng.chance(riderChance)) {
      const sk = p.sx.k, sDur = p.sx.dur || riderDur;
      const isPos = sk === 'critUp' || sk === 'haste' || sk === 'morale' || sk === 'holyAura' || (ST.BUFF_CATALOG && ST.BUFF_CATALOG[sk] && ST.BUFF_CATALOG[sk].kind !== 'debuff');
      if (isPos) {
        if (ST.applyNamedBuff && !a.foe && ST.BUFF_CATALOG && ST.BUFF_CATALOG[sk]) ST.applyNamedBuff(a, sk, sDur, W.t, { casterId: a.id });
        else ST.addStatus(a, sk, sDur);
      } else ST.addStatus(t, sk, sDur, { src: a.id }, W.t);
    }
  }
  C.isConstructOrUndead = u => !!(STs().isConstructOrUndead && STs().isConstructOrUndead(u));
  C.statusDoTReduce = (u, statusKey) => {
    if (!u || u.foe || !statusKey) return 1.0;
    if (['poison', 'venomSeed', 'sovereignPlague'].includes(statusKey) && u.h && (u.h.constitution === 'CONST_POISON_SAC' || (HC && HC.hasUnlockTag && HC.hasUnlockTag(u, 'POISON_IMMUNITY')) || (Array.isArray(u.h.traits) && u.h.traits.some(t => t && t.id === 'TR_BL_POISON_IMMUNE')))) {
      return 0.25;
    }
    if (!u.cult) return 1.0;
    const subId = (CULT && CULT.resolveSubId) ? CULT.resolveSubId(u.cult.sub) : u.cult.sub;
    if (subId === 'JADE_IMMORTAL_BODY' && ['poison', 'curse', 'venomSeed', 'sovereignPlague'].includes(statusKey)) return 0.35;
    if (C.isConstructOrUndead(u) && ['poison', 'bleed', 'venomSeed', 'sovereignPlague'].includes(statusKey)) return 0.50;
    if (u.cult.path === 'XIAN' && subId === 'FIVE_ELEMENTS' && statusKey === 'burn' && STs()._fiveElementsCount && STs()._fiveElementsCount(u) >= 3) return 0.50;
    return 1.0;
  };
  C.statusTick = (W, f, u) => {
    const ST = STs(); ST.now = W.t;
    if (u.sx && u.sx.length) {
      for (let i = 0; i < u.sx.length; i++) {
        const x = u.sx[i];
        if (x && x.until <= W.t && (x.stacks || 1) > 1 && (x.stackDecayMode === 'LAYERED' || (COMPOSABLE_ENGINE && COMPOSABLE_ENGINE.MARK_KEYS && COMPOSABLE_ENGINE.MARK_KEYS.includes(x.k)) || ['chill', 'poison', 'bleed', 'burn'].includes(x.k))) {
          x.stacks -= 1;
          x.until = W.t + Math.max(4, Math.round((x.dur || 8) * 0.5));
        }
      }
    }
    if (ST.purgeExpired) ST.purgeExpired(u, W.t);
    if (!u.sx || !u.sx.length) return;
    const SK = SKs(); const keep = [];
    u.sx.forEach(x => {
      if (x.until <= W.t) {
        return;
      }
      keep.push(x);
      const S = SK.STATUS[x.k];
      if (!S || u.dead) return;
      if (S.dot && x.per) {
        const src = x.src ? C.unit(W, x.src) : null;
        const toxMult = (src && !src.foe && src.cult && ['poison', 'venomSeed', 'sovereignPlague'].includes(x.k))
          ? (1 + clamp((src.cult.toxic || 0) * 0.008, 0, 0.50))
          : 1.0;
        const stackMult = clamp(x.stacks || 1, 1, 5);
        const dotResist = C.statusDoTReduce(u, x.k);
        if (!u.foe && u.cult && u.h && u.h.state && u.h.constitution === 'CONST_POISON_SAC' && ['poison', 'venomSeed', 'sovereignPlague'].includes(x.k)) {
          const qm = CULT.qiMax(u);
          u.h.state.qi = Math.min(qm, (u.h.state.qi || 0) + qm * 0.03);
        }
        const landDefense = f?.kind === 'wild' && g.WILD?.landCombatProfile(u);
        const dotHp = landDefense ? g.WILD.landDamageReference(u) : C.hpMax(u);
        C.applyDamage(W, f, src || null, u, dotHp * x.per * stackMult * toxMult * dotResist * (f.serious ? 1 : 0.55) * (src && !src.foe && g.MARTIAL && ['poison','bleed'].includes(x.k) ? g.MARTIAL.skillEffects(src).poisonPower : 1), 'พิษ/แผลต่อเนื่อง');
        u.fx = { t: W.t, text: S.icon };
      } else if (S.hot && !ST.has(u, 'stygianFreeze', W.t)) {
        const hMult = C.healMultiplier ? C.healMultiplier(u, W.t) : 1.0;
        const healingBase = f?.kind === 'wild' && g.WILD?.landCombatProfile(u) ? g.WILD.landDamageReference(u) : C.hpMax(u);
        const hotAmt = Math.max(0, Math.round(healingBase * (x.per || 0.035) * hMult));
        if (hotAmt > 0) {
          C.setHp(u, Math.min(C.hpMax(u), C.hp(u) + hotAmt));
          u.fx = { t: W.t, text: S.icon + ' +' + hotAmt };
        }
      }
    });
    if (keep.length !== u.sx.length) { u.sx = keep; ST.dirty(u); }
  };
  C.interruptChannel = (W, f, u, reason, interrupter) => {
    if (!u || !u.act || !u.act.ctx || !u.act.ctx.channeling) return false;
    const ch = u.act.ctx.channeling;
    if (interrupter && C.noteMastery) C.noteMastery(W,f,interrupter,'interruptCount',1,u);
    STs().clearStatus(u, x => x.k === 'channeling');
    u.act.ctx.cds = u.act.ctx.cds || {};
    u.act.ctx.cds[ch.skillId] = W.t + Math.round(((ch.skill && ch.skill.cd) || 16) * 0.65);
    const skName = (ch.skill && ch.skill.nameTh) || 'วิชาร่ายต่อเนื่อง';
    const wasCharged = !!ch.isChargedSkill;
    delete u.act.ctx.channeling;
    if (wasCharged) {
      STs().addStatus(u, 'weaken', 8, null, W.t);
      u.lastChannelBacklash = { t: W.t, skillId: ch.skillId, skillNameTh: skName, reason: reason || 'ปราณชาร์จตีกลับ' };
    }
    u.fx = { t: W.t, text: '⚡ เสียสมาธิ!' };
    u.lastInterrupted = { t: W.t, skillId: ch.skillId, skillNameTh: skName, reason: reason || 'ถูกขัดจังหวะ', byId: interrupter ? interrupter.id : null };
    if (f) {
      const ft = C.ensureFightTac(f, W.t);
      ft.stats.interrupts = (ft.stats.interrupts || 0) + 1;
      C.recordTacticalHighlight(W, f, 'CHANNEL_INTERRUPT', (interrupter ? (C.name(interrupter) + ' อ่านจังหวะขาดสะบั้น พุ่งสกัดจุดทำลายการร่ายมหาวิชา「' + skName + '」ของ ' + C.name(u) + ' จนปราณตีกลับกลางคัน!') : (C.name(u) + ' ถูกขัดจังหวะขณะร่าย「' + skName + '」(' + (reason || 'เสียสมาธิ') + ')')), {
        actorId: interrupter ? interrupter.id : null, targetId: u.id, skillNameTh: skName, reasonTh: reason
      });
    }
    return true;
  };
  C.resolveChannelTick = (W, f, a, ctx) => {
    if (!ctx.channeling) return;
    const ch = ctx.channeling;
    let t = C.unit(W, ch.targetId);
    // Support point-locked AoE channeling if target died or moved outside locked point radius
    if (ch.lockType === 'POINT') {
      const rad = (ch.skill && ch.skill.range && ch.skill.range.radius) || 2.8;
      const cx = Number.isFinite(ch.lockX) ? ch.lockX : a.x;
      const cy = Number.isFinite(ch.lockY) ? ch.lockY : a.y;
      const en = C.enemies(W, f, a.id).filter(x => !Number.isFinite(x.x) || Math.hypot(x.x - cx, x.y - cy) <= rad);
      if (!C.alive(t) || !en.includes(t)) t = en[0] || null;
      if (!t) {
        ch.ticksLeft--;
        if (ch.ticksLeft <= 0) {
          STs().clearStatus(a, x => x.k === 'channeling');
          delete ctx.channeling;
        }
        return;
      }
    }
    if (!C.alive(t)) {
      STs().clearStatus(a, x => x.k === 'channeling');
      delete ctx.channeling;
      return;
    }
    // Check leashed range for unit-locked channeling
    if (ch.lockType !== 'POINT' && Number.isFinite(ch.maxRange) && Number.isFinite(a.x) && Number.isFinite(t.x)) {
      const dist = Math.hypot(a.x - t.x, a.y - t.y);
      const leash = Math.max(ch.maxRange || 4.2, ch.startDist || 0) + 1.65;
      if (dist > leash) {
        C.interruptChannel(W, f, a, 'เป้าหมายฉากหลบพ้นรัศมีร่าย');
        return;
      }
    }
    const isFinal = ch.ticksLeft <= 1;
    if (ch.isChargedSkill && !isFinal) {
      a.fx = { t: W.t, text: '⚡ รวบรวมปราณชาร์จ (' + (ch.skill ? ch.skill.nameTh : 'วิชาชาร์จ') + ')...' };
      ch.ticksLeft--;
      return;
    }
    let mult = isFinal ? ch.finishM : ch.tickM;
    if (ch.skill && !ch.masScaled && !a.foe) {
      const masLv = (g.SK && g.SK.level) ? g.SK.level(a, ch.skill.tech || ch.skill.id) : 1;
      if (masLv > 1) mult *= (1 + 0.06 * (masLv - 1));
    }
    const wpnMatch = (!a.foe && ch.skill && g.MARTIAL && g.MARTIAL.matchesWeapon) ? g.MARTIAL.matchesWeapon(a, ch.skill) : false;
    if (wpnMatch && !ch.masScaled) mult *= 1.08;
    const r = C.strike(W, f, a, t, {
      M: mult,
      accAdd: ((ch.skill && ch.skill.elementAccAdd) || 0) + (wpnMatch ? 6 : 0),
      synDmgMult: (ch.skill && Number.isFinite(ch.skill.synDmgMult)) ? ch.skill.synDmgMult : undefined,
      type: (ch.skill && ch.skill.type) || 'm',
      pen: (ch.skill && ch.skill.pen) || 0,
      skill: ch.skill,
      isSkill: true,
      label: isFinal ? '💥 ' + ch.skill.nameTh + ' ปะทุ!' : '🌀 คลื่นพลัง (' + (ch.totalTicks - ch.ticksLeft + 1) + '/' + ch.totalTicks + ')'
    });
    if (r.hit && ch.skill) {
      const actualT = (r.actualReceiverId && C.unit(W, r.actualReceiverId)) || t;
      applyRiders(W, f, a, actualT, ch.skill, r);
      if (isFinal && C.COMPOSABLE_ENGINE && C.COMPOSABLE_ENGINE.postHitSkill) {
        C.COMPOSABLE_ENGINE.postHitSkill(W, f, a, actualT, ch.skill, r);
      }
    }
    if(isFinal && r.hit && C.noteMastery)C.noteMastery(W,f,a,'completedChannels',1,t);
    if (isFinal && ch.isChargedSkill) {
      a.lastChargedRelease = { t: W.t, skillId: ch.skillId, mult: mult, releaseMult: ch.releaseMult || 1.65, targetId: t.id, targetX: t.x, targetY: t.y, originX: a.x, originY: a.y };
      const skObj = ch.skill || {};
      const techId = skObj.tech || skObj.parentId || ch.skillId || skObj.id;
      const techDef = (techId && CULT && CULT.tech) ? CULT.tech(techId) : null;
      a.castFx = {
        seq: ((a.castFx && a.castFx.seq) || 0) + 1,
        t: W.t,
        techId: techId,
        moveId: skObj.id || ch.skillId,
        kind: (skObj.cat && /FORBIDDEN/.test(skObj.cat)) || (techDef && /FORBIDDEN/.test(techDef.cat || '')) ? 'forbidden' : 'normal',
        fxKind: skObj.fxKind || (techDef && techDef.fxKind) || null,
        signatureVfx: skObj.signatureVfx || (g.SK && g.SK.resolveSignatureVfx ? g.SK.resolveSignatureVfx(techDef || skObj, skObj) : null),
        legendary: !!(skObj.legendary || (techDef && (techDef.legendary || techDef.apexPathArt))),
        tier: skObj.tier || (techDef && techDef.tier) || 4,
        arch: skObj.arch || 'burst',
        element: skObj.element || (techDef && techDef.element) || null,
        x: Number.isFinite(t.x) ? t.x : a.x,
        y: Number.isFinite(t.y) ? t.y : a.y,
        originX: a.x,
        originY: a.y
      };
    }
    ch.ticksLeft--;
    if (ch.ticksLeft <= 0 || !C.alive(t)) {
      STs().clearStatus(a, x => x.k === 'channeling');
      delete ctx.channeling;
      a.fx = { t: W.t, text: '✨ ปลดปล่อยสมบูรณ์' };
    }
  };
  C.tickChargedSkill = C.resolveChannelTick;
  C.attack = (W, f, a, d) => {
    const ST = STs(); a.fx = a.fx || {};
    const ctx = a.act && a.act.ctx ? a.act.ctx : {};
    if (ST.has(a, 'stun') || ST.has(a, 'paralyze') || ST.has(a, 'cryoStasis')) {
      if (ctx.channeling) C.interruptChannel(W, f, a, 'ติดสถานะมึนงง/สะกดร่าง');
      a.fx = { t: W.t, text: '💫' };
      return 3;
    }
    if (ctx.channeling) {
      if (ST.has(a, 'silence') || ST.has(a, 'acupointSealed')) {
        C.interruptChannel(W, f, a, 'ถูกผนึกวิชา/สกัดจุด');
        return 3;
      }
      C.resolveChannelTick(W, f, a, ctx);
      const sa = ST.get(a);
      return clamp(Math.round(250 / sa.cast), 2, 6);
    }
    const sa = ST.get(a), p = chooseSkill(W, f, a, d, ctx);
    if (p) { C.useSkill(W, f, a, d, p, ctx); return clamp(Math.round(p.wind * 100 / sa.cast), 2, 18); }
    // Basic attack range check: if out of basic weapon reach, step closer instead of hitting across map with basic attack
    const wp = (SKs() && SKs().weaponTacticalProfile) ? SKs().weaponTacticalProfile(a) : null;
    const basicReach = (wp && wp.engageRange) || 1.7;
    if (d && Number.isFinite(a.x) && Number.isFinite(d.x) && Math.hypot(a.x - d.x, a.y - d.y) > basicReach + 0.65) {
      moveToward(W, a, d.x, d.y, true, f);
      return 2;
    }
    C.strike(W, f, a, d, { M: 1 });
    return clamp(Math.round(400 / sa.cast), 2, 9);
  };
  C.slay = (W, f, killer, victim) => {
    if (!victim || victim._slaying || victim.dead) return;
    if (killer === victim) killer = null;
    victim._slaying = true;
    try {
      if (victim.isSummon) {
        victim.dead = true;
        if (victim.fx) victim.fx = { t: W.t, text: '💨 สลายร่าง' };
        return;
      }
      if (!victim.foe && victim.equip && victim.equip.WEAPON && ((victim.rank || 0) >= 4 || (victim.cult && (victim.cult.stage || 0) >= 4)) && (victim.equip.WEAPON.tier || 1) >= 3 && g.SECT && g.SECT.SOUL_FORGE && g.SECT.SOUL_FORGE.imbueElderSoulIntoWeapon) {
        g.SECT.SOUL_FORGE.imbueElderSoulIntoWeapon(W, victim, victim.equip.WEAPON);
      }
      if (!victim.foe && AI && AI.kill) {
        const deathReason = killer ? (killer.foe ? 'ถูก' + killer.name + 'สังหาร' : 'ถูก' + killer.h.name.given + 'สังหารในการดวล') : 'สิ้นชีพจากพิษหรือบาดแผลในการต่อสู้';
        AI.kill(W, victim, deathReason, { killer, fight: f });
      }
      victim.dead = true;
      if (f && !victim.isSummon) f._unconsumedCorpses = (f._unconsumedCorpses || 0) + 1;
      if(killer && !killer.foe && f && f.serious && f.kind!=='spar') {
        const l=killer.lifeExperience||(killer.lifeExperience={activityDays:{},recovery:{},counters:{}});
        l.realKills=(l.realKills||0)+1;
        if(l.realKills>=20 && E(killer,'personality.aggression')>=65) CULT.EXPERIENCE_TRAITS.grantAcquired(W,killer,'TR_AC_SLAUGHTER_INTENT_AURA','real-combat-kills');
      }
      if (killer && !killer.foe && g.ECO && g.ECO.recordWeaponKill) {
        g.ECO.recordWeaponKill(W, killer, null, victim);
      }
      if (killer && !killer.foe && killer.daoOath && killer.daoOath.upheld && (killer.daoOath.id === 'VOW_NO_KILL' || killer.daoOath.id === 'VEGETARIAN_PACIFIST') && g.CULT && g.CULT.breakOathVow) {
        g.CULT.breakOathVow(W, killer, 'สังหารศัตรูละเมิดสัตย์สาบานเมตตาธรรม');
      }
      if (f) {
        const vAllies = C.alliesOf(W, f, victim.id).filter(u => u && u.id !== victim.id && C.alive(u));
        const vEnemies = C.enemies(W, f, victim.id).filter(u => u && C.alive(u));
        for (const al of vAllies) runPassiveProcs(W, f, al, killer || victim, 'onAllyFall', 0);
        for (const en of vEnemies) runPassiveProcs(W, f, en, victim, 'onEnemyFall', 0);
      }
      // PROP-12: Bind BLACK_THREAD on bereaved mentor, disciple, companion, or close friend
      if (W && Array.isArray(W.npcs) && !victim.foe && killer && g.SECT && g.SECT.DESTINY_KARMA && g.SECT.DESTINY_KARMA.bindThread) {
        W.npcs.forEach(n => {
          if (!n || n.dead || n.id === victim.id || n.id === killer.id) return;
          const isClose = n.companionId === victim.id || n.mentorId === victim.id || n.mentor === victim.id || victim.mentorId === n.id || victim.mentor === n.id || (Array.isArray(n.apprenticeIds) && n.apprenticeIds.includes(victim.id)) || (SECT && SECT.rel && (SECT.rel(n, victim.id).a || 0) >= 45);
          if (isClose) {
            g.SECT.DESTINY_KARMA.bindThread(W, n, killer, 'BLACK_THREAD', 'หนี้แค้นสังหาร「' + C.name(victim) + '」');
          }
        });
      }
      if (killer && !killer.foe && !killer.dead && killer.cult && killer.forbiddenArtState && CULT && CULT.FORBIDDEN_ARTS) {
        const kfb = CULT.FORBIDDEN_ARTS.resolveNpcForbidden(W, killer);
        if (kfb && kfb.isUnsealed && kfb.archetypeId === 'SOUL_DEVOURING_ABYSS') {
          const vTierForb = victim.tier || (victim.cult && victim.cult.stage) || 1;
          CULT.gain(killer, 5.0 * vTierForb);
          killer.forbiddenArtState.totalSoulsDevoured = (killer.forbiddenArtState.totalSoulsDevoured || 0) + 1;
        }
      }
      if (killer && !killer.foe && !killer.dead && killer.cult && (killer.cult.path === 'DEMON' || killer.cult.path === 'BLOOD_DEMON' || killer.cult.sub === 'BLOOD_DEMON')) {
        const vTier = victim.tier || (victim.cult && victim.cult.stage) || 1;
        const gainAmt = 3 + vTier * 2.5;
        CULT.gain(killer, gainAmt);
        const qm = CULT.qiMax(killer);
        if (killer.h && killer.h.state) {
          killer.h.state.qi = Math.min(qm, (killer.h.state.qi || 0) + qm * 0.18);
          killer.h.state.heartDemon = clamp((killer.h.state.heartDemon || 0) + 1.5, 0, 100);
        }
        killer.stats = killer.stats || {};
        killer.stats.demonHarvest = (killer.stats.demonHarvest || 0) + Math.round(gainAmt);
      }
      if (killer && !killer.foe && !killer.dead && killer.cult && killer.cult.path === 'BUDDHA_DHARMA' && (!victim.foe || (f && f.initiatedBy === killer.id))) {
        if (killer.h && killer.h.state) killer.h.state.heartDemon = clamp((killer.h.state.heartDemon || 0) + 5, 0, 100);
      }
      if (g.CULT && g.CULT.updateDivineFaith && W && W.sect) {
        if (victim.foe && killer && !killer.foe && !killer.dead && killer.cult && killer.cult.path === 'GOD') {
          g.CULT.updateDivineFaith(W, 2.5, 'god_smite_foe', { npc: killer });
        } else if (!victim.foe) {
          g.CULT.updateDivineFaith(W, -1.5, 'sect_member_slain');
        }
      }
      if (victim.foe) {
        if (killer) {
          W.log('combat', C.name(killer) + ' สังหาร' + victim.name, killer.foe ? [] : [killer.id]);
          if (!killer.foe) {
            killer.stats = killer.stats || {};
            killer.stats.kills = (killer.stats.kills || 0) + 1;
            const ownSide = f && (f.A?.includes(killer.id) ? f.A : f.B?.includes(killer.id) ? f.B : null);
            if (C.isBossUnit(victim) && ownSide?.length === 1 && !(CULT.activePets && CULT.activePets(killer).length)) {
              killer.stats.soloBossWins = (killer.stats.soloBossWins || 0) + 1;
            }
            HC.experience(killer, 'duel_win', 0.6); killer.merit += 3 + victim.tier * 2;
          }
        }
        return;
      }
      if (killer && !killer.foe) { HC.experience(killer, 'killed_foe', 0.8); const r = SECT.rel(killer, victim.id); AI.mem(W, killer, 'ปลิดชีพ ' + victim.h.name.given, 1, victim.id); killer.stats = killer.stats || {}; killer.stats.kills = (killer.stats.kills || 0) + 1; }
      if (W && W.sect && victim.id === W.sect.masterId && g.SECT && g.SECT.resolvePlayerSuccessionCrisis && (!f || f.kind !== 'leadership')) {
        g.SECT.resolvePlayerSuccessionCrisis(W, 'เจ้าสำนักเดิมสิ้นชีพในการต่อสู้');
      }
    } finally {
      delete victim._slaying;
    }
  };

  /* พฤติกรรมต่อนาทีของผู้ต่อสู้ที่เป็น NPC (Patch v3.0.0: Joint Tactical Engagement & Range-Aware Positioning) */
  C.fightStep = (W, n) => {
    const f = C.fightOf(W, n);
    if (!f || f.over) { C.leave(W, n); return; }
    if (n.dead) return;
    const ST = STs();
    if (n.yield || n.fled) { // ยอมแพ้/หนี: ถอยออกจากวงและพักรักษา
      if (n.fled && !n.fleeTo) { const b = W.map.byId.infirmary; n.fleeTo = { x: b.door.x, y: b.door.y }; AI.goTo(W, n, n.fleeTo.x, n.fleeTo.y); }
      if (n.path) AI.stepMove(W, n);
      return;
    }
    const ctx = n.act.ctx;
    C.statusTick(W, f, n);
    if (n.dead || n.yield || n.fled) return;
    const nTac = C.ensureUnitTac(n);
    if (nTac.reactionReadyAt <= W.t && nTac.reactionCharges < 1) nTac.reactionCharges = 1;
    if (!n.foe && n.equip && n.equip.WEAPON && ((n.equip.WEAPON.weaponSpirit && n.equip.WEAPON.weaponSpirit.stage >= 5) || (n.equip.WEAPON.weaponSpirit && n.equip.WEAPON.weaponSpirit.imbuedElderSoul) || n.equip.WEAPON.isAncestralSoulRelic) && n._weaponAvatarFightId !== f.id && g.SECT && g.SECT.SOUL_FORGE && g.SECT.SOUL_FORGE.manifestWeaponAvatar) {
      const avRes = g.SECT.SOUL_FORGE.manifestWeaponAvatar(W, f, n);
      if (avRes && avRes.ok) {
        n._weaponAvatarFightId = f.id;
        n._weaponAvatar = avRes.avatar;
      }
    }
    if (f && (f.serious || f.state === 'fight' || (Array.isArray(f.B) && f.B.some(id => W.foeById && W.foeById[id]))) && n.meridians && n.meridians.openedCount > 0 && !n.meridians.overdriveUsedInFight && hpFrac(n) < 0.25 && g.CULT && g.CULT.MERIDIANS && g.CULT.MERIDIANS.triggerOverdrive) {
      if (n.meridians.autoOverdrive === true || (n.meridians.autoOverdrive !== false && (E(n, 'personality.courage') >= 55 || E(n, 'personality.aggression') >= 55 || hpFrac(n) < 0.14))) {
        g.CULT.MERIDIANS.triggerOverdrive(W, n, 36);
        n.fx = { t: W.t, text: '⚡ ระเบิดชีพจรพิสดาร!' };
      }
    }
    runPassiveProcs(W, f, n, null, 'combatTick', 0);
    if (n.h.state.qi != null && n.cult && !ST.has(n, 'stygianFreeze', W.t)) {
      const qm = CULT.qiMax(n);
      const hasConduit = ST.hasBuff && ST.hasBuff(n, 'qiConduit', W.t);
      const stSpec = ST.getActiveStanceSpec ? ST.getActiveStanceSpec(n) : null;
      const stQiMult = (stSpec && stSpec.qiRegenBonus) ? (1 + stSpec.qiRegenBonus) : 1.0;
      const trN = (!n.foe && CULT.trackRealm) ? CULT.trackRealm(n) : null;
      const trQiMult = (trN && trN.realmBuffs && trN.realmBuffs.qiRegenBonusPct) ? (1 + trN.realmBuffs.qiRegenBonusPct / 100) : 1.0;
      const subN = CULT.resolveSubId ? CULT.resolveSubId(n.cult.sub) : n.cult.sub;
      let feQiMult = 1.0;
      if (!n.foe && n.cult.path === 'XIAN' && subN === 'FIVE_ELEMENTS') {
        const elSet = new Set();
        const roots = n.h && n.h.root && Array.isArray(n.h.root.elements) ? n.h.root.elements : [];
        for (let ei = 0; ei < roots.length; ei++) if (roots[ei] && roots[ei] !== 'NONE') elSet.add(roots[ei]);
        const techs = Array.isArray(n.cult.techs) ? n.cult.techs : [];
        for (let ti = 0; ti < techs.length; ti++) {
          const td = CULT.tech && CULT.tech(techs[ti]);
          if (td && td.element && td.element !== 'NONE') elSet.add(td.element);
        }
        if (elSet.size >= 3) {
          feQiMult = 1.30;
          if ((ST.has(n, 'burn', W.t) || ST.has(n, 'chill', W.t)) && W.t % 2 === 0) {
            ST.clearStatus(n, x => x.k === 'burn' || x.k === 'chill');
          }
        }
      }
      if (!n.foe && C.ACTION_MASTERY_TRAITS && f && ((f.activeDomain && f.activeDomain.casterId === n.id) || (n.cult && ['ARRAY_TALISMAN', 'STRATEGY_GOVERNANCE'].includes(n.cult.path) && (f.A.length + f.B.length >= 3)))) {
        C.ACTION_MASTERY_TRAITS.recordAction(W, n, 'formationTicks', 1);
      }
      const formTraitMult = (!n.foe && C.ACTION_MASTERY_TRAITS && C.ACTION_MASTERY_TRAITS.isActiveTrait(n, 'TRAIT_FORMATION_STRATEGIST')) ? 1.15 : 1.0;
      const pasQiMult = (g.MARTIAL && g.MARTIAL.passiveStats) ? (1 + (g.MARTIAL.passiveStats(n).qiRegenPct || 0)) : 1.0;
      const qRegen = ((n.cult.path === 'XIAN' ? 0.0075 : 0.006) + (hasConduit ? 0.015 : 0)) * stQiMult * trQiMult * feQiMult * formTraitMult * pasQiMult;
      n.h.state.qi = Math.min(qm, n.h.state.qi + qm * qRegen);
    }
    // Check stun/paralyze BEFORE any movement so stunned disciples cannot walk (Fixes F5)
    if (ST.has(n, 'stun', W.t) || ST.has(n, 'paralyze', W.t) || ST.has(n, 'cryoStasis', W.t)) {
      if (ctx.channeling) C.interruptChannel(W, f, n, 'ติดมึนงง');
      n.path = null;
      n.fx = { t: W.t, text: '💫' };
      return;
    }
    if (f.state === 'gather') {
      const ar = f.arena;
      if (Math.hypot(n.x - ar.x, n.y - ar.y) > 5 + (f.A.indexOf(n.id) + f.B.indexOf(n.id) + 1) % 3) {
        if (!n.path) AI.goTo(W, n, Math.floor(ar.x + (C.sideOf(f, n.id) === 'A' ? -3 : 3)), Math.floor(ar.y));
        AI.stepMove(W, n);
      } else n.path = null;
      return;
    }

    if (f.ctx?.valleyRaid && g.WILD?.evadeRaidPulse(W, f, n)) return;
    const landHunt = f.kind === 'wild' && g.WILD?.landCombatProfile(C.unit(W, f.ctx.beastId));
    // During a valley hunt a ready disciple can recover even while outside melee range.
    if (landHunt && !ctx.channeling && (ctx.cd || 0) <= 1 && g.CPE?.fightUse(W, n, ctx, landRecovery)) {
      ctx.cd = 2;
      return;
    }
    // Fast-path when on attack cooldown in range, or walking between 4-tick re-evaluations
    if (ctx.target && !ctx.channeling) {
      const fastT = C.unit(W, ctx.target);
      if (fastT && C.alive(fastT) && !fastT.hidden && !fastT.away) {
        const fastD = Math.hypot(fastT.x - n.x, fastT.y - n.y);
        const engR = nTac.cachedEngageRange || 1.7;
        if (fastD <= engR && ctx.cd > 1) {
          n.face = fastT.x >= n.x ? 1 : -1;
          n.path = null;
          ctx.cd--;
          return;
        }
        if (fastD > engR && (W.t + (n.n || 0)) % 4 !== 0 && nTac.stuckTicks < 4) {
          moveToward(W, n, fastT.x, fastT.y, true, f);
          n.face = fastT.x >= n.x ? 1 : -1;
          return;
        }
      }
    }
    // Joint evaluation of target & ready technique ranges
    if (!n.foe && CULT && CULT.evaluateAutonomousPostures && !ctx.channeling) {
      const hmA = CULT.hpMax ? Math.max(1, CULT.hpMax(n)) : 100;
      const criticalHp = n.h && n.h.state && n.h.state.hp < hmA * 0.45 && (W.t % 3 === 0);
      if (((W.t - (f.t0 || 0)) >= 6 && (W.t % 6 === 0)) || criticalHp) {
        CULT.evaluateAutonomousPostures(W, n, { trigger: 'combat', inCombat: true, fight: f });
      }
    }
    const eng = C.evaluateTacticalEngagement(W, f, n, ctx);
    nTac.cachedEngageRange = eng.desiredRange || 1.7;
    const t = eng.target;
    if (!t) return;
    const d = Math.hypot(t.x - n.x, t.y - n.y);

    if (!ctx.channeling && (ctx.cd || 0) <= 1 && n.pathGauge && n.pathGauge.ready && CULT.triggerPathGaugeFinisher) {
      const finisher = CULT.triggerPathGaugeFinisher(W, f, n, t);
      if (finisher && finisher.ok) { ctx.cd = 4; return; }
    }

    // Support / Healer with ready heal does not need to walk into enemy melee before casting heal
    if (!eng.canHealAlly && !ctx.channeling) {
      const engageLim = eng.desiredRange || 1.7;
      if (d > engageLim) {
        moveToward(W, n, t.x, t.y, true, f);
        n.face = t.x >= n.x ? 1 : -1;
        return;
      }
      // Ranged kiting step-back when closed on and minReadyRange > d (bounded by kiteStepCooldownUntil to prevent infinite kiting loop)
      const wProf = (SKs() && SKs().weaponTacticalProfile) ? SKs().weaponTacticalProfile(n) : null;
      if (wProf && wProf.reachClass === 'RANGED_KITE' && d < 1.15 && eng.minReadyRange >= 1.2 && nTac.kiteStepCooldownUntil <= W.t) {
        nTac.kiteStepCooldownUntil = W.t + 10;
        const dx = n.x - t.x, dy = n.y - t.y, dist = Math.max(0.1, Math.hypot(dx, dy));
        const proj = C.projectSafePosition(W, n.x, n.y, n.x + (dx / dist) * 1.4, n.y + (dy / dist) * 1.4);
        if (Math.hypot(proj.x - n.x, proj.y - n.y) >= 0.4) {
          n.x = proj.x; n.y = proj.y;
          nTac.closedOnBy = null; n._closedOnBy = null;
        }
      }
    }

    n.face = t.x >= n.x ? 1 : -1;
    n.path = null;
    if (--ctx.cd > 0) return;
    if (!landHunt && g.CPE && g.CPE.fightUse(W, n, ctx)) { ctx.cd = 2; return; }
    if (!n.foe && (!f || f.serious || f.kind === 'raid' || f.kind === 'wild' || f.kind === 'leadership') && C.tryExecuteDuetSkill && (!n._duetCdUntil || W.t >= n._duetCdUntil) && C.alive(t)) {
      const ST = STs();
      const allies = C.alliesOf(W, f, n.id).filter(al => al && al.id !== n.id && !al.foe && C.alive(al) && (!al._duetCdUntil || W.t >= al._duetCdUntil) && (!ST || !(ST.has(al, 'stun') || ST.has(al, 'paralyze') || ST.has(al, 'silence'))));
      for (let ai = 0; ai < allies.length; ai++) {
        const duetRes = C.tryExecuteDuetSkill(W, f, n, allies[ai], t);
        if (duetRes && duetRes.ok) {
          ctx.cd = 4;
          return;
        }
      }
    }
    ctx.cd = C.attack(W, f, n, t);
  };
  C.leave = (W, n) => {
    if (n.act && n.act.ctx && n.act.ctx.channeling) delete n.act.ctx.channeling;
    if (n.sx && n.sx.length) { n.sx = n.sx.filter(x => x && (x.fromBuffCatalog || x.persistent || x.k === 'vowBacklash') && (x.until == null || x.until > W.t)); STs().dirty(n); }
    n.run = false; n.fleeTo = null; n.yield = false; n.fled = false; n.path = null; n.lastHurtBy = null; n._closedOnBy = null; n._gapClosedOn = null;
    n._kwAdaptiveStacks = 0; n._kwAdaptiveElem = null; n._absorbReleaseStored = 0; n._marksmanFocus = null;
    n._poiseGauge = 100; n._ccDrStacks = 0; n._ccImmuneUntil = 0; n._cheatDeathSavesCount = 0;
    if (n.equip && n.equip.ARMOR && n.equip.ARMOR.adaptiveState) delete n.equip.ARMOR.adaptiveState;
    if (n.tac) { n.tac.closedOnBy = null; n.tac.gapClosedOn = null; n.tac.coveringAllyId = null; n.tac.stuckTicks = 0; }
    if (n.forbiddenArtState && n.forbiddenArtState.sealMode === 'BLOOD_TABOO_UNLEASHED') n.forbiddenArtState.sealMode = 'CONTROLLED_UNSEAL';
    n.act = { id: 'idle', stage: 'do', left: 15, total: 15, ctx: {}, why: [] }; n.why = [];
  };

  /* พฤติกรรมศัตรูและผู้ช่วยรบ (foe / gateBeast / swornAlly / summon) */
  C.foeStep = (W, u) => {
    if (u.dead || u.gone || u.yield) {
      if (u.yield && u.act && u.act.ctx && u.act.ctx.channeling) delete u.act.ctx.channeling;
      return;
    }
    u.px = u.x; u.py = u.y;
    if (u._lastStepTick === W.t) return;
    u._lastStepTick = W.t;
    if (u.isSummon) {
      if (u.dur != null && --u.dur <= 0) {
        u.dead = true; u.gone = true;
        if (W && W.foeById) delete W.foeById[u.id];
        if (W && Array.isArray(W.foes)) W.foes = W.foes.filter(x => x && x.id !== u.id);
        u.fx = { t: W.t, text: '💨 หมดเวลา' };
        return;
      }
    }
    if (u.fled) {
      moveToward(W, u, MAP.EXIT.x, MAP.EXIT.y, true);
      if (Math.hypot(u.x - MAP.EXIT.x, u.y - MAP.EXIT.y) < 3) { u.gone = true; }
      return;
    }
    const f = u.act && u.act.ctx && u.act.ctx.fid ? (W.fights || []).find(q => q.id === u.act.ctx.fid) : null;
    if (!f || f.over) { if (!u.isGateBeast && !u.isSwornAlly && !u.wild) u.gone = true; return; }
    const ctx = u.act.ctx;
    C.statusTick(W, f, u);
    if (u.dead || u.yield || u.fled) return;
    const ST = STs();
    if (ST.has(u, 'stun', W.t) || ST.has(u, 'paralyze', W.t) || ST.has(u, 'cryoStasis', W.t)) {
      if (ctx.channeling) C.interruptChannel(W, f, u, 'ติดมึนงง');
      return;
    }
    const uTac = C.ensureUnitTac(u);
    if (uTac.reactionReadyAt <= W.t && uTac.reactionCharges < 1) uTac.reactionCharges = 1;

    if (ctx.target && !ctx.channeling) {
      const fastT = C.unit(W, ctx.target);
      if (fastT && C.alive(fastT) && !fastT.hidden && !fastT.away) {
        const fastD = Math.hypot(fastT.x - u.x, fastT.y - u.y);
        const engR = uTac.cachedEngageRange || 1.7;
        if (fastD <= engR && ctx.cd > 1) {
          u.reachedCore = false;
          u.face = fastT.x >= u.x ? 1 : -1;
          ctx.cd--;
          return;
        }
        if (fastD > engR && (W.t + (u.n || 0)) % 4 !== 0 && uTac.stuckTicks < 4) {
          u.reachedCore = false;
          moveToward(W, u, fastT.x, fastT.y, false, f);
          return;
        }
      }
    }
    const eng = C.evaluateTacticalEngagement(W, f, u, ctx);
    uTac.cachedEngageRange = eng.desiredRange || 1.7;
    const t = eng.target;
    if (C.sideOf(f, u.id) === 'B' && f.kind === 'raid') {
      const mh = W.map && W.map.byId && W.map.byId.main_hall;
      if (mh) {
        const coreX = mh.x + mh.w / 2, coreY = mh.y + mh.h + 2;
        if (Math.hypot(u.x - coreX, u.y - coreY) < 3.5) u.reachedCore = true;
        if (!t || Math.hypot(t.x - u.x, t.y - u.y) > 16.0) {
          moveToward(W, u, coreX, coreY, false, f);
          u.reachedCore = Math.hypot(u.x - coreX, u.y - coreY) < 3.5;
          return;
        }
      }
    }
    if (!t) return;
    u.reachedCore = false;
    const d = Math.hypot(t.x - u.x, t.y - u.y);
    const engageLim = eng.desiredRange || 1.7;
    if (d > engageLim && !ctx.channeling) {
      moveToward(W, u, t.x, t.y, false, f);
      return;
    }
    u.face = t.x >= u.x ? 1 : -1;
    if (--ctx.cd > 0) return;
    ctx.cd = C.attack(W, f, u, t);
  };

  /* สร้างสรุปเหตุการณ์ศึกสำหรับเชื่อมเข้าพงศาวดาร (Unified Combat Chronicle Payload — JS2-v2.6.0) */
  C.buildFightChroniclePayload = (W, f) => {
    if (!f) return null;
    const fTac = C.ensureFightTac(f, W && W.t);
    const durTicks = Math.max(1, ((W && W.t) || f.t0 || 0) - (fTac.combatStartedAt || f.t0 || 0));
    const highlights = (fTac.highlights || []).slice(0, 6);
    const st = fTac.stats || {};
    const parts = [];
    if (st.intercepts > 0) parts.push('เข้าคุ้มกัน/ขวางแนวยิง ' + st.intercepts + ' ครั้ง');
    if (st.losBlocks > 0) parts.push('ใช้สิ่งกีดขวางบังวิถี ' + st.losBlocks + ' ครั้ง');
    if (st.zocStrikes > 0) parts.push('สกัดกั้นเขตคุกคาม ' + st.zocStrikes + ' ครั้ง');
    if (st.interrupts > 0) parts.push('ขัดจังหวะร่ายวิชา ' + st.interrupts + ' ครั้ง');
    if (st.targetSwitches > 0) parts.push('เปลี่ยนเป้าหมายเชิงยุทธวิธี ' + st.targetSwitches + ' ครั้ง');
    const highlightText = highlights.map(h => h.textTh).filter(Boolean).slice(0, 3).join(' · ');
    const tacticalSummaryTh = parts.length ? parts.join(' · ') : 'ปะทะแลกเปลี่ยนกระบวนท่าตามระยะ';

    const unitsA = (f.A || []).map(id => C.unit(W, id)).filter(Boolean);
    const unitsB = (f.B || []).map(id => C.unit(W, id)).filter(Boolean);
    const allUnits = unitsA.concat(unitsB);
    const casualties = [];
    const injuredIds = [];
    const overdriveBacklashIds = [];
    let mvp = null, bestScore = -1;

    for (let i = 0; i < allUnits.length; i++) {
      const u = allUnits[i];
      if (!u || u.isSummon) continue;
      const side = (f.A || []).includes(u.id) ? 'A' : 'B';
      const uName = (u.h && u.h.name && g.HC && g.HC.fullName) ? g.HC.fullName(u) : C.name(u);
      if (u.dead) {
        casualties.push({ id: u.id, nameTh: uName, side, foe: !!u.foe });
      } else {
        const hpRatio = C.hp(u) / Math.max(1, C.hpMax(u));
        if (hpRatio < 0.45 || (Array.isArray(u.inj) && u.inj.length > 0)) {
          injuredIds.push(u.id);
        }
      }
      if (!u.foe && !u.dead && u.meridians && u.meridians.overdriveUsedInFight) {
        overdriveBacklashIds.push(u.id);
      }
      if (!u.foe) {
        const ic = (u.tac && u.tac.interceptCount) || 0;
        const kills = (u.stats && u.stats.kills) || 0;
        const wonBonus = (f.winner && f.winner === side) ? 3 : 0;
        const aliveBonus = u.dead ? 0 : 2;
        const sc = wonBonus + aliveBonus + ic * 2.5 + (kills > 0 ? Math.min(4, kills * 0.5) : 0);
        if (sc > bestScore) {
          bestScore = sc;
          mvp = { id: u.id, nameTh: uName, intercepts: ic, side, dead: !!u.dead };
        }
      }
    }

    const outcome = fTac.outcome || (f.winner === 'A' ? 'VICTORY_A' : f.winner === 'B' ? 'VICTORY_B' : 'DRAW');
    const outcomeLabelTh = {
      RAID_WIPED: 'กวาดล้างผู้บุกรุกสิ้นซาก',
      PYRRHIC_DEFENSE: 'ต้านศึกสำเร็จแม้สูญเสียหนัก',
      REPELLED_TIMEOUT: 'ตรึงแนวรับจนข้าศึกหมดกำลังล่าถอย',
      CORE_BREACHED: 'แนวรับหน้าด่านแตกพ่าย',
      VICTORY_A: 'ฝ่ายแรกคว้าชัย',
      VICTORY_B: 'ฝ่ายหลังคว้าชัย',
      MUTUAL_DOWN: 'สิ้นกำลังทั้งสองฝ่าย',
      TIMEOUT_DRAW: 'ประลองครบกำหนดโดยไม่รู้ผลแพ้ชนะ',
      DRAW: 'เสมอกัน'
    }[outcome] || 'ยุติการปะทะ';

    const extraHighlights = [];
    if (f.lastDomainClash && f.lastDomainClash.nameTh) extraHighlights.push('อาณาเขตปะทะแตก: ' + f.lastDomainClash.nameTh);
    const _scarCount = Math.max((f.daoScars && f.daoScars.length) || 0, f.totalDaoScarsCreated || 0);
    if (_scarCount > 0) extraHighlights.push('รอยจารึกเต๋า ' + _scarCount + ' แห่ง');
    if (overdriveBacklashIds.length > 0) {
      const odNames = overdriveBacklashIds.slice(0, 2).map(id => { const u2 = W.byId && W.byId[id]; return u2 && u2.h && u2.h.name ? u2.h.name.given : id; }).join('、');
      extraHighlights.push('ฝืนเร่งชีพจรพิสดาร (' + odNames + ' · ปราณบ่มเพาะ -30% 1 วัน)');
    }
    const summaryParts = [outcomeLabelTh + ' (' + durTicks + ' นาที)', tacticalSummaryTh];
    if (extraHighlights.length) summaryParts.push(extraHighlights.join(' · '));
    if (mvp && mvp.nameTh) summaryParts.push('ผู้โดดเด่น: ' + mvp.nameTh);
    if (casualties.length > 0) summaryParts.push('ผู้เสียชีวิต ' + casualties.length + ' ราย');
    const summaryLineTh = summaryParts.filter(Boolean).join(' · ');

    return {
      fightId: f.id,
      kind: f.kind,
      winner: f.winner,
      outcome,
      outcomeLabelTh,
      durationTicks: durTicks,
      stats: Object.assign({}, st),
      highlights,
      tacticalSummaryTh,
      narrativeHighlightTh: highlightText || '',
      summaryLineTh,
      mvp,
      casualties: casualties.slice(0, 6),
      injuredIds: injuredIds.slice(0, 8),
      overdriveBacklashIds: overdriveBacklashIds.slice(0, 4),
      countA: unitsA.length,
      countB: unitsB.length
    };
  };

  C.resolveFightCallback = (W, f, ws, winners, losers) => {
    if (typeof f.cb === 'function') {
      f.cb(W, f, ws, winners, losers);
      return;
    }
    const kind = f.cbKind || f.kind;
    if (kind === 'raid' && g.EXPED && g.EXPED.raidEnd) {
      g.EXPED.raidEnd(W, f, ws, winners, losers);
    } else if ((kind === 'duel' || kind === 'leadership' || kind === 'grudge') && C.duelEnd) {
      C.duelEnd(W, f, ws, winners, losers);
    } else if (kind === 'tourney' && W.sect && W.sect.tournament) {
      const T = W.sect.tournament;
      const x = f.A && f.A[0], y = f.B && f.B[0];
      const a = W.byId[x], b = W.byId[y];
      if (a && b) {
        const win = ws === 'A' ? x : ws === 'B' ? y : (CULT.power(a) >= CULT.power(b) ? x : y);
        T.nextAlive = T.nextAlive || [];
        if (!T.nextAlive.includes(win)) T.nextAlive.push(win);
        const lose = win === x ? b : a;
        if (W.byId[win] && !W.byId[win].dead) W.byId[win].merit += 4;
        if (lose && !lose.dead) AI.injure(W, lose, 1, 'บาดเจ็บในการประลอง');
        T.history = T.history || [];
        T.history.push(win);
        if (!T.queue || !T.queue.length) { T.alive = T.nextAlive.slice(); T.queue = []; }
      }
    }
  };

  /* ---------- วนรอบการต่อสู้ทุกนาที: ตัดสินผล ---------- */
  C.tick = W => {
    const fl = W.fights; if (!fl || !fl.length) { C.processQueue(W); C.tournamentTick(W); return; }
    for (const f of fl) {
      if (f.over) continue;
      const fTac = C.ensureFightTac(f, W.t);
      if (f.state === 'gather') {
        const all = [].concat(f.A, f.B).map(id => C.unit(W, id)).filter(Boolean);
        const near = all.every(u => Math.hypot(u.x - f.arena.x, u.y - f.arena.y) < 8);
        if (near || W.t - f.t0 > 240) {
          f.state = 'fight';
          fTac.combatStartedAt = W.t;
          all.forEach(u => { u.path = null; });
        }
        continue;
      }
      if (fTac.combatStartedAt == null) fTac.combatStartedAt = W.t;
      if (!f._roundStartFired && !fTac.roundStartFired) {
        f._roundStartFired = true;
        fTac.roundStartFired = true;
        [].concat(f.A, f.B).map(i => C.unit(W, i)).filter(C.alive).forEach(u => runPassiveProcs(W, f, u, null, 'onRoundStart', 0));
      }
      if (C.COMPOSABLE_ENGINE) {
        if (C.COMPOSABLE_ENGINE.tickDomain && f.activeDomain) C.COMPOSABLE_ENGINE.tickDomain(W, f);
        if (C.COMPOSABLE_ENGINE.tickDelayedEchoes && f.delayedEchoes && f.delayedEchoes.length) C.COMPOSABLE_ENGINE.tickDelayedEchoes(W, f);
        if (C.COMPOSABLE_ENGINE.decayElementalAuras) C.COMPOSABLE_ENGINE.decayElementalAuras(W, f);
      }
      [].concat(f.A, f.B).forEach(id => {
        const u = C.unit(W, id);
        if (u && (u.isSummon || u.isWeaponAvatar || u.isFounderPhantom) && C.alive(u)) C.foeStep(W, u);
      });
      const activeAlive = u => C.alive(u) && !u.away;
      const a = f.A.map(i => C.unit(W, i)).filter(activeAlive), b = f.B.map(i => C.unit(W, i)).filter(activeAlive);
      if (f.kind === 'raid' && !f._founderPhantomInvoked && ((fTac && fTac.breachTicks >= 12) || a.length <= Math.max(1, Math.floor(f.A.length * 0.55))) && W.sect && W.sect.ancestralPavilion && (W.sect.ancestralPavilion.incensePoints || 0) >= 50) {
        f._founderPhantomInvoked = true;
        if (C.invokeAncestralPhantom) C.invokeAncestralPhantom(W, f, { quiet: false });
      }
      for(const caster of a.concat(b)) {
        if(caster.foe)continue;
        const allies=C.alliesOf(W,f,caster.id).filter(u=>u.id!==caster.id && C.alive(u));
        if(allies.some(u=>(u.buffs||[]).some(v=>v.casterId===caster.id&&v.until>W.t))) {
          C.noteMastery(W,f,caster,'aurasMaintainedTicks',1);
          (f.lifeSupport||(f.lifeSupport={}))[caster.id]=true;
        }
      }
      const elapsedFight = W.t - (fTac.combatStartedAt || f.t0);
      const valleyRaid = f.ctx?.valleyRaid && f.kind === 'wild' && g.WILD?.raidProfile(C.unit(W, f.ctx.beastId));
      const timeout = elapsedFight > (valleyRaid?.timeout || (f.kind === 'raid' ? 900 : 300));

      // Raid Inner Sanctum Breach check when no defenders are left or raiders hold the Main Hall
      if (f.kind === 'raid') {
        const mh = W.map && W.map.byId && W.map.byId.main_hall;
        const coreX = mh ? (mh.x + mh.w / 2) : 120, coreY = mh ? (mh.y + mh.h + 2) : 96;
        const raidersAtCore = b.some(u => u.reachedCore || (Number.isFinite(u.x) && Math.hypot(u.x - coreX, u.y - coreY) < 4.0));
        const defendersNearCore = a.some(u => Number.isFinite(u.x) && Math.hypot(u.x - coreX, u.y - coreY) < 6.5);
        if (raidersAtCore && !defendersNearCore) {
          fTac.breachTicks = (fTac.breachTicks || 0) + 1;
        } else {
          fTac.breachTicks = Math.max(0, (fTac.breachTicks || 0) - 1);
        }
      }

      const coreBreached = f.kind === 'raid' && (fTac.breachTicks >= 35 || (!a.length && b.length > 0));
      if (!a.length || !b.length || timeout || coreBreached) {
        [].concat(a, b).forEach(u => runPassiveProcs(W, f, u, null, 'onRoundEnd', 0));
        f.over = true;
        if (f.kind === 'raid') {
          if (!b.length) {
            f.winner = 'A';
            fTac.outcome = a.length ? 'RAID_WIPED' : 'PYRRHIC_DEFENSE';
          } else if (coreBreached || !a.length) {
            f.winner = 'B';
            fTac.outcome = 'CORE_BREACHED';
          } else if (timeout) {
            // Defenders held the sect gates until raiders' stamina/time expired!
            f.winner = 'A';
            fTac.outcome = 'REPELLED_TIMEOUT';
          }
        } else {
          if (!b.length && a.length) { f.winner = 'A'; fTac.outcome = 'VICTORY_A'; }
          else if (!a.length && b.length) { f.winner = 'B'; fTac.outcome = 'VICTORY_B'; }
          else if (!a.length && !b.length) { f.winner = null; fTac.outcome = 'MUTUAL_DOWN'; }
          else { f.winner = null; fTac.outcome = 'TIMEOUT_DRAW'; }
        }
        if (valleyRaid && f.winner === 'A') f.ctx.raidSurvivors = a.filter(n => W.byId[n.id]).map(n => n.id);
        C.conclude(W, f);
      }
    }
    W.fights = fl.filter(f => !f.over || W.t - f.t0 < 5);
    C.processQueue(W); C.tournamentTick(W);
  };
  C.conclude = (W, f) => {
    if (!f) return;
    const fTac = C.ensureFightTac(f, W && W.t);
    if (fTac.concluded) return; // Strict idempotency guard: never pay rewards or record twice
    fTac.concluded = true;
    f.chroniclePayload = C.buildFightChroniclePayload(W, f);
    if (C.recordLifeConclude) C.recordLifeConclude(W,f);
    const all = [].concat(f.A, f.B).map(id => C.unit(W, id)).filter(Boolean);
    const ws = f.winner; const winners = ws ? (ws === 'A' ? f.A : f.B).map(i => C.unit(W, i)).filter(u => u && !u.dead) : [];
    const losers = ws ? (ws === 'A' ? f.B : f.A).map(i => C.unit(W, i)).filter(Boolean) : [];
    if (g.NECRO && g.NECRO.syncAfterFight) g.NECRO.syncAfterFight(W, f);
    all.forEach(u => {
      if (u.isSummon || u.isWeaponAvatar || u.isFounderPhantom) {
        u.dead = true; u.gone = true;
        if (W && W.foeById) delete W.foeById[u.id];
        if (W && Array.isArray(W.foes)) W.foes = W.foes.filter(x => x && x.id !== u.id);
      } else if (!u.foe && !u.dead) {
        if (u.meridians && u.meridians.overdriveUsedInFight) {
          u.meridians.overdriveUsedInFight = false;
          u.meridians.overdriveUntil = 0;
          u.inj = Array.isArray(u.inj) ? u.inj : [];
          u.inj.push({
            id: 'MERIDIAN_OVERDRIVE_BACKLASH',
            part: 'ชีพจรปกครองร้าว',
            why: 'ผลสะท้อนหลังเร่งชีพจรพิสดารเกินขีดจำกัด (อัตราฝึกปราณ -30%)',
            sev: 2,
            cultPenaltyPct: 0.30,
            until: ((W && W.t) || 0) + 1440
          });
          u._cultRateBase = null;
          if (u.h && u.h.state) u.h.state.energy = Math.max(10, (u.h.state.energy || 50) - 20);
          STs().dirty(u);
        }
        if (C.hp(u) < C.hpMax(u) * 0.35 && g.CULT && g.CULT.EXPERIENCE_TRAITS && g.CULT.EXPERIENCE_TRAITS.recordExperienceEvent) {
          g.CULT.EXPERIENCE_TRAITS.emit(W, u, 'SURVIVED_HEAVY_DEFEAT');
        }
        C.leave(W, u); u.yield = false; u._cheatDeathSavesCount = 0; u.fled = false;
        if (!u.act || u.act.id === 'fight') u.act = { id: 'idle', stage: 'do', left: 20, total: 20, ctx: {}, why: [] };
      }
    });
    if (W.foes && W.foes.length) {
      W.foes = W.foes.filter(x => !x.isSummon || !x.dead);
    }
    if (f.kind === 'wild' && g.WILD) g.WILD.finish(W, f, ws);
    C.resolveFightCallback(W, f, ws, winners, losers);
  };

  /* ---------- คิวดวลตัวต่อตัว (แค้น/ท้าชิงตำแหน่ง) ---------- */
  C.processQueue = W => {
    const q = W.duelQueue; if (!q || !q.length) return;
    const keep = [];
    for (const d of q) {
      const a = W.byId[d.a], b = W.byId[d.b];
      if (!a || !b || a.dead || b.dead || a.away || b.away) continue;
      const busy = u => u.sealed || (u.act && (u.act.id === 'breakthrough' || u.act.id === 'fight')) || u.jail > W.t;
      if (busy(a) || busy(b)) { d.wait = (d.wait || 0) + 1; if (d.wait < 600) keep.push(d); continue; }
      const tg = W.map.byId.training_ground; const arena = { x: tg.x + tg.w / 2, y: tg.y + tg.h / 2 };
      if (d.kind === 'leadership') W.log('challenge', a.h.name.given + ' กับ ' + b.h.name.given + ' เข้าสู่ลานดวลตัดสินตำแหน่งเจ้าสำนัก', [a.id, b.id]);
      const serious = d.serious; C.startFight(W, [a.id], [b.id], d.kind, { serious, gather: true, arena, cb: C.duelEnd, ctx: d });
    }
    W.duelQueue = keep;
  };
  C.duelEnd = (W, f, ws, winners, losers) => {
    const a = W.byId[f.A[0]], b = W.byId[f.B[0]]; if (!a || !b) return;
    const w = ws === 'A' ? a : ws === 'B' ? b : null, l = ws === 'A' ? b : ws === 'B' ? a : null;
    if (!w) { W.log('duel', a.h.name.given + ' กับ ' + b.h.name.given + ' ดวลกันไม่มีผู้ชนะ', [a.id, b.id]); return; }
    if (l && !l.dead) { const sev = C.hp(l) < C.hpMax(l) * 0.2 ? 2 : 1; AI.injure(W, l, sev, 'พ่ายแพ้ในการดวล'); }
    const rl = l && !l.dead ? SECT.rel(l, w.id) : null; if (rl) { rl.v += 8; rl.a -= 4; }
    HC.experience(w, 'duel_win', 0.7); if (l && !l.dead) HC.experience(l, 'duel_lose', 0.7);
    [a, b].forEach(u => {
      if (u && !u.dead && u.cult && u.cult.path === 'HEART_SOUL') {
        u.h.state.heartDemon = Math.max(0, (u.h.state.heartDemon || 0) - 3.5);
        u.h.state.stress = Math.max(0, (u.h.state.stress || 0) - 4);
        HC.gainWisdom(u, 0.12);
        CULT.gain(u, 1.5);
      }
    });
    const cPayload = f.chroniclePayload || C.buildFightChroniclePayload(W, f);
    if (f.kind === "leadership") {
      const S = W.sect, ch = a, m = b;
      if (w === ch) {
        if (ch.post) { S.posts[ch.post] = null; ch.post = null; } if (S.deputyId === ch.id) S.deputyId = null;
        ch.rank = 6; S.masterId = ch.id; ch.sat = 88; if (!m.dead) { m.rank = 4; m.sat = Math.max(0, (m.sat || 60) - 30); }
        S.policyShift = W.day; W.fame(3);
        W.log("succession", ch.h.name.given + " ชนะการท้าชิง ขึ้นเป็นเจ้าสำนักคนใหม่แทน " + m.h.name.given, [ch.id, m.id], { combatSummary: cPayload, eventKey: "leadership_duel:" + f.id });
        if (m.dead) W.log("succession", "เจ้าสำนักเดิมเสียชีวิตจากการดวล", [m.id]);
        if (g.EXPED && g.EXPED.recordChronicle) {
          g.EXPED.recordChronicle(W, {
            category: "SUCCESSION",
            reportFormat: "ANCESTRAL_INSCRIPTION",
            icon: "👑",
            titleTh: "ศึกชิงบัลลังก์เจ้าสำนัก: " + HC.fullName(ch) + " โค่น " + HC.fullName(m),
            storyTh: HC.fullName(ch) + " เปิดศึกท้าชิงตำแหน่งเจ้าสำนักและเอาชนะ " + HC.fullName(m) + " กลางลานประลอง (" + (cPayload.summaryLineTh || "") + ")",
            combatBreakdownTh: cPayload.summaryLineTh || "",
            combatSummary: cPayload,
            consequenceTh: "ขึ้นดำรงตำแหน่งเจ้าสำนักคนใหม่ · ชื่อเสียงสำนัก +3",
            involvedSects: [S.name || "สำนักเมฆาหยก"],
            involvedFigures: [HC.fullName(ch), HC.fullName(m)],
            npcIds: [ch.id, m.id],
            quiet: true
          });
        }
      } else {
        W.log("challenge", m.h.name.given + " ชนะการท้าชิง รักษาตำแหน่งเจ้าสำนักไว้ได้", [m.id, ch.id], { combatSummary: cPayload, eventKey: "leadership_duel:" + f.id });
        if (!ch.dead) { const days = Math.round(2 + S.policy.strictness / 12); ch.jail = W.t + days * 1440; ch.sat = Math.max(0, (ch.sat || 50) - 12); W.log("punish", ch.h.name.given + " ถูกคุมขัง " + days + " วันฐานท้าชิงตำแหน่ง", [ch.id]); if (S.policy.strictness > 70 && S.policy.generosity < 40 && W.rng.chance(0.4)) { SECT.setRank(W, ch, Math.max(0, ch.rank - 1), "ท้าชิงล้มเหลว"); } }
        m.merit += 20;
      }
    } else if (f.kind === "grudge") {
      W.log("duel", w.h.name.given + " ชนะการดวลกับ " + (l ? l.h.name.given : "?") + (l && l.dead ? " (อีกฝ่ายเสียชีวิต)" : ""), [w.id, l && l.id], { combatSummary: cPayload, eventKey: "grudge_duel:" + f.id });
      const initiatorId = f.A && f.A[0];
      if (l && l.dead) { W.sect.suspicion = (W.sect.suspicion || 0) + 3; if (W.sect.policy.strictness > 55 && (!initiatorId || w.id === initiatorId)) { w.jail = W.t + 3 * 1440; } }
      else if (l) { const r = SECT.rel(w, l.id); r.v = Math.max(0, r.v - 15); r.r += 6; }
    }
  };

  /* ---------- ประลองยุทธ์สำนัก ---------- */
  C.tournamentTick = W => {
    const T = W.sect.tournament; if (!T) return;
    const m = W.byId[W.sect.masterId];
    if (T.state === 'announce' && W.t >= T.start) {
      const pool = W.npcs.filter(n => !n.dead && !n.away && !n.exiled && n.rank >= 1 && n.rank < 6 && !n.sealed && !(n.ext && n.ext.longevity && n.ext.longevity.stasis) && !(n.jail > W.t) && !(g.SECT && g.SECT.isNpcDetained && g.SECT.isNpcDetained(W, n)) && !(n.inj && n.inj.some(i => i.sev >= 2)) && n.h.state.hp > CULT.hpMax(n) * 0.6);
      const ent = pool.filter(n => { const want = (E(n, 'interests.combat') + E(n, 'values.martialPeak') + E(n, 'personality.ambition') + E(n, 'personality.courage') + (E(n, 'values.wealthResource') * T.prize / 200)) / 5 - 38 + (n.rank >= 4 ? -10 : 0) + (n.post === 'martial' ? 10 : 0); return W.rng.next() < clamp(0.1 + want / 40, 0.03, 0.9); });
      if (ent.length < 2) { W.log('tournament', 'ประลองยุทธ์ยกเลิกเพราะมีผู้สมัครน้อยเกินไป', []); W.sect.tournament = null; return; }
      ent.sort((a, b) => ((b.rank || 1) * 10 + (b.cult ? b.cult.stage : 1) + (W.rng.next() - 0.5) * 1.5) - ((a.rank || 1) * 10 + (a.cult ? a.cult.stage : 1)));
      T.entrants = ent.map(n => n.id); T.alive = T.entrants.slice(); T.state = 'run'; T.round = 1; T.queue = []; T.cur = null; T.history = [];
      W.log('tournament', 'ประลองยุทธ์สำนักเริ่มขึ้น! มีผู้เข้าร่วม ' + ent.length + ' คน', []);
      W.sect.festival = { until: W.t + 8 * 60 + ent.length * 25, kind: 'tournament', at: 'plaza' };
      T.watchUntil = W.sect.festival.until;
    }
    if (T.state !== 'run') return;
    if (T.cur) { if (T.cur.over) T.cur = null; else return; }
    if (!T.queue.length) {
      T.alive = T.alive.filter(id => W.byId[id] && !W.byId[id].dead);
      if (T.alive.length <= 1) { C.tournamentEnd(W, T); return; }
      const a = T.alive.slice(); const q = []; while (a.length >= 2) q.push([a.shift(), a.shift()]); T.bye = a.length ? a[0] : null; T.queue = q; T.nextAlive = T.bye ? [T.bye] : []; T.round++;
    }
    if (T.cur == null && T.queue.length) {
      const finalizeRoundIfQueueEmpty = () => {
        if (!T.queue || !T.queue.length) {
          T.alive = Array.from(new Set((T.nextAlive || []).filter(id => W.byId[id] && !W.byId[id].dead)));
          T.queue = [];
          if (T.alive.length <= 1) C.tournamentEnd(W, T);
        }
      };
      const [x, y] = T.queue.shift(); const a = W.byId[x], b = W.byId[y];
      if (!a || !b || a.dead || b.dead) {
        T.nextAlive = T.nextAlive || [];
        if (a && !a.dead && !T.nextAlive.includes(x)) T.nextAlive.push(x);
        else if (b && !b.dead && !T.nextAlive.includes(y)) T.nextAlive.push(y);
        finalizeRoundIfQueueEmpty();
        return;
      }
      const busy = u => u.sealed || C.isUnitInActiveFight(W, u) || (u.act && (u.act.id === 'breakthrough' || u.act.id === 'fight')) || u.jail > W.t;
      if (busy(a) || busy(b)) {
        T.waitTicks = (T.waitTicks || 0) + 1;
        if (T.waitTicks <= 120) {
          T.queue.unshift([x, y]);
          return;
        }
        T.waitTicks = 0;
        T.nextAlive = T.nextAlive || [];
        if (!busy(a) && !a.dead && !T.nextAlive.includes(x)) T.nextAlive.push(x);
        else if (!busy(b) && !b.dead && !T.nextAlive.includes(y)) T.nextAlive.push(y);
        finalizeRoundIfQueueEmpty();
        return;
      }
      T.waitTicks = 0;
      const tg = W.map.byId.training_ground; const arena = { x: tg.x + tg.w / 2, y: tg.y + tg.h / 2 };
      T.cur = C.startFight(W, [x], [y], 'tourney', { serious: false, gather: true, arena, cb: (W2, f, ws) => { const win = ws === 'A' ? x : ws === 'B' ? y : (CULT.power(a) >= CULT.power(b) ? x : y); T.nextAlive = T.nextAlive || []; if (!T.nextAlive.includes(win)) T.nextAlive.push(win); const lose = win === x ? b : a; if (W2.byId[win] && !W2.byId[win].dead) { W2.byId[win].merit += 4; } if (lose && !lose.dead) AI.injure(W2, lose, 1, 'บาดเจ็บในการประลอง'); T.history = T.history || []; T.history.push(win); finalizeRoundIfQueueEmpty(); }, ctx: { t: 1 } });
    }
  };
  C.tournamentEnd = (W, T) => {
    const win = W.byId[T.alive[0]]; W.sect.tournament = null; if (!win) return;
    const avail = Math.max(0, (W.sect && W.sect.stones) || 0);
    const actualPrize = Math.min(T.prize || 0, avail);
    if (actualPrize > 0) {
      ECO.pay(W, actualPrize, 'รางวัลประลองยุทธ์');
    }
    if (win.inv) win.inv.stones = (win.inv.stones || 0) + actualPrize;
    win.merit += 35; HC.experience(win, 'duel_win', 1); W.fame(3);
    if (CULT && CULT.grantAcquiredTrait) CULT.grantAcquiredTrait(win, 'TR_AC_TOURNAMENT_CHAMPION');
    AI.mem(W, win, 'ชนะเลิศประลองยุทธ์สำนัก', 1);
    W.log('tournament', win.h.name.given + ' ชนะเลิศประลองยุทธ์สำนัก ได้รางวัล ' + actualPrize + ' ศิลา', [win.id]);
    const m = W.byId[W.sect.masterId];
    if (SECT && SECT.assembly) {
      SECT.assembly(W, m, { fromTournament: T, primaryWinnerId: win.id });
    }
    if (m && win.rank <= 3 && HC.eff(m, 'interests.teaching') > 45 && W.rng.chance(0.3) && !win.mentor) { if (SECT && SECT.MENTORSHIP && SECT.MENTORSHIP.linkMasterDisciple) SECT.MENTORSHIP.linkMasterDisciple(W, m, win); else { win.mentor = m.id; win.mentorId = m.id; (m.h.life.family.disciples = m.h.life.family.disciples || []).push(win.id); win.h.life.family.master = m.id; } W.log('disciple', m.h.name.given + ' รับ ' + win.h.name.given + ' เป็นศิษย์เอก', [m.id, win.id]); }
  };

  
  /* ---------- Party Formation Synergies & Ensemble Auras (v2.0.9) ---------- */
  // Read-only strength: one specialist leads each aura; headcount cannot stack it.
  C.pathFormationMastery = unit => {
    const path = unit && unit.cult && unit.cult.path;
    if (!unit || unit.dead || unit.fled || unit.yield || (unit.h && unit.h.state && unit.h.state.hp <= 0) || !['ARRAY_TALISMAN', 'STRATEGY_GOVERNANCE', 'ASTRO_DIVINATION', 'DRAGON_VEIN_GEOMANCY', 'LORE_ARCHIVIST', 'MERCANTILE_DAO', 'ANCESTRAL_RITUAL'].includes(path)) return 0;
    const sk = (unit.h && unit.h.skills) || {};
    const sub = CULT.subInfo(path, unit.cult.sub);
    const primary = sub.primarySkill || (path === 'ARRAY_TALISMAN' ? 'ARRAY' : 'administration');
    const secondary = (sub.secondarySkills || [])[0] || (path === 'ARRAY_TALISMAN' ? 'TALISMAN' : 'SCRIPTURE');
    const read = key => Number.isFinite(sk[key]) ? clamp(sk[key], 0, 100) : 0;
    return clamp(0.25 + (read(primary) * 0.7 + read(secondary) * 0.3) * 0.0075, 0.25, 1);
  };

  C.evaluateFormationSynergy = party => {
    if (!Array.isArray(party) || !party.length) {
      return { synergies: [], powerMultiplier: 1.0, damageMitigation: 0, reflectPct: 0, auraNamesTh: [] };
    }
    const alive = party.filter(u => u && !u.dead);
    const synergies = [];
    const auras = [];
    let powerMult = 1.0;
    let mitigation = 0;

    const paths = new Set();
    let hasBodyVanguard = false;
    let hasBeastSovereign = false;
    let hasSageSupport = false;
    let hasMechPuppet = false;
    let hasKarmaSamsara = false;
    let hasXian = false;
    let hasHeartSoul = false;
    let totalBeasts = 0;

    alive.forEach(u => {
      const c = u.cult;
      if (c) {
        paths.add(c.path);
        if (c.path === "BODY") hasBodyVanguard = true;
        if (c.path === "BEAST_SOVEREIGN") {
          hasBeastSovereign = true;
          hasBodyVanguard = true;
        }
        if (c.path === "SAGE_SUPPORT") hasSageSupport = true;
        if (c.path === "MECH_PUPPET" || c.path === "CRAFT_CREATION") hasMechPuppet = true;
        if (c.path === "KARMA_SAMSARA") hasKarmaSamsara = true;
        if (c.path === "XIAN") hasXian = true;
        if (c.path === "HEART_SOUL") hasHeartSoul = true;
      }
      if (Array.isArray(u.pets)) {
        totalBeasts += u.pets.filter(p => p && p.active).length;
      }
    });

    const specialistAura = (path, id, nameTh, powerCap, wardCap) => {
      let mastery = 0;
      alive.forEach(u => {
        if (!u.cult || u.cult.path !== path) return;
        const sub = CULT.subInfo(path, u.cult.sub);
        const roleScale = path === 'STRATEGY_GOVERNANCE' && sub.governanceRole !== 'command' ? 0.70 : 1;
        mastery = Math.max(mastery, C.pathFormationMastery(u) * roleScale);
      });
      if (!mastery) return;
      const power = powerCap * mastery, ward = wardCap * mastery;
      powerMult *= 1 + power;
      mitigation += ward;
      synergies.push({ id, nameTh, effect: 'เสริมอานุภาพ ' + (power * 100).toFixed(1) + '% ลดความเสียหาย ' + (ward * 100).toFixed(1) + '%', mastery: +mastery.toFixed(3) });
      auras.push(nameTh);
    };
    specialistAura('ARRAY_TALISMAN', 'TALISMAN_ARRAY_WARD', 'ค่ายกลยันต์คุ้มทัพ', 0.10, 0.08);
    specialistAura('STRATEGY_GOVERNANCE', 'STRATEGIC_COMMAND', 'กลยุทธ์บัญชาการประสานทัพ', 0.08, 0.04);

    if (hasBodyVanguard) {
      mitigation += 0.15;
      synergies.push({ id: "IRON_VANGUARD", nameTh: "ปราการเหล็กแนวหน้า", effect: "ลดความเสียหายที่ทั้งกลุ่มได้รับ 15%" });
      auras.push("ปราการเหล็กแนวหน้า");
    }

    if (hasSageSupport) {
      powerMult *= 1.10;
      mitigation += 0.08;
      synergies.push({ id: "HARMONIC_ENSEMBLE", nameTh: "คีตเวทย์หนุนนำสวรรค์", effect: "ฟื้นฟูและเสริมพลังกลุ่ม +10% พลังโจมตี +8% ป้องกัน" });
      auras.push("คีตเวทย์หนุนนำ");
    }

    if (hasMechPuppet) {
      powerMult *= 1.12;
      synergies.push({ id: "CONSTRUCT_BASTION", nameTh: "ค่ายกลจักรกลตรึงสมรภูมิ", effect: "หุ่นเชิดช่วยยิงสนับสนุน +12% ดาเมจยุทธวิธี" });
      auras.push("ค่ายกลจักรกล");
    }

    if (hasKarmaSamsara) {
      synergies.push({ id: "KARMIC_AEGIS", nameTh: "กงล้อสะท้อนกรรมวัฏ", effect: "สะท้อนความเสียหาย 15% กลับสู่ศัตรูตามบัญชีกรรม" });
      auras.push("กงล้อสะท้อนกรรม");
    }

    if (hasXian && hasHeartSoul) {
      powerMult *= 1.10;
      synergies.push({ id: "DAO_MIND_RESONANCE", nameTh: "ปราณเต๋าหลอมดวงจิต", effect: "ผสานกระบี่เซียนและตบะจิต +10% อานุภาพวิชา" });
      auras.push("ปราณเต๋าหลอมจิต");
    }

    if (totalBeasts >= 2 || hasBeastSovereign) {
      powerMult *= 1.08;
      synergies.push({ id: "BEAST_PACK_RUSH", nameTh: "สัญชาตญาณฝูงอสูรศักดิ์สิทธิ์", effect: "ฝูงอสูรวิญญาณโหมกระหน่ำ +8% ความเร็วและคริติคอล" });
      auras.push("สัญชาตญาณฝูงอสูร");
    }

    if (typeof C.evaluateCrossPathSynergies === "function") {
      const cpSyn = C.evaluateCrossPathSynergies(alive);
      if (cpSyn && Array.isArray(cpSyn.matchedSynergies) && cpSyn.matchedSynergies.length) {
        for (const ms of cpSyn.matchedSynergies) {
          if (!synergies.some(s => s.id === ms.id)) {
            powerMult *= (1 + (ms.powerBonus || 0.10));
            mitigation += (ms.mitigationBonus || 0.04);
            synergies.push({ id: ms.id, nameTh: ms.nameTh, effect: ms.descTh });
            auras.push(ms.nameTh);
          }
        }
      }
    }

    return {
      synergies,
      powerMultiplier: +Math.min(1.85, powerMult).toFixed(3),
      damageMitigation: +Math.min(0.40, mitigation).toFixed(3),
      reflectPct: hasKarmaSamsara ? 0.15 : 0,
      auraNamesTh: auras
    };
  };

  /* =========================================================================
   * Patch v2.0.34 + v2.0.35: Unified Composable Effect Engine, Central Condition
   * Evaluator, Active Stances, Battlefield Domains, Multi-Tier Elemental Fusion
   * (2E / 3E / 4E), Acupoint Strikes & 100% Item Effect Runtime Engine
   * ========================================================================= */
  const COMPOSABLE_ENGINE = {
    MAX_TRIGGER_DEPTH: 3,
    MARK_KEYS: ['daoMark', 'starSeal', 'venomSeed', 'bloodBrand', 'sporeSeed'],
    DEBUFF_KEYS: [
      'burn', 'bleed', 'poison', 'slow', 'stun', 'silence', 'weaken', 'blind',
      'armorbreak', 'mdefbreak', 'exposed', 'chill', 'fear', 'paralyze', 'root',
      'curse', 'daoMark', 'starSeal', 'venomSeed', 'bloodBrand', 'taunted',
      'poiseBroken', 'ashenToxin', 'radiationBurn', 'crimsonGuSwarm',
      'sovereignPlague', 'stygianFreeze', 'weaponMelt', 'acupointSealed', 'disarmed',
      'meridianSeal', 'tempoBreak', 'guLeech', 'gravityCrush', 'contractDefault', 'voidRiftTear', 'entropyDecay'
    ],
    REACTIONS: {
      'burn+WIND': { id: 'INFERNO_VORTEX', code: '2E-02', nameTh: 'พายุเพลิงกัลป์ผลาญศึก', mult: 0.42, applyStatus: 'exposed', dur: 12, aoeSplash: true },
      'burn+LIGHTNING': { id: 'OVERLOAD_BLAST', code: '2E-03', nameTh: 'อัสนีเพลิงปะทุ', mult: 0.45, applyStatus: 'stun', dur: 4, aoeSplash: true },
      'chill+LIGHTNING': { id: 'SUPERCONDUCT_SHATTER', code: '2E-05', nameTh: 'อสนีผ่าเหมันต์ทลายเกราะ', mult: 0.44, applyStatus: 'armorbreak', dur: 14, penBonus: 25 },
      'slow+LIGHTNING': { id: 'SUPERCONDUCT_SHATTER', code: '2E-05', nameTh: 'อสนีผ่าเหมันต์ทลายเกราะ', mult: 0.38, applyStatus: 'armorbreak', dur: 12, penBonus: 20 },
      'chill+EARTH_METAL': { id: 'GLACIAL_SHATTER', code: '2E-07', nameTh: 'ศิลาบดน้ำแข็งแหลกสลาย', mult: 0.46, applyStatus: 'bleed', dur: 12 },
      'poison+FIRE': { id: 'MIASMA_DETONATION', code: '2E-04', nameTh: 'ระเบิดหมอกพิษอัคคี', mult: 0.48, applyStatus: 'burn', dur: 12, aoeSplash: true },
      'venomSeed+FIRE': { id: 'GU_FIRE_ERUPTION', code: '2E-04', nameTh: 'เพลิงจุดระเบิดกู่พิษ', mult: 0.52, applyStatus: 'weaken', dur: 14, aoeSplash: true },
      'bleed+BLOOD_DEMON': { id: 'BLOOD_BOIL_RUPTURE', code: '2E-14', nameTh: 'โลหิตเดือดสูบวิญญาณ', mult: 0.46, applyStatus: 'fear', dur: 10, leechPct: 0.35 },
      'mdefbreak+ASTRAL': { id: 'STARFALL_COLLAPSE', code: '2E-12', nameTh: 'ดาราถล่มทะเลจิต', mult: 0.45, applyStatus: 'silence', dur: 10 },
      'curse+LIGHT_YANG': { id: 'KARMIC_PURIFICATION_SMITE', code: '2E-11', nameTh: 'แสงธรรมชำระคำสาป', mult: 0.48, applyStatus: 'blind', dur: 12, selfBuff: 'clarityLotus' }
    }
  };

  /* ---------- Section 11: Multi-Tier Elemental Fusion Lookup Tables ---------- */
  const pairKey = (e1, e2) => [String(e1 || '').toUpperCase(), String(e2 || '').toUpperCase()].sort().join('+');
  const triKey = (e1, e2, e3) => [String(e1 || '').toUpperCase(), String(e2 || '').toUpperCase(), String(e3 || '').toUpperCase()].sort().join('+');
  const tetraKey = (e1, e2, e3, e4) => [String(e1 || '').toUpperCase(), String(e2 || '').toUpperCase(), String(e3 || '').toUpperCase(), String(e4 || '').toUpperCase()].sort().join('+');

  COMPOSABLE_ENGINE.DUAL_REACTIONS = Object.freeze({
    [pairKey('FIRE', 'WATER_ICE')]: {
      code: '2E-01', id: 'THERMAL_VAPORIZE', nameTh: 'ไอน้ำระเบิดปราณ', elements: ['FIRE', 'WATER_ICE'],
      mult: 1.75, applyStatus: 'blind', dur: 8, stripArmorBuff: true, aoeSplash: true,
      descTh: 'ขยายความเสียหายระเบิดไอน้ำ 1.75 เท่า สลายบัฟเกราะ และทำให้ตาพร่ามัว 2 รอบ'
    },
    [pairKey('FIRE', 'WIND')]: {
      code: '2E-02', id: 'INFERNO_CYCLONE', nameTh: 'พายุเพลิงกัลป์', elements: ['FIRE', 'WIND'],
      mult: 1.48, applyStatus: 'burn', dur: 12, spreadBurn: true, pullTowardCenter: true, aoeSplash: true,
      descTh: 'พายุเพลิงดูดรวบศัตรู แพร่กระจายสถานะเผาไหม้ไปยังศัตรูข้างเคียง'
    },
    [pairKey('FIRE', 'LIGHTNING')]: {
      code: '2E-03', id: 'PLASMA_OVERLOAD', nameTh: 'อสนีเพลิงคลั่ง', elements: ['FIRE', 'LIGHTNING'],
      mult: 1.55, applyStatus: 'stun', dur: 4, shieldBreakRatio: 0.40, knockback: true, aoeSplash: true,
      descTh: 'ระเบิดคลื่นพลาสมาทำลายโล่ 40% ซัดกระเด็นและทำให้มึนงง'
    },
    [pairKey('FIRE', 'WOOD_LIFE')]: {
      code: '2E-04', id: 'ASHEN_BLIGHT', nameTh: 'ไฟป่าผลาญชีพจร', elements: ['FIRE', 'WOOD_LIFE'],
      mult: 1.52, applyStatus: 'ashenToxin', secondaryStatus: 'burn', dur: 14, consumeHot: true,
      descTh: 'เผาผลาญบัฟฟื้นฟูทั้งหมดและฝังพิษเถ้าถ่านลดการรักษาลง 50% นาน 3 รอบ'
    },
    [pairKey('WATER_ICE', 'LIGHTNING')]: {
      code: '2E-05', id: 'SUPERCONDUCT_SHATTER', nameTh: 'เหมันต์อสนีทลายเกราะ', elements: ['WATER_ICE', 'LIGHTNING'],
      mult: 1.46, applyStatus: 'armorbreak', secondaryStatus: 'slow', dur: 14, chainTargets: 3, penBonus: 35,
      descTh: 'ชิ่งกระแสไฟฟ้าเหมันต์ 3 เป้าหมาย ลดป้องกันกายภาพ -35% และลดความเร็วร่าย -20%'
    },
    [pairKey('WATER_ICE', 'WIND')]: {
      code: '2E-06', id: 'BLIZZARD_WHITE_OUT', nameTh: 'พายุหิมะมืดบอด', elements: ['WATER_ICE', 'WIND'],
      mult: 1.42, applyStatus: 'chill', secondaryStatus: 'blind', dur: 12, chillStacks: 2, aoeSplash: true,
      descTh: 'พายุหิมะลดหลบหลีกและแม่นยำศัตรู -30% พร้อมสะสมความหนาวเหน็บ 2 ชั้น'
    },
    [pairKey('WATER_ICE', 'EARTH_METAL')]: {
      code: '2E-07', id: 'GLACIAL_SHATTER', nameTh: 'ภูผาบดน้ำแข็ง', elements: ['WATER_ICE', 'EARTH_METAL'],
      mult: 1.60, applyStatus: 'bleed', secondaryStatus: 'armorbreak', dur: 12, forceCrit: true,
      descTh: 'ทุบทำลายน้ำแข็งสร้างความเสียหายคริติคอลกายภาพ +60% และทำให้เลือดไหล'
    },
    [pairKey('LIGHTNING', 'EARTH_METAL')]: {
      code: '2E-08', id: 'MAGNETIC_POLARITY', nameTh: 'สนามแม่เหล็กดูดศาสตรา', elements: ['LIGHTNING', 'EARTH_METAL'],
      mult: 1.45, applyStatus: 'disarmed', secondaryStatus: 'paralyze', dur: 10, pullTowardCenter: true,
      descTh: 'สนามแม่เหล็กดูดรวบศัตรูที่ถือศาสตราโลหะและลดพลังโจมตีอาวุธลง -25%'
    },
    [pairKey('WOOD_LIFE', 'WATER_ICE')]: {
      code: '2E-09', id: 'PARASITIC_BLOOM', nameTh: 'บุปผากาฝากดูดปราณ', elements: ['WOOD_LIFE', 'WATER_ICE'],
      mult: 1.40, applyStatus: 'sporeSeed', dur: 14, leechPct: 0.28, qiLeechPct: 0.12,
      descTh: 'ฝังเมล็ดกาฝากดูดเลือดและปราณคืนสู่ผู้ร่าย และระเบิดซ้ำเมื่อถูกธาตุไฟ'
    },
    [pairKey('WOOD_LIFE', 'EARTH_METAL')]: {
      code: '2E-10', id: 'THORN_BASTION', nameTh: 'ปราการหนามพันธนาการ', elements: ['WOOD_LIFE', 'EARTH_METAL'],
      mult: 1.38, applyStatus: 'root', dur: 10, casterShieldPct: 0.20, selfBuff: 'karmicAegis',
      descTh: 'รากไม้ศิลาพันธนาการศัตรู 2 รอบ พร้อมสร้างเกราะหนาม 20% Max HP ให้ผู้ร่าย'
    },
    [pairKey('LIGHT_YANG', 'DARK_YIN')]: {
      code: '2E-11', id: 'TAIJI_ANNIHILATION', nameTh: 'ไท่จี๋สะท้านภพ', elements: ['LIGHT_YANG', 'DARK_YIN'],
      mult: 1.62, applyStatus: 'exposed', dur: 12, trueDmgRatio: 0.50, cleanseSelf: true, stripTargetBuff: true,
      descTh: 'แปรเปลี่ยนความเสียหาย 50% เป็นความเสียหายแท้จริง ชำระดีบัฟตนเองและสลายบัฟศัตรู'
    },
    [pairKey('ASTRAL', 'FIRE')]: {
      code: '2E-12', id: 'SOLAR_FLARE_NOVA', nameTh: 'สุริยคราสเผาผลาญ', elements: ['ASTRAL', 'FIRE'],
      mult: 1.58, applyStatus: 'radiationBurn', secondaryStatus: 'mdefbreak', dur: 14, ignoreMdefRatio: 0.40,
      descTh: 'เพลิงสุริยะดาราละเลยป้องกันวิชา 40% และเผาผลาญเพดานพลังชีวิตศัตรู -10%'
    },
    [pairKey('ASTRAL', 'WATER_ICE')]: {
      code: '2E-13', id: 'CRYO_STAR_MIRROR', nameTh: 'กระจกเงาดาราเหมันต์', elements: ['ASTRAL', 'WATER_ICE'],
      mult: 1.44, applyStatus: 'chill', dur: 10, selfBuff: 'cryoMirror', casterShieldPct: 0.16,
      descTh: 'สร้างกระจกน้ำแข็งดาราสะท้อนความเสียหายวิชาถัดไปของศัตรูคืน 25%'
    },
    [pairKey('BLOOD_DEMON', 'FIRE')]: {
      code: '2E-14', id: 'BLOOD_BOIL_DETONATION', nameTh: 'โลหิตเดือดระเบิดชีพจร', elements: ['BLOOD_DEMON', 'FIRE'],
      mult: 1.68, applyStatus: 'fear', secondaryStatus: 'bleed', dur: 10, detonateBleedMult: 2.0, leechPct: 0.30,
      descTh: 'จุดระเบิดสถานะเลือดไหลทั้งหมดเป็นความเสียหายฉับพลัน 200% และทำให้หวาดกลัว'
    },
    [pairKey('BLOOD_DEMON', 'WOOD_LIFE')]: {
      code: '2E-15', id: 'CRIMSON_GU_SWARM', nameTh: 'ฝูงกู่โลหิตกลืนกิน', elements: ['BLOOD_DEMON', 'WOOD_LIFE'],
      mult: 1.50, applyStatus: 'crimsonGuSwarm', dur: 14, leechPct: 0.35,
      descTh: 'ปล่อยฝูงแมลงกู่โลหิตสูบพลังชีวิตศัตรู 5%/รอบ ส่งกลับมารักษาผู้ร่าย'
    },
    [pairKey('BLOOD_DEMON', 'WATER_ICE')]: {
      code: '2E-16', id: 'BLOODFROST_SHARD', nameTh: 'ผลึกโลหิตเยือกแข็ง', elements: ['BLOOD_DEMON', 'WATER_ICE'],
      mult: 1.64, applyStatus: 'paralyze', secondaryStatus: 'exposed', dur: 10, selfHpSacrificePct: 0.05,
      descTh: 'สละเลือดตนเอง 5% หลอมหอกน้ำแข็งโลหิตตรึงร่างศัตรูและเพิ่มความแรงคริที่ได้รับ +25%'
    }
  });

  COMPOSABLE_ENGINE.TRI_REACTIONS = Object.freeze({
    [triKey('FIRE', 'WATER_ICE', 'WIND')]: {
      code: '3E-01', id: 'PRIMORDIAL_STORM', nameTh: 'มหาพายุไอน้ำบรรพกาล', elements: ['FIRE', 'WATER_ICE', 'WIND'],
      mult: 2.20, applyStatus: 'blind', secondaryStatus: 'exposed', dur: 14, stripTargetBuff: true, qiRestorePct: 0.15, aoeSplash: true,
      descTh: 'มหาพายุไอน้ำล้างบัฟเกราะศัตรูทั้งหมดและฟื้นฟูปราณให้ฝ่ายเดียวกัน 15% Max Qi'
    },
    [triKey('FIRE', 'LIGHTNING', 'WIND')]: {
      code: '3E-02', id: 'HEAVENLY_TRIBULATION_TEMPEST', nameTh: 'พายุทัณฑ์สวรรค์เก้าอสนี', elements: ['FIRE', 'LIGHTNING', 'WIND'],
      mult: 2.50, applyStatus: 'paralyze', secondaryStatus: 'stun', dur: 8, strikes: 3, aoeSplash: true,
      descTh: 'ฟาดสายฟ้าทัณฑ์สวรรค์ 3 สายต่อเนื่อง สร้างความเสียหายรุนแรงและสะกดอัมพาต'
    },
    [triKey('WATER_ICE', 'LIGHTNING', 'EARTH_METAL')]: {
      code: '3E-03', id: 'ABSOLUTE_ZERO_RAILGUN', nameTh: 'ศรแม่เหล็กศูนย์องศาสมบูรณ์', elements: ['WATER_ICE', 'LIGHTNING', 'EARTH_METAL'],
      mult: 2.40, applyStatus: 'stun', secondaryStatus: 'armorbreak', dur: 10, shieldBreakRatio: 1.0, penBonus: 60,
      descTh: 'ยิงลำแสงแม่เหล็กเหมันต์ทะลวงแนวเส้นตรง ละเลยป้องกัน 60% และทำลายโล่ทั้งหมด'
    },
    [triKey('FIRE', 'WOOD_LIFE', 'EARTH_METAL')]: {
      code: '3E-04', id: 'VOLCANIC_CALDERA_ERUPTION', nameTh: 'ภูเขาไฟปะทุหลอมพิภพ', elements: ['FIRE', 'WOOD_LIFE', 'EARTH_METAL'],
      mult: 2.30, applyStatus: 'burn', secondaryStatus: 'slow', dur: 16, aoeSplash: true,
      descTh: 'ระเบิดปากปล่องภูเขาไฟสร้างพื้นที่ลาวาเผาผลาญต่อเนื่องและลดความเร็วเคลื่อนที่ -40%'
    },
    [triKey('WOOD_LIFE', 'WATER_ICE', 'LIGHT_YANG')]: {
      code: '3E-05', id: 'IMMORTAL_NECTAR_SANCTUARY', nameTh: 'แดนทิพย์น้ำอมฤตบัวสวรรค์', elements: ['WOOD_LIFE', 'WATER_ICE', 'LIGHT_YANG'],
      mult: 1.85, applyStatus: 'blind', dur: 10, teamHealPct: 0.25, cleanseTeam: true, selfBuff: 'clarityLotus', secondaryBuff: 'vitalRegen',
      descTh: 'กลั่นน้ำอมฤตฟื้นฟูเลือดทั้งทีม 25% ชำระล้างพิษและดีบัฟทั้งหมด พร้อมมอบบัฟบัวทิพย์'
    },
    [triKey('BLOOD_DEMON', 'DARK_YIN', 'FIRE')]: {
      code: '3E-06', id: 'HELLFIRE_ASURA_APOTHEOSIS', nameTh: 'อวตารอสูรเพลิงอเวจี', elements: ['BLOOD_DEMON', 'DARK_YIN', 'FIRE'],
      mult: 2.45, applyStatus: 'fear', secondaryStatus: 'burn', dur: 12, selfBuff: 'asuraBloodFrenzy', leechPct: 0.35,
      descTh: 'ปลุกร่างอวตารอสูรเพลิงอเวจี เพิ่มพลังโจมตี +24% และดูดเลือด 35%'
    },
    [triKey('ASTRAL', 'LIGHT_YANG', 'DARK_YIN')]: {
      code: '3E-07', id: 'COSMIC_ECLIPSE_SINGULARITY', nameTh: 'หลุมดำสุริยุปราคาดาราจักร', elements: ['ASTRAL', 'LIGHT_YANG', 'DARK_YIN'],
      mult: 2.50, applyStatus: 'silence', secondaryStatus: 'exposed', dur: 12, trueDmgRatio: 0.50, pullTowardCenter: true, aoeSplash: true,
      descTh: 'สร้างหลุมดำสุริยุปราคาดูดรวบศัตรูทั้งหมด สร้างความเสียหายแท้จริงและผนึกวิชา 2 รอบ'
    },
    [triKey('LIGHTNING', 'WIND', 'ASTRAL')]: {
      code: '3E-08', id: 'VOID_THUNDER_STEP_MIRAGE', nameTh: 'ย่างก้าวอสนีทะลวงสุญตา', elements: ['LIGHTNING', 'WIND', 'ASTRAL'],
      mult: 2.35, applyStatus: 'exposed', dur: 10, selfBuff: 'astralMirage', secondaryBuff: 'thunderStep',
      descTh: 'ทะลวงมิติฟัน 5 กระบวนท่าพริบตา พร้อมเข้าสู่สภาวะเงาดาราซ้อนมิติหลบสวนอัตโนมัติ'
    },
    [triKey('WOOD_LIFE', 'BLOOD_DEMON', 'DARK_YIN')]: {
      code: '3E-09', id: 'MYRIAD_VENOM_SOVEREIGN_PLAGUE', nameTh: 'โรคระบาดราชันย์หมื่นพิษ', elements: ['WOOD_LIFE', 'BLOOD_DEMON', 'DARK_YIN'],
      mult: 2.25, applyStatus: 'sovereignPlague', secondaryStatus: 'poison', dur: 16, aoeSplash: true,
      descTh: 'แพร่เชื้อโรคระบาดราชันย์หมื่นพิษสร้างความเสียหาย 8% Max HP ต่อรอบและติดต่อเมื่อตาย'
    },
    [triKey('EARTH_METAL', 'FIRE', 'LIGHTNING')]: {
      code: '3E-10', id: 'DIVINE_FORGE_MOLTEN_HAMMER', nameTh: 'ค้อนเทพหลอมสวรรค์ทลายศาสตรา', elements: ['EARTH_METAL', 'FIRE', 'LIGHTNING'],
      mult: 2.40, applyStatus: 'weaponMelt', secondaryStatus: 'armorbreak', dur: 16, selfBuff: 'artisanFocus',
      descTh: 'ค้อนเพลิงอัสนีทุบหลอมศาสตราและเกราะของศัตรู ลดประสิทธิภาพอุปกรณ์ลง -30%'
    },
    [triKey('WATER_ICE', 'DARK_YIN', 'ASTRAL')]: {
      code: '3E-11', id: 'STYGIAN_ABYSS_FREEZE', nameTh: 'ยมโลกเยือกแข็งสะกดวิญญาณ', elements: ['WATER_ICE', 'DARK_YIN', 'ASTRAL'],
      mult: 2.30, applyStatus: 'stygianFreeze', secondaryStatus: 'chill', dur: 12,
      descTh: 'แช่แข็งวิญญาณด้วยไอเย็นยมโลก ปิดกั้นการฟื้นฟูเลือดและปราณของศัตรูอย่างสมบูรณ์ 2 รอบ'
    },
    [triKey('BLOOD_DEMON', 'LIGHT_YANG', 'FIRE')]: {
      code: '3E-12', id: 'KARMIC_SIN_INCINERATION', nameTh: 'เพลิงกรรมชำระบาปโลหิต', elements: ['BLOOD_DEMON', 'LIGHT_YANG', 'FIRE'],
      mult: 2.45, applyStatus: 'burn', secondaryStatus: 'exposed', dur: 12, trueDmgRatio: 0.45, karmaScale: true,
      descTh: 'จุดเพลิงกรรมเผาผลาญบาปในตัวศัตรู สร้างโบนัสความเสียหายแท้จริงตามบัญชีกรรมและจำนวนสังหาร'
    }
  });

  COMPOSABLE_ENGINE.TETRA_REACTIONS = Object.freeze({
    [tetraKey('FIRE', 'WATER_ICE', 'WIND', 'EARTH_METAL')]: {
      code: '4E-01', id: 'FOUR_HEAVENLY_SYMBOLS_DOMAIN', nameTh: 'ค่ายกลจตุรเทพพิทักษ์สวรรค์', elements: ['FIRE', 'WATER_ICE', 'WIND', 'EARTH_METAL'],
      mult: 3.10, deployDomain: 'DOMAIN_FOUR_HEAVENLY_SYMBOLS', teamBuff: 'tacticalCommand', casterShieldPct: 0.30, aoeSplash: true,
      descTh: 'อัญเชิญจตุรเทพมังกรคราม พยัคฆ์ขาว หงส์ชาด และเต่าดำ กางอาณาเขตสวรรค์ 5 รอบ'
    },
    [tetraKey('FIRE', 'WATER_ICE', 'WOOD_LIFE', 'EARTH_METAL')]: {
      code: '4E-02', id: 'CHAOS_WUXING_GENESIS', nameTh: 'ปฐมกำเนิดเบญจธาตุโกลาหล', elements: ['FIRE', 'WATER_ICE', 'WOOD_LIFE', 'EARTH_METAL'],
      mult: 3.50, applyStatus: 'exposed', dur: 16, trueDmgRatio: 0.60, resetCooldowns: true, restoreHpPct: 0.50, restoreQiPct: 0.50, aoeSplash: true,
      descTh: 'หลอมรวมวัฏจักรเบญจธาตุเป็นปราณโกลาหลบรรพกาล 350% รีเซ็ตคูลดาวน์และฟื้นฟูเลือด/ปราณ 50%'
    },
    [tetraKey('LIGHT_YANG', 'DARK_YIN', 'ASTRAL', 'BLOOD_DEMON')]: {
      code: '4E-03', id: 'SAMSARA_TWILIGHT_VERDICT', nameTh: 'พิพากษาวัฏสงสารสนธยา', elements: ['LIGHT_YANG', 'DARK_YIN', 'ASTRAL', 'BLOOD_DEMON'],
      mult: 3.60, applyStatus: 'curse', secondaryStatus: 'weaken', dur: 18, executeBelowPct: 0.25, selfBuff: 'karmicAegis', deployDomain: 'DOMAIN_SAMSARA_KARMA_WHEEL',
      descTh: 'เปิดประตูวัฏสงสารพิพากษาสังหารศัตรูที่เลือดต่ำกว่า 25% ทันที หรือช่วงชิงสเตตัส 20%'
    },
    [tetraKey('FIRE', 'LIGHTNING', 'LIGHT_YANG', 'ASTRAL')]: {
      code: '4E-04', id: 'NINE_SUNS_APOCALYPSE', nameTh: 'เก้าสุริยันล้างพิภพ', elements: ['FIRE', 'LIGHTNING', 'LIGHT_YANG', 'ASTRAL'],
      mult: 3.40, applyStatus: 'radiationBurn', secondaryStatus: 'blind', dur: 18, shieldBreakRatio: 1.0, destroySummons: true, aoeSplash: true,
      descTh: 'อัญเชิญดวงอาทิตย์จำลองเก้าดวงแผดเผาโล่และร่างอัญเชิญทั้งหมด พร้อมทำให้ศัตรูตาบอด 3 รอบ'
    },
    [tetraKey('WOOD_LIFE', 'BLOOD_DEMON', 'DARK_YIN', 'WATER_ICE')]: {
      code: '4E-05', id: 'NETHERWORLD_YGGDRASIL_ROOT', nameTh: 'รากพฤกษายมโลกกลืนวิญญาณ', elements: ['WOOD_LIFE', 'BLOOD_DEMON', 'DARK_YIN', 'WATER_ICE'],
      mult: 3.25, applyStatus: 'root', secondaryStatus: 'sovereignPlague', dur: 16, leechPct: 0.45, casterShieldPct: 0.35, aoeSplash: true,
      descTh: 'รากพฤกษายมโลกพันธนาการศัตรูทั้งหมดและสูบพลังชีวิตมาสร้างโล่คุ้มกันทั้งทีม'
    },
    [tetraKey('EARTH_METAL', 'LIGHTNING', 'FIRE', 'ASTRAL')]: {
      code: '4E-06', id: 'COSMIC_SINGULARITY_AUTOMATON', nameTh: 'จักรกลดาราจักรผ่ามิติ', elements: ['EARTH_METAL', 'LIGHTNING', 'FIRE', 'ASTRAL'],
      mult: 3.35, applyStatus: 'armorbreak', secondaryStatus: 'stun', dur: 10, deployDomain: 'DOMAIN_THOUSAND_PUPPET_MATRIX', selfBuff: 'puppetOverclock', aoeSplash: true,
      descTh: 'ประกอบร่างหุ่นเชิดกลืนดาราระดับ 7 ยิงลำแสงโคจรทำลายล้างและเปิดค่ายกลหมื่นหุ่นเชิด'
    }
  });

  /* ---------- Pillar 6: Battlefield Domains Catalog & Runtime Engine ---------- */
  COMPOSABLE_ENGINE.DOMAIN_CATALOG = Object.freeze({
    DOMAIN_ASTRAL_STARFIELD: {
      id: 'DOMAIN_ASTRAL_STARFIELD', nameTh: 'อาณาเขตดาราจักรสุญตา', element: 'ASTRAL', defaultDur: 24,
      allyBuff: 'starlightAegis', enemyStatus: 'starSeal', tickMult: 0.28,
      descTh: 'เพิ่มความแรงวิชาธาตุดารา/สุญตา +25% และโปรยฝนดาวตกใส่ศัตรูทุกต้นรอบ'
    },
    DOMAIN_PURGATORY_BLOOD_SEA: {
      id: 'DOMAIN_PURGATORY_BLOOD_SEA', nameTh: 'อาณาเขตทะเลโลหิตอเวจี', element: 'BLOOD_DEMON', defaultDur: 24,
      allyBuff: 'bloodFrenzy', enemyStatus: 'bleed', tickMult: 0.30, leechPct: 0.25,
      descTh: 'สูบเลือดศัตรูที่มีสถานะเลือดไหลทุกต้นรอบมารักษาผู้ร่ายและพันธมิตรสายมาร/โลหิต'
    },
    DOMAIN_GOLDEN_LOTUS_SANCTUARY: {
      id: 'DOMAIN_GOLDEN_LOTUS_SANCTUARY', nameTh: 'อาณาเขตแดนบัวทองคำบริสุทธิ์', element: 'LIGHT_YANG', defaultDur: 24,
      allyBuff: 'clarityLotus', healPct: 0.06, cleanseEachTick: true,
      descTh: 'ฟื้นฟูเลือดพันธมิตร 6% ทุกต้นรอบ ชำระล้างพิษ/คำสาป และลดความเสียหายขาเข้า 20%'
    },
    DOMAIN_THOUSAND_PUPPET_MATRIX: {
      id: 'DOMAIN_THOUSAND_PUPPET_MATRIX', nameTh: 'อาณาเขตค่ายกลหมื่นหุ่นเชิด', element: 'EARTH_METAL', defaultDur: 24,
      allyBuff: 'puppetOverclock', enemyStatus: 'armorbreak', tickMult: 0.32, restoreIntegrity: 12,
      descTh: 'เร่งความเร็วหุ่นเชิดและซ่อมแซมความสมบูรณ์ +12 ทุกต้นรอบ พร้อมยิงปืนกลปราณสนับสนุน'
    },
    DOMAIN_SAMSARA_KARMA_WHEEL: {
      id: 'DOMAIN_SAMSARA_KARMA_WHEEL', nameTh: 'อาณาเขตกงล้อวัฏสงสารหกภูมิ', element: 'DARK_YIN', defaultDur: 24,
      allyBuff: 'karmicAegis', enemyStatus: 'curse', tickMult: 0.26, reflectPct: 0.22,
      descTh: 'สะท้อนความเสียหายตามวิบากกรรม 22% และฝังคำสาปวัฏสงสารใส่ศัตรูทุกต้นรอบ'
    },
    DOMAIN_EIGHT_TRIGRAM_LABYRINTH: {
      id: 'DOMAIN_EIGHT_TRIGRAM_LABYRINTH', nameTh: 'อาณาเขตค่ายกลแปดทิศฉีเหมิน', element: 'WIND', defaultDur: 24,
      allyBuff: 'aegisWard', enemyStatus: 'slow', tickMult: 0.25,
      descTh: 'บิดเบือนทิศทางในค่ายกลแปดทิศ ลดความแม่นยำและความเร็วศัตรู พร้อมเพิ่มป้องกันให้ทีม'
    },
    DOMAIN_FOUR_HEAVENLY_SYMBOLS: {
      id: 'DOMAIN_FOUR_HEAVENLY_SYMBOLS', nameTh: 'อาณาเขตจตุรเทพพิทักษ์สวรรค์', element: 'ASTRAL', defaultDur: 30,
      allyBuff: 'tacticalCommand', enemyStatus: 'exposed', tickMult: 0.36, healPct: 0.05,
      descTh: 'อาณาเขตจตุรเทพสูงสุด มอบพรโจมตี/ป้องกัน/ฟื้นฟูครบสี่ทิศและถล่มศัตรูทุกต้นรอบ'
    },
    DOMAIN_NINE_HELLS_ABYSS: {
      id: 'DOMAIN_NINE_HELLS_ABYSS', nameTh: 'อาณาเขตนรกเก้าขุมอเวจี', element: 'DARK_YIN', defaultDur: 24,
      allyBuff: 'asuraBloodFrenzy', enemyStatus: 'stygianFreeze', tickMult: 0.32,
      descTh: 'แผ่ไอเย็นและเพลิงอเวจีเก้าขุม ปิดกั้นการรักษาของศัตรูและเพิ่มพลังทำลายล้างสูงสุด'
    }
  });

  COMPOSABLE_ENGINE.deployDomain = (W, f, caster, domainId, dur) => {
    if (!f || !caster) return null;
    const spec = COMPOSABLE_ENGINE.DOMAIN_CATALOG[domainId] || COMPOSABLE_ENGINE.DOMAIN_CATALOG.DOMAIN_ASTRAL_STARFIELD;
    const tNow = (W && W.t != null) ? W.t : (STs().now || 0);
    const casterRank = caster.cult ? (CULT.equivalentStage ? CULT.equivalentStage(caster) : (caster.cult.stage || 1)) : (caster.tier || 1);
    const casterSide = C.sideOf ? C.sideOf(f, caster.id) : 'A';
    // Domain Clash check
    if (f.activeDomain && f.activeDomain.until > tNow && f.activeDomain.side !== casterSide) {
      const prevRank = f.activeDomain.casterRank || 1;
      if (casterRank < prevRank) {
        caster.fx = { t: tNow, text: '⚠️ อาณาเขตถูกข่ม!' };
        return f.activeDomain;
      }
      if (casterRank === prevRank) {
        const allUnits = [].concat(f.A || [], f.B || []).map(id => C.unit(W, id)).filter(C.alive);
        for (const u of allUnits) {
          const shatterDmg = Math.max(10, Math.round(C.hpMax(u) * 0.12));
          C.setHp(u, Math.max(1, C.hp(u) - shatterDmg));
          u.fx = { t: tNow, text: '💥 อาณาเขตปะทะแตกสลาย! (-' + shatterDmg + ')' };
        }
        f.lastDomainClash = { t: tNow, domainA: f.activeDomain.id, domainB: spec.id, nameTh: (f.activeDomain.nameTh || f.activeDomain.id) + ' × ' + (spec.nameTh || spec.id), outcome: 'DOMAIN_SHATTER' };
        f.activeDomain = null;
        return null;
      }
    }
    const cleanDur = clamp(Number(dur) || spec.defaultDur || 24, 6, 120);
    f.activeDomain = {
      id: spec.id,
      nameTh: spec.nameTh,
      element: spec.element,
      casterId: caster.id,
      casterRank,
      side: casterSide,
      startedAt: tNow,
      until: tNow + cleanDur,
      lastTickAt: tNow - 4,
      spec
    };
    caster.fx = { t: tNow, text: '🌐 กาง' + spec.nameTh + '!' };
    caster.lastDomainDeployed = { t: tNow, domainId: spec.id, nameTh: spec.nameTh };
    COMPOSABLE_ENGINE.tickDomain(W, f, true);
    return f.activeDomain;
  };

  COMPOSABLE_ENGINE.tickDomain = (W, f, immediate) => {
    if (!f || !f.activeDomain) return false;
    const tNow = (W && W.t != null) ? W.t : (STs().now || 0);
    const dom = f.activeDomain;
    if (dom.until <= tNow) {
      f.activeDomain = null;
      return false;
    }
    if (!immediate && tNow - (dom.lastTickAt || 0) < 4) return false;
    dom.lastTickAt = tNow;
    const spec = dom.spec || COMPOSABLE_ENGINE.DOMAIN_CATALOG[dom.id];
    if (!spec) return false;
    const ST = STs();
    const caster = C.unit(W, dom.casterId);
    const allyIds = dom.side === 'A' ? (f.A || []) : (f.B || []);
    const enemyIds = dom.side === 'A' ? (f.B || []) : (f.A || []);
    const allies = allyIds.map(id => C.unit(W, id)).filter(C.alive);
    const enemies = enemyIds.map(id => C.unit(W, id)).filter(C.alive);

    for (const al of allies) {
      if (spec.allyBuff && ST.applyNamedBuff && !al.foe) {
        ST.applyNamedBuff(al, spec.allyBuff, 12, tNow, { casterId: dom.casterId });
      }
      if (spec.healPct && !ST.has(al, 'stygianFreeze', tNow)) {
        const hm = C.hpMax(al);
        C.setHp(al, Math.min(hm, C.hp(al) + Math.max(1, Math.round(hm * spec.healPct))));
      }
      if (spec.cleanseEachTick) {
        ST.clearStatus(al, x => ['poison', 'burn', 'bleed', 'curse', 'slow', 'weaken'].includes(x.k));
      }
      if (spec.restoreIntegrity && al.cult && al.cult.path === 'MECH_PUPPET' && CULT.ensureMechState) {
        const ms = CULT.ensureMechState(al);
        ms.integrity = clamp((ms.integrity || 50) + spec.restoreIntegrity, 0, 100);
        ms.constructReadiness = ms.integrity;
      }
    }
    const baseAtk = caster ? Math.max(ST.get(caster).atk || 40, ST.get(caster).matk || 40) : 50;
    for (const en of enemies) {
      if (spec.enemyStatus) {
        if (COMPOSABLE_ENGINE.MARK_KEYS.includes(spec.enemyStatus)) {
          COMPOSABLE_ENGINE.applyMark(W, f, caster || allies[0], en, spec.enemyStatus, 1, 12);
        } else {
          ST.addStatus(en, spec.enemyStatus, 10, { per: 0.015, src: dom.casterId }, tNow);
        }
      }
      if (spec.tickMult && C.alive(en)) {
        const dDmg = Math.max(4, Math.round(baseAtk * spec.tickMult * (f.serious ? 0.35 : 0.22)));
        f._composableDepth = (f._composableDepth || 0) + 1;
        try {
          C.applyDamage(W, f, caster || allies[0] || en, en, dDmg, spec.nameTh);
          if (spec.leechPct && caster && !caster.dead) {
            C.setHp(caster, Math.min(C.hpMax(caster), C.hp(caster) + Math.max(1, Math.round(dDmg * spec.leechPct))));
          }
        } finally {
          f._composableDepth = Math.max(0, (f._composableDepth || 1) - 1);
        }
      }
    }
    return true;
  };

  /* ---------- Pillar 1: Central Condition Evaluator (13 Original + 16 Section 10.2 Conditions) ---------- */
  COMPOSABLE_ENGINE.evaluateCondition = (cond, caster, target, ctx) => {
    if (!cond || cond === 'ALWAYS') return true;
    ctx = ctx || {};
    const W = ctx.W || { t: (STs() && STs().now) || 0 };
    const f = ctx.f || (caster && C.fightOf ? C.fightOf(W, caster) : null);
    const tNow = (W && W.t != null) ? W.t : ((STs() && STs().now) || 0);
    const ST = STs();

    if (Array.isArray(cond)) {
      return cond.every(c => COMPOSABLE_ENGINE.evaluateCondition(c, caster, target, ctx));
    }
    if (typeof cond === 'object') {
      if (Array.isArray(cond.all)) return cond.all.every(c => COMPOSABLE_ENGINE.evaluateCondition(c, caster, target, ctx));
      if (Array.isArray(cond.any)) return cond.any.some(c => COMPOSABLE_ENGINE.evaluateCondition(c, caster, target, ctx));
      const kind = cond.kind || cond.id || cond.condition || 'ALWAYS';
      return COMPOSABLE_ENGINE._evalSingleCondition(kind, cond, caster, target, W, f, tNow, ST, ctx);
    }
    return COMPOSABLE_ENGINE._evalSingleCondition(String(cond), {}, caster, target, W, f, tNow, ST, ctx);
  };

  COMPOSABLE_ENGINE.checkTraitTriggerCondition = (W, f, actor, target, trTrig, normTrigger) => {
    if (trTrig === normTrigger) return true;
    const gd = (actor && actor.grandDaoState) || {};
    if (normTrigger === 'onRoundStart') {
      switch (trTrig) {
        case 'onWeatherSync': return !!(gd.skyQiSync || (W && W.sect && W.sect.activeWeatherMelody && W.sect.activeWeatherMelody.active));
        case 'onStarAlign': return (gd.starDestinyStacks || 0) > 0 || (actor.cult && actor.cult.path === 'ASTRO_DIVINATION');
        case 'onMeritLotus': return (gd.bodhiMeritStacks || 0) > 0 || (actor.cult && actor.cult.path === 'BUDDHA_DHARMA');
        case 'onLeylinePulse': return !!(gd.anchoredVeinId || (W && W.sect && W.sect.geomancyState && Object.keys(W.sect.geomancyState.anchoredNodes || {}).length > 0) || (actor.cult && actor.cult.path === 'DRAGON_VEIN_GEOMANCY'));
        case 'onWayfarerStep': return (gd.routeInsightPoints || 0) > 0 || !!actor.aerialFlightActive || (actor.cult && actor.cult.path === 'WANDERING_DAO');
        case 'onTemporalRewind': return !!(gd.temporalSnapshot || actor.lastTemporalSandRewind || (actor.cult && actor.cult.path === 'CHRONO_EPOCH'));
        case 'onDeitySummon': return !!(actor.deityPact || actor.lastSummonDeityProjection || (actor.cult && actor.cult.path === 'DIVINE_SUMMONER'));
        case 'onAvatarDescent': return !!(actor.deityPact || actor.lastEnterAvatarTrance || (actor.cult && actor.cult.path === 'DIVINE_POSSESSION'));
        case 'onVowInvoke': return !!(actor.voluntaryVows && Object.values(actor.voluntaryVows).some(v => v && v.active)) || (actor.cult && actor.cult.path === 'OCCULT_MAGE');
        case 'onGraveResonance': return (gd.graveEchoStacks || 0) > 0 || !!(W && Array.isArray(W.graveyard) && W.graveyard.length > 0) || (actor.cult && actor.cult.path === 'NETHER_GRAVE');
        case 'onAuraPulse': return true;
        default: return false;
      }
    }
    if (normTrigger === 'onHit') {
      switch (trTrig) {
        case 'onContractBreach': return !!(target && (target.contractDefault || (target.sx && target.sx.some(x => x.k === 'contractDefault')))) || !!(W && W.sect && W.sect.contractLedger && (W.sect.contractLedger.activeCount > 0 || W.sect.contractLedger.breachedCount > 0)) || (actor.cult && actor.cult.path === 'MERCANTILE_DAO');
        case 'onGravityShift': return !!(actor._gravityFieldCdUntil || (target && target.sx && target.sx.some(x => x.k === 'gravityCrush' || x.k === 'slow')) || (actor.cult && actor.cult.path === 'GRAVITY_DAO'));
        case 'onBeastShift': return !!(actor._beastFusedUntil || gd.atavismForm || (actor.cult && actor.cult.path === 'PRIMORDIAL_SHIFTER'));
        case 'onVoidBlink': return (gd.voidPocketCharges || 0) > 0 || !!(actor.prevBlinkX != null || (actor.cult && actor.cult.path === 'VOID_SPACE'));
        case 'onGuIncubate': return (gd.symbioticGuTier || 0) >= 1 || (actor.cult && (actor.cult.path === 'VENOM_GU' || actor.cult.sub === 'VENOM_GU_SOVEREIGN'));
        case 'onLiteratiEdict': return !!(gd.imperialEdictActive || (actor.cult && actor.cult.path === 'INK_LITERATI'));
        case 'onMarionetteTether': return (gd.marionetteLinks || 0) >= 1 || (actor.cult && actor.cult.path === 'SOUL_PUPPETRY');
        case 'onChaosTransmute': return (gd.chaosEntropyStacks || 0) > 0 || (actor.cult && actor.cult.path === 'PRIMORDIAL_CHAOS');
        case 'onIaiDraw': return !!(CULT.isZeroQiSamurai && CULT.isZeroQiSamurai(actor));
        case 'onShadowCloneHit': return (actor._shadowClones || 0) > 0 || (actor.cult && actor.cult.path === 'NINPO_SHADOW');
        case 'onMudraComplete': return !!(actor.lastMudraExplosiveSeal || (actor.cult && actor.cult.path === 'NINPO_ELEMENTAL'));
        case 'onCosmicBorrow': return !!(actor.deityPact || (actor.cult && actor.cult.path === 'DIVINE_CHANNELER'));
        case 'onSanitySacrifice': return !!(actor.demonPact || (actor.h && actor.h.state && actor.h.state.heartDemon >= 15) || (actor.cult && actor.cult.path === 'VOID_HERETIC_PACT'));
        case 'onOrganDevour': return (gd.devouredOrgansCount || 0) > 0 || (actor.cult && actor.cult.path === 'DEVOURING_FLESH');
        default: return false;
      }
    }
    return false;
  };

  COMPOSABLE_ENGINE._evalSingleCondition = (kind, params, caster, target, W, f, tNow, ST, ctx) => {
    if (!kind || kind === 'ALWAYS') return true;
    params = Object.assign({}, params || {});
    if (typeof kind === 'string' && kind.includes(':')) {
      const parts = kind.split(':');
      kind = parts[0];
      const rawP = parts.slice(1).join(':');
      const numP = Number(rawP);
      if (Number.isFinite(numP)) {
        if (params.pct == null) params.pct = numP > 1 ? numP / 100 : numP;
        if (params.threshold == null) params.threshold = numP;
        if (params.minCount == null) params.minCount = numP;
      } else {
        params.value = rawP;
      }
    }
    const store = val => !!val;

    const cHpFrac = caster ? hpFrac(caster) : 1;
    const tHpFrac = target ? hpFrac(target) : 1;
    const cQiFrac = (!caster || caster.foe || !caster.cult || !caster.h || !caster.h.state)
      ? 1
      : clamp((caster.h.state.qi == null ? CULT.qiMax(caster) : caster.h.state.qi) / Math.max(1, CULT.qiMax(caster)), 0, 1);

    switch (kind) {
      case 'TARGET_HP_BELOW_40':
      case 'TARGET_HP_BELOW_PCT':
        return store(target && tHpFrac <= (params.thresholdPct || params.pct || 0.40));
      case 'TARGET_HP_ABOVE_70':
      case 'TARGET_HP_ABOVE_PCT':
        return store(target && tHpFrac >= (params.thresholdPct || params.pct || 0.70));
      case 'SELF_HP_BELOW_50':
      case 'SELF_HP_BELOW_PCT':
        return store(caster && cHpFrac <= (params.thresholdPct || params.pct || 0.50));
      case 'SELF_QI_ABOVE_60':
      case 'SELF_QI_ABOVE_PCT':
        return store(caster && cQiFrac >= (params.thresholdPct || params.pct || 0.60));
      case 'TARGET_HAS_DEBUFF':
        return store(target && Array.isArray(target.sx) && target.sx.some(x => x && x.until > tNow && COMPOSABLE_ENGINE.DEBUFF_KEYS.includes(x.k)));
      case 'TARGET_HAS_SHIELD':
        return store(target && (!!shieldOf(target) || ST.has(target, 'guardUp', tNow)));
      case 'TARGET_HAS_MARK':
        return store(target && COMPOSABLE_ENGINE.totalMarksOn(target, tNow) >= (params.minStacks || 1));
      case 'TARGET_MARK_STACKS_AT_LEAST_2':
        return store(target && COMPOSABLE_ENGINE.totalMarksOn(target, tNow) >= (params.minStacks || 2));
      case 'SELF_HAS_STANCE': {
        const curSt = caster && (caster._activeStance || caster._combatStance);
        return store(!!curSt && (!params.stanceId || curSt === params.stanceId));
      }
      case 'TARGET_IS_CONTROLLED':
        return store(target && Array.isArray(target.sx) && target.sx.some(x => x && x.until > tNow && ['stun', 'silence', 'paralyze', 'root', 'fear', 'taunted', 'acupointSealed', 'stygianFreeze'].includes(x.k)));
      case 'SELF_HAS_COMBO_PRIMER':
        return store(caster && (ST.has(caster, 'comboReady', tNow) || (ST.hasBuff && ST.hasBuff(caster, 'comboReady', tNow))));
      case 'SELF_TOXICITY_ABOVE_25':
        return store(caster && !caster.foe && caster.cult && (caster.cult.toxic || 0) >= (params.threshold || 25));
      case 'SELF_HEART_DEMON_ABOVE_20':
        return store(caster && !caster.foe && caster.h && caster.h.state && (caster.h.state.heartDemon || 0) >= (params.threshold || 20));
      case 'PARTY_SIZE_AT_LEAST_2':
      case 'ALLY_COUNT_ALIVE': {
        const minAllies = params.minAllies || 2;
        const allies = (f && caster && C.alliesOf) ? C.alliesOf(W, f, caster.id).filter(C.alive) : (caster ? [caster] : []);
        return store(allies.length >= minAllies);
      }
      case 'LONE_WOLF_SOLO': {
        const allies = (f && caster && C.alliesOf) ? C.alliesOf(W, f, caster.id).filter(C.alive) : (caster ? [caster] : []);
        return store(allies.length <= 1);
      }
      case 'TIME_OF_DAY_NIGHT': {
        const tod = (W && W.timeOfDay != null) ? W.timeOfDay : ((tNow % 1440) / 60);
        const isEclipse = !!(W && W.celestialEvent && W.celestialEvent.id === 'BLOOD_MOON_ECLIPSE');
        return store(isEclipse || tod >= 19 || tod <= 5 || !!(ctx && ctx.isNight));
      }
      case 'WEATHER_STORM': {
        const rawWth = (ctx && ctx.weather) || (W && W.weather && (W.weather.kind || W.weather)) || (W && W.sect && W.sect.weather) || '';
        return store(['STORM', 'THUNDER', 'RAIN', 'BLIZZARD', 'SNOW'].includes(String(rawWth).toUpperCase()) || !!(f && f.activeDomain && f.activeDomain.element === 'LIGHTNING'));
      }
      case 'TERRAIN_WATER_OR_ICE': {
        const ter = (f && f.terrain) || (W && W.terrain) || (ctx && ctx.terrain) || '';
        return store(['WATER', 'ICE', 'SNOW', 'RIVER', 'LAKE'].includes(String(ter).toUpperCase()) || (target && ST.has(target, 'chill', tNow)));
      }
      case 'TERRAIN_HIGH_GROUND': {
        const ter = (f && f.terrain) || (ctx && ctx.terrain) || '';
        return store(['HIGH_GROUND', 'MOUNTAIN', 'PEAK', 'CLIFF'].includes(String(ter).toUpperCase()) || !!(caster && caster.highGround));
      }
      case 'DISTANCE_FAR': {
        const dist = (ctx && Number.isFinite(ctx.dist)) ? ctx.dist : ((caster && target && Number.isFinite(caster.x) && Number.isFinite(target.x)) ? Math.hypot(caster.x - target.x, caster.y - target.y) : 2.5);
        return store(dist >= (params.minDist || 2.1));
      }
      case 'DISTANCE_MELEE': {
        const dist = (ctx && Number.isFinite(ctx.dist)) ? ctx.dist : ((caster && target && Number.isFinite(caster.x) && Number.isFinite(target.x)) ? Math.hypot(caster.x - target.x, caster.y - target.y) : 1.4);
        return store(dist <= (params.maxDist || 1.85));
      }
      case 'ENEMY_CASTING_SKILL':
        return store(target && ((target.act && target.act.ctx && target.act.ctx.channeling) || ST.has(target, 'channeling', tNow)));
      case 'COMBO_CHAIN_COUNT_3_PLUS':
        return store(caster && (caster._comboChainCount || 0) >= (params.minChain || 3));
      case 'WEAPON_DURABILITY_HIGH': {
        const wpn = caster && caster.equip && caster.equip.WEAPON;
        return store(wpn && !wpn.broken && (wpn.dur == null || wpn.dur >= (params.minDur || 80)));
      }
      case 'WEAPON_BROKEN_UNARMED': {
        const wpn = caster && caster.equip && caster.equip.WEAPON;
        return store(!wpn || !!wpn.broken || (wpn.dur != null && wpn.dur <= 0));
      }
      case 'TARGET_REALM_HIGHER': {
        const cSt = caster && caster.cult ? (CULT.equivalentStage ? CULT.equivalentStage(caster) : caster.cult.stage) : (caster && caster.tier) || 1;
        const tSt = target && target.cult ? (CULT.equivalentStage ? CULT.equivalentStage(target) : target.cult.stage) : (target && target.tier) || 1;
        return store(tSt > cSt);
      }
      case 'TARGET_REALM_LOWER': {
        const cSt = caster && caster.cult ? (CULT.equivalentStage ? CULT.equivalentStage(caster) : caster.cult.stage) : (caster && caster.tier) || 1;
        const tSt = target && target.cult ? (CULT.equivalentStage ? CULT.equivalentStage(target) : target.cult.stage) : (target && target.tier) || 1;
        return store(tSt < cSt);
      }
      case 'RECENTLY_DODGED_OR_PARRIED':
        return store(caster && caster._lastDodgeOrParryAt != null && (tNow - caster._lastDodgeOrParryAt) <= (params.windowTicks || 8));
      case 'KARMIC_DEBT_POSITIVE': {
        const ks = caster && caster.karmaState;
        const kl = caster && caster.karmicLedger;
        return store((ks && (ks.debtPool || ks.karmicDebt || 0) > 0) || (caster && (caster.karmicDebt || 0) > 0) || !!(kl && ((kl.virtueKarma || 0) > 0 || (kl.netKarma || 0) > 0)));
      }
      case 'SIN_KARMA_HIGH': {
        const kills = (target && target.stats && target.stats.kills) || (target && target.killCount) || (caster && caster.stats && caster.stats.kills) || 0;
        const hd = (target && target.h && target.h.state && target.h.state.heartDemon) || 0;
        const tKl = target && target.karmicLedger;
        const cKl = caster && caster.karmicLedger;
        return store(kills >= 3 || hd >= 35 || !!(target && target.cult && target.cult.path === 'DEMON') || !!(tKl && ((tKl.sinKarma || 0) >= 25 || (tKl.netKarma || 0) <= -25)) || !!(cKl && (cKl.sinKarma || 0) >= 25));
      }
      case 'TARGET_HAS_BUFF':
        return store(target && Array.isArray(target.sx) && target.sx.some(x => x && x.until > tNow && SKs().STATUS[x.k] && SKs().STATUS[x.k].isBuff));
      case 'SELF_HAS_BUFF':
        return store(caster && ((Array.isArray(caster.sx) && caster.sx.some(x => x && x.until > tNow && SKs().STATUS[x.k] && SKs().STATUS[x.k].isBuff)) || (Array.isArray(caster.buffs) && caster.buffs.some(b => b && b.until > tNow))));
      case 'SELF_HAS_COMBO_READY':
        return store(caster && (ST.has(caster, 'comboReady', tNow) || (ST.hasBuff && ST.hasBuff(caster, 'comboReady', tNow))));
      case 'SELF_HAS_TOXICITY':
      case 'SELF_TOXICITY_ABOVE_PCT':
        return store(caster && !caster.foe && caster.cult && (caster.cult.toxic || 0) >= (params.threshold || 15));
      case 'SELF_HEART_DEMON_ABOVE_PCT':
        return store(caster && !caster.foe && caster.h && caster.h.state && (caster.h.state.heartDemon || 0) >= (params.threshold || 20));
      case 'SAME_PEAK_ALLY_PRESENT': {
        if (!caster || !caster.peakId || !f) return store(false);
        const allies = C.alliesOf(W, f, caster.id).filter(u => u && u.id !== caster.id && C.alive(u) && u.peakId === caster.peakId);
        return store(allies.length > 0);
      }
      case 'COMPANION_PRESENT': {
        if (!caster || !caster.companionId || !f) return store(false);
        const allies = C.alliesOf(W, f, caster.id).filter(u => u && u.id === caster.companionId && C.alive(u));
        return store(allies.length > 0);
      }
      case 'MENTOR_OR_DISCIPLE_PRESENT': {
        if (!caster || !f) return store(false);
        const allies = C.alliesOf(W, f, caster.id).filter(u => u && u.id !== caster.id && C.alive(u) && (u.id === caster.mentorId || u.id === caster.mentor || u.mentorId === caster.id || u.mentor === caster.id));
        return store(allies.length > 0);
      }
      case 'ELEMENT_RESONANCE_ACTIVE':
        return store(caster && !caster.foe && g.MARTIAL && g.MARTIAL.evaluateResonanceSet && g.MARTIAL.evaluateResonanceSet(caster).active);
      case 'TARGET_IS_ELEMENT': {
        const tEl = (target && (target.element || (target.h && target.h.root && target.h.root.primaryElement))) || '';
        return store(!params.value || String(tEl).toUpperCase() === String(params.value).toUpperCase());
      }
      case 'TARGET_HAS_STATUS_COUNT_GTE':
        return store(target && Array.isArray(target.sx) && target.sx.filter(x => x && x.until > tNow).length >= (params.minCount || 2));
      case 'ALLY_COUNT_ALIVE_GTE': {
        const allies = (f && caster && C.alliesOf) ? C.alliesOf(W, f, caster.id).filter(C.alive) : (caster ? [caster] : []);
        return store(allies.length >= (params.minCount || 2));
      }
      case 'ENEMY_COUNT_ALIVE_GTE': {
        const enemies = (f && caster && C.enemies) ? C.enemies(W, f, caster.id).filter(C.alive) : (target ? [target] : []);
        return store(enemies.length >= (params.minCount || 2));
      }
      case 'ROUND_NUMBER_GTE': {
        const elapsed = f ? Math.max(0, tNow - (f.t0 || 0)) : 0;
        return store(elapsed >= (params.minCount || 3) * 4);
      }
      case 'WEATHER_IS': {
        const rawWth = (ctx && ctx.weather) || (W && W.weather && (W.weather.kind || W.weather)) || '';
        return store(!params.value || String(rawWth).toUpperCase() === String(params.value).toUpperCase());
      }
      case 'TIME_OF_DAY_IS': {
        const tod = (W && W.timeOfDay != null) ? W.timeOfDay : ((tNow % 1440) / 60);
        const isNight = tod >= 19 || tod <= 5;
        return store(params.value === 'DAY' ? !isNight : isNight);
      }
      case 'LOCATION_TAG_IS':
        return store(true);
      case 'WIELDING_WEAPON_TYPE': {
        const wType = (!caster || caster.foe) ? (caster && caster.weaponType) : (g.MARTIAL && g.MARTIAL.equippedType ? g.MARTIAL.equippedType(caster) : 'FIST');
        return store(!params.value || String(wType).toUpperCase() === String(params.value).toUpperCase());
      }
      case 'FIRST_STRIKE_IN_FIGHT':
        return store(caster && (!f || !caster._firstStrikeFightId || caster._firstStrikeFightId !== f.id));
      case 'TARGET_IS_BOSS_OR_ELITE':
        return store(target && (C.isBossUnit(target) || (target.tier || (target.cult && target.cult.stage) || 1) >= 5));
      default:
        return store(true);
    }
  };

  /* ---------- Elemental Gauge & Multi-Tier Fusion Engine (Section 11) ---------- */
  COMPOSABLE_ENGINE.STATUS_TO_ELEMENT = Object.freeze({
    burn: 'FIRE', radiationBurn: 'FIRE',
    chill: 'WATER_ICE', stygianFreeze: 'WATER_ICE',
    paralyze: 'LIGHTNING',
    slow: 'WIND',
    armorbreak: 'EARTH_METAL', weaponMelt: 'EARTH_METAL',
    poison: 'WOOD_LIFE', venomSeed: 'WOOD_LIFE', sporeSeed: 'WOOD_LIFE', sovereignPlague: 'WOOD_LIFE',
    blind: 'LIGHT_YANG',
    curse: 'DARK_YIN', fear: 'DARK_YIN',
    starSeal: 'ASTRAL', mdefbreak: 'ASTRAL',
    bleed: 'BLOOD_DEMON', bloodBrand: 'BLOOD_DEMON', crimsonGuSwarm: 'BLOOD_DEMON'
  });

  function _normReactionEl(e) {
    const s = String(e || '').trim().toUpperCase();
    return s === 'YIN_SHADOW' ? 'DARK_YIN' : s;
  }

  COMPOSABLE_ENGINE.applyElementalAura = (target, element, gaugeUnits, now, sourceId) => {
    if (!target || !element) return null;
    const tNow = now != null ? now : (STs().now || 0);
    target._elemAuras = target._elemAuras || {};
    const el = _normReactionEl(element);
    const u = clamp(Number(gaugeUnits) || 1.5, 0.5, 3.0);
    const cur = target._elemAuras[el];
    target._elemAuras[el] = {
      element: el,
      gauge: clamp((cur && cur.until > tNow ? cur.gauge * 0.5 : 0) + u, 0.5, 3.0),
      appliedAt: tNow,
      until: tNow + Math.round(u * 10) + 6,
      sourceId: sourceId || null
    };
    return target._elemAuras[el];
  };

  COMPOSABLE_ENGINE.getActiveElementalAuras = (target, now) => {
    if (!target) return [];
    const tNow = now != null ? now : (STs().now || 0);
    const auras = new Set();
    if (target._elemAuras) {
      for (const [el, entry] of Object.entries(target._elemAuras)) {
        if (entry && entry.gauge > 0.05 && entry.until > tNow) auras.add(el);
        else delete target._elemAuras[el];
      }
    }
    if (Array.isArray(target.sx)) {
      for (const sx of target.sx) {
        if (sx && sx.until > tNow && COMPOSABLE_ENGINE.STATUS_TO_ELEMENT[sx.k]) {
          auras.add(COMPOSABLE_ENGINE.STATUS_TO_ELEMENT[sx.k]);
        }
      }
    }
    return Array.from(auras);
  };

  COMPOSABLE_ENGINE.decayElementalAuras = (W, f) => {
    if (!f) return;
    const tNow = (W && W.t != null) ? W.t : (STs().now || 0);
    const units = [].concat(f.A || [], f.B || []).map(id => C.unit(W, id)).filter(Boolean);
    for (const u of units) {
      if (!u._elemAuras) continue;
      for (const el of Object.keys(u._elemAuras)) {
        const a = u._elemAuras[el];
        if (!a || a.until <= tNow) { delete u._elemAuras[el]; continue; }
        a.gauge = Math.max(0, +(a.gauge - 0.2).toFixed(2));
        if (a.gauge <= 0.05) delete u._elemAuras[el];
      }
    }
  };

  COMPOSABLE_ENGINE.REACTION_ID_ALIASES = Object.freeze({
    INFERNO_VORTEX: 'INFERNO_CYCLONE',
    OVERLOAD_BLAST: 'PLASMA_OVERLOAD',
    MIASMA_DETONATION: 'ASHEN_BLIGHT',
    GU_FIRE_ERUPTION: 'ASHEN_BLIGHT',
    BLOOD_BOIL_RUPTURE: 'BLOOD_BOIL_DETONATION',
    STARFALL_COLLAPSE: 'SOLAR_FLARE_NOVA',
    KARMIC_PURIFICATION_SMITE: 'TAIJI_ANNIHILATION'
  });

  COMPOSABLE_ENGINE.resolveElementalReactionSpec = (activeElements, catalystEl, explicitId) => {
    if (explicitId) {
      const targetId = COMPOSABLE_ENGINE.REACTION_ID_ALIASES[explicitId] || explicitId;
      const available = new Set((activeElements || []).map(_normReactionEl));
      if (catalystEl) available.add(_normReactionEl(catalystEl));
      for (const tbl of [COMPOSABLE_ENGINE.TETRA_REACTIONS, COMPOSABLE_ENGINE.TRI_REACTIONS, COMPOSABLE_ENGINE.DUAL_REACTIONS]) {
        for (const spec of Object.values(tbl)) {
          if (spec.id === explicitId || spec.id === targetId || spec.code === explicitId) {
            if (!Array.isArray(spec.elements) || !spec.elements.every(el => available.has(_normReactionEl(el)))) return null;
            return spec.id === explicitId ? spec : Object.assign({}, spec, { id: explicitId, canonicalId: spec.id });
          }
        }
      }
      return null;
    }
    const cat = _normReactionEl(catalystEl || 'FIRE');
    const others = Array.from(new Set((activeElements || []).map(_normReactionEl).filter(e => e && e !== cat)));
    // 1. Check 4-Element Primordial Reaction first
    if (others.length >= 3) {
      for (let i = 0; i < others.length; i++) {
        for (let j = i + 1; j < others.length; j++) {
          for (let k = j + 1; k < others.length; k++) {
            const tk = tetraKey(cat, others[i], others[j], others[k]);
            if (COMPOSABLE_ENGINE.TETRA_REACTIONS[tk]) return COMPOSABLE_ENGINE.TETRA_REACTIONS[tk];
          }
        }
      }
    }
    // 2. Check 3-Element Tri-Harmonic Reaction
    if (others.length >= 2) {
      for (let i = 0; i < others.length; i++) {
        for (let j = i + 1; j < others.length; j++) {
          const trk = triKey(cat, others[i], others[j]);
          if (COMPOSABLE_ENGINE.TRI_REACTIONS[trk]) return COMPOSABLE_ENGINE.TRI_REACTIONS[trk];
        }
      }
    }
    // 3. Check 2-Element Dual Reaction
    for (let i = 0; i < others.length; i++) {
      const pk = pairKey(cat, others[i]);
      if (COMPOSABLE_ENGINE.DUAL_REACTIONS[pk]) return COMPOSABLE_ENGINE.DUAL_REACTIONS[pk];
    }
    return null;
  };

  COMPOSABLE_ENGINE.triggerElementalReaction = (W, f, a, t, catalystEl, baseDmg, opts) => {
    if (!t || !C.alive(t)) return null;
    opts = opts || {};
    const ST = STs();
    const tNow = (W && W.t != null) ? W.t : (ST.now || 0);
    t._elemReactionIcd = t._elemReactionIcd || {};
    const icdKey = (opts.skillId || catalystEl || 'EL') + ':' + tNow;
    if (opts.enforceIcd && t._elemReactionIcd[icdKey]) return null;
    t._elemReactionIcd[icdKey] = true;
    const activeAuras = COMPOSABLE_ENGINE.getActiveElementalAuras(t, tNow);
    const spec = COMPOSABLE_ENGINE.resolveElementalReactionSpec(activeAuras, catalystEl, opts.explicitReactionId);
    if (!spec) {
      COMPOSABLE_ENGINE.applyElementalAura(t, catalystEl, opts.gaugeUnits || 1.5, tNow, a ? a.id : null);
      return null;
    }
    // Consume elemental gauges involved in the reaction
    if (t._elemAuras) {
      for (const el of (spec.elements || [])) {
        if (t._elemAuras[el]) {
          t._elemAuras[el].gauge = Math.max(0, t._elemAuras[el].gauge - 1.0);
          if (t._elemAuras[el].gauge <= 0.1) delete t._elemAuras[el];
        }
      }
    }
    const reactorBonus = (a && a._hasElementalReactor) ? 1.22 : 1.0;
    let mult = (spec.mult || 1.45) * reactorBonus;
    if (spec.karmaScale) {
      const debt = (a && a.karmaState && a.karmaState.debtPool) || (t && t.stats && t.stats.kills * 15) || 20;
      mult *= (1 + clamp(debt / 150, 0.15, 1.20));
    }
    const rawBase = Math.max(12, Number(baseDmg) || (a ? Math.max(ST.get(a).atk || 40, ST.get(a).matk || 40) * 0.45 : 35));
    const reactDmg = Math.max(8, Math.round(rawBase * (mult - 0.55)));
    if (f) f._composableDepth = (f._composableDepth || 0) + 1;
    try {
      if (spec.stripArmorBuff || spec.stripTargetBuff) {
        ST.clearStatus(t, x => x.k === 'guardUp' || (SKs().STATUS[x.k] && SKs().STATUS[x.k].isBuff));
        if (Array.isArray(t.buffs)) {
          t.buffs = t.buffs.filter(b => !b || b.kind === 'debuff' || b.kind === 'food');
          if (ST.dirtyStatus) ST.dirtyStatus(t);
        }
      }
      if (spec.shieldBreakRatio) {
        const sh = shieldOf(t);
        if (sh) {
          sh.amt = Math.max(0, Math.round(sh.amt * (1 - spec.shieldBreakRatio)));
          if (sh.amt <= 0) ST.clearStatus(t, x => x.k === 'shield');
        }
      }
      if (spec.consumeHot && Array.isArray(t.sx)) {
        ST.clearStatus(t, x => SKs().STATUS[x.k] && SKs().STATUS[x.k].hot);
      }
      if (spec.selfHpSacrificePct && a && !a.dead) {
        C.setHp(a, Math.max(1, C.hp(a) - Math.round(C.hpMax(a) * spec.selfHpSacrificePct)));
      }
      if (spec.trueDmgRatio) {
        const truePortion = Math.max(4, Math.round(reactDmg * spec.trueDmgRatio));
        const normalPortion = Math.max(2, reactDmg - truePortion);
        C.setHp(t, Math.max(1, C.hp(t) - truePortion));
        C.applyDamage(W, f, a, t, normalPortion, spec.nameTh);
      } else {
        C.applyDamage(W, f, a, t, reactDmg, spec.nameTh);
      }
      if (spec.destroySummons && f) {
        C.enemies(W, f, a ? a.id : t.id).filter(u => u && u.isSummon && C.alive(u)).forEach(s => {
          C.applyDamage(W, f, a, s, C.hp(s) + 999, spec.nameTh);
        });
      }
      if (spec.executeBelowPct && C.alive(t) && !t.isBoss && hpFrac(t) <= spec.executeBelowPct) {
        C.applyDamage(W, f, a, t, C.hp(t) + 10, spec.nameTh + ' (พิพากษา)');
      }
      if (spec.applyStatus && C.alive(t)) {
        const isDot = ['burn', 'bleed', 'poison', 'radiationBurn', 'crimsonGuSwarm', 'sovereignPlague'].includes(spec.applyStatus);
        ST.addStatus(t, spec.applyStatus, spec.dur || 12, isDot ? { per: 0.018, src: a ? a.id : null } : null, tNow);
      }
      if (spec.secondaryStatus && C.alive(t)) {
        const isDot2 = ['burn', 'bleed', 'poison'].includes(spec.secondaryStatus);
        ST.addStatus(t, spec.secondaryStatus, spec.dur || 10, isDot2 ? { per: 0.015, src: a ? a.id : null } : null, tNow);
      }
      if (spec.leechPct && a && !a.dead && !ST.has(a, 'stygianFreeze', tNow)) {
        C.setHp(a, Math.min(C.hpMax(a), C.hp(a) + Math.max(1, Math.round(reactDmg * spec.leechPct))));
      }
      if (spec.casterShieldPct && a && !a.dead) {
        ST.addStatus(a, 'shield', 16, { amt: Math.round(C.hpMax(a) * spec.casterShieldPct) }, tNow);
      }
      if (spec.selfBuff && a && ST.applyNamedBuff && !a.foe) {
        ST.applyNamedBuff(a, spec.selfBuff, 28, tNow, { casterId: a.id });
      }
      if (spec.secondaryBuff && a && ST.applyNamedBuff && !a.foe) {
        ST.applyNamedBuff(a, spec.secondaryBuff, 28, tNow, { casterId: a.id });
      }
      if (spec.cleanseSelf && a) {
        ST.clearStatus(a, x => ['burn', 'bleed', 'poison', 'slow', 'weaken', 'blind', 'chill', 'curse'].includes(x.k));
      }
      if (spec.teamHealPct && f && a) {
        const allies = C.alliesOf(W, f, a.id).filter(C.alive);
        for (const al of allies) {
          const hm = C.hpMax(al);
          C.setHp(al, Math.min(hm, C.hp(al) + Math.round(hm * spec.teamHealPct)));
          if (spec.cleanseTeam) ST.clearStatus(al, x => COMPOSABLE_ENGINE.DEBUFF_KEYS.includes(x.k));
        }
      }
      if (spec.qiRestorePct && a && !a.foe && a.cult && a.h && a.h.state) {
        const qm = CULT.qiMax(a);
        a.h.state.qi = Math.min(qm, (a.h.state.qi || 0) + qm * spec.qiRestorePct);
      }
      if (spec.restoreHpPct && a && !a.dead) {
        const hm = C.hpMax(a);
        C.setHp(a, Math.min(hm, C.hp(a) + Math.round(hm * spec.restoreHpPct)));
      }
      if (spec.restoreQiPct && a && !a.foe && a.cult && a.h && a.h.state) {
        const qm = CULT.qiMax(a);
        a.h.state.qi = Math.min(qm, (a.h.state.qi || 0) + qm * spec.restoreQiPct);
      }
      if (spec.resetCooldowns && a && a.act && a.act.ctx) {
        a.act.ctx.cds = {};
      }
      if (spec.deployDomain && f && a) {
        COMPOSABLE_ENGINE.deployDomain(W, f, a, spec.deployDomain, 24);
      }
      if (a && ST.applyNamedBuff && !a.foe) {
        ST.applyNamedBuff(a, 'elementalOvercharge', 24, tNow, { casterId: a.id });
      }
      t.fx = { t: tNow, text: '🌈 ' + spec.nameTh + '!' };
      if (a) {
        a.lastElementalReaction = {
          t: tNow, code: spec.code, reactionId: spec.id, nameTh: spec.nameTh,
          elements: spec.elements, tier: (spec.elements || []).length, targetId: t.id, dmg: reactDmg, targetX: t.x, targetY: t.y, originX: a.x, originY: a.y
        };
      }
    } finally {
      if (f) f._composableDepth = Math.max(0, (f._composableDepth || 1) - 1);
    }
    if(C.noteMastery && reactDmg>0)C.noteMastery(W,f,a,'reactionsTriggered',1,t);
    return { code: spec.code, id: spec.id, nameTh: spec.nameTh, dmg: reactDmg, tier: (spec.elements || []).length, spec };
  };

  /* ---------- Section 12.1: Acupoint Strikes & Meridian Overdrive ---------- */
  COMPOSABLE_ENGINE.ACUPOINT_STRIKES = Object.freeze({
    QI_BLOCK: {
      id: 'QI_BLOCK', nameTh: 'สกัดจุดตันเถียนปิดกั้นปราณ', dur: 12,
      status: 'acupointSealed', secondaryStatus: 'silence', qiDrainPct: 0.18,
      descTh: 'สกัดจุดตันเถียนของศัตรู ปิดกั้นการใช้ปราณ 2 เทิร์น พร้อมสลายปราณ 18%'
    },
    QI_BLOCK_POINT: {
      id: 'QI_BLOCK_POINT', nameTh: 'สกัดจุดตันเถียนปิดกั้นปราณ', dur: 12,
      status: 'acupointSealed', secondaryStatus: 'silence', qiDrainPct: 0.18,
      descTh: 'สกัดจุดตันเถียนของศัตรู ผนึกการโคจรปราณและการใช้เคล็ดวิชา 2 รอบ พร้อมสลายปราณ 18%'
    },
    WEAKENING_POINT: {
      id: 'WEAKENING_POINT', nameTh: 'สกัดจุดคลายกำลังแขน', dur: 16,
      status: 'weaken', secondaryStatus: 'exposed',
      descTh: 'สกัดจุดคลายพละกำลัง ลดพลังโจมตีกายภาพและวิชาของศัตรูลงอย่างหนักนาน 3 รอบ'
    },
    BLOOD_HALT: {
      id: 'BLOOD_HALT', nameTh: 'สกัดจุดชะลอโลหิตและห้ามเลือด', dur: 10,
      status: 'slow', secondaryStatus: 'healBlock', allyHealPct: 0.18,
      descTh: 'ลดความเร็วเคลื่อนที่และระงับการฟื้นฟูเลือดของศัตรู หรือใช้ห้ามเลือดฟื้นฟูพันธมิตร'
    },
    BLOOD_HALTING_POINT: {
      id: 'BLOOD_HALTING_POINT', nameTh: 'สกัดจุดห้ามเลือดและสะกดกาย', dur: 8,
      status: 'paralyze', secondaryStatus: 'acupointSealed', allyHealPct: 0.18,
      descTh: 'เมื่อใช้ใส่ศัตรูจะสะกดร่างให้เป็นอัมพาต 1 รอบ เมื่อใช้ใส่พันธมิตรจะห้ามเลือดทันทีและฟื้นฟูเลือด 18%'
    }
  });

  COMPOSABLE_ENGINE.executeAcupointStrike = (W, f, caster, target, pointId) => {
    if (!target || !C.alive(target)) return null;
    const ST = STs();
    const tNow = (W && W.t != null) ? W.t : (ST.now || 0);
    const spec = COMPOSABLE_ENGINE.ACUPOINT_STRIKES[pointId] || COMPOSABLE_ENGINE.ACUPOINT_STRIKES.QI_BLOCK_POINT;
    const sideC = f && caster && C.sideOf ? C.sideOf(f, caster.id) : null;
    const sideT = f && C.sideOf ? C.sideOf(f, target.id) : null;
    const sameSide = Boolean(sideC && sideT && sideC === sideT);
    if ((spec.id === 'BLOOD_HALTING_POINT' || spec.id === 'BLOOD_HALT') && sameSide) {
      ST.clearStatus(target, x => x.k === 'bleed' || x.k === 'poison');
      const hm = C.hpMax(target);
      const heal = Math.max(1, Math.round(hm * (spec.allyHealPct || 0.18)));
      C.setHp(target, Math.min(hm, C.hp(target) + heal));
      target.fx = { t: tNow, text: '🪡 ห้ามเลือด +' + heal };
      return { pointId: spec.id, mode: 'ALLY_HEAL', heal };
    }
    ST.addStatus(target, spec.status, spec.dur || 10, null, tNow);
    if (spec.secondaryStatus) ST.addStatus(target, spec.secondaryStatus, spec.dur || 10, null, tNow);
    if (spec.id === 'BLOOD_HALT') ST.addStatus(target, 'BLOOD_HALT', spec.dur || 10, null, tNow);
    if (spec.qiDrainPct && !target.foe && target.cult && target.h && target.h.state) {
      const qm = CULT.qiMax(target);
      target.h.state.qi = Math.max(0, (target.h.state.qi || 0) - qm * spec.qiDrainPct);
    }
    target.fx = { t: tNow, text: '🪡 ' + spec.nameTh + '!' };
    if (caster) caster.lastAcupointStrike = { t: tNow, pointId: spec.id, targetId: target.id, targetX: target.x, targetY: target.y, originX: caster.x, originY: caster.y };
    return { pointId: spec.id, mode: 'ENEMY_SEAL', status: spec.status };
  };

  COMPOSABLE_ENGINE.triggerMeridianOverdrive = (W, f, caster, dur) => {
    if (!caster || caster.dead) return null;
    const ST = STs();
    const tNow = (W && W.t != null) ? W.t : (ST.now || 0);
    const cleanDur = clamp(Number(dur) || 36, 8, 120);
    caster.meridians = caster.meridians || { opened: {}, openedCount: 0, overdriveUntil: 0 };
    caster.meridians.overdriveUntil = tNow + cleanDur;
    caster.meridians.overdriveUsedInFight = true;
    if (ST.applyNamedBuff && !caster.foe) {
      ST.applyNamedBuff(caster, 'meridianOverdrive', cleanDur, tNow, { casterId: caster.id });
    } else {
      ST.addStatus(caster, 'meridianOverdrive', cleanDur, null, tNow);
    }
    ST.dirty(caster);
    caster.fx = { t: tNow, text: '⚡ ชีพจรแปดพิสดารปะทุ!' };
    return caster.meridians;
  };

  /* ---------- Pillar 4: Universal Composable Action Executor & Section 10.1 C01-C12 ---------- */
  COMPOSABLE_ENGINE.executeAction = (W, f, a, t, actionId, params, ctx) => {
    if (!a || !actionId) return { ok: false, bonusDmg: 0, mult: 1.0 };
    params = params || {};
    ctx = ctx || {};
    const ST = STs();
    const tNow = (W && W.t != null) ? W.t : (ST.now || 0);
    let bonusDmg = 0;
    let mult = 1.0;

    switch (actionId) {
      case 'DELAYED_ECHO': {
        if (t && C.alive(t)) {
          const sa = ST.get(a);
          const echoM = params.echoMult || 0.45;
          const echoDmg = Math.max(6, Math.round(Math.max(sa.atk || 40, sa.matk || 40) * echoM * (f && f.serious ? 0.38 : 0.25)));
          ST.addStatus(t, 'delayedEcho', params.delayTicks || 6, { echoDmg, casterId: a.id }, tNow);
          if (f) {
            f.delayedEchoes = f.delayedEchoes || [];
            f.delayedEchoes.push({ triggerAt: tNow + (params.delayTicks || 4), casterId: a.id, targetId: t.id, dmg: echoDmg, label: 'คลื่นสะท้อนเงาอดีต' });
          }
          // Immediate resonance pulse + queued echo
          const immDmg = Math.max(4, Math.round(echoDmg * 0.55));
          C.applyDamage(W, f, a, t, immDmg, 'คลื่นสะท้อนเงา');
          bonusDmg += immDmg;
          a.lastDelayedEcho = { t: tNow, targetId: t.id, dmg: immDmg, queuedDmg: echoDmg };
        }
        break;
      }
      case 'HEART_DEMON_EDGE_SCALING': {
        const hd = (!a.foe && a.h && a.h.state) ? (a.h.state.heartDemon || 0) : 25;
        const missingHp = 1 - hpFrac(a);
        mult = 1 + clamp(hd * 0.008 + missingHp * 0.28, 0.12, 0.65);
        if (hd >= 20 && ST.applyNamedBuff && !a.foe) {
          ST.applyNamedBuff(a, 'asuraBloodFrenzy', 24, tNow, { casterId: a.id });
        }
        a.lastHeartDemonScaling = { t: tNow, heartDemon: hd, mult: +mult.toFixed(3) };
        break;
      }
      case 'SHATTER_SHIELD': {
        if (t && C.alive(t)) {
          const sh = shieldOf(t);
          const shVal = sh ? sh.amt : 0;
          if (shVal <= 0) break;
          ST.clearStatus(t, x => x.k === 'shield' || x.k === 'guardUp');
          if (t.shieldBp) t.shieldBp = 0;
          ST.addStatus(t, 'armorbreak', 12, null, tNow);
          const shatterBurst = Math.max(8, Math.round(shVal * 0.65));
          C.applyDamage(W, f, a, t, shatterBurst, 'ทลายโล่คุ้มกาย');
          bonusDmg += shatterBurst;
          a.lastShieldShatter = { t: tNow, targetId: t.id, shatteredShield: shVal, bonusDmg: shatterBurst };
        }
        break;
      }
      case 'BONUS_TRUE_DMG': {
        if (t && C.alive(t)) {
          const sa = ST.get(a);
          const trueMult = params.trueDmgMult || 0.28;
          const trueDmg = Math.max(8, Math.round(Math.max(sa.atk || 40, sa.matk || 40) * trueMult));
          C.setHp(t, Math.max(1, C.hp(t) - trueDmg));
          t.fx = { t: tNow, text: '⚡ ดาเมจแท้จริง -' + trueDmg };
          bonusDmg += trueDmg;
          a.lastTrueDmg = { t: tNow, targetId: t.id, trueDmg };
        }
        break;
      }
      case 'OVERHEAT_COOLDOWN_TRADE': {
        mult = params.overheatMult || 1.32;
        if (!a.foe && a.cult && a.cult.path === 'MECH_PUPPET' && CULT.ensureMechState) {
          const ms = CULT.ensureMechState(a);
          ms.heat = clamp((ms.heat || 0) + 18, 0, 100);
          ms.charge = clamp((ms.charge || 0) + 25, 0, 100);
        }
        if (a.act && a.act.ctx && a.act.ctx.cds && params.skillId) {
          a.act.ctx.cds[params.skillId] = (a.act.ctx.cds[params.skillId] || tNow) + (params.extraCd || 4);
        }
        if (ST.applyNamedBuff && !a.foe) ST.applyNamedBuff(a, 'puppetOverclock', 24, tNow, { casterId: a.id });
        a.lastOverheatTrade = { t: tNow, mult };
        break;
      }
      case 'PUPPET_SYMBIOSIS_PULSE': {
        if (!a.foe && a.cult && CULT.ensureMechState) {
          const ms = CULT.ensureMechState(a);
          ms.integrity = clamp((ms.integrity || 50) + 15, 0, 100);
          ms.constructReadiness = ms.integrity;
        }
        if (ST.applyNamedBuff && !a.foe) ST.applyNamedBuff(a, 'puppetOverclock', 28, tNow, { casterId: a.id });
        if (t && C.alive(t)) {
          const sa = ST.get(a);
          const pulseDmg = Math.max(8, Math.round(Math.max(sa.atk || 40, sa.matk || 40) * 0.38));
          C.applyDamage(W, f, a, t, pulseDmg, 'คลื่นประสานจักรกล');
          bonusDmg += pulseDmg;
        }
        a.lastPuppetPulse = { t: tNow, bonusDmg };
        break;
      }
      case 'RESTORE_QI_PCT': {
        if (!a.foe && a.cult && a.h && a.h.state && !ST.has(a, 'stygianFreeze', tNow)) {
          const qm = CULT.qiMax(a);
          const pct = params.qiRestorePct || params.qiPct || 0.22;
          const gain = Math.round(qm * pct);
          a.h.state.qi = Math.min(qm, (a.h.state.qi || 0) + gain);
          a.lastQiRestore = { t: tNow, gain, pct };
        }
        break;
      }
      case 'COMBO_FINISHER': {
        const hadPrimer = ST.has(a, 'comboReady', tNow) || (ST.hasBuff && ST.hasBuff(a, 'comboReady', tNow));
        const chain = Math.min(4, (a._comboChainCount || 0) + (hadPrimer ? 1 : 0));
        mult = 1 + (hadPrimer ? 0.28 : 0.14) + chain * 0.08;
        if (hadPrimer) ST.clearBuff(a, 'comboReady');
        a._comboChainCount = 0;
        if (t && C.alive(t) && COMPOSABLE_ENGINE.totalMarksOn(t, tNow) > 0) {
          const det = COMPOSABLE_ENGINE.detonateMarks(W, f, a, t, { bonusPerStack: 0.34 });
          bonusDmg += det.bonusDmg || 0;
        }
        a.lastComboFinisher = { t: tNow, chain, mult: +mult.toFixed(3), bonusDmg };
        break;
      }
      case 'APPLY_TAUNT': {
        if (t && C.alive(t)) {
          ST.addStatus(t, 'taunted', params.dur || 10, { taunterId: a.id }, tNow);
          if (t.act && t.act.ctx) t.act.ctx.target = a.id;
          t.fx = { t: tNow, text: '💢 ถูกยั่วยุ!' };
        }
        break;
      }
      case 'DISPLACE_KNOCKBACK':
      case 'DISPLACE_PULL':
      case 'DISPLACE_VACUUM':
      case 'KNOCKBACK_TARGET':
      case 'PULL_VACUUM': {
        if (t && Number.isFinite(t.x) && Number.isFinite(a.x)) {
          const dx = t.x - a.x, dy = t.y - a.y, dist = Math.max(0.1, Math.hypot(dx, dy));
          const isKnockback = actionId === 'DISPLACE_KNOCKBACK' || actionId === 'KNOCKBACK_TARGET';
          const step = isKnockback ? (params.dist || 1.8) : -(params.dist || 1.4);
          const rawX = t.x + (dx / dist) * step;
          const rawY = t.y + (dy / dist) * step;
          const proj = C.projectSafePosition(W, t.x, t.y, rawX, rawY);
          t.x = proj.x;
          t.y = proj.y;
          const tTac = C.ensureUnitTac(t);
          if (isKnockback) { tTac.closedOnBy = null; t._closedOnBy = null; }
          if (t.act && t.act.ctx && t.act.ctx.channeling && Math.abs(step) >= 1.0) {
            C.interruptChannel(W, f, t, isKnockback ? 'ถูกซัดกระเด็นเสียหลัก' : 'ถูกแรงดึงปราณกระชาก', a);
          }
          if (proj.hitObstacle && isKnockback && C.alive(t)) {
            const wallDmg = Math.max(6, Math.round(C.hpMax(t) * 0.06));
            C.applyDamage(W, f, a, t, wallDmg, 'กระแทกสิ่งกีดขวาง');
            bonusDmg += wallDmg;
          }
          a.lastDisplacement = { t: tNow, kind: actionId, targetId: t.id, hitObstacle: proj.hitObstacle };
        }
        break;
      }
      case 'POISE_BREAK': {
        if (t && C.alive(t)) {
          t._poiseGauge = Math.max(0, (t._poiseGauge == null ? 100 : t._poiseGauge) - (params.poiseDmg || 55));
          if (t._poiseGauge <= 0) {
            t._poiseGauge = 100;
            ST.addStatus(t, 'poiseBroken', 10, null, tNow);
            if (!(t._ccImmuneUntil && tNow < t._ccImmuneUntil)) ST.addStatus(t, 'stun', 4, null, tNow);
            t.fx = { t: tNow, text: '💥 เสียหลักเกราะแตก!' };
          }
        }
        break;
      }
      case 'CLEANSE_TO_POWER': {
        const allies = f ? C.alliesOf(W, f, a.id).filter(C.alive) : [a];
        let totalCleansed = 0;
        for (const al of allies) {
          const before = al.sx ? al.sx.length : 0;
          ST.clearStatus(al, x => COMPOSABLE_ENGINE.DEBUFF_KEYS.includes(x.k));
          totalCleansed += Math.max(0, before - (al.sx ? al.sx.length : 0));
        }
        const stacks = clamp(Math.max(1, totalCleansed), 1, 5);
        ST.addStatus(a, 'shield', 16, { amt: Math.round(C.hpMax(a) * 0.10 * stacks) }, tNow);
        if (ST.applyNamedBuff && !a.foe) ST.applyNamedBuff(a, 'fervorMight', 20, tNow, { casterId: a.id });
        mult = 1 + Math.min(0.40, stacks * 0.08);
        break;
      }
      case 'CONTAGION_SPREAD': {
        if (t && f) COMPOSABLE_ENGINE.spreadContagionOnDeath(W, f, a, t);
        break;
      }
      case 'DEPLOY_DOMAIN': {
        if (f) COMPOSABLE_ENGINE.deployDomain(W, f, a, params.domainId || 'DOMAIN_ASTRAL_STARFIELD', params.dur || 24);
        break;
      }
      case 'ACUPOINT_SEAL': {
        if (t) COMPOSABLE_ENGINE.executeAcupointStrike(W, f, a, t, params.acupointId || 'QI_BLOCK_POINT');
        break;
      }
      case 'MERIDIAN_OVERDRIVE': {
        COMPOSABLE_ENGINE.triggerMeridianOverdrive(W, f, a, params.dur || 36);
        break;
      }
      case 'MASS_ABSORPTION': {
        const shAmt = Math.max(12, Math.round(C.hpMax(a) * 0.22));
        ST.addStatus(a, 'shield', 16, { amt: shAmt }, tNow);
        if (ST.applyNamedBuff && !a.foe) ST.applyNamedBuff(a, 'massGuard', 20, tNow, { casterId: a.id });
        if (CULT && CULT.GRAND_DAO_MECHANICS && CULT.GRAND_DAO_MECHANICS.applyGravityField) {
          CULT.GRAND_DAO_MECHANICS.applyGravityField(W, f, a, t, { free: true, ignoreCooldown: true });
        }
        if (t && C.alive(t)) {
          const isBoss = !!(t.isBoss || t.boss || t.rank === 'BOSS' || (t.tier && t.tier >= 7 && t.foe));
          if (!isBoss) ST.addStatus(t, 'gravityCrush', 10, null, tNow);
          else ST.addStatus(t, 'slow', 8, null, tNow);
          const sa = ST.get(a);
          const mDmg = Math.min(Math.max(8, Math.round(Math.max(sa.atk || 40, sa.def || 40) * 0.30)), Math.max(14, Math.round((t ? C.stageRefHp(t) : 200) * 0.22)));
          C.applyDamage(W, f, a, t, mDmg, 'ดูดกลืนแรงกระแทกสะท้อนมวล');
          bonusDmg += mDmg;
        }
        a.lastMassAbsorption = { t: tNow, shield: shAmt, bonusDmg };
        break;
      }
      case 'SONIC_TEMPO_BREAK': {
        if (ST.applyNamedBuff && !a.foe) ST.applyNamedBuff(a, 'sonicHarmonyAura', 20, tNow, { casterId: a.id });
        if (t && C.alive(t)) {
          ST.addStatus(t, 'tempoBreak', 12, null, tNow);
          if (t.act && t.act.ctx && t.act.ctx.cds) {
            for (const skId of Object.keys(t.act.ctx.cds)) {
              t.act.ctx.cds[skId] = (t.act.ctx.cds[skId] || tNow) + 4;
            }
          }
          if (t.act && t.act.ctx && t.act.ctx.channeling) {
            C.interruptChannel(W, f, t, 'คลื่นเสียงสลายจังหวะร่าย', a);
          }
          const sa = ST.get(a);
          const sDmg = Math.min(Math.max(8, Math.round((sa.matk || 45) * 0.32)), Math.max(14, Math.round((t ? C.stageRefHp(t) : 200) * 0.22)));
          C.applyDamage(W, f, a, t, sDmg, 'คลื่นเสียงสลายคูลดาวน์');
          bonusDmg += sDmg;
        }
        a.lastSonicTempoBreak = { t: tNow, targetId: t ? t.id : null, bonusDmg };
        break;
      }
      case 'MERIDIAN_SEAL': {
        if (t && C.alive(t)) {
          ST.addStatus(t, 'meridianSeal', 12, null, tNow);
          ST.addStatus(t, 'acupointSealed', 10, null, tNow);
          if (!t.foe && t.cult && t.h && t.h.state) {
            const qm = CULT.qiMax(t);
            t.h.state.qi = Math.max(0, (t.h.state.qi || 0) - Math.round(qm * 0.18));
          }
          const sa = ST.get(a);
          const nDmg = Math.min(Math.max(8, Math.round(Math.max(sa.atk || 40, sa.matk || 40) * 0.32)), Math.max(14, Math.round((t ? C.stageRefHp(t) : 200) * 0.22)));
          C.applyDamage(W, f, a, t, nDmg, 'เข็มปิดชีพจรสะกดลมปราณ');
          bonusDmg += nDmg;
          t.fx = { t: tNow, text: '🪡 ผนึกชีพจรปราณ!' };
        }
        a.lastMeridianSeal = { t: tNow, targetId: t ? t.id : null, bonusDmg };
        break;
      }
      case 'VOID_POCKET_DEFENSE': {
        const shAmt = Math.max(12, Math.round(C.hpMax(a) * 0.20));
        ST.addStatus(a, 'shield', 16, { amt: shAmt }, tNow);
        if (ST.applyNamedBuff && !a.foe) ST.applyNamedBuff(a, 'astralMirage', 18, tNow, { casterId: a.id });
        if (t && C.alive(t)) {
          ST.addStatus(t, 'voidRiftTear', 12, { per: 0.018, src: a.id }, tNow);
          const sa = ST.get(a);
          const vDmg = Math.min(Math.max(8, Math.round((sa.matk || 45) * 0.35)), Math.max(14, Math.round((t ? C.stageRefHp(t) : 200) * 0.22)));
          C.applyDamage(W, f, a, t, vDmg, 'ม่านมิติสะท้อนรอยแยกสุญญากาศ');
          bonusDmg += vDmg;
        }
        a.lastVoidPocketDefense = { t: tNow, shield: shAmt, bonusDmg };
        break;
      }
      case 'GU_SOUL_LEECH': {
        if (t && C.alive(t)) {
          ST.addStatus(t, 'guLeech', 14, { per: 0.022, src: a.id }, tNow);
          COMPOSABLE_ENGINE.applyMark(W, f, a, t, 'venomSeed', 1, 14);
          const sa = ST.get(a);
          const gDmg = Math.min(Math.max(8, Math.round(Math.max(sa.atk || 40, sa.matk || 45) * 0.34)), Math.max(14, Math.round((t ? C.stageRefHp(t) : 200) * 0.22)));
          C.applyDamage(W, f, a, t, gDmg, 'หนอนกู่สูบวิญญาณ');
          bonusDmg += gDmg;
          const heal = Math.max(4, Math.round(gDmg * 0.45));
          C.setHp(a, Math.min(C.hpMax(a), C.hp(a) + heal));
          if (!a.foe && a.cult && a.h && a.h.state) {
            const qm = CULT.qiMax(a);
            a.h.state.qi = Math.min(qm, (a.h.state.qi || 0) + Math.round(qm * 0.14));
          }
        }
        a.lastGuSoulLeech = { t: tNow, targetId: t ? t.id : null, bonusDmg };
        break;
      }
      case 'STAR_FATE_REVERSAL': {
        if (ST.applyNamedBuff && !a.foe) ST.applyNamedBuff(a, 'starDestinyWard', 20, tNow, { casterId: a.id });
        ST.clearStatus(a, x => ['blind', 'weaken', 'slow', 'exposed'].includes(x.k));
        mult = 1.25;
        if (t && C.alive(t)) {
          COMPOSABLE_ENGINE.applyMark(W, f, a, t, 'starSeal', 2, 16);
          const sa = ST.get(a);
          const stDmg = Math.min(Math.max(8, Math.round((sa.matk || 45) * 0.34)), Math.max(14, Math.round((t ? C.stageRefHp(t) : 200) * 0.22)));
          C.applyDamage(W, f, a, t, stDmg, 'พลิกชะตาดาราพยากรณ์');
          bonusDmg += stDmg;
        }
        a.lastStarFateReversal = { t: tNow, mult, bonusDmg };
        break;
      }
      case 'BODHI_KARMA_AEGIS': {
        const allies = f ? C.alliesOf(W, f, a.id).filter(C.alive) : [a];
        allies.forEach(al => {
          const ahm = C.hpMax(al);
          ST.addStatus(al, 'shield', 16, { amt: Math.round(ahm * 0.18) }, tNow);
          if (ST.applyNamedBuff && !al.foe) ST.applyNamedBuff(al, 'bodhiGrace', 20, tNow, { casterId: a.id });
          ST.clearStatus(al, x => ['curse', 'fear', 'poison', 'bleed'].includes(x.k));
        });
        if (t && C.alive(t)) {
          const sa = ST.get(a);
          const bDmg = Math.min(Math.max(8, Math.round((sa.matk || 45) * 0.30)), Math.max(14, Math.round((t ? C.stageRefHp(t) : 200) * 0.22)));
          C.applyDamage(W, f, a, t, bDmg, 'เกราะบัวทองสะท้อนวิบาก');
          bonusDmg += bDmg;
        }
        a.lastBodhiKarmaAegis = { t: tNow, bonusDmg };
        break;
      }
      case 'WEATHER_THUNDER_CALL': {
        if (ST.applyNamedBuff && !a.foe) ST.applyNamedBuff(a, 'weatherConduct', 20, tNow, { casterId: a.id });
        const wKind = (W && W.weather && (W.weather.kind || W.weather)) || 'clear';
        const wBonus = ['storm', 'thunder_tempest', 'rain', 'snow'].includes(wKind) ? 1.35 : 1.12;
        if (t && C.alive(t)) {
          const sa = ST.get(a);
          const wDmg = Math.min(Math.max(10, Math.round((sa.matk || 45) * 0.38 * wBonus)), Math.max(14, Math.round((t ? C.stageRefHp(t) : 200) * 0.22)));
          C.applyDamage(W, f, a, t, wDmg, 'อัญเชิญสายฟ้าสวรรค์ผสานดินฟ้า');
          ST.addStatus(t, 'paralyze', 8, null, tNow);
          bonusDmg += wDmg;
        }
        a.lastWeatherThunderCall = { t: tNow, weather: wKind, bonusDmg };
        break;
      }
      case 'CONTRACT_FORECLOSURE': {
        if (t && C.alive(t)) {
          ST.addStatus(t, 'contractDefault', 14, null, tNow);
          ST.addStatus(t, 'exposed', 12, null, tNow);
          const sa = ST.get(a);
          const cDmg = Math.min(Math.max(10, Math.round(Math.max(sa.atk || 40, sa.matk || 45) * 0.38)), Math.max(14, Math.round((t ? C.stageRefHp(t) : 200) * 0.22)));
          C.applyDamage(W, f, a, t, cDmg, 'บังคับคดีริบปราณผิดสัญญา');
          bonusDmg += cDmg;
        }
        a.lastContractForeclosure = { t: tNow, targetId: t ? t.id : null, bonusDmg };
        break;
      }
      case 'LEYLINE_EARTH_SPIKE': {
        if (ST.applyNamedBuff && !a.foe) ST.applyNamedBuff(a, 'leylineBastion', 20, tNow, { casterId: a.id });
        if (t && C.alive(t)) {
          ST.addStatus(t, 'armorbreak', 12, null, tNow);
          ST.addStatus(t, 'slow', 10, null, tNow);
          const sa = ST.get(a);
          const lDmg = Math.min(Math.max(10, Math.round(Math.max(sa.atk || 40, sa.matk || 45) * 0.36)), Math.max(14, Math.round((t ? C.stageRefHp(t) : 200) * 0.22)));
          C.applyDamage(W, f, a, t, lDmg, 'หนามปฐพีชีพจรมังกร');
          bonusDmg += lDmg;
        }
        a.lastLeylineEarthSpike = { t: tNow, bonusDmg };
        break;
      }
      case 'ATAVISM_FRENZY_BITE': {
        if (ST.applyNamedBuff && !a.foe) ST.applyNamedBuff(a, 'atavismFrenzy', 20, tNow, { casterId: a.id });
        mult = 1.24;
        if (t && C.alive(t)) {
          ST.addStatus(t, 'bleed', 12, { per: 0.020, src: a.id }, tNow);
          const sa = ST.get(a);
          const bDmg = Math.min(Math.max(10, Math.round((sa.atk || 45) * 0.40)), Math.max(14, Math.round((t ? C.stageRefHp(t) : 200) * 0.22)));
          C.applyDamage(W, f, a, t, bDmg, 'เขี้ยวเทพอสูรบรรพกาลขย้ำ');
          bonusDmg += bDmg;
          C.setHp(a, Math.min(C.hpMax(a), C.hp(a) + Math.max(4, Math.round(bDmg * 0.30))));
        }
        a.lastAtavismFrenzyBite = { t: tNow, mult, bonusDmg };
        break;
      }
      case 'TEMPORAL_SAND_REWIND': {
        if (ST.applyNamedBuff && !a.foe) ST.applyNamedBuff(a, 'temporalHaste', 20, tNow, { casterId: a.id });
        if (a.act && a.act.ctx && a.act.ctx.cds) {
          for (const skId of Object.keys(a.act.ctx.cds)) {
            a.act.ctx.cds[skId] = Math.max(0, (a.act.ctx.cds[skId] || 0) - 4);
          }
        }
        const hm = C.hpMax(a);
        C.setHp(a, Math.min(hm, C.hp(a) + Math.max(5, Math.round(hm * 0.14))));
        if (!a.foe && a.cult && a.h && a.h.state) {
          const qm = CULT.qiMax(a);
          a.h.state.qi = Math.min(qm, (a.h.state.qi || 0) + Math.round(qm * 0.14));
        }
        if (t && C.alive(t)) {
          const sa = ST.get(a);
          const tmDmg = Math.min(Math.max(8, Math.round((sa.matk || 45) * 0.32)), Math.max(14, Math.round((t ? C.stageRefHp(t) : 200) * 0.22)));
          C.applyDamage(W, f, a, t, tmDmg, 'ย้อนทรายกาลเวลาสะบั้น');
          bonusDmg += tmDmg;
        }
        a.lastTemporalSandRewind = { t: tNow, bonusDmg };
        break;
      }
      case 'IMPERIAL_INK_DECREE': {
        if (ST.applyNamedBuff && !a.foe) ST.applyNamedBuff(a, 'literatiDecree', 20, tNow, { casterId: a.id });
        if (t && C.alive(t)) {
          ST.addStatus(t, 'silence', 8, null, tNow);
          ST.addStatus(t, 'mdefbreak', 12, null, tNow);
          const sa = ST.get(a);
          const iDmg = Math.min(Math.max(8, Math.round((sa.matk || 45) * 0.35)), Math.max(14, Math.round((t ? C.stageRefHp(t) : 200) * 0.22)));
          C.applyDamage(W, f, a, t, iDmg, 'อักษรราชโองการสวรรค์สะกด');
          bonusDmg += iDmg;
        }
        a.lastImperialInkDecree = { t: tNow, bonusDmg };
        break;
      }
      case 'MARIONETTE_SOUL_SWAP': {
        if (ST.applyNamedBuff && !a.foe) ST.applyNamedBuff(a, 'marionetteLink', 22, tNow, { casterId: a.id });
        if (t && C.alive(t)) {
          const otherEnemy = C.enemies(W, f, a.id).find(e => e && e.id !== t.id && C.alive(e));
          if (otherEnemy) {
            ST.addStatus(t, 'tetheredEnemy', 16, { linkedToId: otherEnemy.id, shareRatio: 0.30 }, tNow);
            ST.addStatus(otherEnemy, 'tetheredEnemy', 16, { linkedToId: t.id, shareRatio: 0.25 }, tNow);
          } else {
            ST.addStatus(a, 'tetheredEnemy', 16, { linkedToId: t.id, shareRatio: 0.30 }, tNow);
          }
          ST.addStatus(t, 'weaken', 12, null, tNow);
          const sa = ST.get(a);
          const mDmg = Math.min(Math.max(8, Math.round((sa.matk || 45) * 0.34)), Math.max(14, Math.round((t ? C.stageRefHp(t) : 200) * 0.22)));
          C.applyDamage(W, f, a, t, mDmg, 'เชิดหุ่นสลับวิญญาณ');
          bonusDmg += mDmg;
        }
        a.lastMarionetteSoulSwap = { t: tNow, bonusDmg };
        break;
      }
      case 'CHAOS_ELEMENT_SHATTER': {
        if (ST.applyNamedBuff && !a.foe) ST.applyNamedBuff(a, 'chaosEntropyShield', 20, tNow, { casterId: a.id });
        if (t && C.alive(t)) {
          ST.addStatus(t, 'entropyDecay', 14, { per: 0.022, src: a.id }, tNow);
          ST.clearStatus(t, x => SKs().STATUS[x.k] && SKs().STATUS[x.k].isBuff);
          if (Array.isArray(t.buffs)) {
            t.buffs = t.buffs.filter(b => !b || b.kind === 'debuff' || b.kind === 'food');
            if (ST.dirtyStatus) ST.dirtyStatus(t);
          }
          const sa = ST.get(a);
          const rawCh = Math.min(Math.max(10, Math.round(Math.max(sa.atk || 45, sa.matk || 45) * 0.38)), Math.max(14, Math.round((t ? C.stageRefHp(t) : 200) * 0.22)));
          const chDmg = Math.min(rawCh, Math.max(12, Math.round(C.stageRefHp(t) * 0.22)));
          C.applyProcDamage(W, f, a, t, chDmg, 'ปราณโกลาหลทลายเบญจธาตุ');
          bonusDmg += chDmg;
        }
        a.lastChaosElementShatter = { t: tNow, bonusDmg };
        break;
      }
      case 'IAI_ZERO_QI_SLASH': {
        if (ST.applyNamedBuff && !a.foe) ST.applyNamedBuff(a, 'parryCounter', 20, tNow, { casterId: a.id });
        if (a.cult && a.cult.path === 'SHADOW_SAMURAI' && a.h && a.h.state) a.h.state.qi = 0;
        if (t && C.alive(t)) {
          ST.clearStatus(t, x => x.k === 'shield');
          ST.addStatus(t, 'bleed', 12, { per: 0.020, src: a.id }, tNow);
          const sa = ST.get(a);
          const rawIai = Math.min(Math.max(14, Math.round((sa.atk || 55) * 0.46)), Math.max(14, Math.round((t ? C.stageRefHp(t) : 200) * 0.22)));
          const iaiDmg = Math.min(rawIai, Math.max(14, Math.round(C.stageRefHp(t) * 0.22)));
          C.applyProcDamage(W, f, a, t, iaiDmg, 'เพลงดาบอิไอไร้เงาผ่าเกราะ');
          bonusDmg += iaiDmg;
        }
        a.lastIaiZeroQiSlash = { t: tNow, bonusDmg };
        break;
      }
      case 'SPAWN_SHADOW_CLONE': {
        a._shadowClones = Math.min(3, (a._shadowClones || 0) + 1);
        if (ST.applyNamedBuff && !a.foe) ST.applyNamedBuff(a, 'shadowClone', 24, tNow, { casterId: a.id });
        else ST.addStatus(a, 'shadowClone', 24, null, tNow);
        if (t && C.alive(t)) {
          ST.addStatus(t, 'blind', 8, null, tNow);
          const sa = ST.get(a);
          const shDmg = Math.min(Math.max(8, Math.round((sa.atk || 45) * 0.28)), Math.max(14, Math.round((t ? C.stageRefHp(t) : 200) * 0.22)));
          C.applyDamage(W, f, a, t, shDmg, 'ร่างแยกเงาลอบสังหาร');
          bonusDmg += shDmg;
        }
        a.lastSpawnShadowClone = { t: tNow, clones: a._shadowClones, bonusDmg };
        break;
      }
      case 'MUDRA_EXPLOSIVE_SEAL': {
        if (ST.applyNamedBuff && !a.foe) ST.applyNamedBuff(a, 'substitutionReady', 28, tNow, { casterId: a.id });
        else ST.addStatus(a, 'substitutionReady', 28, null, tNow);
        if (t && C.alive(t)) {
          ST.addStatus(t, 'burn', 12, { per: 0.018, src: a.id }, tNow);
          const sa = ST.get(a);
          const mDmg = Math.max(10, Math.round(Math.max(sa.matk || 48, sa.atk || 42) * 0.36));
          C.applyDamage(W, f, a, t, mDmg, 'ค่ายกลยันต์ระเบิดประสานมุทรา');
          bonusDmg += mDmg;
        }
        a.lastMudraExplosiveSeal = { t: tNow, bonusDmg };
        break;
      }
      case 'SUMMON_DEITY_PROJECTION': {
        let scaleMult = 1.25;
        if (CULT && CULT.HIGHER_REALMS_PANTHEON) {
          const inv = CULT.HIGHER_REALMS_PANTHEON.invokeDivineManifestation(W, f, a, t, 'SUMMON');
          if (inv && inv.combatPowerMult) scaleMult = inv.combatPowerMult;
        }
        if (ST.applyNamedBuff && !a.foe) ST.applyNamedBuff(a, 'divineResonance', 24, tNow, { casterId: a.id });
        if (t && C.alive(t)) {
          const sa = ST.get(a);
          const dDmg = Math.max(12, Math.round(Math.max(sa.matk || 50, sa.atk || 45) * 0.34 * scaleMult));
          C.applyDamage(W, f, a, t, dDmg, 'อัญเชิญเงาทวยเทพเบื้องบน');
          bonusDmg += dDmg;
        }
        a.lastSummonDeityProjection = { t: tNow, scaleMult, bonusDmg };
        break;
      }
      case 'ENTER_AVATAR_TRANCE': {
        let scaleMult = 1.30;
        if (CULT && CULT.HIGHER_REALMS_PANTHEON) {
          const inv = CULT.HIGHER_REALMS_PANTHEON.invokeDivineManifestation(W, f, a, t, 'POSSESSION');
          if (inv && inv.combatPowerMult) scaleMult = inv.combatPowerMult;
        }
        if (ST.applyNamedBuff && !a.foe) ST.applyNamedBuff(a, 'divineResonance', 26, tNow, { casterId: a.id });
        const hm = C.hpMax(a);
        const hAmt = Math.max(6, Math.round(hm * 0.12));
        C.setHp(a, Math.min(hm, C.hp(a) + hAmt));
        if (t && C.alive(t)) {
          const sa = ST.get(a);
          const avDmg = Math.min(Math.max(12, Math.round(Math.max(sa.atk || 50, sa.matk || 50) * 0.36 * scaleMult)), Math.max(14, Math.round((t ? C.stageRefHp(t) : 200) * 0.22)));
          C.applyDamage(W, f, a, t, avDmg, 'เทวะประทับร่างจำแลงอวตาร');
          bonusDmg += avDmg;
        }
        a.lastEnterAvatarTrance = { t: tNow, scaleMult, bonusDmg, healAmt: hAmt };
        break;
      }
      case 'BORROW_COSMIC_LAW': {
        if (CULT && CULT.HIGHER_REALMS_PANTHEON) {
          CULT.HIGHER_REALMS_PANTHEON.invokeDivineManifestation(W, f, a, t, 'CHANNEL');
        }
        if (ST.applyNamedBuff && !a.foe) ST.applyNamedBuff(a, 'divineResonance', 22, tNow, { casterId: a.id });
        if (t && C.alive(t)) {
          ST.addStatus(t, 'meridianSeal', 10, null, tNow);
          const sa = ST.get(a);
          const bwDmg = Math.min(Math.max(11, Math.round(Math.max(sa.atk || 48, sa.matk || 48) * 0.35)), Math.max(14, Math.round((t ? C.stageRefHp(t) : 200) * 0.22)));
          C.applyDamage(W, f, a, t, bwDmg, 'ยืมกฎฟ้าพิพากษาชีพจร');
          bonusDmg += bwDmg;
        }
        a.lastBorrowCosmicLaw = { t: tNow, bonusDmg };
        break;
      }
      case 'ELDRITCH_SANITY_BLAST': {
        if (ST.applyNamedBuff && !a.foe) ST.applyNamedBuff(a, 'sanityStrain', 22, tNow, { casterId: a.id });
        if (t && C.alive(t)) {
          ST.addStatus(t, 'fear', 8, null, tNow);
          ST.addStatus(t, 'voidRiftTear', 12, { per: 0.020, src: a.id }, tNow);
          const sa = ST.get(a);
          const elDmg = Math.min(Math.max(12, Math.round((sa.matk || 52) * 0.42)), Math.max(14, Math.round((t ? C.stageRefHp(t) : 200) * 0.22)));
          /* JS2 v3.7.0a: removed direct C.setHp bypass in favor of C.applyProcDamage */
          C.applyDamage(W, f, a, t, Math.round(elDmg * 0.50), 'คลื่นวิปลาสนอกมิติทะลุเกราะ');
          bonusDmg += elDmg;
        }
        a.lastEldritchSanityBlast = { t: tNow, bonusDmg };
        break;
      }
      case 'KHMER_YANTRA_WARD': {
        const yShield = Math.max(14, Math.round(C.hpMax(a) * 0.24));
        ST.addStatus(a, 'shield', 18, { amt: yShield }, tNow);
        if (ST.applyNamedBuff && !a.foe) ST.applyNamedBuff(a, 'ironSkin', 22, tNow, { casterId: a.id });
        if (t && C.alive(t)) {
          ST.addStatus(t, 'guLeech', 12, { per: 0.018, src: a.id }, tNow);
          const sa = ST.get(a);
          const yDmg = Math.max(9, Math.round(Math.max(sa.matk || 45, sa.atk || 45) * 0.30));
          C.applyDamage(W, f, a, t, yDmg, 'มหาเวทย์อาคมคงกระพัน');
          bonusDmg += yDmg;
        }
        a.lastKhmerYantraWard = { t: tNow, shield: yShield, bonusDmg };
        break;
      }
      case 'DEVOUR_ESSENCE_BITE': {
        let healAmt = 0;
        a._boneArmorHp = Math.max(18, Math.round(C.hpMax(a) * 0.25));
        if (ST.applyNamedBuff && !a.foe) ST.applyNamedBuff(a, 'boneArmor', 24, tNow, { casterId: a.id });
        if (t && C.alive(t)) {
          ST.addStatus(t, 'armorbreak', 12, null, tNow);
          const sa = ST.get(a);
          const dvDmg = Math.min(Math.max(11, Math.round((sa.atk || 50) * 0.36)), Math.max(14, Math.round((t ? C.stageRefHp(t) : 200) * 0.22)));
          C.applyDamage(W, f, a, t, dvDmg, 'กลืนกินสรีระหลอมอวัยวะเร้นลับ');
          bonusDmg += dvDmg;
          const dvHeal = Math.max(5, Math.round(dvDmg * 0.45));
          C.setHp(a, Math.min(C.hpMax(a), C.hp(a) + dvHeal));
          healAmt += dvHeal;
        }
        a.lastDevourEssenceBite = { t: tNow, bonusDmg, healAmt };
        break;
      }
      case 'GRAVE_CORPSE_DETONATE': {
        const usedCorpses = (f && (f._unconsumedCorpses || 0) > 0) ? Math.min(2, f._unconsumedCorpses) : 0;
        if (usedCorpses > 0) f._unconsumedCorpses -= usedCorpses;
        const corpseBonus = usedCorpses * 0.14;
        const baseGraveBonus = (W && Array.isArray(W.graveyard)) ? Math.min(0.35, W.graveyard.length * 0.02) : 0.10;
        const graveBonus = Math.min(0.65, baseGraveBonus + corpseBonus);
        a._boneArmorHp = Math.max(18, Math.round(C.hpMax(a) * (0.25 + graveBonus * 0.5)));
        if (ST.applyNamedBuff && !a.foe) ST.applyNamedBuff(a, 'boneArmor', 24, tNow, { casterId: a.id });
        if (t && C.alive(t)) {
          ST.addStatus(t, 'fear', 8, null, tNow);
          const sa = ST.get(a);
          const grCap = Math.max(14, Math.round((t ? C.stageRefHp(t) : 200) * (0.14 + usedCorpses * 0.04)));
          const grDmg = Math.min(Math.max(11, Math.round((sa.matk || 48) * (0.35 + graveBonus))), grCap);
          C.applyDamage(W, f, a, t, grDmg, 'ระเบิดซากศพเพลิงวิญญาณสุสาน');
          bonusDmg += grDmg;
        }
        a.lastGraveCorpseDetonate = { t: tNow, bonusDmg, usedCorpses };
        break;
      }
      case 'TRUE_PIERCE_DMG': {
        if (t && C.alive(t)) {
          const sa = ST.get(a);
          const pierceMult = (params.bonusStats && params.bonusStats.atkPct) ? (0.28 + params.bonusStats.atkPct) : (params.trueDmgMult || 0.32);
          const pDmg = Math.min(Math.max(8, Math.round(Math.max(sa.atk || 40, sa.matk || 40) * pierceMult)), Math.max(14, Math.round((t ? C.stageRefHp(t) : 200) * 0.22)));
          C.applyDamage(W, f, a, t, pDmg, 'ปราณเจาะเกราะแท้จริง');
          bonusDmg += pDmg;
          a.lastTruePierceDmg = { t: tNow, targetId: t.id, bonusDmg: pDmg };
        }
        break;
      }
      case 'GRANT_BARRIER': {
        const shPct = (params.bonusStats && params.bonusStats.defPct) ? (0.16 + params.bonusStats.defPct) : (params.shieldPct || 0.20);
        const shAmt = Math.max(12, Math.round(C.hpMax(a) * shPct));
        ST.addStatus(a, 'shield', params.dur || 16, { amt: shAmt }, tNow);
        a.lastGrantBarrier = { t: tNow, shield: shAmt };
        break;
      }
      case 'APPLY_MARK': {
        if (t && C.alive(t)) {
          const mKind = params.markKind || (a.cult && a.cult.path === 'ASTRO_DIVINATION' ? 'starSeal' : 'daoMark');
          COMPOSABLE_ENGINE.applyMark(W, f, a, t, mKind, params.markStacks || 1, params.dur || 14);
          a.lastApplyMark = { t: tNow, targetId: t.id, markKind: mKind };
        }
        break;
      }
      case 'CHAIN_FOLLOWUP': {
        mult = params.followupMult || 1.18;
        if (t && C.alive(t)) {
          const sa = ST.get(a);
          const fDmg = Math.min(Math.max(6, Math.round(Math.max(sa.atk || 40, sa.matk || 40) * 0.26)), Math.max(14, Math.round((t ? C.stageRefHp(t) : 200) * 0.22)));
          C.applyDamage(W, f, a, t, fDmg, 'กระบวนท่าต่อเนื่อง');
          bonusDmg += fDmg;
          a.lastChainFollowup = { t: tNow, targetId: t.id, bonusDmg: fDmg, mult };
        }
        break;
      }
      case 'STAR_PRESSURE_DOMAIN': {
        ST.addStatus(a, 'astralShield', 14, { amt: Math.max(12, Math.round(C.hpMax(a) * 0.16)) }, tNow);
        if (t && C.alive(t)) {
          ST.addStatus(t, 'armorbreak', 12, {}, tNow);
          const sa = ST.get(a);
          const pDmg = Math.min(Math.max(8, Math.round(Math.max(sa.atk || 40, sa.matk || 40) * 0.24)), Math.max(14, Math.round(C.stageRefHp(t) * 0.16)));
          C.applyDamage(W, f, a, t, pDmg, 'แรงกดดาราคล้อย');
          bonusDmg += pDmg;
        }
        break;
      }
      case 'OATH_COUNTER_SPEAR': {
        ST.addStatus(a, 'leylineBastion', 14, { amt: Math.max(14, Math.round(C.hpMax(a) * 0.18)) }, tNow);
        if (t && C.alive(t)) {
          ST.addStatus(t, 'weaken', 12, {}, tNow);
          const sa = ST.get(a);
          const cDmg = Math.min(Math.max(8, Math.round((sa.def || 40) * 0.35)), Math.max(14, Math.round(C.stageRefHp(t) * 0.15)));
          C.applyDamage(W, f, a, t, cDmg, 'ทวนพิทักษ์สัตย์สวนกลับ');
          bonusDmg += cDmg;
        }
        break;
      }
      case 'PEAR_MERCY_VEIL': {
        const healAmt = Math.max(10, Math.round(C.hpMax(a) * 0.10));
        if (a.h && a.h.state) a.h.state.hp = Math.min(C.hpMax(a), (a.h.state.hp || 0) + healAmt);
        else if (typeof a.hp === 'number') a.hp = Math.min(C.hpMax(a), a.hp + healAmt);
        ST.addStatus(a, 'vitalRegen', 14, {}, tNow);
        if (t && C.alive(t)) ST.addStatus(t, 'pacify', 12, {}, tNow);
        break;
      }
      case 'GIANT_SLAYER_CLEAVE': {
        ST.addStatus(a, 'bloodFury', 12, {}, tNow);
        if (t && C.alive(t)) {
          const aStage = (a.cult && a.cult.stage) || 1;
          const tStage = (t.cult && t.cult.stage) || 1;
          const gapMult = tStage > aStage ? (1 + Math.min(0.45, (tStage - aStage) * 0.15)) : 1.0;
          ST.addStatus(t, 'armorbreak', 12, {}, tNow);
          const sa = ST.get(a);
          const gDmg = Math.min(Math.max(10, Math.round((sa.atk || 40) * 0.28 * gapMult)), Math.max(16, Math.round(C.stageRefHp(t) * 0.20)));
          C.applyDamage(W, f, a, t, gDmg, 'ดาบหมื่นป้ายโค่นยักษ์');
          bonusDmg += gDmg;
        }
        break;
      }
      case 'FURNACE_SIPHON_PUPPET': {
        ST.addStatus(a, 'ironSkin', 14, {}, tNow);
        if (t && C.alive(t)) {
          ST.addStatus(t, 'weaken', 10, {}, tNow);
          const sa = ST.get(a);
          const sDmg = Math.min(Math.max(8, Math.round(Math.max(sa.atk || 40, sa.matk || 40) * 0.22)), Math.max(12, Math.round(C.stageRefHp(t) * 0.14)));
          C.applyDamage(W, f, a, t, sDmg, 'เตาดาราสูบชีพจร');
          bonusDmg += sDmg;
          const siph = Math.max(6, Math.round(sDmg * 0.45));
          ST.addStatus(a, 'shield', 12, { amt: siph }, tNow);
        }
        break;
      }
      case 'ECLIPSE_STEAL_BOON': {
        ST.addStatus(a, 'shadowVeil', 12, {}, tNow);
        if (t && C.alive(t)) {
          ST.addStatus(t, 'bleed', 12, {}, tNow);
          const tHpRatio = (C.hpMax(t) > 0) ? ((t.h && t.h.state ? t.h.state.hp : t.hp) / C.hpMax(t)) : 1;
          const execMult = tHpRatio < 0.45 ? 1.45 : 1.0;
          const sa = ST.get(a);
          const eDmg = Math.min(Math.max(8, Math.round((sa.atk || 40) * 0.26 * execMult)), Math.max(16, Math.round(C.stageRefHp(t) * 0.20)));
          C.applyDamage(W, f, a, t, eDmg, 'เงาสุริยคราสซ้ำจุดตาย');
          bonusDmg += eDmg;
        }
        break;
      }
      default:
        break;
    }
    return { ok: true, actionId, bonusDmg, mult };
  };

  COMPOSABLE_ENGINE.tickDelayedEchoes = (W, f) => {
    if (!f || !Array.isArray(f.delayedEchoes) || !f.delayedEchoes.length) return;
    const keep = [];
    for (const ec of f.delayedEchoes) {
      if (W.t < ec.triggerAt) { keep.push(ec); continue; }
      const caster = C.unit(W, ec.casterId);
      const target = C.unit(W, ec.targetId);
      if (target && C.alive(target)) {
        C.applyDamage(W, f, caster || target, target, ec.dmg || 15, ec.label || 'คลื่นสะท้อนเงาอดีต');
        target.fx = { t: W.t, text: '⏳ ' + (ec.label || 'คลื่นสะท้อน') + ' -' + (ec.dmg || 15) };
      }
    }
    f.delayedEchoes = keep;
  };

  COMPOSABLE_ENGINE.spreadContagionOnDeath = (W, f, killer, victim) => {
    if (!f || !victim || !Array.isArray(victim.sx)) return 0;
    const ST = STs();
    const tNow = (W && W.t != null) ? W.t : (ST.now || 0);
    const contagious = victim.sx.filter(x => x && x.until > tNow && ['poison', 'burn', 'bleed', 'curse', 'venomSeed', 'sovereignPlague', 'crimsonGuSwarm'].includes(x.k));
    if (!contagious.length) return 0;
    const alliesOfVictim = C.alliesOf(W, f, victim.id).filter(u => u && u.id !== victim.id && C.alive(u));
    let spreadCount = 0;
    for (const nb of alliesOfVictim.slice(0, 3)) {
      for (const c of contagious) {
        ST.addStatus(nb, c.k, 12, { per: c.per || 0.015, stacks: c.stacks || 1, src: killer ? killer.id : c.src }, tNow);
        spreadCount++;
      }
      nb.fx = { t: tNow, text: '☣️ พิษระบาดติดต่อ!' };
    }
    return spreadCount;
  };

  COMPOSABLE_ENGINE.totalMarksOn = (u, now) => {
    if (!u || !Array.isArray(u.sx)) return 0;
    const tNow = now != null ? now : (STs().now || 0);
    let tot = 0;
    for (const x of u.sx) {
      if (x && x.until > tNow && COMPOSABLE_ENGINE.MARK_KEYS.includes(x.k)) {
        tot += (x.stacks || 1);
      }
    }
    return tot;
  };

  COMPOSABLE_ENGINE.applyMark = (W, f, caster, target, markKind, addStacks, dur) => {
    if (!target || !C.alive(target)) return null;
    const ST = STs();
    const kind = COMPOSABLE_ENGINE.MARK_KEYS.includes(markKind) ? markKind : 'daoMark';
    const dTicks = clamp(Number(dur) || 16, 4, 120);
    const cur = ST.statusOf(target, kind, W.t);
    const prevStacks = cur ? (cur.stacks || 1) : 0;
    const ampBonus = (caster && caster._hasMarkAmplifier) ? 1 : 0;
    const nextStacks = clamp(prevStacks + (Number(addStacks) || 1) + ampBonus, 1, 5);
    const entry = ST.addStatus(target, kind, dTicks, {
      stacks: nextStacks,
      src: caster ? caster.id : null,
      // statusTick applies the stack multiplier; store the per-stack rate only.
      per: kind === 'venomSeed' ? 0.008 : 0
    }, W.t);
    target.fx = { t: W.t, text: (SKs().STATUS[kind]?.icon || '🎯') + ' ×' + nextStacks };
    if (nextStacks >= 5 && caster && C.alive(caster) && (!f || (f._composableDepth || 0) < 2)) {
      COMPOSABLE_ENGINE.detonateMarks(W, f, caster, target, { bonusPerStack: 0.30, thresholdBurst: true });
    }
    return entry;
  };

  COMPOSABLE_ENGINE.detonateMarks = (W, f, caster, target, opts) => {
    if (!target || !C.alive(target) || !Array.isArray(target.sx)) return { detonatedStacks: 0, bonusDmg: 0 };
    opts = opts || {};
    const ST = STs();
    let stacks = 0;
    let hadBlood = false, hadStar = false, hadVenom = false;
    const toRemove = [];
    for (const x of target.sx) {
      if (x && x.until > W.t && (COMPOSABLE_ENGINE.MARK_KEYS.includes(x.k) || (opts.includeDots && ['burn', 'bleed', 'poison', 'curse'].includes(x.k)))) {
        stacks += (x.stacks || 1);
        if (x.k === 'bloodBrand') hadBlood = true;
        if (x.k === 'starSeal') hadStar = true;
        if (x.k === 'venomSeed') hadVenom = true;
        toRemove.push(x.k);
      }
    }
    if (stacks <= 0) return { detonatedStacks: 0, bonusDmg: 0 };
    ST.clearStatus(target, x => toRemove.includes(x.k));
    const sa = ST.get(caster);
    const baseRef = Math.max(sa.atk || 50, sa.matk || 50);
    const perStack = (Number.isFinite(opts.bonusPerStack) ? opts.bonusPerStack : 0.32) * ((caster && caster._hasMarkAmplifier) ? 1.14 : 1.0);
    const rawBonus = Math.max(8, Math.round(baseRef * perStack * stacks * (f && f.serious ? 0.45 : 0.28)));
    if (f) f._composableDepth = (f._composableDepth || 0) + 1;
    try {
      C.applyDamage(W, f, caster, target, rawBonus, 'ระเบิดตราประทับ');
      if (hadBlood && !caster.dead) {
        C.setHp(caster, Math.min(C.hpMax(caster), C.hp(caster) + Math.round(rawBonus * 0.35)));
      }
      if (hadStar && !caster.foe && caster.cult && caster.h && caster.h.state) {
        const qm = CULT.qiMax(caster);
        caster.h.state.qi = Math.min(qm, (caster.h.state.qi || 0) + qm * 0.08 * Math.min(3, stacks));
      }
      if (hadVenom && C.alive(target)) {
        ST.addStatus(target, 'weaken', 12, null, W.t);
        ST.addStatus(target, 'armorbreak', 12, null, W.t);
      }
      target.fx = { t: W.t, text: '💥 ระเบิดตรา ×' + stacks + ' (-' + rawBonus + ')' };
      caster.lastMarkDetonation = { t: W.t, targetId: target.id, stacks, bonusDmg: rawBonus, targetX: target.x, targetY: target.y, originX: caster.x, originY: caster.y };
    } finally {
      if (f) f._composableDepth = Math.max(0, (f._composableDepth || 1) - 1);
    }
    return { detonatedStacks: stacks, bonusDmg: rawBonus };
  };

  COMPOSABLE_ENGINE.selectTargets = (W, f, a, d, p, opts) => {
    if (typeof p === "string") {
      p = Object.assign({ targetSelector: p, aoe: true, range: opts ? { shape: opts.shape || (p === "ENEMIES_CONE_3" ? "CONE" : "LINE"), max: opts.maxRange || opts.max || 4.5, radius: opts.lineWidth || opts.radius || 1.2 } : null }, opts || {});
    }
    const comp = (p && p.composable) || {};
    const sel = comp.targetSelector || (p && p.targetSelector) || null;
    const enemies = C.enemies(W, f, a.id).filter(u => C.alive(u));
    const allies = C.alliesOf(W, f, a.id).filter(u => C.alive(u));
    const mSpec = (p && p.range) || ((p && SKs() && SKs().resolveMoveSpatialSpec) ? SKs().resolveMoveSpatialSpec(p, a) : null);
    // Taunt override for single-target enemy selectors
    const tauntStatus = STs().statusOf(a, 'taunted', W.t) || STs().statusOf(a, 'taunt', W.t);
    if (tauntStatus && tauntStatus.taunterId) {
      const taunter = enemies.find(u => u.id === tauntStatus.taunterId);
      if (taunter && !p.aoe && (!sel || sel === 'SINGLE_ENEMY' || sel === 'SINGLE_PRIMARY' || sel === 'LOWEST_HP_ENEMY' || sel === 'HIGHEST_ATK_ENEMY')) {
        return [taunter];
      }
    }
    const ox = (d && Number.isFinite(d.x)) ? d.x : (a && Number.isFinite(a.x) ? a.x : 0);
    const oy = (d && Number.isFinite(d.y)) ? d.y : (a && Number.isFinite(a.y) ? a.y : 0);
    const sortByDistToOrigin = (list, cx, cy) => list.slice().sort((x, y) => Math.hypot((x.x || 0) - cx, (x.y || 0) - cy) - Math.hypot((y.x || 0) - cx, (y.y || 0) - cy));

    if (!sel || sel === 'ENEMIES_CONE_3') {
      if (sel === 'ENEMIES_CONE_3') { p = Object.assign({}, p, { aoe: true }); }
      if (p && p.arch === 'chainRicochet') {
        const near = enemies.filter(x => !Number.isFinite(x.x) || !Number.isFinite(ox) || Math.hypot(x.x - ox, x.y - oy) <= 5.5);
        return sortByDistToOrigin(near.length ? near : (d ? [d] : enemies), ox, oy).slice(0, 4);
      }
      if (p && p.aoe) {
        const rad = (mSpec && mSpec.radius > 0) ? mSpec.radius : 2.8;
        if (mSpec && mSpec.shape === 'CIRCLE_SELF' && Number.isFinite(a.x)) {
          const hitSelfCircle = enemies.filter(x => !Number.isFinite(x.x) || Math.hypot(x.x - a.x, x.y - a.y) <= rad);
          return hitSelfCircle.length ? hitSelfCircle : (d ? [d] : enemies.slice(0, 1));
        }
        if (mSpec && mSpec.shape === 'CONE' && d && Number.isFinite(a.x) && Number.isFinite(d.x)) {
          const dirX = d.x - a.x, dirY = d.y - a.y, dirLen = Math.max(0.01, Math.hypot(dirX, dirY));
          const coneHits = enemies.filter(x => {
            if (!Number.isFinite(x.x)) return true;
            const vx = x.x - a.x, vy = x.y - a.y, vLen = Math.hypot(vx, vy);
            if (vLen > Math.max(rad, mSpec.max || 3.6)) return false;
            if (!mSpec?.ignoresObstacles && C.checkLineOfSight && C.checkLineOfSight(W, f, a, x, { requiresLoS: true }).terrainBlocked) return false;
            if (vLen < 0.2) return true;
            const cos = (vx * dirX + vy * dirY) / (vLen * dirLen);
            return cos >= 0.35; // ~70 deg half-angle fan
          });
          return coneHits.length ? coneHits : [d];
        }
        const hitTargetCircle = enemies.filter(x => !d || !Number.isFinite(x.x) || Math.hypot(x.x - ox, x.y - oy) <= rad);
        return hitTargetCircle.length ? hitTargetCircle : (d ? [d] : enemies.slice(0, 1));
      }
      return d ? [d] : enemies.slice(0, 1);
    }
    if (sel === 'SELF') return [a];
    if (sel === 'ALL_ALLIES') return allies;
    if (sel === 'LOWEST_HP_ALLY') {
      return allies.slice().sort((x, y) => (C.hp(x) / Math.max(1, C.hpMax(x))) - (C.hp(y) / Math.max(1, C.hpMax(y)))).slice(0, 1);
    }
    if (sel === 'SAME_PATH_ALLIES') {
      const path = a.cult && a.cult.path;
      const matched = allies.filter(u => u.cult && u.cult.path === path);
      return matched.length ? matched : [a];
    }
    if (sel === 'SUMMON_OR_PUPPET' || sel === 'SUMMON_UNITS') {
      const sums = allies.filter(u => u.isSummon || (u.cult && u.cult.path === 'MECH_PUPPET'));
      return sums.length ? sums : [a];
    }
    if (!enemies.length) return d ? [d] : [];
    if (sel === 'ALL_ENEMIES') {
      const maxRange = mSpec && Number.isFinite(mSpec.max) ? Math.max(5.5, mSpec.max) : 6.5;
      const inRange = enemies.filter(u => !u.hidden && !u.away && (!Number.isFinite(a.x) || !Number.isFinite(a.y) || !Number.isFinite(u.x) || !Number.isFinite(u.y) || (C.unitDist(a, u) <= maxRange + 0.45 && (!mSpec || !mSpec.requiresLoS || C.checkLineOfSight(W, f, a, u, mSpec).clear))));
      return sortByDistToOrigin(inRange, a.x || 0, a.y || 0);
    }
    if (sel === 'ROW_FRONT') {
      return sortByDistToOrigin(enemies, a.x || 0, a.y || 0).slice(0, 2);
    }
    if (sel === 'ROW_BACK') {
      return sortByDistToOrigin(enemies, a.x || 0, a.y || 0).reverse().slice(0, 2);
    }
    if (sel === 'LOWEST_HP_ENEMY') {
      return enemies.slice().sort((x, y) => (C.hp(x) / Math.max(1, C.hpMax(x))) - (C.hp(y) / Math.max(1, C.hpMax(y)))).slice(0, 1);
    }
    if (sel === 'HIGHEST_ATK_ENEMY') {
      const ST = STs();
      return enemies.slice().sort((x, y) => Math.max(ST.get(y).atk, ST.get(y).matk) - Math.max(ST.get(x).atk, ST.get(x).matk)).slice(0, 1);
    }
    if (sel === 'MOST_DEBUFFED_ENEMY') {
      return enemies.slice().sort((x, y) => ((y.sx ? y.sx.length : 0) - (x.sx ? x.sx.length : 0))).slice(0, 1);
    }
    if (sel === 'MARKED_ENEMIES') {
      const marked = enemies.filter(u => COMPOSABLE_ENGINE.totalMarksOn(u, W.t) > 0 || (u.sx && u.sx.some(s => s.until > W.t && ['burn', 'bleed', 'poison', 'curse'].includes(s.k))));
      return marked.length ? marked : (d ? [d] : enemies.slice(0, 1));
    }
    if (sel === 'PIERCE_LINE' && d && Number.isFinite(a.x) && Number.isFinite(d.x)) {
      const dx = d.x - a.x, dy = d.y - a.y, len = Math.max(0.1, Math.hypot(dx, dy));
      const maxLen = Math.max(len + 1.2, (mSpec && mSpec.max) || 3.4);
      const lineTargets = enemies.filter(u => {
        if (!Number.isFinite(u.x)) return true;
        const ux = u.x - a.x, uy = u.y - a.y;
        const proj = (ux * dx + uy * dy) / len;
        if (proj < -0.2 || proj > maxLen) return false;
        if (!mSpec?.ignoresObstacles && C.checkLineOfSight && C.checkLineOfSight(W, f, a, u, { requiresLoS: true }).terrainBlocked) return false;
        const perp = Math.abs(ux * dy - uy * dx) / len;
        return perp <= ((mSpec && mSpec.radius) || 0.95);
      });
      return (lineTargets.length ? sortByDistToOrigin(lineTargets, a.x, a.y) : sortByDistToOrigin(enemies, ox, oy)).slice(0, 3);
    }
    if (sel === 'RICOCHET_CHAIN' || sel === 'SPLASH_NEIGHBORS' || sel === 'PIERCE_LINE' || sel === 'RANDOM_BOUNCE_3') {
      const limit = sel === 'RICOCHET_CHAIN' ? 4 : 3;
      const maxJump = sel === 'SPLASH_NEIGHBORS' ? 3.2 : 5.0;
      const near = enemies.filter(u => !Number.isFinite(u.x) || !Number.isFinite(ox) || Math.hypot(u.x - ox, u.y - oy) <= maxJump);
      return sortByDistToOrigin(near.length ? near : (d ? [d] : enemies), ox, oy).slice(0, limit);
    }
    return d ? [d] : enemies.slice(0, 1);
  };

  COMPOSABLE_ENGINE.preExecuteSkill = (W, f, a, d, p, ctx) => {
    const ST = STs();
    let comboMult = 1.0;
    const techDef = (p && p.tech && CULT && CULT.tech) ? CULT.tech(p.tech) : null;
    const comp = p.composable || p.keywordSpec || (techDef && (techDef.composable || techDef.keywordSpec)) || {};
    const cond = p.condition || comp.condition || null;
    if (cond && !COMPOSABLE_ENGINE.evaluateCondition(cond, a, d, { W, f, skill: p, ctx })) {
      return { comboMult: 1.0, handledCompletely: false, conditionFailed: true };
    }

    if (p.comboFinisher || p.action === 'COMBO_FINISHER' || comp.action === 'COMBO_FINISHER') {
      const finRes = COMPOSABLE_ENGINE.executeAction(W, f, a, d, 'COMBO_FINISHER', { skillId: p.id }, ctx);
      comboMult *= finRes.mult || 1.28;
    } else if (ST.has(a, 'comboReady', W.t) && (p.M || 0) > 0 && p.arch !== 'stanceShift') {
      comboMult = 1.28;
      a._comboChainCount = Math.min(5, (a._comboChainCount || 0) + 1);
      ST.clearBuff(a, 'comboReady');
      a.lastComboFinisher = { t: W.t, skillId: p.id, mult: comboMult };
    }

    if (p.stanceShift || p.comboPrimer || p.arch === 'stanceShift' || comp.action === 'STANCE_ENTER' || comp.action === 'COMBO_PRIMER') {
      const stanceId = p.stanceShift || comp.stanceId || p.grantBuff || 'STAR_SWORD_STANCE';
      const prevStance = a._activeStance;
      a._combatStance = stanceId;
      a._activeStance = stanceId;
      a._comboChainCount = Math.min(5, (a._comboChainCount || 0) + 1);
      ST.dirty(a);
      ST.applyNamedBuff(a, 'comboReady', 24, W.t, { casterId: a.id });
      if (p.grantBuff && p.grantBuff !== 'comboReady' && ST.applyNamedBuff) {
        ST.applyNamedBuff(a, p.grantBuff, 36, W.t, { casterId: a.id });
      }
      if (p.shield > 0) {
        ST.addStatus(a, 'shield', 14, { amt: Math.round(C.hpMax(a) * p.shield) }, W.t);
      }
      if (prevStance !== stanceId) {
        runPassiveProcs(W, f, a, d, 'onStanceSwitch', 0);
      }
      if ((p.M || 0) <= 0) return { comboMult, handledCompletely: true };
    }

    if (p.domain || comp.action === 'DEPLOY_DOMAIN') {
      COMPOSABLE_ENGINE.deployDomain(W, f, a, p.domain || comp.domainId || 'DOMAIN_ASTRAL_STARFIELD', 24);
    }

    if (p.tetherLink || p.arch === 'tetherLink' || comp.action === 'SOUL_LINK_SHARE_DMG' || comp.action === 'CHAIN_TETHER_ENEMY') {
      const tl = (p.tetherLink && typeof p.tetherLink === 'object') ? p.tetherLink : {};
      const tlKind = tl.kind || (comp.action === 'CHAIN_TETHER_ENEMY' ? 'ENEMY_CHAIN' : (comp.action === 'SOUL_LINK_SHARE_DMG' ? 'ALLY_GUARD' : 'BOTH'));
      const tlDur = tl.dur || 24;
      const tlShare = tl.sharePct || 0.30;
      if (tlKind === 'ALLY_GUARD' || tlKind === 'ALLY_LINK' || tlKind === 'BOTH') {
        const allies = C.alliesOf(W, f, a.id).filter(u => C.alive(u) && u.id !== a.id);
        if (allies.length > 0) {
          const partner = allies.slice().sort((x, y) => (C.hp(x) / Math.max(1, C.hpMax(x))) - (C.hp(y) / Math.max(1, C.hpMax(y))))[0];
          ST.addStatus(partner, 'soulLinkGuard', tlDur, { guardianId: a.id, shareRatio: tlShare }, W.t);
          ST.applyNamedBuff(a, 'soulLinkGuard', tlDur, W.t, { casterId: a.id });
          partner.fx = { t: W.t, text: '🤝 เชื่อมสายใยคุ้มชีพ' };
        }
      }
      if (tlKind === 'ENEMY_CHAIN' || tlKind === 'ENEMY_LINK' || tlKind === 'BOTH') {
        const enemies = C.enemies(W, f, a.id).filter(u => C.alive(u));
        if (enemies.length >= 2 && d) {
          const other = enemies.find(u => u.id !== d.id) || enemies[1];
          if (other) {
            ST.addStatus(d, 'tetheredEnemy', tlDur, { linkedToId: other.id, shareRatio: tlShare }, W.t);
            ST.addStatus(other, 'tetheredEnemy', tlDur, { linkedToId: d.id, shareRatio: tlShare }, W.t);
            other.fx = { t: W.t, text: '🔗 โซ่ชะตาพ่วง' };
          }
        }
      }
      if ((p.M || 0) <= 0) return { comboMult, handledCompletely: true };
    }

    const odAction = p.sacrificeOverdrive || p.action || comp.action;
    if (p.arch === 'sacrificeOverdrive' || odAction === 'HP_TO_QI_OVERDRIVE' || odAction === 'TOXICITY_TO_VENOM_POWER' || odAction === 'QI_TO_SHIELD_BARRIER') {
      if (!a.foe && a.cult && a.h && a.h.state) {
        if (odAction === 'TOXICITY_TO_VENOM_POWER' || (a.cult.toxic || 0) >= 8) {
          const spentTox = Math.min(25, a.cult.toxic || 10);
          a.cult.toxic = Math.max(0, (a.cult.toxic || 0) - spentTox);
          ST.applyNamedBuff(a, 'toxinOverdrive', 35, W.t, { casterId: a.id });
          comboMult *= 1.18;
        } else if (odAction === 'QI_TO_SHIELD_BARRIER') {
          const qm = CULT.qiMax(a);
          const spendQi = Math.round(qm * 0.12);
          if ((a.h.state.qi || 0) >= spendQi) {
            a.h.state.qi -= spendQi;
            ST.addStatus(a, 'shield', 18, { amt: Math.round(C.hpMax(a) * 0.26) }, W.t);
            ST.applyNamedBuff(a, 'qiBarrierShell', 35, W.t, { casterId: a.id });
          }
        } else {
          const qm = CULT.qiMax(a);
          a.h.state.qi = Math.min(qm, (a.h.state.qi || 0) + qm * 0.18);
          ST.applyNamedBuff(a, 'bloodFrenzy', 30, W.t, { casterId: a.id });
          comboMult *= 1.15;
        }
      }
    }

    // Execute any pre-hit composable actions (HEART_DEMON_EDGE_SCALING, OVERHEAT_COOLDOWN_TRADE, RESTORE_QI_PCT, MERIDIAN_OVERDRIVE)
    const preActions = new Set([].concat(p.actions || [], p.action ? [p.action] : [], comp.actions || [], comp.action ? [comp.action] : []));
    for (const act of preActions) {
      if (['HEART_DEMON_EDGE_SCALING', 'OVERHEAT_COOLDOWN_TRADE', 'RESTORE_QI_PCT', 'CLEANSE_TO_POWER', 'MERIDIAN_OVERDRIVE', 'STAR_FATE_REVERSAL', 'BODHI_KARMA_AEGIS', 'TEMPORAL_SAND_REWIND', 'ATAVISM_FRENZY_BITE', 'SPAWN_SHADOW_CLONE', 'SUMMON_DEITY_PROJECTION', 'ENTER_AVATAR_TRANCE', 'BORROW_COSMIC_LAW', 'KHMER_YANTRA_WARD', 'GRANT_BARRIER'].includes(act)) {
        const res = COMPOSABLE_ENGINE.executeAction(W, f, a, d, act, Object.assign({ skillId: p.id }, p, comp), ctx);
        if (res && res.mult) comboMult *= res.mult;
      }
    }

    return { comboMult, handledCompletely: false };
  };

  COMPOSABLE_ENGINE.postHitSkill = (W, f, a, t, p, r) => {
    if (!t || !C.alive(t)) return 0;
    const ST = STs();
    const techDef = (p && p.tech && CULT && CULT.tech) ? CULT.tech(p.tech) : null;
    const comp = p.composable || p.keywordSpec || (techDef && (techDef.composable || techDef.keywordSpec)) || {};
    const cond = p.condition || comp.condition || null;
    if (cond && !COMPOSABLE_ENGINE.evaluateCondition(cond, a, t, { W, f, skill: p, hitResult: r })) {
      return 0;
    }
    let extraDmg = 0;

    // Apply Elemental Gauge Primer on every elemental skill hit
    if (p.element) {
      const gaugeU = (p.tier || 1) >= 5 ? 3.0 : ((p.tier || 1) >= 3 ? 2.0 : 1.0);
      COMPOSABLE_ENGINE.applyElementalAura(t, p.element, gaugeU, W.t, a ? a.id : null);
    }

    // 1. Mark Primer
    if (p.markPrimer || p.arch === 'markPrimer' || comp.action === 'APPLY_MARK' || comp.markKind) {
      const mp = p.markPrimer || {};
      const mKind = mp.k || comp.markKind || (p.element === 'ASTRAL' ? 'starSeal' : (p.element === 'WOOD_LIFE' ? 'venomSeed' : (p.element === 'BLOOD_DEMON' ? 'bloodBrand' : 'daoMark')));
      COMPOSABLE_ENGINE.applyMark(W, f, a, t, mKind, mp.stacks || comp.markStacks || 1, mp.dur || comp.markDur || 18);
    }

    // 2. Mark Detonate
    if (p.markDetonate || p.arch === 'markDetonate' || comp.action === 'DETONATE_MARK') {
      const md = p.markDetonate || {};
      const det = COMPOSABLE_ENGINE.detonateMarks(W, f, a, t, {
        bonusPerStack: md.perStackMult || comp.detonateBonusPerStack || 0.34,
        includeDots: comp.includeDots !== false
      });
      extraDmg += det.bonusDmg || 0;
    }

    // 3. Multi-Tier Elemental Fusion Reaction (2E, 3E, 4E + legacy status reactions)
    if (p.elementalFusion || p.arch === 'elementalFusion' || comp.action === 'ELEMENTAL_FUSION_REACTION') {
      const el = p.element || 'FIRE';
      const explicitId = typeof p.elementalFusion === 'string' ? p.elementalFusion : null;
      const multiRes = COMPOSABLE_ENGINE.triggerElementalReaction(W, f, a, t, el, r.dmg || 25, { explicitReactionId: explicitId });
      if (multiRes && multiRes.dmg) {
        extraDmg += multiRes.dmg;
      } else if (!explicitId && Array.isArray(t.sx)) {
        for (const sx of t.sx.slice()) {
          if (!sx || sx.until <= W.t) continue;
          const reactSpec = COMPOSABLE_ENGINE.REACTIONS[sx.k + '+' + el];
          if (reactSpec) {
            const reactDmg = Math.max(6, Math.round((r.dmg || 25) * reactSpec.mult));
            if (f) f._composableDepth = (f._composableDepth || 0) + 1;
            try {
              ST.clearStatus(t, x => x.k === sx.k);
              C.applyDamage(W, f, a, t, reactDmg, reactSpec.nameTh);
              extraDmg += reactDmg;
              if (reactSpec.applyStatus && C.alive(t)) {
                ST.addStatus(t, reactSpec.applyStatus, reactSpec.dur || 10, null, W.t);
              }
              if (reactSpec.leechPct && !a.dead) {
                C.setHp(a, Math.min(C.hpMax(a), C.hp(a) + Math.round(reactDmg * reactSpec.leechPct)));
              }
              if (reactSpec.selfBuff && ST.applyNamedBuff && !a.foe) {
                ST.applyNamedBuff(a, reactSpec.selfBuff, 28, W.t, { casterId: a.id });
              }
              ST.applyNamedBuff(a, 'elementalOvercharge', 24, W.t, { casterId: a.id });
              t.fx = { t: W.t, text: '🌈 ' + reactSpec.nameTh + '!' };
              a.lastElementalReaction = { t: W.t, reactionId: reactSpec.id, nameTh: reactSpec.nameTh, targetId: t.id, dmg: reactDmg, targetX: t.x, targetY: t.y, originX: a.x, originY: a.y };
            } finally {
              if (f) f._composableDepth = Math.max(0, (f._composableDepth || 1) - 1);
            }
            break;
          }
        }
      }
    }

    // 4. Status Transmute (Steal Buff / Extend Debuff / Absorb DoT to Shield)
    const stAction = p.statusTransmute || comp.action;
    if (stAction === 'STEAL_BUFF') {
        const stolenSx = Array.isArray(t.sx) ? t.sx.find(x => x && x.until > W.t && SKs().STATUS[x.k] && SKs().STATUS[x.k].isBuff) : null;
        const stolenBf = (!stolenSx && Array.isArray(t.buffs)) ? t.buffs.find(b => b && b.until > W.t && b.kind !== 'debuff' && b.kind !== 'food') : null;
        const stolenKey = stolenSx ? stolenSx.k : (stolenBf ? stolenBf.id : null);
        if (stolenKey) {
          if (ST.clearStatus) ST.clearStatus(t, x => x.k === stolenKey);
          if (Array.isArray(t.buffs)) {
            t.buffs = t.buffs.filter(b => b && b.id !== stolenKey);
            if (ST.dirtyStatus) ST.dirtyStatus(t);
          }
          ST.applyNamedBuff(a, stolenKey, 20, W.t, { casterId: a.id });
          ST.addStatus(t, 'exposed', 12, null, W.t);
          const stolenLabel = (SKs().STATUS[stolenKey]?.nameTh) || (ST.BUFF_CATALOG && ST.BUFF_CATALOG[stolenKey]?.name) || stolenKey;
          a.fx = { t: W.t, text: '🔄 ช่วงชิงบัฟ「' + stolenLabel + '」' };
        }
    } else if (stAction === 'EXTEND_DEBUFF' && Array.isArray(t.sx)) {
      for (const x of t.sx) {
        if (x && x.until > W.t && COMPOSABLE_ENGINE.DEBUFF_KEYS.includes(x.k)) {
          x.until = Math.min(W.t + 2880, x.until + 6);
        }
      }
    } else if (stAction === 'ABSORB_DOT_TO_SHIELD' && Array.isArray(a.sx)) {
      const myDots = a.sx.filter(x => x && x.until > W.t && ['burn', 'bleed', 'poison', 'curse'].includes(x.k));
      if (myDots.length > 0) {
        ST.clearStatus(a, x => ['burn', 'bleed', 'poison', 'curse'].includes(x.k));
        ST.addStatus(a, 'shield', 16, { amt: Math.round(C.hpMax(a) * 0.12 * myDots.length) }, W.t);
      }
    } else if ((stAction === 'TRANSFER_DEBUFF' || stAction === 'TRANSFER_DEBUFF_TO_ENEMY') && Array.isArray(a.sx)) {
      const myDebuff = a.sx.find(x => x && x.until > W.t && COMPOSABLE_ENGINE.DEBUFF_KEYS.includes(x.k));
      if (myDebuff) {
        ST.clearStatus(a, x => x.k === myDebuff.k);
        ST.addStatus(t, myDebuff.k, Math.max(6, myDebuff.until - W.t), { per: myDebuff.per, src: a.id }, W.t);
      }
    } else if (stAction === 'CONVERT_BUFF_TO_DEBUFF' && Array.isArray(t.sx)) {
      const tBuff = t.sx.find(x => x && x.until > W.t && SKs().STATUS[x.k] && SKs().STATUS[x.k].isBuff);
      if (tBuff) {
        ST.clearStatus(t, x => x.k === tBuff.k);
        ST.addStatus(t, 'weaken', 12, null, W.t);
        ST.addStatus(t, 'exposed', 12, null, W.t);
      }
    }

    // 5. Acupoint Strike
    if (p.acupointStrike || comp.action === 'ACUPOINT_SEAL') {
      COMPOSABLE_ENGINE.executeAcupointStrike(W, f, a, t, p.acupointStrike || comp.acupointId || 'QI_BLOCK_POINT');
    }

    // 6. Execute Post-Hit Composable Actions
    const postActions = new Set([].concat(
      p.delayedEcho ? ['DELAYED_ECHO'] : [],
      p.actions || [],
      p.action ? [p.action] : [],
      comp.actions || [],
      comp.action ? [comp.action] : []
    ));
    for (const act of postActions) {
      if (['DELAYED_ECHO', 'SHATTER_SHIELD', 'BONUS_TRUE_DMG', 'PUPPET_SYMBIOSIS_PULSE', 'APPLY_TAUNT', 'DISPLACE_KNOCKBACK', 'DISPLACE_PULL', 'DISPLACE_VACUUM', 'POISE_BREAK', 'CONTAGION_SPREAD', 'MASS_ABSORPTION', 'SONIC_TEMPO_BREAK', 'MERIDIAN_SEAL', 'VOID_POCKET_DEFENSE', 'GU_SOUL_LEECH', 'WEATHER_THUNDER_CALL', 'CONTRACT_FORECLOSURE', 'LEYLINE_EARTH_SPIKE', 'IMPERIAL_INK_DECREE', 'MARIONETTE_SOUL_SWAP', 'CHAOS_ELEMENT_SHATTER', 'IAI_ZERO_QI_SLASH', 'MUDRA_EXPLOSIVE_SEAL', 'ELDRITCH_SANITY_BLAST', 'DEVOUR_ESSENCE_BITE', 'GRAVE_CORPSE_DETONATE', 'CHAIN_FOLLOWUP', 'TRUE_PIERCE_DMG'].includes(act)) {
        const actRes = COMPOSABLE_ENGINE.executeAction(W, f, a, t, act, Object.assign({ skillId: p.id }, p, comp), { W, f, hitResult: r });
        if (actRes && actRes.bonusDmg) extraDmg += actRes.bonusDmg;
      }
    }

    // 7. Soul archetype mental pressure
    if (p.arch === 'soul' && C.alive(t)) {
      ST.addStatus(t, 'mdefbreak', 10, null, W.t);
      if (!t.foe && t.h && t.h.state) {
        t.h.state.heartDemon = clamp((t.h.state.heartDemon || 0) + 2.5, 0, 100);
      }
    }

    return extraDmg;
  };

  COMPOSABLE_ENGINE.interceptPreDamage = (W, f, a, d, dmg, note) => {
    if (!d || dmg <= 0 || !f || (f._composableDepth || 0) >= 2) return dmg;
    const ST = STs();
    // 1. Soul Link Ally damage sharing
    const link = ST.statusOf(d, 'soulLinkGuard', W.t);
    if (link && link.guardianId && link.guardianId !== d.id && note !== 'แบ่งรับสายใยคุ้มชีพ') {
      const guardian = C.unit(W, link.guardianId);
      if (guardian && C.alive(guardian) && C.hp(guardian) > C.hpMax(guardian) * 0.25) {
        const share = Math.round(dmg * (link.shareRatio || 0.30));
        if (share >= 2) {
          dmg -= share;
          f._composableDepth = (f._composableDepth || 0) + 1;
          try {
            C.applyDamage(W, f, a, guardian, share, 'แบ่งรับสายใยคุ้มชีพ');
          } finally {
            f._composableDepth = Math.max(0, (f._composableDepth || 1) - 1);
          }
        }
      }
    }
    // 2. Tethered Enemy damage mirroring
    const tether = ST.statusOf(d, 'tetheredEnemy', W.t);
    if (tether && tether.linkedToId && tether.linkedToId !== d.id && note !== 'โซ่ชะตาพ่วง') {
      const partner = C.unit(W, tether.linkedToId);
      if (partner && C.alive(partner)) {
        const mirror = Math.max(1, Math.round(dmg * (tether.shareRatio || 0.35)));
        f._composableDepth = (f._composableDepth || 0) + 1;
        try {
          C.applyDamage(W, f, a, partner, mirror, 'โซ่ชะตาพ่วง');
        } finally {
          f._composableDepth = Math.max(0, (f._composableDepth || 1) - 1);
        }
      }
    }
    return dmg;
  };

  /* ---------- Patch v3.5.0a: Unified Proc Damage Helper (respects shields, yieldThreshold, WILD.landHitLimit & landContributions) ---------- */
  C.applyProcDamage = (W, f, actor, target, rawDmg, note) => {
    if (!target || !C.alive || !C.alive(target) || !(rawDmg > 0)) return 0;
    const safeW = W || { t: (g.STATS && g.STATS.now) || 0, rng: { chance: () => false, next: () => 0.5 }, byId: {} };
    const safeF = f || { id: 0, serious: false, A: actor ? [actor.id] : [], B: [target.id] };
    const prevHp = C.hp(target);
    const prevDepth = safeF._composableDepth || 0;
    safeF._composableDepth = prevDepth + 1;
    let dealt = 0;
    try {
      const res = C.applyDamage(safeW, safeF, actor || null, target, Math.max(1, Math.round(rawDmg)), note || 'ผลพิเศษ', { noProc: true, isProcDamage: true });
      dealt = Number.isFinite(res) ? res : Math.max(0, prevHp - C.hp(target));
    } finally {
      safeF._composableDepth = prevDepth;
    }
    return dealt;
  };

  /* ---------- Pillar 5: Runtime Processor for All Equipment & Combat Item Effect IDs ---------- */
  C.runItemEffectProcs = (W, f, actor, target, triggerKind, dmgDealt) => {
    if (!actor || actor.foe || actor.dead || !actor.equip) return;
    if (f && (f._composableDepth || 0) >= 2) return;
    const ST = STs(), SK = SKs();
    const normTrigger = (SK && SK.normalizeTrigger) ? SK.normalizeTrigger(triggerKind) : triggerKind;
    actor._itemEfxCds = actor._itemEfxCds || {};
    actor._hasMarkAmplifier = false;
    actor._hasElementalReactor = false;
    if (normTrigger === 'onHit' && target && C.alive(target)) {
      if (C.recordWeaponAffinityStrike) C.recordWeaponAffinityStrike(actor);
      if (C.gainSecondaryResource) C.gainSecondaryResource(W, f, actor, target, 1, dmgDealt);
      if (C.checkToxinSynergy) C.checkToxinSynergy(W, f, actor, target);
    } else if (normTrigger === 'onStruck') {
      if (C.tryAutonomousRowSwap) C.tryAutonomousRowSwap(W, f, actor);
    }

    for (const slot of ['WEAPON', 'ARMOR', 'ACCESSORY']) {
      const it = actor.equip[slot];
      if (!it || (g.MARTIAL && g.MARTIAL.gearUsable && !g.MARTIAL.gearUsable(actor, it))) continue;
      if (it.charges !== undefined && it.charges !== null && it.charges <= 0) continue;
      const src = (it.id && g.ECO && ((g.ECO.getItem && g.ECO.getItem(it.id)) || (g.ECO.itemById && g.ECO.itemById[it.id]))) || it;
      const efxList = it.effects || it.fx || (src && src.effects) || [];
      if (!Array.isArray(efxList) || !efxList.length) continue;

      for (const efx of efxList) {
        if (!efx || !efx.effectId) continue;
        const eid = efx.effectId;
        const p = efx.params || {};
        if (eid === 'EFX_V234_MARK_AMPLIFIER') actor._hasMarkAmplifier = true;
        if (eid === 'EFX_V234_ELEMENTAL_REACTOR') actor._hasElementalReactor = true;
        const cdKey = (it.uid || it.id || slot) + ':' + eid + ':' + normTrigger;
        if ((actor._itemEfxCds[cdKey] || 0) > W.t) continue;

        // A missing chance means a guaranteed effect. Explicit chances use the
        // world's seeded RNG and a failed roll must not consume the cooldown.
        if (Number.isFinite(p.chance)) {
          const probability = clamp(p.chance, 0, 1);
          if (probability <= 0 || (probability < 1 && (!W.rng || typeof W.rng.next !== 'function' || W.rng.next() >= probability))) continue;
        }

        let triggered = false;
        if (normTrigger === 'onHit' && target && C.alive(target)) {
          if (eid === 'EFX_ARMOR_FRACTURE' || eid === 'EFX_ARMOR_SHATTER') {
            ST.addStatus(target, 'armorbreak', 10, null, W.t); triggered = true;
          } else if (eid === 'EFX_BLEEDING') {
            ST.addStatus(target, 'bleed', 10, { per: 0.014, src: actor.id }, W.t); triggered = true;
          } else if (eid === 'EFX_BURNING' || eid === 'EFX_BURNING_DOT') {
            ST.addStatus(target, 'burn', 10, { per: 0.015, src: actor.id }, W.t); triggered = true;
          } else if (eid === 'EFX_CHILL_FREEZE' || eid === 'EFX_GRAVITY_QI_SEAL') {
            ST.addStatus(target, 'chill', 10, null, W.t); ST.addStatus(target, 'slow', 10, null, W.t); triggered = true;
          } else if (eid === 'EFX_SHOCK_CONDUCTION' || eid === 'EFX_PARALYSIS_ARC' || eid === 'EFX_HEAVENLY_THUNDER_SMITE') {
            ST.addStatus(target, 'paralyze', 6, null, W.t); triggered = true;
          } else if (eid === 'EFX_TOXIN_INFECTION' || eid === 'EFX_POISON_COAT') {
            ST.addStatus(target, 'poison', 12, { per: 0.015, src: actor.id }, W.t); triggered = true;
          } else if (eid === 'EFX_VITALITY_STEAL') {
            const heal = Math.max(1, Math.round((dmgDealt || 20) * (p.vitalityStealRatio || 0.18)));
            C.setHp(actor, Math.min(C.hpMax(actor), C.hp(actor) + heal)); triggered = true;
          } else if (eid === 'EFX_QI_SIPHON') {
            if (actor.cult && actor.h && actor.h.state) {
              const qm = CULT.qiMax(actor);
              actor.h.state.qi = Math.min(qm, (actor.h.state.qi || 0) + Math.min(qm * 0.08, p.siphonAmount || 35));
            }
            triggered = true;
          } else if (eid === 'EFX_SOUL_MENTAL_ATTACK' || eid === 'EFX_SOUL_SHOCK' || eid === 'EFX_MIND_CORROSION') {
            ST.addStatus(target, 'mdefbreak', 10, null, W.t);
            if (!target.foe && target.h && target.h.state) target.h.state.heartDemon = clamp((target.h.state.heartDemon || 0) + 3, 0, 100);
            triggered = true;
          } else if (eid === 'EFX_SILENCE_CAST' || eid === 'EFX_INTERRUPT_CHANNEL') {
            C.interruptChannel(W, f, target, 'ยันต์สกัดจุด');
            ST.addStatus(target, 'silence', 6, null, W.t); triggered = true;
          } else if (eid === 'EFX_SUPPRESS_POSITIVE_BUFF') {
            ST.clearStatus(target, x => SK.STATUS[x.k] && SK.STATUS[x.k].isBuff); triggered = true;
          } else if (eid === 'EFX_SPATIAL_LOCK' || eid === 'EFX_TERRAIN_BIND_TRAP') {
            ST.addStatus(target, 'root', 8, null, W.t); triggered = true;
          } else if (eid === 'EFX_WEAPON_MAGNET_DISARM' || eid === 'EFX_FORMATION_DISRUPTION') {
            ST.addStatus(target, 'weaken', 10, null, W.t); triggered = true;
          } else if (eid === 'EFX_SWORD_STORM_STRIKE' || eid === 'EFX_ELEMENTAL_ANNIHILATION') {
            ST.addStatus(target, 'exposed', 10, null, W.t); triggered = true;
          } else if (eid === 'EFX_V234_MARK_IMPRINT' || eid === 'EFX_V234_MARK_AMPLIFIER') {
            COMPOSABLE_ENGINE.applyMark(W, f, actor, target, p.markKind || 'daoMark', p.stacks || 1, p.dur || 16);
            triggered = true;
          } else if (eid === 'EFX_V234_MARK_EXECUTIONER') {
            if (COMPOSABLE_ENGINE.totalMarksOn(target, W.t) >= 2) {
              COMPOSABLE_ENGINE.detonateMarks(W, f, actor, target, { bonusPerStack: p.detonateBonus || 0.30 });
              triggered = true;
            }
          } else if (eid === 'EFX_V234_ELEMENTAL_CATALYST' || eid === 'EFX_V234_ELEMENTAL_REACTOR') {
            const itemEl = it.element || (src && src.element) || 'FIRE';
            COMPOSABLE_ENGINE.applyElementalAura(target, itemEl, 1.5, W.t, actor.id);
            ST.applyNamedBuff(actor, 'elementalOvercharge', 20, W.t, { casterId: actor.id });
            triggered = true;
          } else if (eid === 'EFX_V234_COMBO_MOMENTUM') {
            actor._comboChainCount = Math.min(5, (actor._comboChainCount || 0) + 1);
            ST.applyNamedBuff(actor, 'comboReady', 18, W.t, { casterId: actor.id });
            if (actor.cult && actor.h && actor.h.state) {
              const qm = CULT.qiMax(actor);
              actor.h.state.qi = Math.min(qm, (actor.h.state.qi || 0) + qm * (p.qiRestorePct || 0.06));
            }
            triggered = true;
          } else if (eid === 'EFX_V234_STANCE_FLOW') {
            if (!actor._activeStance) actor._activeStance = 'STAR_SWORD_STANCE';
            ST.addStatus(actor, 'haste', 12, null, W.t);
            if (actor.cult && actor.h && actor.h.state) {
              const qm = CULT.qiMax(actor);
              const drainAmt = Math.round(qm * (p.qiDrainPct || 0.06));
              if (target && !target.foe && target.h && target.h.state && typeof target.h.state.qi === 'number') {
                target.h.state.qi = Math.max(0, target.h.state.qi - drainAmt);
              }
              actor.h.state.qi = Math.min(qm, (actor.h.state.qi || 0) + drainAmt);
            }
            triggered = true;
          } else if (eid === 'EFX_V200_BODHI_MERIT_PULSE') {
            ST.applyNamedBuff(actor, 'bodhiGrace', p.dur || 12, W.t, { casterId: actor.id }); triggered = true;
          } else if (eid === 'EFX_V200_ATAVISM_CLAW_REND') {
            ST.applyNamedBuff(actor, 'atavismFrenzy', p.dur || 12, W.t, { casterId: actor.id });
            ST.addStatus(target, 'bleed', p.dur || 10, { per: 0.015, src: actor.id }, W.t); triggered = true;
          } else if (eid === 'EFX_V200_MERIDIAN_VENOM_NEEDLE') {
            ST.applyNamedBuff(actor, 'marionetteLink', p.dur || 12, W.t, { casterId: actor.id });
            ST.addStatus(target, 'meridianSeal', p.dur || 10, null, W.t); triggered = true;
          } else if (eid === 'EFX_V200_TEMPEST_FAN_GALE') {
            ST.applyNamedBuff(actor, 'weatherConduct', p.dur || 12, W.t, { casterId: actor.id });
            ST.addStatus(target, 'slow', p.dur || 10, null, W.t); triggered = true;
          } else if (eid === 'EFX_V200_ASTROLABE_STAR_LOCK') {
            ST.applyNamedBuff(actor, 'starDestinyWard', p.dur || 12, W.t, { casterId: actor.id });
            COMPOSABLE_ENGINE.applyMark(W, f, actor, target, 'starSeal', 1, p.dur || 12); triggered = true;
          } else if (eid === 'EFX_V200_ABACUS_LEDGER_SETTLE') {
            ST.applyNamedBuff(actor, 'tacticalCommand', p.dur || 12, W.t, { casterId: actor.id });
            ST.addStatus(target, 'contractDefault', p.dur || 10, null, W.t); triggered = true;
          } else if (eid === 'EFX_BLOOD_SACRIFICE_OVERDRIVE') {
            const hpCost = p.healthCost || 18;
            if (C.hp(actor) > hpCost + 5) C.setHp(actor, C.hp(actor) - hpCost);
            ST.applyNamedBuff(actor, 'bloodFrenzy', p.duration || 16, W.t, { casterId: actor.id }); triggered = true;
          } else if (eid === 'EFX_V234_RICOCHET_CONDUCTOR' || eid === 'EFX_V234_CHAIN_LIGHTNING_ARC' || eid === 'EFX_V234_SONIC_RESONANCE_WAVE') {
            ST.addStatus(target, 'exposed', 8, null, W.t);
            if (f) {
              const others = C.enemies(W, f, actor.id).filter(u => C.alive(u) && u.id !== target.id);
              if (others.length > 0) {
                const arcDmg = Math.max(4, Math.round((dmgDealt || 20) * (p.arcRatio || 0.32)));
                f._composableDepth = (f._composableDepth || 0) + 1;
                try { C.applyDamage(W, f, actor, others[0], arcDmg, 'สายฟ้าชิ่งสะท้อน'); } finally { f._composableDepth = Math.max(0, (f._composableDepth || 1) - 1); }
              }
            }
            triggered = true;
          } else if (eid === 'EFX_V234_EXECUTE_REAPER') {
            if (hpFrac(target) <= (p.executeThreshold || 0.45)) {
              const exDmg = Math.max(6, Math.round((dmgDealt || 24) * (p.bonusMult || 0.28)));
              const dealtEx = C.applyProcDamage(W, f, actor, target, exDmg, 'เคียวปลิดวิญญาณ');
              target.fx = { t: W.t, text: '💀 เคียวปลิดวิญญาณ -' + dealtEx };
            } else {
              COMPOSABLE_ENGINE.applyMark(W, f, actor, target, 'bloodBrand', 1, 14);
            }
            triggered = true;
          } else if (eid === 'EFX_V234_BUFF_STEALER') {
            if (Array.isArray(target.sx)) {
              const stolen = target.sx.find(x => x && x.until > W.t && SK.STATUS[x.k] && SK.STATUS[x.k].isBuff);
              if (stolen) {
                ST.clearStatus(target, x => x.k === stolen.k);
                ST.applyNamedBuff(actor, stolen.k, 20, W.t, { casterId: actor.id });
              }
            }
            ST.addStatus(target, 'exposed', 10, null, W.t);
            triggered = true;
          } else if (eid === 'EFX_V234_DEBUFF_EXTENDER') {
            if (Array.isArray(target.sx)) {
              for (const x of target.sx) {
                if (x && x.until > W.t && COMPOSABLE_ENGINE.DEBUFF_KEYS.includes(x.k)) {
                  x.until = Math.min(W.t + 2880, x.until + (p.extendDur || 6));
                }
              }
            }
            ST.addStatus(target, 'weaken', 10, null, W.t);
            triggered = true;
          } else if (eid === 'EFX_V234_DOT_TRANSMUTER') {
            ST.clearStatus(actor, x => ['burn', 'bleed', 'poison', 'curse'].includes(x.k));
            ST.addStatus(actor, 'shield', 12, { amt: Math.round(C.hpMax(actor) * 0.14) }, W.t);
            ST.addStatus(target, 'poison', 12, { per: 0.015, src: actor.id }, W.t);
            triggered = true;
          } else if (eid === 'EFX_V234_OVERDRIVE_SURGE') {
            ST.applyNamedBuff(actor, 'fervorMight', 20, W.t, { casterId: actor.id });
            triggered = true;
          } else if (eid === 'EFX_V234_KARMIC_THREAD_BIND') {
            ST.addStatus(target, 'curse', 10, { per: 0.012, src: actor.id }, W.t); triggered = true;
          } else if (eid === 'EFX_RECON_SIGNAL_JAM') {
            ST.addStatus(target, 'blind', 10, null, W.t);
            ST.addStatus(target, 'silence', 6, null, W.t);
            triggered = true;
          } else if (eid === 'EFX_VEIN_ANCHORED' || eid === 'EFX_REGEN_AURA') {
            const hm = C.hpMax(actor);
            C.setHp(actor, Math.min(hm, C.hp(actor) + Math.max(1, Math.round(hm * 0.04))));
            ST.applyNamedBuff(actor, 'vitalRegen', 18, W.t, { casterId: actor.id });
            triggered = true;
          } else if (eid === 'EFX_V320_CHARGE_RELEASE' && p.mode !== 'SHIELD' && p.mode !== 'CLEANSE_HEAL') {
            it.chargeCells = (it.chargeCells || 0) + 1;
            const maxCells = p.maxCells || 3;
            if (it.chargeCells >= maxCells) {
              it.chargeCells = 0;
              const bonus = Math.max(18, Math.round((dmgDealt || 45) * (p.bonusDmgPct || 0.35)));
              C.applyProcDamage(W, f, actor, target, bonus, 'ปลดปล่อยประจุศาสตรา');
              if (p.status && SK && SK.STATUS && SK.STATUS[p.status]) ST.addStatus(target, p.status, 8, null, W.t);
              triggered = true;
            }
          } else if (eid === 'EFX_V320_PACT_OVERDRIVE' || eid === 'EFX_V320_CURSED_SIPHON') {
            const drainPct = p.selfCostPct || p.drawbackHpDrainPct || 0;
            if (drainPct > 0 && actor.h && actor.h.state) {
              const selfDmg = Math.max(1, Math.round(C.hpMax(actor) * drainPct));
              C.setHp(actor, Math.max(1, C.hp(actor) - selfDmg));
            }
            if (p.leechPct && target && !target.dead) {
              const heal = Math.max(4, Math.round((dmgDealt || 30) * p.leechPct));
              C.setHp(actor, Math.min(C.hpMax(actor), C.hp(actor) + heal));
            }
            ST.applyNamedBuff(actor, 'fervorMight', 14, W.t, { casterId: actor.id });
            triggered = true;
          } else if (eid === 'EFX_V320_PAIRED_LINK') {
            const amt = Math.max(10, Math.round(C.hpMax(actor) * (p.syncHealPct || 0.10)));
            C.setHp(actor, Math.min(C.hpMax(actor), C.hp(actor) + amt));
            ST.applyNamedBuff(actor, 'clarityLotus', 14, W.t, { casterId: actor.id });
            triggered = true;
          } else if (eid === 'EFX_V320_DEED_AWAKEN' || eid === 'EFX_V320_LINEAGE_ECHO' || eid === 'EFX_V320_TEMPERAMENT_SYNC') {
            const fit = C.itemTemperamentFit(actor, it);
            if (fit >= 0) {
              ST.addStatus(actor, 'critUp', 10, { amt: fit > 0 ? 12 : 6 }, W.t);
            } else if (actor.h && actor.h.state) {
              ST.addStatus(actor, 'weaken', 6, null, W.t);
            }
            if (g.ECO && g.ECO.recordGearDeed) {
              g.ECO.recordGearDeed(W, actor, 'bossHit', 1);
            }
            triggered = true;
          }
        } else if (normTrigger === 'onStruck' || normTrigger === 'onLowHp' || normTrigger === 'combatTick' || normTrigger === 'onStanceSwitch') {
          if (eid === 'EFX_BARRIER_SHIELD' || eid === 'EFX_TIMED_PARRY' || eid === 'EFX_STRUCTURAL_IMMUNITY_FLOOR' || eid === 'EFX_REALM_SUPPRESSION_GUARD' || eid === 'EFX_V234_AEGIS_COUNTER_PULSE' || eid === 'EFX_V234_EMERGENCY_AEGIS' || eid === 'EFX_FINAL_STAND_SHIELD') {
            const shPct = p.shieldPct || 0.18;
            ST.addStatus(actor, 'shield', 12, { amt: Math.round(C.hpMax(actor) * shPct) }, W.t);
            if (eid === 'EFX_V234_EMERGENCY_AEGIS' && target && C.alive(target) && dmgDealt > 0) {
              const ref = Math.max(1, Math.min(200, Math.round(dmgDealt * (p.reflectPct || 0.14))));
              if (f) f._composableDepth = (f._composableDepth || 0) + 1;
              try { C.applyDamage(W, f, actor, target, ref, 'เกราะฉุกเฉินสะท้อน'); } finally { if (f) f._composableDepth = Math.max(0, (f._composableDepth || 1) - 1); }
            }
            triggered = true;
          } else if (eid === 'EFX_DAMAGE_REFLECT' && target && C.alive(target)) {
            const ref = Math.max(1, Math.min(240, Math.round((dmgDealt || 20) * (p.reflectRatio || 0.22))));
            if (f) f._composableDepth = (f._composableDepth || 0) + 1;
            try { C.applyDamage(W, f, actor, target, ref, 'สะท้อนจากอุปกรณ์'); } finally { if (f) f._composableDepth = Math.max(0, (f._composableDepth || 1) - 1); }
            triggered = true;
          } else if (eid === 'EFX_ILLUSION_DECOY' || eid === 'EFX_STEALTH_CONCEALMENT' || eid === 'EFX_SIDESTEP_EVASION' || eid === 'EFX_ILLUSION_MIST_MAZE' || eid === 'EFX_V234_VOID_BLINK_ESCAPE') {
            ST.applyNamedBuff(actor, 'shadowVeil', 18, W.t, { casterId: actor.id });
            triggered = true;
          } else if (eid === 'EFX_GUARDED_DAMAGE_SHARE' || eid === 'EFX_V234_SOUL_TETHER_WARD' || eid === 'EFX_V234_TETHER_GUARD') {
            ST.applyNamedBuff(actor, 'soulLinkGuard', 20, W.t, { casterId: actor.id });
            ST.addStatus(actor, 'shield', 12, { amt: Math.round(C.hpMax(actor) * (p.shieldPct || 0.14)) }, W.t);
            triggered = true;
          } else if (eid === 'EFX_V234_STATUS_ABSORB_ARMOR' || eid === 'EFX_V234_DOT_TRANSMUTER') {
            ST.clearStatus(actor, x => ['burn', 'bleed', 'poison', 'chill', 'slow'].includes(x.k));
            ST.addStatus(actor, 'shield', 12, { amt: Math.round(C.hpMax(actor) * 0.14) }, W.t);
            triggered = true;
          } else if (eid === 'EFX_V234_OVERDRIVE_SURGE') {
            ST.applyNamedBuff(actor, 'fervorMight', 20, W.t, { casterId: actor.id });
            ST.addStatus(actor, 'haste', 12, null, W.t);
            triggered = true;
          } else if (eid === 'EFX_EMERGENCY_BEACON') {
            ST.addStatus(actor, 'shield', 14, { amt: Math.round(C.hpMax(actor) * 0.22) }, W.t);
            ST.applyNamedBuff(actor, 'tacticalCommand', 24, W.t, { casterId: actor.id });
            triggered = true;
          } else if (eid === 'EFX_VEIN_ANCHORED' || eid === 'EFX_REGEN_AURA') {
            const hm = C.hpMax(actor);
            C.setHp(actor, Math.min(hm, C.hp(actor) + Math.max(1, Math.round(hm * 0.04))));
            if (actor.cult && actor.h && actor.h.state) {
              const qm = CULT.qiMax(actor);
              actor.h.state.qi = Math.min(qm, (actor.h.state.qi || 0) + qm * 0.05);
            }
            ST.applyNamedBuff(actor, 'vitalRegen', 18, W.t, { casterId: actor.id });
            triggered = true;
          } else if (eid === 'EFX_V234_STANCE_FLOW') {
            ST.addStatus(actor, 'haste', 10, null, W.t);
            triggered = true;
          } else if (eid === 'EFX_PURIFY_HOSTILE_STATUS' || eid === 'EFX_MERIDIAN_TOXIN_PURGE') {
            ST.clearStatus(actor, x => ['burn', 'bleed', 'poison', 'chill', 'slow', 'curse', 'weaken'].includes(x.k));
            if (eid === 'EFX_MERIDIAN_TOXIN_PURGE' && actor.cult) actor.cult.toxic = Math.max(0, (actor.cult.toxic || 0) - (p.toxinPurge || 20));
            triggered = true;
          } else if (eid === 'EFX_MASS_VITAL_HEAL') {
            const hm = C.hpMax(actor);
            C.setHp(actor, Math.min(hm, C.hp(actor) + (p.healAmount || 48)));
            triggered = true;
          } else if (eid === 'EFX_SCENT_TRACE_BREAK' || eid === 'EFX_BEAST_BOND_CHANNEL' || eid === 'EFX_CULTIVATION_ACCELERATOR' || eid === 'EFX_QI_PURITY_REFINEMENT' || eid === 'EFX_HEART_DEMON_WARD' || eid === 'EFX_LEARNING_INSIGHT') {
            if (eid === 'EFX_SCENT_TRACE_BREAK') ST.applyNamedBuff(actor, 'shadowVeil', p.duration || 16, W.t, { casterId: actor.id });
            if (eid === 'EFX_BEAST_BOND_CHANNEL') ST.applyNamedBuff(actor, 'beastPackFury', p.duration || 16, W.t, { casterId: actor.id });
            if (eid === 'EFX_HEART_DEMON_WARD' && actor.h && actor.h.state) actor.h.state.heartDemon = Math.max(0, (actor.h.state.heartDemon || 0) - 4);
            triggered = true;
          } else if (eid === 'EFX_V320_CHARGE_RELEASE') {
            it.chargeCells = (it.chargeCells || 0) + 1;
            const maxCells = p.maxCells || 3;
            if (it.chargeCells >= maxCells) {
              it.chargeCells = 0;
              if (p.mode === 'SHIELD') {
                const amt = Math.max(20, Math.round(C.hpMax(actor) * (p.shieldPct || 0.18)));
                ST.addStatus(actor, 'shield', 16, { amt }, W.t);
              } else if (p.mode === 'CLEANSE_HEAL') {
                ST.clearStatus(actor, x => ['burn', 'bleed', 'poison', 'chill', 'slow', 'weaken'].includes(x.k));
                C.setHp(actor, Math.min(C.hpMax(actor), C.hp(actor) + Math.max(15, Math.round(C.hpMax(actor) * (p.healPct || 0.16)))));
              } else if (target && !target.dead) {
                const bonus = Math.max(18, Math.round((dmgDealt || 45) * (p.bonusDmgPct || 0.35)));
                C.applyProcDamage(W, f, actor, target, bonus, 'ปลดปล่อยประจุศาสตรา');
                if (p.status && SK && SK.STATUS && SK.STATUS[p.status]) ST.addStatus(target, p.status, 8, null, W.t);
              }
              triggered = true;
            }
          } else if (eid === 'EFX_V320_PATINA_AEGIS') {
            const durRatio = (it.dur != null && it.maxDur) ? (it.dur / it.maxDur) : 1.0;
            const mult = (durRatio >= 0.30 && durRatio <= 0.78) ? (p.maxArmorBonusPct || 0.24) : 0.08;
            ST.addStatus(actor, 'guardUp', 12, { amt: Math.round(mult * 100) }, W.t);
            triggered = true;
          } else if (eid === 'EFX_V320_PACT_OVERDRIVE' || eid === 'EFX_V320_CURSED_SIPHON') {
            const drainPct = p.selfCostPct || p.drawbackHpDrainPct || 0;
            if (drainPct > 0 && actor.h && actor.h.state) {
              const selfDmg = Math.max(1, Math.round(C.hpMax(actor) * drainPct));
              C.setHp(actor, Math.max(1, C.hp(actor) - selfDmg));
            }
            if (p.leechPct && target && !target.dead) {
              const heal = Math.max(4, Math.round((dmgDealt || 30) * p.leechPct));
              C.setHp(actor, Math.min(C.hpMax(actor), C.hp(actor) + heal));
            }
            ST.applyNamedBuff(actor, 'fervorMight', 14, W.t, { casterId: actor.id });
            triggered = true;
          } else if (eid === 'EFX_V320_PAIRED_LINK') {
            const amt = Math.max(10, Math.round(C.hpMax(actor) * (p.syncHealPct || 0.10)));
            C.setHp(actor, Math.min(C.hpMax(actor), C.hp(actor) + amt));
            ST.applyNamedBuff(actor, 'clarityLotus', 14, W.t, { casterId: actor.id });
            triggered = true;
          } else if (eid === 'EFX_V320_DEED_AWAKEN' || eid === 'EFX_V320_LINEAGE_ECHO' || eid === 'EFX_V320_TEMPERAMENT_SYNC') {
            const fit = C.itemTemperamentFit(actor, it);
            if (fit >= 0) {
              ST.addStatus(actor, 'critUp', 10, { amt: fit > 0 ? 12 : 6 }, W.t);
            } else if (actor.h && actor.h.state) {
              ST.addStatus(actor, 'weaken', 6, null, W.t);
            }
            if (g.ECO && g.ECO.recordGearDeed && normTrigger === 'onHit') {
              g.ECO.recordGearDeed(W, actor, 'bossHit', 1);
            }
            triggered = true;
          } else if (eid === 'EFX_V320_CHRONO_DELAY') {
            ST.addStatus(actor, 'evadeUp', 12, { amt: 14 }, W.t);
            triggered = true;
          } else if (eid === 'EFX_V320_SPIRIT_MENDING') {
            if (it.maxDur && it.dur < it.maxDur) it.dur = Math.min(it.maxDur, it.dur + 1);
            triggered = true;
          }
        }
        if (triggered) {
          if (normTrigger === 'onHit' && eid !== 'EFX_V234_STANCE_FLOW') {
            if (p.lifestealPct && actor.h && actor.h.state) {
              const heal = Math.max(1, Math.round((dmgDealt || 20) * p.lifestealPct));
              C.setHp(actor, Math.min(C.hpMax(actor), C.hp(actor) + heal));
            }
            if (p.qiDrainPct && actor.cult && actor.h && actor.h.state && (!CULT.isZeroQiSamurai || !CULT.isZeroQiSamurai(actor))) {
              const qm = CULT.qiMax(actor);
              const drainAmt = Math.max(1, Math.round(qm * p.qiDrainPct));
              if (target && !target.foe && target.h && target.h.state && typeof target.h.state.qi === 'number') {
                target.h.state.qi = Math.max(0, target.h.state.qi - drainAmt);
              }
              actor.h.state.qi = Math.min(qm, (actor.h.state.qi || 0) + drainAmt);
            }
          }
          if (it.maxCharges > 0 && Number.isFinite(it.charges) && it.charges > 0) {
            it.charges = Math.max(0, it.charges - 1);
          }
          actor._itemEfxCds[cdKey] = W.t + (p.icdTicks || 8);
          actor.lastItemEffectProc = { t: W.t, itemId: it.id, effectId: eid, kind: normTrigger, targetX: (normTrigger === 'onHit' && target && Number.isFinite(target.x)) ? target.x : actor.x, targetY: (normTrigger === 'onHit' && target && Number.isFinite(target.y)) ? target.y : actor.y, originX: actor.x, originY: actor.y };
        }
      }
    }
  };

  /* ---------- Patch v3.0.0: Bounded Deterministic Spatial Heuristic (DSH) for Off-Map / Abstract Combats ---------- */
  C.evaluateTacticalBoutSummary = (partyA, partyB, opts, maybeOpts) => {
    if (partyA && partyA.sect && !Array.isArray(partyA)) {
      partyA = partyB;
      partyB = opts;
      opts = maybeOpts || {};
    } else {
      opts = opts || {};
    }
    const listA = (Array.isArray(partyA) ? partyA : [partyA]).filter(Boolean);
    const listB = (Array.isArray(partyB) ? partyB : [partyB]).filter(Boolean);
    if (!listA.length || !listB.length) {
      return { multA: 1.0, multB: 1.0, tacticalMultiplier: 1.0, advantageDelta: 0, summaryTh: "ปะทะตามระดับพลังตบะ", highlights: ["ปะทะตามระดับพลังตบะ"], frontlineA: 0, backlineA: 0 };
    }
    const SK = SKs();
    const analyzeParty = list => {
      let frontline = 0, backline = 0, support = 0, avgMaxRange = 0, gapClosers = 0;
      for (const u of list) {
        const wp = SK && SK.weaponTacticalProfile ? SK.weaponTacticalProfile(u) : { reachClass: 'SHORT_SWIFT', engageRange: 1.7 };
        const role = C.inferCombatRole ? C.inferCombatRole(u) : 'FIGHTER';
        const moves = SK && SK.list ? SK.list(u) : (u.skl || []);
        let uMaxR = wp.engageRange || 1.7;
        for (const m of moves) {
          const sp = m.range || (SK && SK.resolveMoveSpatialSpec ? SK.resolveMoveSpatialSpec(m, u) : null);
          if (sp && sp.max > uMaxR) uMaxR = sp.max;
          if (sp && sp.isGapCloser) gapClosers++;
        }
        avgMaxRange += uMaxR;
        if (role === 'TANK' || wp.reachClass === 'HEAVY_BREAKER' || wp.reachClass === 'LONG_POLEARM' || wp.hasDefenseTech) frontline++;
        if (role === 'CASTER' || wp.reachClass === 'RANGED_KITE' || uMaxR >= 3.5) backline++;
        if (role === 'HEALER') support++;
      }
      const n = Math.max(1, list.length);
      return {
        count: list.length,
        frontlineRatio: clamp(frontline / n, 0, 1),
        backlineRatio: clamp(backline / n, 0, 1),
        supportRatio: clamp(support / n, 0, 1),
        avgRange: +(avgMaxRange / n).toFixed(2),
        hasBalancedFormation: frontline >= 1 && (backline >= 1 || support >= 1),
        gapClosers
      };
    };

    const stA = analyzeParty(listA);
    const stB = analyzeParty(listB);
    const leadA = listA[0], leadB = listB[0];
    const tacAB = C.resolveWeaponTactics(leadA, leadB, { dist: 2.0, abstractBout: true });
    const tacBA = C.resolveWeaponTactics(leadB, leadA, { dist: 2.0, abstractBout: true });

    let delta = (stA.frontlineRatio - stB.frontlineRatio) * 0.08 +
                (stA.backlineRatio - stB.backlineRatio) * 0.07 +
                (stA.supportRatio - stB.supportRatio) * 0.06 +
                (stA.hasBalancedFormation ? 0.05 : 0) - (stB.hasBalancedFormation ? 0.05 : 0);
    delta = clamp(delta, -0.20, 0.20);
    const calcKitBonus = list => {
      let kb = 0; const elems = new Set();
      for (const u of list) {
        if (!u || u.foe) continue;
        if (u.mantraState && u.mantraState.equippedId) kb += 0.012;
        if (u.defensiveArtState && u.defensiveArtState.equippedId) kb += 0.012;
        if (u.supportState && u.supportState.equippedId) kb += 0.010;
        if (u.passiveResonanceState && u.passiveResonanceState.equippedId) kb += 0.010;
        if (u.element && u.element !== 'NEUTRAL') elems.add(u.element);
      }
      if (elems.size >= 3) kb += 0.025;
      if (C.evaluateCrossPathSynergies && list.length >= 2) {
        const syn = C.evaluateCrossPathSynergies(list);
        if (syn && syn.powerMultiplier > 1) kb += (syn.powerMultiplier - 1) * 0.35;
      }
      return clamp(kb, 0, 0.12);
    };
    const kitA = calcKitBonus(listA), kitB = calcKitBonus(listB);
    const multA = clamp((tacAB.dmgMult || 1) * (1 + Math.max(0, delta) + kitA), 0.80, 1.32);
    const multB = clamp((tacBA.dmgMult || 1) * (1 + Math.max(0, -delta) + kitB), 0.80, 1.32);
    const notes = [];
    if (tacAB.noteTh) notes.push(tacAB.noteTh);
    if (stA.hasBalancedFormation) notes.push("ขบวนทัพประสานแนวหน้าคุ้มกันแนวหลัง");
    const summaryTh = notes.join(" · ") || "ปะทะแลกกระบวนท่าตามระยะ";
    return {
      multA: +multA.toFixed(3),
      multB: +multB.toFixed(3),
      tacticalMultiplier: +multA.toFixed(3),
      advantageDelta: +delta.toFixed(3),
      tacticalRelation: tacAB.relation || "NEUTRAL",
      tacticalNoteTh: tacAB.noteTh || "",
      summaryTh,
      highlights: notes.length ? notes : [summaryTh],
      partyStatsA: stA,
      partyStatsB: stB
    };
  };

  COMPOSABLE_ENGINE.IMPLEMENTED_EFFECT_IDS = new Set((g.ECO && g.ECO.ALL_RUNTIME_EFFECT_IDS) || []);
  C.COMPOSABLE_ENGINE = COMPOSABLE_ENGINE;
  C.ELEMENTAL_FUSION = COMPOSABLE_ENGINE;


  /* ---------- Patch v3.4.0 [PROP-06]: Dual-Caster Duet Resonance Skills ---------- */
  C.DUET_CATALOG = Object.freeze({
    DUET_TWIN_LOTUS_SWORD: { id: 'DUET_TWIN_LOTUS_SWORD', nameTh: 'กระบี่คู่บัวสวรรค์ผสานใจ', bondType: 'TAOIST_COMPANION', mult: 1.75, shieldPct: 0.15 },
    DUET_MASTER_DISCIPLE_INHERITANCE: { id: 'DUET_MASTER_DISCIPLE_INHERITANCE', nameTh: 'ค่ายกลสืบทอดเจตจำนงอาจารย์ศิษย์', bondType: 'MENTOR_DISCIPLE', mult: 1.65, shieldPct: 0.12 },
    DUET_FATED_THREADS_RESONANCE: { id: 'DUET_FATED_THREADS_RESONANCE', nameTh: 'วัฏจักรด้ายชะตาประสานฟ้าดิน', bondType: 'DESTINY_THREAD', mult: 1.60, shieldPct: 0.12 },
    DUET_BUSHIDO_SHINOBI_ECLIPSE: { id: 'DUET_BUSHIDO_SHINOBI_ECLIPSE', nameTh: 'ดาบอิไอผสานเงาเร้นผ่าจันทรา', bondType: 'BUSHIDO_SHINOBI', paths: ['SHADOW_SAMURAI', 'NINPO_SHADOW', 'NINPO_ELEMENTAL'], mult: 1.82, shieldPct: 0.14 },
    DUET_PANTHEON_TWIN_AVATAR: { id: 'DUET_PANTHEON_TWIN_AVATAR', nameTh: 'มหาเทวาลัยเบื้องบนจุติคู่สวรรค์', bondType: 'PANTHEON_CONDUIT', paths: ['DIVINE_SUMMONER', 'DIVINE_POSSESSION', 'DIVINE_CHANNELER', 'GOD'], mult: 1.85, shieldPct: 0.18 },
    DUET_OCCULT_GRAVE_REQUIEM: { id: 'DUET_OCCULT_GRAVE_REQUIEM', nameTh: 'อาคมขอมผสานสุสานยมโลกสะกดวิญญาณ', bondType: 'OCCULT_NECROPOLIS', paths: ['OCCULT_MAGE', 'DEVOURING_FLESH', 'NETHER_GRAVE', 'VOID_HERETIC_PACT'], mult: 1.78, shieldPct: 0.16 },
    DUET_ASTRAL_CHRONO_CONVERGENCE: { id: 'DUET_ASTRAL_CHRONO_CONVERGENCE', nameTh: 'ดาราพยากรณ์ย้อนรอยกาลเวลา', bondType: 'ASTRAL_CHRONO', paths: ['ASTRO_DIVINATION', 'CHRONO_EPOCH', 'VOID_SPACE', 'GRAVITY_DAO', 'PRIMORDIAL_CHAOS'], mult: 1.80, shieldPct: 0.15 },
    DUET_DRAGON_TIDE_HARMONY: { id: 'DUET_DRAGON_TIDE_HARMONY', nameTh: 'ชีพจรมังกรสมุทรและคีตเวทย์สะท้านภพ', bondType: 'WORLD_HARMONY', paths: ['DRAGON_VEIN_GEOMANCY', 'TIDE_VOYAGER', 'SONIC_HARMONY', 'CELESTIAL_WEATHER', 'LORE_ARCHIVIST'], mult: 1.74, shieldPct: 0.15 },
    DUET_PAIRED_RELIC_HARMONY: { id: 'DUET_PAIRED_RELIC_HARMONY', nameTh: 'ศาสตราคู่พันธะผสานฟ้าดิน', bondType: 'PAIRED_RELIC', mult: 1.76, shieldPct: 0.16 },
    DUET_ANCESTRAL_ARCHIVE_OATH: { id: 'DUET_ANCESTRAL_ARCHIVE_OATH', nameTh: 'จารึกบรรพชนผสานหอคัมภีร์', bondType: 'ANCESTRAL_ARCHIVE', paths: ['ANCESTRAL_RITUAL', 'LORE_ARCHIVIST', 'INK_LITERATI', 'NETHER_GRAVE'], mult: 1.78, shieldPct: 0.16 },
    DUET_FORTUNE_ARENA_GAMBIT: { id: 'DUET_FORTUNE_ARENA_GAMBIT', nameTh: 'เดิมพันชะตาผสานสังเวียนไร้พ่าย', bondType: 'FORTUNE_ARENA', paths: ['FORTUNE_GAMBLER', 'ARENA_GLORY', 'MERCANTILE_DAO', 'BODY'], mult: 1.84, shieldPct: 0.14 },
    DUET_TIDE_HUSBANDRY_BLOOM: { id: 'DUET_TIDE_HUSBANDRY_BLOOM', nameTh: 'กระแสสมุทรหล่อเลี้ยงพฤกษาสวรรค์', bondType: 'TIDE_HUSBANDRY', paths: ['TIDE_VOYAGER', 'SPIRIT_HUSBANDRY', 'SAGE_SUPPORT', 'CELESTIAL_WEATHER'], mult: 1.72, shieldPct: 0.18 }
  });

  C.tryExecuteDuetSkill = (W, f, caster, partner, target, opts) => {
    opts = opts || {};
    if (!caster || !partner || caster.id === partner.id || !C.alive(caster) || !C.alive(partner) || !target || !C.alive(target)) {
      return { ok: false, reason: 'invalid-participants' };
    }
    const tNow = (W && W.t) || 0;
    if (!opts.ignoreCooldown && ((caster._duetCdUntil && caster._duetCdUntil > tNow) || (partner._duetCdUntil && partner._duetCdUntil > tNow))) {
      return { ok: false, reason: 'cooldown-active' };
    }
    const dist = (Number.isFinite(caster.x) && Number.isFinite(partner.x)) ? Math.hypot(caster.x - partner.x, caster.y - partner.y) : 1.5;
    if (!opts.ignoreDistance && dist > 3.0) {
      return { ok: false, reason: 'out-of-range', dist };
    }
    const cPath = caster.cult && caster.cult.path;
    const pPath = partner.cult && partner.cult.path;
    let pathDuetSpec = null;
    if (cPath && pPath) {
      for (const ds of Object.values(C.DUET_CATALOG)) {
        if (Array.isArray(ds.paths) && ds.paths.includes(cPath) && ds.paths.includes(pPath)) {
          pathDuetSpec = ds;
          break;
        }
      }
    }
    const isCompanion = caster.companionId === partner.id || partner.companionId === caster.id;
    const isMentorDisciple = caster.mentorId === partner.id || partner.mentorId === caster.id || caster.mentor === partner.id || partner.mentor === caster.id;
    const isThreadBonded = Array.isArray(caster.destinyThreads) && caster.destinyThreads.some(th => th && (th.type === 'RED_THREAD' || th.type === 'GOLD_THREAD') && (th.aId === partner.id || th.bId === partner.id));
    const usableRelic = (u, e) => !!(e && e.pairedSetId && (!g.MARTIAL || !g.MARTIAL.gearUsable || g.MARTIAL.gearUsable(u, e)));
    const casterPairs = new Set(Object.values(caster.equip || {}).filter(e => usableRelic(caster, e)).map(e => e.pairedSetId));
    const isPairedRelicBond = casterPairs.size > 0 && Object.values(partner.equip || {}).some(e => usableRelic(partner, e) && casterPairs.has(e.pairedSetId));
    const hasPersonalBond = isCompanion || isMentorDisciple || isThreadBonded || isPairedRelicBond || !!opts.forceBond || !!opts.allowUnbondedPathDuet;
    if (!hasPersonalBond) {
      return { ok: false, reason: 'no-resonance-bond' };
    }
    const spec = (opts.duetId && C.DUET_CATALOG[opts.duetId])
      ? C.DUET_CATALOG[opts.duetId]
      : (pathDuetSpec || (isPairedRelicBond ? C.DUET_CATALOG.DUET_PAIRED_RELIC_HARMONY : isCompanion ? C.DUET_CATALOG.DUET_TWIN_LOTUS_SWORD : isMentorDisciple ? C.DUET_CATALOG.DUET_MASTER_DISCIPLE_INHERITANCE : C.DUET_CATALOG.DUET_FATED_THREADS_RESONANCE));
    const ST = STs();
    const cSt = ST ? ST.get(caster) : { atk: 50, matk: 50, pen: 10 };
    const pSt = ST ? ST.get(partner) : { atk: 50, matk: 50, pen: 10 };
    const tSt = ST ? ST.get(target) : { def: 30, mdef: 30 };
    const combAtk = Math.max(cSt.atk || 0, cSt.matk || 0) + Math.max(pSt.atk || 0, pSt.matk || 0) * 0.65;
    const defVal = Math.min(tSt.def || 0, tSt.mdef || 0) * (1 - clamp(((cSt.pen || 0) + (pSt.pen || 0)) / 160, 0, 0.75));
    const mit = 100 / (100 + Math.max(0, defVal * 0.55));
    const hpBonusCap = Math.min(combAtk * 0.55, C.hpMax(target) * (C.isBossUnit(target) ? 0.03 : 0.06));
    const dmg = Math.max(18, Math.round(Math.min(C.hpMax(target) * (C.isBossUnit(target) ? 0.16 : 0.28), (combAtk * 1.35 + hpBonusCap) * mit) * spec.mult));
    C.applyDamage(W, f, caster, target, dmg, spec.nameTh);
    if (ST) {
      ST.addStatus(caster, 'shield', 14, { amt: Math.round(C.hpMax(caster) * spec.shieldPct) }, tNow);
      ST.addStatus(partner, 'shield', 14, { amt: Math.round(C.hpMax(partner) * spec.shieldPct) }, tNow);
    }
    caster._duetCdUntil = tNow + 16;
    partner._duetCdUntil = tNow + 16;
    caster.fx = { t: tNow, text: '☯️ ' + spec.nameTh + '!' };
    partner.fx = { t: tNow, text: '☯️ ประสานวิชาคู่!' };
    caster.lastDuetSkill = { t: tNow, duetId: spec.id, nameTh: spec.nameTh, partnerId: partner.id, targetId: target.id, dmg, targetX: target.x, targetY: target.y, originX: caster.x, originY: caster.y, partnerX: partner.x, partnerY: partner.y };
    if(CULT.EXPERIENCE_TRAITS && dmg>0) {
      CULT.EXPERIENCE_TRAITS.emit(W,caster,'DUET_RESONANCE_CAST',{partnerId:partner.id});
      CULT.EXPERIENCE_TRAITS.emit(W,partner,'DUET_RESONANCE_CAST',{partnerId:caster.id});
    }
    return { ok: true, duet: spec, dmg, partnerId: partner.id, targetId: target.id };
  };

  /* ---------- Patch v3.4.0 [PROP-09]: Multi-Turn Charged Skills & Poise Shield ---------- */
  C.startChargedSkill = (W, f, caster, target, skillSpec, opts) => {
    opts = opts || {};
    if (!caster || !C.alive(caster)) return { ok: false, reason: 'invalid-caster' };
    const sk = skillSpec || { id: 'CHARGED_HEAVEN_SLASH', nameTh: 'เพลงกระบี่ชาร์จพลังผ่าสวรรค์', M: 1.4, type: 'p', cd: 16 };
    const ticks = Math.max(1, opts.ticks || 2);
    const hasVajraCarapace = !!(caster && !caster.foe && caster.defensiveArtState && CULT && CULT.DEFENSIVE_ARTS && CULT.DEFENSIVE_ARTS.resolveNpcDefense(W, caster)?.archetypeId === 'IRON_VAJRA_CARAPACE');
    const basePoise = opts.poiseShield != null ? opts.poiseShield : 80;
    const poiseShield = hasVajraCarapace ? Math.round(basePoise * 1.45) : basePoise;
    const releaseMult = opts.releaseMult || 1.65;
    caster.act = caster.act || { id: 'fight', ctx: {} };
    caster.act.ctx = caster.act.ctx || {};
    caster.act.ctx.channeling = {
      skillId: sk.id,
      skill: sk,
      targetId: target ? target.id : null,
      totalTicks: ticks,
      ticksLeft: ticks,
      tickM: 0.35,
      finishM: +((sk.M || 1.0) * releaseMult).toFixed(3),
      releaseMult,
      isChargedSkill: true,
      poiseShield,
      maxPoiseShield: poiseShield
    };
    const ST = STs();
    if (ST) ST.addStatus(caster, 'channeling', ticks * 4 + 4, null, (W && W.t) || 0);
    caster.fx = { t: (W && W.t) || 0, text: '⚡ ชาร์จพลัง「' + sk.nameTh + '」' };
    return { ok: true, channeling: caster.act.ctx.channeling };
  };

  /* ---------- Patch v3.4.0 [PROP-10]: Boss Beast Anatomy Part-Breaking & Targeted Drops ---------- */
  const ANATOMY_BREAKER = {};
  ANATOMY_BREAKER.PART_CATALOG = Object.freeze({
    HORN_CROWN: { id: 'HORN_CROWN', nameTh: 'เขามงกุฎราชันอสูร', hpRatio: 0.15, debuffStatus: 'weaken', dropItemId: 'MAT_BOSS_HORN_CROWN', dropNameTh: 'เขาราชันอสูรบรรพกาล' },
    VENOM_SAC: { id: 'VENOM_SAC', nameTh: 'ถุงพิษมรกตอสูร', hpRatio: 0.12, debuffStatus: 'silence', disablePoison: true, dropItemId: 'MAT_BOSS_VENOM_SAC', dropNameTh: 'ถุงพิษอสูรพันปี' },
    WING_MEMBRANE: { id: 'WING_MEMBRANE', nameTh: 'พังผืดปีกวายุอสูร', hpRatio: 0.12, debuffStatus: 'slow', dropItemId: 'MAT_BOSS_WING', dropNameTh: 'ปีกวายุราชันอสูร' },
    CORE_SHELL: { id: 'CORE_SHELL', nameTh: 'เกราะอกแก่นอสูร', hpRatio: 0.18, debuffStatus: 'armorbreak', dropItemId: 'MAT_BOSS_CORE_SHELL', dropNameTh: 'เกล็ดเกราะอกราชันอสูร' }
  });

  ANATOMY_BREAKER.initBossParts = bossUnit => {
    if (!bossUnit) return null;
    if (!bossUnit.anatomyParts || typeof bossUnit.anatomyParts !== 'object') {
      const hm = Math.max(100, C.hpMax(bossUnit));
      bossUnit.anatomyParts = {};
      for (const [pid, spec] of Object.entries(ANATOMY_BREAKER.PART_CATALOG)) {
        const pMax = Math.max(25, Math.round(hm * spec.hpRatio));
        bossUnit.anatomyParts[pid] = {
          id: pid,
          nameTh: spec.nameTh,
          hp: pMax,
          maxHp: pMax,
          broken: false,
          dropItemId: spec.dropItemId,
          dropNameTh: spec.dropNameTh
        };
      }
      bossUnit.brokenParts = [];
      bossUnit.guaranteedOrganDrops = [];
    }
    return bossUnit.anatomyParts;
  };

  ANATOMY_BREAKER.damageBossPart = (W, f, attacker, bossUnit, partId, dmg, opts) => {
    opts = opts || {};
    if (!bossUnit) return { ok: false, reason: 'no-boss' };
    const parts = ANATOMY_BREAKER.initBossParts(bossUnit);
    const pKey = partId && parts[partId] ? partId : 'HORN_CROWN';
    const part = parts[pKey];
    const spec = ANATOMY_BREAKER.PART_CATALOG[pKey];
    if (!part) return { ok: false, reason: 'invalid-part' };
    const dealt = Math.max(1, Math.round(Number(dmg) || 25));
    part.hp = Math.max(0, part.hp - dealt);
    let newlyBroken = false;
    if (part.hp === 0 && !part.broken) {
      part.broken = true;
      newlyBroken = true;
      bossUnit.brokenParts = bossUnit.brokenParts || [];
      if (!bossUnit.brokenParts.includes(pKey)) bossUnit.brokenParts.push(pKey);
      bossUnit.guaranteedOrganDrops = bossUnit.guaranteedOrganDrops || [];
      if (!bossUnit.guaranteedOrganDrops.includes(spec.dropItemId)) {
        bossUnit.guaranteedOrganDrops.push(spec.dropItemId);
      }
      if (W && W.sect && (!attacker || !attacker.foe)) {
        if (g.ECO && g.ECO.add) g.ECO.add(W, spec.dropItemId, 1);
        else { W.sect.stock = W.sect.stock || {}; W.sect.stock[spec.dropItemId] = (W.sect.stock[spec.dropItemId] || 0) + 1; }
      }
      if (spec.disablePoison) bossUnit.poisonDisabled = true;
      const ST = STs();
      if (ST && spec.debuffStatus) ST.addStatus(bossUnit, spec.debuffStatus, 20, null, (W && W.t) || 0);
      bossUnit.fx = { t: (W && W.t) || 0, text: '💥 ทำลาย' + spec.nameTh + '!' };
    }
    if (!opts.fromStrike || newlyBroken) {
      C.applyDamage(W, f, attacker, bossUnit, Math.round(dealt * (opts.fromStrike ? 0.25 : 0.5)), 'เล็งทำลาย' + spec.nameTh);
    }
    return {
      ok: true,
      partId: pKey,
      part,
      newlyBroken,
      dropItemId: newlyBroken ? spec.dropItemId : null
    };
  };
  C.ANATOMY_BREAKER = ANATOMY_BREAKER;

  /* ---------- Patch v4.0.0 [Pillar 2]: Action-Derived Behavioral Mastery Traits (COMBAT.ACTION_MASTERY_TRAITS) ---------- */
  const ACTION_MASTERY_TRAITS = {};
  ACTION_MASTERY_TRAITS.TRAIT_DEFS = Object.freeze({
    TRAIT_PARRY_COUNTER: {
      id: 'TRAIT_PARRY_COUNTER',
      nameTh: 'กระบี่ตอบโต้',
      icon: '⚔️',
      statKey: 'parryCount',
      threshold: 15,
      reflectDmgBonus: 0.15,
      descTh: 'ปัดป้องครบ 15 ครั้ง: ความเสียหายสะท้อนกลับ +15%'
    },
    TRAIT_VANGUARD_GUARD: {
      id: 'TRAIT_VANGUARD_GUARD',
      nameTh: 'ทวนพิทักษ์',
      icon: '🛡️',
      statKey: 'coverCount',
      threshold: 20,
      defBonusPct: 0.12,
      allyDefAuraPct: 0.12,
      descTh: 'เข้าขวางรับดาเมจแทนเพื่อนครบ 20 ครั้ง: ป้องกันตนเองและเพื่อนข้างเคียง +12%'
    },
    TRAIT_COMBAT_MEDIC: {
      id: 'TRAIT_COMBAT_MEDIC',
      nameTh: 'หมอสนาม',
      icon: '⚕️',
      statKey: 'clutchHealCount',
      threshold: 10,
      clutchHealBonusPct: 0.20,
      descTh: 'ฮีลช่วยเพื่อนที่ HP < 25% ครบ 10 ครั้ง: ผลฮีลฉุกเฉิน +20%'
    },
    TRAIT_FORMATION_STRATEGIST: {
      id: 'TRAIT_FORMATION_STRATEGIST',
      nameTh: 'ผู้วางหมาก',
      icon: '☯️',
      statKey: 'formationTicks',
      threshold: 30,
      qiRegenBonusPct: 0.15,
      descTh: 'เปิดใช้ค่ายกลในสนามรบสะสมครบ 30 เทิร์น: ฟื้นฟูปราณ +15%'
    }
  });
  ACTION_MASTERY_TRAITS.TRAITS = ACTION_MASTERY_TRAITS.TRAIT_DEFS;

  ACTION_MASTERY_TRAITS.ensureHistory = npc => {
    if (!npc) return null;
    if (!npc.combatHistory || typeof npc.combatHistory !== 'object') {
      npc.combatHistory = {
        parryCount: 0,
        coverCount: 0,
        clutchHealCount: 0,
        formationTicks: 0,
        unlockedTraits: []
      };
    }
    if (typeof npc.combatHistory.parryCount !== 'number') npc.combatHistory.parryCount = 0;
    if (typeof npc.combatHistory.coverCount !== 'number') npc.combatHistory.coverCount = 0;
    if (typeof npc.combatHistory.clutchHealCount !== 'number') npc.combatHistory.clutchHealCount = 0;
    if (typeof npc.combatHistory.formationTicks !== 'number') npc.combatHistory.formationTicks = 0;
    if (!Array.isArray(npc.combatHistory.unlockedTraits)) npc.combatHistory.unlockedTraits = [];
    if (!Array.isArray(npc.actionMasteryTraits)) npc.actionMasteryTraits = npc.combatHistory.unlockedTraits.slice();
    return npc.combatHistory;
  };

  ACTION_MASTERY_TRAITS.hasTrait = (npc, traitId) => {
    if (!npc || !traitId) return false;
    const ch = npc.combatHistory;
    if (ch && Array.isArray(ch.unlockedTraits) && ch.unlockedTraits.includes(traitId)) return true;
    if (Array.isArray(npc.actionMasteryTraits) && npc.actionMasteryTraits.includes(traitId)) return true;
    return false;
  };

  ACTION_MASTERY_TRAITS.checkAndUnlockTraits = (W, npc, opts) => {
    opts = opts || {};
    const ch = ACTION_MASTERY_TRAITS.ensureHistory(npc);
    if (!ch) return { ok: false, newlyUnlocked: [] };
    const newlyUnlocked = [];
    const wRef = W || (g.W || (g.G && g.G.W)) || (g.SECT && g.SECT.PEAKS && g.SECT.PEAKS._activeWorld);

    for (const spec of Object.values(ACTION_MASTERY_TRAITS.TRAIT_DEFS)) {
      const count = Number(ch[spec.statKey]) || 0;
      if (count >= spec.threshold && !ch.unlockedTraits.includes(spec.id)) {
        ch.unlockedTraits.push(spec.id);
        if (!Array.isArray(npc.actionMasteryTraits)) npc.actionMasteryTraits = [];
        if (!npc.actionMasteryTraits.includes(spec.id)) npc.actionMasteryTraits.push(spec.id);
        newlyUnlocked.push(spec);
        npc._ver = (npc._ver || 1) + 1;
        if (g.STATS && g.STATS.dirty) g.STATS.dirty(npc);

        if (wRef) {
          if (!Array.isArray(wRef.chronicle)) wRef.chronicle = [];
          const actorName = (g.HC && g.HC.fullName) ? g.HC.fullName(npc) : (npc.nameTh || npc.id);
          const entry = {
            category: 'BATTLE',
            icon: spec.icon,
            titleTh: actorName + ' บรรลุรอยชำนาญสนามรบ「' + spec.nameTh + '」!',
            storyTh: actorName + ' สั่งสมประสบการณ์จริงในสมรภูมิจนตื่นรู้เทรตถาวร ' + spec.nameTh + ' (' + spec.descTh + ')',
            consequenceTh: spec.descTh,
            npcIds: [npc.id],
            traitId: spec.id
          };
          if (!opts.quiet) {
            if (g.EXPED && g.EXPED.recordChronicle) {
              g.EXPED.recordChronicle(wRef, Object.assign({ allowDuplicate: true }, entry));
            } else {
              wRef.chronicle.unshift(Object.assign({ id: 'CHRON_TRAIT_' + spec.id + '_' + (wRef.t || 0), day: wRef.day || 1, t: wRef.t || 0 }, entry));
            }
          }
          if (wRef.log && !opts.quiet) {
            wRef.log('combat', spec.icon + ' ' + actorName + ' ตื่นรู้รอยชำนาญ「' + spec.nameTh + '」(' + spec.descTh + ')!', [npc.id]);
          }
        }
      }
    }
    return {
      ok: true,
      newlyUnlocked,
      unlockedTraits: ch.unlockedTraits.slice(),
      combatHistory: ch
    };
  };

  ACTION_MASTERY_TRAITS.recordAction = (W, npc, actionKey, amount, opts) => {
    if (!npc || npc.foe) return { ok: false, reason: 'invalid-npc' };
    const ch = ACTION_MASTERY_TRAITS.ensureHistory(npc);
    const keyMap = {
      PARRY: 'parryCount',
      parry: 'parryCount',
      parryCount: 'parryCount',
      TRAIT_PARRY_COUNTER: 'parryCount',
      COVER: 'coverCount',
      cover: 'coverCount',
      coverCount: 'coverCount',
      TRAIT_VANGUARD_GUARD: 'coverCount',
      CLUTCH_HEAL: 'clutchHealCount',
      clutchHeal: 'clutchHealCount',
      clutchHealCount: 'clutchHealCount',
      TRAIT_COMBAT_MEDIC: 'clutchHealCount',
      FORMATION: 'formationTicks',
      formation: 'formationTicks',
      formationTicks: 'formationTicks',
      TRAIT_FORMATION_STRATEGIST: 'formationTicks'
    };
    const statKey = keyMap[actionKey] || actionKey;
    if (!(statKey in ch)) return { ok: false, reason: 'unknown-action-key' };
    const raw = Number(amount != null ? amount : 1);
        if (!Number.isFinite(raw) || raw <= 0) return { ok: false, reason: 'invalid-amount' };
        const inc = Math.round(raw);
        if (!inc) return { ok: false, reason: 'invalid-amount' };
    ch[statKey] = (ch[statKey] || 0) + inc;
    const res = ACTION_MASTERY_TRAITS.checkAndUnlockTraits(W, npc, opts);
    return {
      ok: true,
      statKey,
      newValue: ch[statKey],
      newlyUnlocked: res.newlyUnlocked,
      unlockedTraits: res.unlockedTraits
    };
  };

  ACTION_MASTERY_TRAITS.getTraitModifiers = npc => {
    const ch = ACTION_MASTERY_TRAITS.ensureHistory(npc);
    const unlocked = (ch && ch.unlockedTraits) || [];
    return {
      hasParryCounter: unlocked.includes('TRAIT_PARRY_COUNTER'),
      hasVanguardGuard: unlocked.includes('TRAIT_VANGUARD_GUARD'),
      hasCombatMedic: unlocked.includes('TRAIT_COMBAT_MEDIC'),
      hasFormationStrategist: unlocked.includes('TRAIT_FORMATION_STRATEGIST'),
      reflectDmgBonus: unlocked.includes('TRAIT_PARRY_COUNTER') ? 0.15 : 0,
      defBonusPct: unlocked.includes('TRAIT_VANGUARD_GUARD') ? 0.12 : 0,
      allyDefAuraPct: unlocked.includes('TRAIT_VANGUARD_GUARD') ? 0.12 : 0,
      clutchHealBonusPct: unlocked.includes('TRAIT_COMBAT_MEDIC') ? 0.20 : 0,
      qiRegenBonusPct: unlocked.includes('TRAIT_FORMATION_STRATEGIST') ? 0.15 : 0,
      unlockedTraits: unlocked.slice()
    };
  };

  C.ACTION_MASTERY_TRAITS = ACTION_MASTERY_TRAITS;


  C.invokeAncestralPhantom = (W, f, opts) => {
    if (g.SECT && g.SECT.ANCESTRAL_PAVILION && g.SECT.ANCESTRAL_PAVILION.invokeFounderPhantom) {
      return g.SECT.ANCESTRAL_PAVILION.invokeFounderPhantom(W, f, opts);
    }
    return { ok: false, reason: 'no-ancestral-pavilion' };
  };


  /* =========================================================================
   * PATCH v2.0.0: PILLAR 5 — 27 GRAND DAO CROSS-PATH SYNERGIES
   * (ระบบความเข้ากันได้ข้ามมหาวิถีทั้ง 27 สายในปาร์ตี้และสมรภูมิ)
   * ========================================================================= */
  C.CROSS_PATH_SYNERGIES = Object.freeze([
    { id: 'SYN_IMPERIAL_CHARTER', paths: ['MERCANTILE_DAO', 'STRATEGY_GOVERNANCE'], nameTh: 'พันธสัญญาจักรพรรดิและพิชัยยุทธ์การคลัง', powerBonus: 0.14, mitigationBonus: 0.06, descTh: 'ผสานลูกคิดการค้าและตราอาญาสิทธิ์ เพิ่มพลังรบทั้งทีม +14% และลดดาเมจ 6%' },
    { id: 'SYN_HEAVENLY_TEMPEST_SWORD', paths: ['CELESTIAL_WEATHER', 'XIAN'], nameTh: 'กระบี่อัสนีบัญชาฟ้าดิน', powerBonus: 0.15, mitigationBonus: 0.04, descTh: 'ปราณฟ้าดินหนุนคมกระบี่เซียน เพิ่มความแรงวิชาธาตุลม/สายฟ้าและกระบี่ +15%' },
    { id: 'SYN_HEAVY_GRAVITY_FORTRESS', paths: ['GRAVITY_DAO', 'MECH_PUPPET'], nameTh: 'ป้อมปราการกลจักรแรงโน้มถ่วงดารา', powerBonus: 0.12, mitigationBonus: 0.10, descTh: 'สนามแรงโน้มถ่วงเสริมเกราะหุ่นเชิดกลไก ลดดาเมจที่ได้รับ 10% และเพิ่มพลังโจมตี +12%' },
    { id: 'SYN_DRAGON_VEIN_TRIGRAM', paths: ['DRAGON_VEIN_GEOMANCY', 'ARRAY_TALISMAN'], nameTh: 'ค่ายกลแปดทิศผูกชีพจรมังกร', powerBonus: 0.13, mitigationBonus: 0.09, descTh: 'ยึดโยงค่ายกลเข้ากับชีพจรปฐพี เพิ่มความแข็งแกร่งม่านพลังและพลังวิชา +13%' },
    { id: 'SYN_LOTUS_SAMSARA_NIRVANA', paths: ['BUDDHA_DHARMA', 'KARMA_SAMSARA'], nameTh: 'กงล้อโพธิญาณวัฏสงสารนิพพาน', powerBonus: 0.12, mitigationBonus: 0.10, descTh: 'บารมีพุทธะผสานกงล้อกรรม สะท้อนวิบากกรรมและลดความเสียหายขาเข้า 10%' },
    { id: 'SYN_SPACETIME_CONTINUUM', paths: ['VOID_SPACE', 'CHRONO_EPOCH'], nameTh: 'มหาค่ายกลมิติ-กาลเวลานิรันดร์', powerBonus: 0.16, mitigationBonus: 0.08, descTh: 'ผสานรอยแยกมิติและทรายกาลเวลา เพิ่มความเร็วร่าย หลบหลีก และพลังทำลาย +16%' },
    { id: 'SYN_SOUL_ZITHER_REQUIEM', paths: ['SONIC_HARMONY', 'HEART_SOUL'], nameTh: 'คีตมายาสะกดวิญญาณเจ็ดสาย', powerBonus: 0.14, mitigationBonus: 0.06, descTh: 'คลื่นเสียงประสานจิตตานุภาพ ทะลวงป้องกันจิตและสลายคูลดาวน์ศัตรู' },
    { id: 'SYN_BLOOD_GU_APOCALYPSE', paths: ['VENOM_GU', 'DEMON'], nameTh: 'เพลิงมารกู่โลหิตกลืนสวรรค์', powerBonus: 0.16, mitigationBonus: 0.04, descTh: 'หนอนกู่ปรสิตผสานปราณมาร สูบเลือดและปราณศัตรูอย่างรุนแรง (+16% พลังทำลาย)' },
    { id: 'SYN_ATAVISM_BEAST_PACK', paths: ['PRIMORDIAL_SHIFTER', 'BEAST_SOVEREIGN'], nameTh: 'ราชันย์อสูรสายเลือดบรรพกาลคำราม', powerBonus: 0.15, mitigationBonus: 0.07, descTh: 'ร่างแปลงเทพอสูรนำทัพฝูงสัตว์วิญญาณ เพิ่มพลังโจมตีกายภาพและความอึดทั้งทีม' },
    { id: 'SYN_STAR_LITERATI_MANDATE', paths: ['ASTRO_DIVINATION', 'INK_LITERATI'], nameTh: 'โองการสวรรค์จารึกดาราพยากรณ์', powerBonus: 0.14, mitigationBonus: 0.06, descTh: 'คำนวณชะตาดาราพร้อมจารึกอักษรศักดิ์สิทธิ์ เพิ่มความแม่นยำและคริติคอลสูงสุด' },
    { id: 'SYN_SILK_AUTOMATON_THEATER', paths: ['SOUL_PUPPETRY', 'MECH_PUPPET'], nameTh: 'โรงละครหมื่นหุ่นเชิดวิญญาณกลไก', powerBonus: 0.14, mitigationBonus: 0.08, descTh: 'ผสานไหมเชิดวิญญาณและแกนกลจักร ควบคุมสมรภูมิและแบ่งรับความเสียหาย' },
    { id: 'SYN_CHAOS_GENESIS_FORGE', paths: ['PRIMORDIAL_CHAOS', 'CRAFT_CREATION'], nameTh: 'เตาหลอมหงเหมิงรังสรรค์จักรวาล', powerBonus: 0.16, mitigationBonus: 0.07, descTh: 'ปราณโกลาหลบรรพกาลหลอมรวมเพลิงสวรรค์ ทลายเกราะธาตุทุกชนิด' },
    { id: 'SYN_WAYFARER_BENEVOLENT_HERB', paths: ['WANDERING_DAO', 'SAGE_SUPPORT'], nameTh: 'หมอเทวดาพเนจรหมื่นลี้', powerBonus: 0.12, mitigationBonus: 0.09, descTh: 'ก้าวพเนจรผสานโอสถคีตเวทย์ ฟื้นฟูพลังชีวิตและคลายสถานะร้ายอย่างรวดเร็ว' },
    { id: 'SYN_BUSHIDO_SHINOBI_ECLIPSE', paths: ['SHADOW_SAMURAI', 'NINPO_SHADOW'], nameTh: 'ดาบไร้เงาและนินจาเร้นสังหาร', powerBonus: 0.16, mitigationBonus: 0.06, descTh: 'ร่างแยกเงาดึงความสนใจให้คมดาบอิไอฟันสังหารจุดตาย เพิ่มดาเมจคริติคอล +16%' },
    { id: 'SYN_HIGHER_REALM_THEOPHANY', paths: ['DIVINE_SUMMONER', 'DIVINE_POSSESSION'], nameTh: 'มหาเทวสภาจุติประทับภพ', powerBonus: 0.18, mitigationBonus: 0.08, descTh: 'ผสานร่างอัญเชิญและร่างทรงเทวะเบื้องบน เพิ่มอานุภาพพลังเทวะ +18% และลดความเสียหาย +8%' },
    { id: 'SYN_KHMER_NECRO_SANCTUARY', paths: ['OCCULT_MAGE', 'NETHER_GRAVE'], nameTh: 'บรมครูอาคมสะกดสุสานยมโลก', powerBonus: 0.14, mitigationBonus: 0.10, descTh: 'ผสานแรงครูคงกระพันและเกราะกระดูกสุสาน เพิ่มความถึกทนของกองทัพสูงสุด' },
    { id: 'SYN_TIDE_STORM', paths: ['TIDE_VOYAGER', 'CELESTIAL_WEATHER'], nameTh: 'ค่ายกลคลื่นสมุทรเรียกพายุสวรรค์', powerBonus: 0.14, mitigationBonus: 0.08, descTh: 'ผสานปราณสมุทรและเมฆาพายุ เพิ่มพลังทำลายและลดดาเมจ' },
    { id: 'SYN_ARENA_TITAN', paths: ['ARENA_GLORY', 'BODY'], nameTh: 'ค่ายกลสังเวียนกายาเหล็กไร้พ่าย', powerBonus: 0.15, mitigationBonus: 0.10, descTh: 'ผสานนักสู้สังเวียนและกายาเหล็ก เพิ่มพลังโจมตีและป้องกัน' },
    { id: 'SYN_HUSBANDRY_GU', paths: ['SPIRIT_HUSBANDRY', 'VENOM_GU'], nameTh: 'ค่ายกลวิญญาณอสูรผสานกู่พิษ', powerBonus: 0.13, mitigationBonus: 0.08, descTh: 'ผสานผู้เลี้ยงสัตว์วิญญาณและกู่พิษ' },
    { id: 'SYN_ARCHIVE_STAR', paths: ['LORE_ARCHIVIST', 'ASTRO_DIVINATION'], nameTh: 'ค่ายกลหอคัมภีร์ส่องดาราพยากรณ์', powerBonus: 0.13, mitigationBonus: 0.09, descTh: 'ผสานปราชญ์หอคัมภีร์และพยากรณ์ดารา' },
    { id: 'SYN_ANCESTRAL_DEITY', paths: ['ANCESTRAL_RITUAL', 'DIVINE_SUMMONER'], nameTh: 'ค่ายกลบรรพชนอัญเชิญเทวะสถิต', powerBonus: 0.15, mitigationBonus: 0.09, descTh: 'ผสานพิธีบรรพชนและผู้อัญเชิญเทวะ' },
    { id: 'SYN_FORTUNE_MERCHANT', paths: ['FORTUNE_GAMBLER', 'MERCANTILE_DAO'], nameTh: 'ค่ายกลเต๋าพาณิชย์พลิกชะตาทองคำ', powerBonus: 0.14, mitigationBonus: 0.07, descTh: 'ผสานนักพนันชะตาและเต๋าพาณิชย์' },
    { id: 'SYN_FLESH_DEMON', paths: ['DEVOURING_FLESH', 'DEMON'], nameTh: 'ค่ายกลกลืนโลหิตอสูรบรรพกาล', powerBonus: 0.16, mitigationBonus: 0.06, descTh: 'ผสานกลืนกินเนื้อโลหิตและปราณมาร' },
    { id: 'SYN_HERETIC_SOUL', paths: ['VOID_HERETIC_PACT', 'HEART_SOUL'], nameTh: 'ค่ายกลพันธสัญญาว่างเปล่าสะกดวิญญาณ', powerBonus: 0.15, mitigationBonus: 0.07, descTh: 'ผสานพันธสัญญานอกรีตและจิตวิญญาณ' }
  ]);

  C.evaluateCrossPathSynergies = party => {
    const list = Array.isArray(party) ? party.filter(u => u && !u.dead) : [];
    const activePaths = new Set();
    list.forEach(u => { if (u.cult && u.cult.path) activePaths.add(u.cult.path); });
    const matched = [];
    let totalPowerBonus = 0;
    let totalMitigationBonus = 0;
    for (let i = 0; i < C.CROSS_PATH_SYNERGIES.length; i++) {
      const syn = C.CROSS_PATH_SYNERGIES[i];
      if (syn.paths.every(p => activePaths.has(p))) {
        matched.push(syn);
        totalPowerBonus += syn.powerBonus;
        totalMitigationBonus += syn.mitigationBonus;
      }
    }
    return {
      activePaths: Array.from(activePaths),
      matchedSynergies: matched,
      powerMultiplier: +(1 + Math.min(0.45, totalPowerBonus)).toFixed(3),
      mitigationBonus: +Math.min(0.30, totalMitigationBonus).toFixed(3)
    };
  };


  /* =========================================================================
   * PATCH v2.4.0: 16 COMPOSABLE COMBAT KEYWORDS (COMBAT.keywordsOf & COMBAT.reflectOf)
   * AND ROW / BODYBLOCK GRID FORMATION (C03: FRONT_ROW / BACK_ROW)
   * ========================================================================= */
  C.KEYWORDS_CATALOG = Object.freeze({
    KW_ACCURACY: { id: 'KW_ACCURACY', group: 'OFFENSE', nameTh: 'เนตรแม่นยำ (Accuracy)', cap: 60 },
    KW_MARKSMAN_FOCUS: { id: 'KW_MARKSMAN_FOCUS', group: 'OFFENSE', nameTh: 'เพ่งเล็งจุดตายระยะไกล (Marksman Focus)', minDist: 2.2 },
    KW_CRIT_OVERFLOW: { id: 'KW_CRIT_OVERFLOW', group: 'CRIT', nameTh: 'คริติคอลล้นทะลัก (Crit Overflow)', convRatio: 1.5 },
    KW_CRIT_BREAK: { id: 'KW_CRIT_BREAK', group: 'CRIT', nameTh: 'คริทลายเกราะ (Crit Break)', penAddOnCrit: 14 },
    KW_PIERCE: { id: 'KW_PIERCE', group: 'PIERCE', nameTh: 'เจาะเกราะปราณ (Pierce)', cap: 82 },
    KW_ARMOR_READ: { id: 'KW_ARMOR_READ', group: 'PIERCE', nameTh: 'อ่านจุดอ่อนเกราะหนัก (Armor Read)', bonusPenVsTank: 14 },
    KW_REFLECT: { id: 'KW_REFLECT', group: 'DEFENSE', nameTh: 'สะท้อนความเสียหาย (Reflect)', capPct: 0.35 },
    KW_REFLECT_CONSOLIDATE: { id: 'KW_REFLECT_CONSOLIDATE', group: 'DEFENSE', nameTh: 'รวมศูนย์สะท้อนปราณ (Consolidated Reflect)', capHpMaxPct: 0.22 },
    KW_ABSORB_RELEASE: { id: 'KW_ABSORB_RELEASE', group: 'DEFENSE', nameTh: 'ดูดซับแล้วปลดปล่อย (Absorb & Release)', storeRatio: 0.25 },
    KW_ADAPTIVE_RESIST: { id: 'KW_ADAPTIVE_RESIST', group: 'DEFENSE', nameTh: 'เกราะปรับตัวต้านธาตุ (Adaptive Resist)', maxStacks: 3, perStackMit: 0.06 },
    KW_LAST_BREATH: { id: 'KW_LAST_BREATH', group: 'SURVIVAL', nameTh: 'ปราการเฮือกสุดท้าย (Last Breath)', hpThreshold: 0.35, mitBonus: 0.18, lifestealBonus: 0.12 },
    KW_TEMPO_STEAL: { id: 'KW_TEMPO_STEAL', group: 'CONTROL', nameTh: 'ช่วงชิงจังหวะร่าย (Tempo Steal)', castSteal: 12 },
    KW_STATUS_TRANSFER: { id: 'KW_STATUS_TRANSFER', group: 'CONTROL', nameTh: 'ถ่ายโอนสถานะร้าย (Status Transfer)', icdTicks: 10 },
    KW_CHARGE_RELEASE: { id: 'KW_CHARGE_RELEASE', group: 'TACTICAL', nameTh: 'ชาร์จปราณปลดปล่อย (Charge & Release)', releaseBonusMult: 1.25 },
    KW_CRAFT_PRECISION: { id: 'KW_CRAFT_PRECISION', group: 'CRAFT_CULT', nameTh: 'ความประณีตช่างเทวะ (Craft Precision)', maxQualityBonus: 0.12 },
    KW_FOCUS_WINDOW: { id: 'KW_FOCUS_WINDOW', group: 'CRAFT_CULT', nameTh: 'หน้าต่างสมาธิ (Focus Window)', earlyMult: 1.15, lateMult: 0.90 }
  });

  C.EQUIPMENT_KEYWORDS_CATALOG = Object.freeze({
    KW_CHARGE_CELL: { id: 'KW_CHARGE_CELL', group: 'EQUIPMENT', nameTh: 'ประจุสะสม (Charge Cells)', defaultMax: 3 },
    KW_PATINA_WEAR: { id: 'KW_PATINA_WEAR', group: 'EQUIPMENT', nameTh: 'สนิมเก๋าปาตินา (Patina Wear)', sweetMin: 0.30, sweetMax: 0.78 },
    KW_SEALED_PACT: { id: 'KW_SEALED_PACT', group: 'EQUIPMENT', nameTh: 'สัญญาผนึกต้องห้าม (Sealed Pact)', maxBonusPct: 0.28 },
    KW_PAIRED_RESONANCE: { id: 'KW_PAIRED_RESONANCE', group: 'EQUIPMENT', nameTh: 'สั่นพ้องคู่พันธะ (Paired Resonance)', shareBuffPct: 0.20 },
    KW_DEED_LEDGER: { id: 'KW_DEED_LEDGER', group: 'EQUIPMENT', nameTh: 'จารึกวีรกรรม (Deed Ledger)', maxStage: 3 },
    KW_TEMPERAMENT: { id: 'KW_TEMPERAMENT', group: 'EQUIPMENT', nameTh: 'จิตวิญญาณศาสตรา (Item Temperament)', syncBonus: 0.14, sulkPenalty: -0.10 },
    KW_UPKEEP_BOND: { id: 'KW_UPKEEP_BOND', group: 'EQUIPMENT', nameTh: 'พันธะเลี้ยงดู (Upkeep Bond)', dormantMult: 0.75 },
    KW_SOUL_SCAR_ECHO: { id: 'KW_SOUL_SCAR_ECHO', group: 'EQUIPMENT', nameTh: 'รอยจำวิญญาณผู้ถือครอง (Soul Scar Echo)', maxLineage: 3 }
  });

  C.itemTemperamentFit = (u, it) => {
    if (!u || !it || !it.temperament || !g.HC || !g.HC.eff) return 0;
    const E = g.HC.eff;
    if (it.temperament === 'PRIDEFUL') return E(u, 'personality.pride') >= 62 ? 1 : (E(u, 'personality.pride') <= 35 ? -1 : 0);
    if (it.temperament === 'CAUTIOUS') return E(u, 'personality.caution') >= 62 ? 1 : (E(u, 'personality.caution') <= 35 ? -1 : 0);
    if (it.temperament === 'GREEDY') return E(u, 'values.wealthResource') >= 62 ? 1 : (E(u, 'values.wealthResource') <= 35 ? -1 : 0);
    if (it.temperament === 'RIGHTEOUS') return E(u, 'values.morality') >= 62 ? 1 : (E(u, 'values.morality') <= 35 ? -1 : 0);
    return 0;
  };

  const EMPTY_KW_PROFILE = Object.freeze({
    accAdd: 0, marksmanFocus: false, critOverflow: false, critBreak: false,
    penAdd: 0, armorRead: false, reflectPct: 0, reflectConsolidate: true,
    absorbRelease: false, adaptiveResist: false, lastBreath: false,
    tempoSteal: false, statusTransfer: false, chargeRelease: false,
    craftPrecision: 0, focusWindow: false, dmgMult: 1.0, dmgMit: 0, activeKeywords: []
  });

  C.keywordsOf = u => {
    if (!u) return EMPTY_KW_PROFILE;
    const c = u.cult;
    const eq = u.equip || {};
    const ver = (u._ver || 0) + (u._passVer || 0) * 31 + (u._kwVer || 0) * 131;
    const keywordSignature = list => {
      if (!Array.isArray(list)) return '';
      let signature = '';
      for (const kw of list) {
        const kid = typeof kw === 'string' ? kw : (kw && (kw.id || kw.kw)) || '';
        const kval = (kw && kw.value != null) ? kw.value : (kw && kw.params ? JSON.stringify(kw.params) : '');
        signature += '|' + kid + ':' + kval;
      }
      return signature;
    };
    let eqSig = keywordSignature(u.combatKeywords);
    for (const slot of ['WEAPON', 'ARMOR', 'ACCESSORY']) {
      const it = eq[slot];
      const usable = !!it && (!g.MARTIAL || !g.MARTIAL.gearUsable || g.MARTIAL.gearUsable(u, it));
      eqSig += ';' + slot + ':' + (it ? (it.uid || it.id || '') : '') + ':' + (it ? it.dur : '') + ':' + usable + keywordSignature(it && it.combatKeywords);
    }
    const stc = u._activeStance || u._combatStance || '';
    const mantraStance = (u.mantraState && u.mantraState.stance) || '';
    const expVet = !!(Array.isArray(u.experienceTraits) && u.experienceTraits.some(t => t && t.id === 'EXP_TRAIT_DEFEAT_VETERAN'));
    const wType = (!u.foe && g.MARTIAL && g.MARTIAL.equippedType) ? g.MARTIAL.equippedType(u) : (u.weaponType || 'FIST');
    const craftPath = c && ['CRAFT_CREATION', 'MECH_PUPPET', 'SPIRIT_HUSBANDRY'].includes(c.path);
    const craftSkills = (u.h && u.h.skills) || {};
    const bestCraft = craftPath ? Math.max(craftSkills.ALCHEMY || 0, craftSkills.FORGING || 0, craftSkills.ARRAY || 0, craftSkills.TALISMAN || 0) : 0;
    if (u._kwCache && u._kwCache.ver === ver && u._kwCache.path === (c && c.path) && u._kwCache.sub === (c && c.sub) && u._kwCache.eqSig === eqSig && u._kwCache.stc === stc && u._kwCache.mantraStance === mantraStance && u._kwCache.expVet === expVet && u._kwCache.wType === wType && u._kwCache.bestCraft === bestCraft) {
      return u._kwCache.out;
    }

    let accAdd = 0, penAdd = 0, reflectPct = 0, dmgMult = 1.0, dmgMit = 0, craftPrecision = 0;
    let marksmanFocus = false, critOverflow = false, critBreak = false, armorRead = false;
    let absorbRelease = false, adaptiveResist = false, lastBreath = false;
    let tempoSteal = false, statusTransfer = false, chargeRelease = false, focusWindow = false;
    const activeSet = new Set();

    const pKey = c ? c.path : '';
    const subKey = c ? c.sub : '';

    // Weapon & Path intrinsic keyword bindings
    if (wType === 'BOW' || wType === 'NEEDLE' || wType === 'ASTROLABE' || pKey === 'ASTRO_DIVINATION') {
      accAdd += 12; marksmanFocus = true; activeSet.add('KW_ACCURACY'); activeSet.add('KW_MARKSMAN_FOCUS');
    }
    if (wType === 'SWORD' || wType === 'CLAW' || pKey === 'SHADOW_SAMURAI' || pKey === 'NINPO_SHADOW' || pKey === 'FORTUNE_GAMBLER') {
      critOverflow = true; critBreak = true; activeSet.add('KW_CRIT_OVERFLOW'); activeSet.add('KW_CRIT_BREAK');
    }
    if (wType === 'SPEAR' || wType === 'ABACUS' || pKey === 'LORE_ARCHIVIST' || pKey === 'STRATEGY_GOVERNANCE') {
      penAdd += 10; armorRead = true; activeSet.add('KW_PIERCE'); activeSet.add('KW_ARMOR_READ');
    }
    if (wType === 'STAFF' || wType === 'ROSARY' || pKey === 'KARMA_SAMSARA' || pKey === 'BUDDHA_DHARMA' || pKey === 'HEART_SOUL') {
      reflectPct += 0.12; activeSet.add('KW_REFLECT'); activeSet.add('KW_REFLECT_CONSOLIDATE');
    }
    if (pKey === 'GRAVITY_DAO' || pKey === 'BODY' || pKey === 'DEVOURING_FLESH' || subKey === 'VAJRA_BODHI') {
      absorbRelease = true; adaptiveResist = true; activeSet.add('KW_ABSORB_RELEASE'); activeSet.add('KW_ADAPTIVE_RESIST');
    }
    if (pKey === 'DEMON' || pKey === 'ARENA_GLORY' || pKey === 'PRIMORDIAL_SHIFTER' || (Array.isArray(u.experienceTraits) && u.experienceTraits.some(t => t && t.id === 'EXP_TRAIT_DEFEAT_VETERAN'))) {
      lastBreath = true; activeSet.add('KW_LAST_BREATH');
    }
    if (wType === 'ZITHER' || wType === 'FAN' || pKey === 'SONIC_HARMONY' || pKey === 'CHRONO_EPOCH') {
      tempoSteal = true; activeSet.add('KW_TEMPO_STEAL');
    }
    if (pKey === 'VENOM_GU' || pKey === 'OCCULT_MAGE' || pKey === 'VOID_HERETIC_PACT' || pKey === 'KARMA_SAMSARA') {
      statusTransfer = true; activeSet.add('KW_STATUS_TRANSFER');
    }
    if (wType === 'BLADE' || wType === 'BRUSH' || pKey === 'ARRAY_TALISMAN' || pKey === 'CELESTIAL_WEATHER') {
      chargeRelease = true; activeSet.add('KW_CHARGE_RELEASE');
    }
    if (craftPath) {
      craftPrecision = clamp(0.03 + (bestCraft / 100) * 0.09, 0.02, 0.12);
      activeSet.add('KW_CRAFT_PRECISION');
    }
    if (pKey === 'XIAN' || pKey === 'LORE_ARCHIVIST' || pKey === 'INK_LITERATI' || (u.mantraState && u.mantraState.stance === 'SERENE_PURIFICATION')) {
      focusWindow = true; activeSet.add('KW_FOCUS_WINDOW');
    }

    // Explicit unit.keywords or equipment keywords overrides
    const explicitList = Array.isArray(u.combatKeywords) ? u.combatKeywords.slice() : [];
    for (const slot of ['WEAPON', 'ARMOR', 'ACCESSORY']) {
      const it = eq[slot];
      if (it && (!g.MARTIAL || !g.MARTIAL.gearUsable || g.MARTIAL.gearUsable(u, it)) && Array.isArray(it.combatKeywords)) explicitList.push(...it.combatKeywords);
    }
    for (const kw of explicitList) {
      const id = typeof kw === 'string' ? kw : (kw && (kw.id || kw.kw));
      const sovSpec = C.SOVEREIGN_KEYWORDS_CATALOG && C.SOVEREIGN_KEYWORDS_CATALOG[id];
      if (!id || (!C.KEYWORDS_CATALOG[id] && !(C.EQUIPMENT_KEYWORDS_CATALOG && C.EQUIPMENT_KEYWORDS_CATALOG[id]) && !sovSpec)) continue;
      if (sovSpec) {
        activeSet.add(id);
        if (sovSpec.group === 'OFFENSE' || sovSpec.group === 'EXECUTION') dmgMult *= 1.04;
        else if (sovSpec.group === 'DEFENSE' || sovSpec.group === 'SURVIVAL') dmgMit += 0.04;
        else if (sovSpec.group === 'PIERCE') penAdd += 6;
        else accAdd += 5;
        continue;
      }
      const kp = (kw && typeof kw === 'object' && kw.params) || {};
      activeSet.add(id);
      if (id === 'KW_ACCURACY') accAdd += (kw && kw.value != null ? kw.value : (kp.add != null ? kp.add : 15));
      else if (id === 'KW_MARKSMAN_FOCUS') marksmanFocus = true;
      else if (id === 'KW_CRIT_OVERFLOW') critOverflow = true;
      else if (id === 'KW_CRIT_BREAK') critBreak = true;
      else if (id === 'KW_PIERCE') penAdd += (kw && kw.value != null ? kw.value : (kp.add != null ? kp.add : (kp.pen != null ? kp.pen : 12)));
      else if (id === 'KW_ARMOR_READ') armorRead = true;
      else if (id === 'KW_REFLECT') reflectPct += (kw && kw.value != null ? kw.value : (kp.ratio != null ? kp.ratio : (kp.pct != null ? kp.pct : 0.14)));
      else if (id === 'KW_ABSORB_RELEASE') absorbRelease = true;
      else if (id === 'KW_ADAPTIVE_RESIST') adaptiveResist = true;
      else if (id === 'KW_LAST_BREATH') lastBreath = true;
      else if (id === 'KW_TEMPO_STEAL') tempoSteal = true;
      else if (id === 'KW_STATUS_TRANSFER') statusTransfer = true;
      else if (id === 'KW_CHARGE_RELEASE' || id === 'KW_CHARGE_CELL') chargeRelease = true;
      else if (id === 'KW_CRAFT_PRECISION') craftPrecision = Math.max(craftPrecision, (kw && kw.value != null ? kw.value : (kp.chance != null ? kp.chance : (kp.bonusPct != null ? kp.bonusPct : 0.08))));
      else if (id === 'KW_FOCUS_WINDOW') focusWindow = true;
    }

    // Enforce global hard caps from Section 2.1
    accAdd = clamp(accAdd, 0, 60);
    penAdd = clamp(penAdd, 0, 82);
    reflectPct = clamp(reflectPct, 0, 0.35);
    dmgMult = clamp(dmgMult, 0.5, 1.60);
    dmgMit = clamp(dmgMit, 0, 0.60);

    const out = Object.freeze({
      accAdd, marksmanFocus, critOverflow, critBreak,
      penAdd, armorRead, reflectPct, reflectConsolidate: true,
      absorbRelease, adaptiveResist, lastBreath,
      tempoSteal, statusTransfer, chargeRelease,
      craftPrecision, focusWindow, dmgMult, dmgMit,
      activeKeywords: Array.from(activeSet)
    });
    u._kwCache = { ver, path: c && c.path, sub: c && c.sub, eqSig, stc, mantraStance, expVet, wType, bestCraft, out };
    return out;
  };

  // Consolidated Single-Pass Reflection Helper (KW_REFLECT_CONSOLIDATE)
  C.reflectOf = (W, f, d, a, dmg, o) => {
    if (!d || !a || d.dead || a.dead || dmg <= 0 || (o && o.noReflect)) return 0;
    const ST = STs();
    let totalPct = 0;
    const kwD = C.keywordsOf(d);
    if (kwD && kwD.reflectPct > 0) totalPct += kwD.reflectPct;
    if (!d.foe && d.deityPact && d.deityPact.reflectPct > 0) totalPct += d.deityPact.reflectPct;
    if (!d.foe && C.ACTION_MASTERY_TRAITS && C.ACTION_MASTERY_TRAITS.isActiveTrait(d, 'TRAIT_PARRY_COUNTER')) totalPct += 0.15;
    if (!d.foe && (ST.has(d, 'karmicAegis', W && W.t) || (ST.hasBuff && ST.hasBuff(d, 'karmicAegis', W && W.t)))) totalPct += 0.22;
    const trD = (!d.foe && d.cult && CULT.trackRealm) ? CULT.trackRealm(d) : null;
    if (!d.foe && d.cult) {
      const dSub = CULT.resolveSubId ? CULT.resolveSubId(d.cult.sub) : d.cult.sub;
      if (d.cult.path === 'HEART_SOUL') {
        const refPct = clamp((trD && trD.realmBuffs && trD.realmBuffs.reflectPct) ? trD.realmBuffs.reflectPct : (d.cult.stage * 1.3), 1, 15) / 100;
        totalPct += refPct;
      }
      if (dSub === 'YIN_YANG_HARMONY') totalPct += 0.06;
      if ((!o || !o.noCounter) && trD && trD.realmBuffs && trD.realmBuffs.counterStrikePct > 0) {
        totalPct += (trD.realmBuffs.counterStrikePct / 100) * 0.55;
      }
    }
    if (!d.foe && d.cult && d.cult.path === 'KARMA_SAMSARA' && ['REVERSED_RETRIBUTION', 'FATE_SEVERING_THREAD', 'RED_THREAD_ARBITER'].includes(d.cult.sub)) {
      totalPct += 0.14;
    }
    const dStance = ST.getActiveStanceSpec ? ST.getActiveStanceSpec(d) : null;
    if (dStance && dStance.reflectPct) totalPct += dStance.reflectPct;
    if (ST.has(d, 'cryoMirror', W && W.t) || (ST.hasBuff && ST.hasBuff(d, 'cryoMirror', W && W.t))) {
      totalPct += 0.25;
      if (ST.clearBuff) ST.clearBuff(d, 'cryoMirror');
    }
    if (totalPct <= 0) return 0;
    const cappedPct = clamp(totalPct, 0, 0.35);
    const maxByAttackerHp = Math.max(1, Math.round(C.hpMax(a) * 0.22));
    const reflected = Math.max(1, Math.min(maxByAttackerHp, Math.round(dmg * cappedPct)));
    d.lastReflect = reflected;
    C.applyDamage(W, f, d, a, reflected, 'สะท้อนปราณรวมศูนย์');
    return reflected;
  };

  // C03: Row / Bodyblock Grid Combat (FRONT_ROW / BACK_ROW)
  C.inferDefaultRow = u => {
    if (!u) return 'FRONT_ROW';
    if (u.combatRow === 'FRONT_ROW' || u.combatRow === 'BACK_ROW') return u.combatRow;
    const role = C.inferCombatRole ? C.inferCombatRole(u) : 'FIGHTER';
    if (role === 'HEALER' || role === 'CASTER') return 'BACK_ROW';
    const SK = SKs();
    const wp = (SK && SK.weaponTacticalProfile) ? SK.weaponTacticalProfile(u) : null;
    if (wp && wp.reachClass === 'RANGED_KITE') return 'BACK_ROW';
    return 'FRONT_ROW';
  };

  C.assignCombatRows = (W, f) => {
    if (!f) return { A: {}, B: {} };
    f.rows = f.rows || { A: {}, B: {} };
    for (const side of ['A', 'B']) {
      const ids = f[side] || [];
      let hasFront = false;
      for (const id of ids) {
        const u = C.unit(W, id);
        if (!u) continue;
        const r = C.inferDefaultRow(u);
        f.rows[side][id] = r;
        if (r === 'FRONT_ROW' && C.alive(u)) hasFront = true;
      }
      // If all alive units defaulted to BACK_ROW, promote the highest-HP unit to FRONT_ROW for this fight only
      if (!hasFront && ids.length > 0) {
        const firstAlive = ids.map(id => C.unit(W, id)).filter(C.alive).sort((a, b) => C.hpMax(b) - C.hpMax(a))[0];
        if (firstAlive) {
          f.rows[side][firstAlive.id] = 'FRONT_ROW';
        }
      }
    }
    return f.rows;
  };

  C.getUnitRow = (f, uOrId) => {
    const id = typeof uOrId === 'string' ? uOrId : (uOrId && uOrId.id);
    const u = typeof uOrId === 'object' ? uOrId : null;
    if (f && f.rows) {
      const s = C.sideOf(f, id);
      if (s && f.rows[s] && f.rows[s][id]) return f.rows[s][id];
    }
    if (u && (u.combatRow === 'FRONT_ROW' || u.combatRow === 'BACK_ROW')) return u.combatRow;
    return u ? C.inferDefaultRow(u) : 'FRONT_ROW';
  };

  /* ---------- Patch v3.3.0: Tactical Row Aura, Dynamic Row Swap, Secondary Resources (S04), Weapon Affinity Ramp (S05) & Toxin Synergy Matrix (S03) ---------- */
  C.evaluateRowTacticalBonus = (W, f, u) => {
    const neutral = { row: 'FRONT_ROW', posture: 'NEUTRAL', dmgOutMult: 1.0, dmgTakenMult: 1.0, accAdd: 0, defPct: 0, labelTh: 'จัดแนวมาตรฐาน' };
    if (!W || !f || !u || !C.alive(u)) return neutral;
    if (!f.rows) C.assignCombatRows(W, f);
    const row = C.getUnitRow(f, u);
    const allies = C.alliesOf(W, f, u.id).filter(al => al && al.id !== u.id && C.alive(al));
    const hasFrontAlly = allies.some(al => C.getUnitRow(f, al) === 'FRONT_ROW');
    const hasBackAlly = allies.some(al => C.getUnitRow(f, al) === 'BACK_ROW');
    if (row === 'FRONT_ROW' && hasBackAlly) {
      return { row, posture: 'PHALANX_GUARD', dmgOutMult: 1.0, dmgTakenMult: 0.90, accAdd: 0, defPct: 0.08, labelTh: 'แนวหน้าคุ้มกันขบวน (-10% ดาเมจรับ)' };
    }
    if (row === 'BACK_ROW' && hasFrontAlly) {
      return { row, posture: 'UNOBSTRUCTED_FOCUS', dmgOutMult: 1.09, dmgTakenMult: 1.0, accAdd: 8, defPct: 0, labelTh: 'แนวหลังร่ายวิชาปลอดโปร่ง (+9% ดาเมจ, +8 แม่น)' };
    }
    if (row === 'BACK_ROW' && !hasFrontAlly && allies.length > 0) {
      return { row, posture: 'LINE_BROKEN', dmgOutMult: 0.96, dmgTakenMult: 1.10, accAdd: 0, defPct: -0.05, labelTh: 'แนวหน้าแตกพ่าย (ไร้แนวป้องกัน)' };
    }
    return Object.assign(neutral, { row });
  };

  C.tryAutonomousRowSwap = (W, f, u) => {
    if (!W || !f || !u || !C.alive(u)) return { ok: false, reason: 'invalid' };
    if (!f.rows) C.assignCombatRows(W, f);
    const side = C.sideOf(f, u.id);
    if (!side || !f.rows[side]) return { ok: false, reason: 'no-side' };
    if (C.getUnitRow(f, u) !== 'FRONT_ROW') return { ok: false, reason: 'not-front' };
    const tNow = W.t || 0;
    if (u._rowSwapCdUntil && u._rowSwapCdUntil > tNow) return { ok: false, reason: 'cooldown' };
    const curHpFrac = C.hp(u) / Math.max(1, C.hpMax(u));
    if (curHpFrac >= 0.28) return { ok: false, reason: 'healthy' };
    const candidates = C.alliesOf(W, f, u.id).filter(al => {
      if (!al || al.id === u.id || !C.alive(al)) return false;
      if (C.getUnitRow(f, al) !== 'BACK_ROW') return false;
      const alFrac = C.hp(al) / Math.max(1, C.hpMax(al));
      if (alFrac < 0.65) return false;
      const role = C.inferCombatRole ? C.inferCombatRole(al) : 'FIGHTER';
      const courage = (!al.foe && g.HC && g.HC.eff) ? g.HC.eff(al, 'personality.courage') : 55;
      return role === 'TANK' || role === 'FIGHTER' || courage >= 62;
    });
    if (!candidates.length) return { ok: false, reason: 'no-replacement' };
    candidates.sort((a, b) => (C.hp(b) / Math.max(1, C.hpMax(b))) - (C.hp(a) / Math.max(1, C.hpMax(a))));
    const repl = candidates[0];
    f.rows[side][u.id] = 'BACK_ROW';
    f.rows[side][repl.id] = 'FRONT_ROW';
    u._rowSwapCdUntil = tNow + 16;
    repl._rowSwapCdUntil = tNow + 16;
    u.lastRowSwap = { t: tNow, from: 'FRONT_ROW', to: 'BACK_ROW', swappedWith: repl.id };
    repl.lastRowSwap = { t: tNow, from: 'BACK_ROW', to: 'FRONT_ROW', swappedWith: u.id };
    return { ok: true, retreatedId: u.id, steppedUpId: repl.id };
  };

  C.SECONDARY_RESOURCES = Object.freeze({
    FROST_QI: { id: 'FROST_QI', nameTh: 'ลมปราณหนาว (Frost Qi)', max: 5, paths: ['TIDE_VOYAGER', 'CELESTIAL_WEATHER', 'XIAN'], elements: ['WATER_ICE'], status: 'chill', dmgMult: 0.28 },
    KILLING_INTENT: { id: 'KILLING_INTENT', nameTh: 'จิตสังหาร (Killing Intent)', max: 5, paths: ['DEMON', 'SHADOW_SAMURAI', 'ARENA_GLORY', 'DEVOURING_FLESH', 'VOID_HERETIC_PACT'], elements: ['BLOOD_DEMON'], critPerStack: 3, dmgMult: 0.34 },
    FORMATION_INK: { id: 'FORMATION_INK', nameTh: 'ลายค่ายกล (Formation Ink)', max: 5, paths: ['ARRAY_TALISMAN', 'LORE_ARCHIVIST', 'INK_LITERATI', 'DRAGON_VEIN_GEOMANCY', 'ASTRO_DIVINATION'], elements: ['ASTRAL'], status: 'mdefbreak', shieldPct: 0.14 },
    OVERDRIVE_GEARS: { id: 'OVERDRIVE_GEARS', nameTh: 'แต้มกลไก (Overdrive Gears)', max: 5, paths: ['MECH_PUPPET', 'CRAFT_CREATION', 'GRAVITY_DAO', 'BODY'], elements: ['EARTH_METAL'], penPerStack: 3, dmgMult: 0.30 }
  });

  C.resolveSecondaryResourceSpec = u => {
    if (!u || u.foe || !u.cult) return null;
    const p = u.cult.path;
    for (const spec of Object.values(C.SECONDARY_RESOURCES)) {
      if (spec.paths.includes(p)) return spec;
    }
    const wEl = u.equip && u.equip.WEAPON && u.equip.WEAPON.element;
    if (wEl) {
      for (const spec of Object.values(C.SECONDARY_RESOURCES)) {
        if (spec.elements.includes(wEl)) return spec;
      }
    }
    return null;
  };

  C.gainSecondaryResource = (W, f, actor, target, delta, dmgDealt) => {
    const spec = C.resolveSecondaryResourceSpec(actor);
    if (!spec) return null;
    if (!actor.secRes || actor.secRes.id !== spec.id) {
      actor.secRes = { id: spec.id, nameTh: spec.nameTh, stacks: 0, max: spec.max, discharges: 0 };
    }
    actor.secRes.stacks = clamp((actor.secRes.stacks || 0) + (delta || 1), 0, spec.max);
    let discharged = false;
    if (actor.secRes.stacks >= spec.max && target && C.alive(target)) {
      actor.secRes.stacks = 0;
      actor.secRes.discharges = (actor.secRes.discharges || 0) + 1;
      discharged = true;
      const ST = STs();
      const tNow = (W && W.t) || 0;
      if (spec.id === 'FROST_QI') {
        if (ST) { ST.addStatus(target, 'chill', 12, null, tNow); ST.addStatus(target, 'slow', 10, null, tNow); }
        const bonus = Math.max(15, Math.round((dmgDealt || 40) * spec.dmgMult));
        C.applyProcDamage(W, f, actor, target, bonus, 'ปราณเหมันต์ระเบิด');
      } else if (spec.id === 'KILLING_INTENT') {
        if (ST) ST.addStatus(actor, 'critUp', 12, { amt: 15 }, tNow);
        const bonus = Math.max(20, Math.round((dmgDealt || 45) * spec.dmgMult));
        C.applyProcDamage(W, f, actor, target, bonus, 'จิตสังหารปะทุ');
      } else if (spec.id === 'FORMATION_INK') {
        if (ST) {
          ST.addStatus(actor, 'shield', 14, { amt: Math.round(C.hpMax(actor) * spec.shieldPct) }, tNow);
          ST.addStatus(target, 'mdefbreak', 12, null, tNow);
        }
      } else if (spec.id === 'OVERDRIVE_GEARS') {
        if (ST) ST.addStatus(actor, 'haste', 12, null, tNow);
        const bonus = Math.max(18, Math.round((dmgDealt || 42) * spec.dmgMult));
        C.applyProcDamage(W, f, actor, target, bonus, 'ฟันเฟืองเร่งกำลัง');
      }
      if (ST && ST.dirty) ST.dirty(actor);
    }
    return { id: spec.id, stacks: actor.secRes.stacks, discharged, discharges: actor.secRes.discharges };
  };

  C.recordWeaponAffinityStrike = (actor) => {
    if (!actor || actor.foe || !actor.equip || !actor.equip.WEAPON) return null;
    const w = actor.equip.WEAPON;
    const uid = w.uid || w.id;
    if (!uid) return null;
    if (!actor.weaponAffinity || actor.weaponAffinity.uid !== uid) {
      actor.weaponAffinity = { uid, weaponNameTh: w.nameTh || uid, strikes: 1, bonusAcc: 1.5, bonusCrit: 0.75 };
    } else {
      const nextStrikes = Math.min(8, (actor.weaponAffinity.strikes || 0) + 1);
      actor.weaponAffinity.strikes = nextStrikes;
      actor.weaponAffinity.bonusAcc = Math.round(nextStrikes * 1.5 * 10) / 10;
      actor.weaponAffinity.bonusCrit = Math.round(nextStrikes * 0.75 * 100) / 100;
    }
    return actor.weaponAffinity;
  };

  C.getWeaponAffinityBonus = (actor) => {
    if (!actor || !actor.weaponAffinity || !actor.equip || !actor.equip.WEAPON) return { strikes: 0, bonusAcc: 0, bonusCrit: 0 };
    const uid = actor.equip.WEAPON.uid || actor.equip.WEAPON.id;
    if (actor.weaponAffinity.uid !== uid) return { strikes: 0, bonusAcc: 0, bonusCrit: 0 };
    return {
      strikes: actor.weaponAffinity.strikes || 0,
      bonusAcc: actor.weaponAffinity.bonusAcc || 0,
      bonusCrit: actor.weaponAffinity.bonusCrit || 0
    };
  };

  C.TOXIN_SYNERGY_MATRIX = Object.freeze([
    { id: 'TOXIN_MARROW_DISSOLVE', nameTh: 'พิษสลายไขกระดูก', reqA: ['poison'], reqB: ['slow', 'chill'], applyStatus: 'armorbreak', hpPct: 0.06, atkCap: 2.2 },
    { id: 'TOXIN_SEARING_WOUND', nameTh: 'แผลเพลิงผลาญ', reqA: ['bleed'], reqB: ['burn'], applyStatus: 'weaken', hpPct: 0.05, atkCap: 2.0 },
    { id: 'TOXIN_VENOM_BLOOD', nameTh: 'โลหิตเป็นพิษ', reqA: ['poison'], reqB: ['bleed'], applyStatus: 'mdefbreak', hpPct: 0.05, atkCap: 2.0 }
  ]);

  C.checkToxinSynergy = (W, f, actor, target) => {
    if (!W || !actor || !target || !C.alive(target) || !Array.isArray(target.sx) || target.sx.length < 2) return null;
    const tNow = W.t || 0;
    if (target._toxinSynCdUntil && target._toxinSynCdUntil > tNow) return null;
    const ST = STs();
    const keys = new Set(target.sx.filter(x => x && (x.until == null || x.until > tNow)).map(x => x.k));
    for (const rx of C.TOXIN_SYNERGY_MATRIX) {
      const hasA = rx.reqA.some(k => keys.has(k));
      const hasB = rx.reqB.some(k => keys.has(k));
      if (hasA && hasB) {
        target._toxinSynCdUntil = tNow + 12;
        if (ST) ST.addStatus(target, rx.applyStatus, 10, null, tNow);
        const aSt = ST ? ST.get(actor) : { atk: 50, matk: 50 };
        const cap = Math.max(20, Math.round(Math.max(aSt.atk || 40, aSt.matk || 40) * rx.atkCap));
        const rawDmg = Math.max(12, Math.min(cap, Math.round(C.hpMax(target) * rx.hpPct)));
        const dmg = C.applyProcDamage(W, f, actor, target, rawDmg, rx.nameTh);
        actor.lastToxinSynergy = { t: tNow, id: rx.id, nameTh: rx.nameTh, targetId: target.id, dmg };
        return { ok: true, id: rx.id, nameTh: rx.nameTh, dmg, appliedStatus: rx.applyStatus };
      }
    }
    return null;
  };

  C.resolveRowBodyblock = (W, f, a, d, o) => {
    if (!W || !f || !a || !d || !C.alive(a) || !C.alive(d)) return null;
    if (o && (o.noIntercept || o.forced || o.isPetAssist || o.noProc || o.ignoresRowBlock)) return null;
    const moveArch = (o && (o.arch || (o.skill && o.skill.arch))) || 'strike';
    // Flying/blink/snipe/soul/aoe/ranged attacks bypass melee row bodyblock
    if (['blink', 'snipe', 'soul', 'barrage', 'blast', 'wave'].includes(moveArch) || (o && o.isAoeMultiTarget)) return null;
    const moveSpec = (o && o.moveSpec) || ((o && o.skill && SKs() && SKs().resolveMoveSpatialSpec) ? SKs().resolveMoveSpatialSpec(o.skill, a) : null);
    if (moveSpec && (moveSpec.ignoresObstacles || moveSpec.bandIndex >= 4 || moveSpec.requiresLoS || moveSpec.max > 2.6)) return null;

    if (!f.rows) C.assignCombatRows(W, f);
    const dRow = C.getUnitRow(f, d);
    if (dRow !== 'BACK_ROW') return null;

    const allies = C.alliesOf(W, f, d.id).filter(u => {
      if (!u || u.id === d.id || !C.alive(u) || C.getUnitRow(f, u) !== 'FRONT_ROW') return false;
      if (!C.canUnitIntercept(W, f, u)) return false;
      const hasBlackGrudge = !u.foe && !d.foe && ((Array.isArray(u.destinyThreads) && u.destinyThreads.some(th => th && th.type === 'BLACK_THREAD' && (th.aId === d.id || th.bId === d.id))) || (SECT && SECT.rel && ((SECT.rel(u, d.id).a || 0) <= -30 || (SECT.rel(u, d.id).v || 0) >= 45)));
      if (hasBlackGrudge) return false;
      if (Number.isFinite(u.x) && Number.isFinite(d.x)) {
        const distD = C.unitDist(u, d);
        const distA = Number.isFinite(a.x) ? C.unitDist(u, a) : distD;
        if (Math.min(distD, distA) > 3.5 || Math.max(distD, distA) > 16.0) return false;
      }
      return true;
    });
    if (!allies.length) return null;

    // Pick frontline blocker with highest HP fraction / tank role
    allies.sort((x, y) => {
      const rx = C.inferCombatRole(x) === 'TANK' ? 1 : 0;
      const ry = C.inferCombatRole(y) === 'TANK' ? 1 : 0;
      return (ry - rx) || (hpFrac(y) - hpFrac(x));
    });
    const blk = allies[0];
    const tNow = (W && W.t) || 0;
    const bTac = C.ensureUnitTac(blk);
    bTac.reactionCharges = Math.max(0, (bTac.reactionCharges == null ? 1 : bTac.reactionCharges) - 1);
    bTac.reactionReadyAt = tNow + 6;
    bTac.interceptCount = (bTac.interceptCount || 0) + 1;
    bTac.coveringAllyId = d.id;
    if (!blk.foe && C.ACTION_MASTERY_TRAITS) C.ACTION_MASTERY_TRAITS.recordAction(W, blk, 'coverCount', 1);
    const ft = C.ensureFightTac(f, tNow);
    ft.stats.intercepts = (ft.stats.intercepts || 0) + 1;
    const reasonTh = C.name(blk) + ' ยืนแถวหน้าขวางการโจมตีประชิดแทนแถวหลัง ' + C.name(d);
    blk.fx = { t: tNow, text: '🛡️ แถวหน้าขวางศึก!' };
    blk.lastInterceptEvent = { t: tNow, kind: 'ROW_BODYBLOCK', protectedId: d.id, attackerId: a.id, reasonTh };
    return { interceptor: blk, kind: 'ROW_BODYBLOCK', dmgMult: 0.80, reasonTh, interceptCap: 0.85 };
  };

  g.COMBAT = C;
  if (typeof module === 'object' && module.exports) module.exports = C;
/* === LIVING_JIANGHU_EPITHETS_COMBAT_HOOK_V260 === */

  const _origConcludeEp = C.conclude;
  C.conclude = (W, f) => {
    const alreadyDone = Boolean(f && f.tac && f.tac.concluded);
    const res = _origConcludeEp(W, f);
    if (!alreadyDone && f && f.tac && f.tac.concluded && g.CULT && g.CULT.EPITHETS && g.CULT.EPITHETS.onCombatConclude) {
      g.CULT.EPITHETS.onCombatConclude(W, f);
    }
    return res;
  };

/* === LIFE_TRAITS_COMBAT_MASTERY_V260 === */

  /* =========================================================================
   * GROUP G: 24 ACTION-MASTERY TRAITS & AUTONOMOUS 3-SLOT ACTIVE LOADOUT CAP
   * ========================================================================= */
  (function upgradeActionMasteryTraitsV260() {
    const AMT = C.ACTION_MASTERY_TRAITS;
    if (!AMT) return;
    const regG = (typeof JD !== 'undefined' && JD.LIFE_TRAITS_REGISTRY && JD.LIFE_TRAITS_REGISTRY.GROUP_G) || [];
    const newDefs = Object.assign({}, AMT.TRAIT_DEFS);
    // Add p/f stat definitions to the 4 existing masteries so they participate uniformly
    if (newDefs.TRAIT_PARRY_COUNTER) newDefs.TRAIT_PARRY_COUNTER = Object.assign({}, newDefs.TRAIT_PARRY_COUNTER, { p: { def: 0.08 }, f: { crit: 4 } });
    if (newDefs.TRAIT_VANGUARD_GUARD) newDefs.TRAIT_VANGUARD_GUARD = Object.assign({}, newDefs.TRAIT_VANGUARD_GUARD, { p: { def: 0.12, hp: 0.06 }, f: {} });
    if (newDefs.TRAIT_COMBAT_MEDIC) newDefs.TRAIT_COMBAT_MEDIC = Object.assign({}, newDefs.TRAIT_COMBAT_MEDIC, { p: { mdef: 0.08, hp: 0.06 }, f: { cast: 5 } });
    if (newDefs.TRAIT_FORMATION_STRATEGIST) newDefs.TRAIT_FORMATION_STRATEGIST = Object.assign({}, newDefs.TRAIT_FORMATION_STRATEGIST, { p: { matk: 0.08, mdef: 0.08 }, f: { acc: 6 } });

    for (let i = 0; i < regG.length; i++) {
      const gSp = regG[i];
      newDefs[gSp.id] = {
        id: gSp.id,
        proposalNo: gSp.proposalNo,
        nameTh: gSp.nameTh,
        icon: gSp.icon || '⚔️',
        statKey: gSp.statKey,
        threshold: gSp.threshold || 15,
        p: gSp.p || {},
        f: gSp.f || {},
        descTh: gSp.descTh
      };
    }
    AMT.TRAIT_DEFS = Object.freeze(newDefs);
    AMT.TRAITS = AMT.TRAIT_DEFS;
    AMT.MAX_ACTIVE_MASTERIES = 3;
    AMT.ensureState = AMT.ensureHistory;

    const ALL_STAT_KEYS = Object.values(AMT.TRAIT_DEFS).map(d => d.statKey);

    const _origEnsureHistory = AMT.ensureHistory;
    AMT.ensureHistory = npc => {
      const ch = _origEnsureHistory ? _origEnsureHistory(npc) : null;
      if (!ch) return null;
      for (let i = 0; i < ALL_STAT_KEYS.length; i++) {
        const k = ALL_STAT_KEYS[i];
        if (typeof ch[k] !== 'number') ch[k] = 0;
      }
      if (!Array.isArray(ch.activeMasteryIds)) {
        ch.activeMasteryIds = ch.unlockedTraits.slice(0, AMT.MAX_ACTIVE_MASTERIES);
      }
      return ch;
    };

    /* Autonomous selection of up to 3 active masteries based on NPC path/role/weapon with hysteresis */
    AMT.reconcileActiveMasteries = (W, npc, opts) => {
      if (!npc && W && W.h) { npc = W; W = (g.SECT && g.SECT.PEAKS && g.SECT.PEAKS._activeWorld) || null; }
      if (!npc || npc.foe) return [];
      opts = opts || {};
      const ch = AMT.ensureHistory(npc);
      const unlocked = ch.unlockedTraits || [];
      const oldIds = (ch.activeMasteryIds || []).join('|');
      const publish = ids => { ch.activeMasteryIds = ids; if (oldIds !== ids.join('|') && g.STATS) g.STATS.dirty(npc); return ids; };
      if (unlocked.length <= AMT.MAX_ACTIVE_MASTERIES) {
        return publish(unlocked.slice());
      }
      const nowT = (W && W.t) || 0;
      if (!opts.force && ch.lastReconciledAt != null && nowT - ch.lastReconciledAt < 60 && ch.activeMasteryIds.length === AMT.MAX_ACTIVE_MASTERIES) {
        return ch.activeMasteryIds;
      }
      const cPath = (npc.cult && npc.cult.path) || 'XIAN';
      const wType = (npc.equip && npc.equip.WEAPON && (npc.equip.WEAPON.weaponType || npc.equip.WEAPON.type)) || '';
      const scored = unlocked.map(tid => {
        const spec = AMT.TRAIT_DEFS[tid];
        if (!spec) return { id: tid, sc: 0 };
        let sc = (ch[spec.statKey] || 1) / Math.max(1, spec.threshold || 10);
        if (cPath === 'SAGE_SUPPORT' && (tid === 'TRAIT_COMBAT_MEDIC' || tid === 'TRAIT_HARMONIC_CHORD_CONDUCTOR' || tid === 'TRAIT_NONLETHAL_SUBDUER')) sc += 5;
        if ((cPath === 'BODY' || cPath === 'ARENA_GLORY') && (tid === 'TRAIT_VANGUARD_GUARD' || tid === 'TRAIT_POISE_SHATTER_BREAKER' || tid === 'TRAIT_BLOOD_BOIL_SURVIVOR' || tid === 'TRAIT_OUTNUMBERED_LONE_WOLF')) sc += 4;
        if ((cPath === 'BEAST_SOVEREIGN' || (npc.pets && npc.pets.length)) && tid === 'TRAIT_BEAST_PACK_TACTICIAN') sc += 5;
        if ((cPath === 'MECH_PUPPET' || cPath === 'SOUL_PUPPETRY') && tid === 'TRAIT_PUPPET_SWARM_COMMANDER') sc += 5;
        if (wType === 'BOW' && tid === 'TRAIT_LONG_RANGE_DEADEYE') sc += 5;
        return { id: tid, sc };
      });
      scored.sort((a, b) => b.sc - a.sc || a.id.localeCompare(b.id));
      ch.lastReconciledAt = nowT;
      return publish(scored.slice(0, AMT.MAX_ACTIVE_MASTERIES).map(x => x.id));
    };

    AMT.isActiveTrait = (npc, traitId) => {
      if (!npc || !traitId) return false;
      const ch = npc.combatHistory;
      if (!ch) return false;
      const act = Array.isArray(ch.activeMasteryIds) ? ch.activeMasteryIds : (ch.unlockedTraits || []).slice(0, AMT.MAX_ACTIVE_MASTERIES);
      return act.includes(traitId);
    };

    const _origRecordAction = AMT.recordAction;
    AMT.recordAction = (W, npc, actionKey, amount, opts) => {
      if (!npc || npc.foe || npc.dead) return { ok: false, reason: 'invalid-npc' };
      opts = opts || {};
      // Anti-farming: non-serious sparring cannot farm lethal/outnumbered/boss mastery
      if (opts.fight && (opts.fight.kind === 'spar' || opts.fight.serious === false)) {
        if (['finisherKills', 'outnumberedFights', 'lowHpCombatWins', 'bossPartsBroken'].includes(actionKey)) {
          return { ok: false, reason: 'non-serious-spar-ignored' };
        }
      }
      // Anti-farming: trivial prey (>2 stages below) cannot farm finisherKills
      if (actionKey === 'finisherKills' && opts.targetStage != null) {
        const myStg = (npc.cult && npc.cult.stage) || 1;
        if (myStg - Number(opts.targetStage) > 2) return { ok: false, reason: 'trivial-prey-ignored' };
      }
      const ch = AMT.ensureHistory(npc);
      if (actionKey in ch) {
        const raw = Number(amount != null ? amount : 1);
        if (!Number.isFinite(raw) || raw <= 0) return { ok: false, reason: 'invalid-amount' };
        const inc = Math.round(raw);
        if (!inc) return { ok: false, reason: 'invalid-amount' };
        ch[actionKey] = (ch[actionKey] || 0) + inc;
        const res = AMT.checkAndUnlockTraits(W, npc, opts);
        AMT.reconcileActiveMasteries(W, npc, opts);
        return {
          ok: true,
          statKey: actionKey,
          newValue: ch[actionKey],
          newlyUnlocked: res.newlyUnlocked,
          unlockedTraits: res.unlockedTraits,
          activeMasteryIds: ch.activeMasteryIds.slice()
        };
      }
      const r = _origRecordAction(W, npc, actionKey, amount, opts);
      AMT.reconcileActiveMasteries(W, npc, opts);
      return r;
    };

    AMT.getStatBonuses = npc => {
      if (!npc || npc.foe || npc.dead || !npc.combatHistory) return null;
      const ch = npc.combatHistory;
      const act = Array.isArray(ch.activeMasteryIds) && ch.activeMasteryIds.length
        ? ch.activeMasteryIds.slice(0, AMT.MAX_ACTIVE_MASTERIES)
        : (ch.unlockedTraits || []).slice(0, AMT.MAX_ACTIVE_MASTERIES);
      if (!act.length) return null;
      const p = {}, f = {}, labels = [];
      for (let i = 0; i < act.length; i++) {
        const spec = AMT.TRAIT_DEFS[act[i]];
        if (!spec) continue;
        for (const [k, v] of Object.entries(spec.p || {})) p[k] = (p[k] || 0) + v;
        for (const [k, v] of Object.entries(spec.f || {})) f[k] = (f[k] || 0) + v;
        labels.push('รอยชำนาญ「' + spec.nameTh + '」');
      }
      if (!labels.length) return null;
      return { p, f, labelTh: labels.join(' · '), activeIds: act };
    };
  })();

  /* Qualified combat evidence and one-time settlement. All hooks run after outcomes. */
  C.noteMastery = (W, f, actor, key, amount, target) => {
    if (!actor || actor.foe || actor.dead || !f || f.kind==='spar' || f.serious===false) return;
    const own = CULT.equivalentStage(actor), other = target ? (target.foe ? target.tier||1 : CULT.equivalentStage(target)) : own;
    if (target && own-other>2) return;
    const ft=C.ensureFightTac(f,W.t);
    const ledger=f.lifeEvidence || (f.lifeEvidence={});
    const ak=actor.id+':'+key, stamp=Number.isSafeInteger(W.workSteps)?W.workSteps:W.t;
    const rec=ledger[ak]||(ledger[ak]={count:0,last:-1});
    if(rec.last===stamp || rec.count>=30)return;
    rec.last=stamp;const inc=Math.min(30-rec.count,amount||1);rec.count+=inc;
    C.ACTION_MASTERY_TRAITS.recordAction(W,actor,key,inc,{fight:f,targetStage:other});
  };
  C.observeLifeHit = (W,f,a,d,o,res) => {
    if(!f||!a||!d||!res||!res.hit)return;
    const ft=C.ensureFightTac(f,W.t), damage=f.lifeDamage||(f.lifeDamage={});
    damage[a.id]=(damage[a.id]||0)+Math.max(0,res.dmg||0);
    if(!a.foe && res.dmg>0) {
      const dist=C.unitDist(a,d);
      if(dist>=4.5)C.noteMastery(W,f,a,'longRangeHits',1,d);
      if(dist<=2 && ['RANGED','CASTER'].includes(C.inferCombatRole(d)))C.noteMastery(W,f,a,'closeInStrikes',1,d);
      if(res.crit && W.t-(ft.combatStartedAt||f.t0)<=4)C.noteMastery(W,f,a,'openingStrikeCrits',1,d);
      if(res.killed && o.lifeBeforeHp/C.hpMax(d)<=0.35)C.noteMastery(W,f,a,'finisherKills',1,d);
    }
    if(o.type==='m' && C.alive(d) && res.dmg>0)C.noteMastery(W,f,d,'magicMitigatedCount',1,a);
    if(o.lifeShield>0 && (!shieldOf(d)||shieldOf(d).amt<=0))C.noteMastery(W,f,a,'shieldsCracked',1,d);
    if(d.anatomyParts) {
      const broken=Object.values(d.anatomyParts).filter(p=>p&&p.broken).length;
      if(broken>(o.lifeBroken||0))C.noteMastery(W,f,a,'bossPartsBroken',broken-(o.lifeBroken||0),d);
    }
    if(a.isSummon || a.isWeaponAvatar || a.isFounderPhantom) {
      const owner=C.unit(W,a.ownerId||a.summonerId||a.casterId||a.masterId);if(owner)C.noteMastery(W,f,owner,'summonAssists',1,d);
    }
    if(o.isPetAssist)C.noteMastery(W,f,a,'petComboHits',1,d);
    if(d.yield && !d.dead && !d.wild && d.kind!=='beast')C.noteMastery(W,f,a,'mercifulSubdues',1,d);
  };
  C.recordLifeConclude = (W,f) => {
    const ft=C.ensureFightTac(f,W.t);if(f.lifeSettled)return;f.lifeSettled=true;
    const ET=CULT.EXPERIENCE_TRAITS;
    if(!ET)return;
    const serious=f.kind!=='spar' && f.serious!==false;
    const damage=f.lifeDamage||{}, all=[...(f.A||[]),...(f.B||[])];
    for(const id of all) {
      const n=W.byId[id];if(!n||n.dead)continue;
      const side=f.A.includes(id)?'A':'B', own=side==='A'?f.A:f.B, enemy=side==='A'?f.B:f.A;
      const won=f.winner===side, life=n.lifeExperience||(n.lifeExperience={activityDays:{},recovery:{},counters:{}});
      const meaningful=(damage[id]||0)>0 || (f.lifeSupport&&f.lifeSupport[id]) || (f.lifeEvidence&&Object.keys(f.lifeEvidence).some(k=>k.startsWith(id+':')));
      const enemies=enemy.map(i=>C.unit(W,i)).filter(Boolean);
      const stage=Math.max(1,...enemies.map(e=>e.foe?e.tier||1:CULT.equivalentStage(e)));
      const qualified=meaningful && CULT.equivalentStage(n)-stage<=2;
      if(C.hp(n)<=C.hpMax(n)*0.05 && serious)life.nearDeathPending=true;
      if((f.kind==='duel'||f.kind==='tourney') && f.winner) {
        if(!won)ET.emit(W,n,'TOURNEY_OR_DUEL_HEARTBREAK');
        else {
          ET.recover(W,n,'EXP_TRAIT_TOURNEY_FINAL_CHOKER','คว้าชัยในการประลองที่มีผลแพ้ชนะจริง');
          if(CULT.SIX_PATH_MASTERY && CULT.SIX_PATH_MASTERY.recordArenaVictory) CULT.SIX_PATH_MASTERY.recordArenaVictory(W,n);
        }
      }
      if(CULT.SIX_PATH_MASTERY && CULT.SIX_PATH_MASTERY.resolveStakeWager && n.cult && n.cult.path==='FORTUNE_GAMBLER') {
        CULT.SIX_PATH_MASTERY.resolveStakeWager(W,n,f.kind||'combat');
      }
      if(won && g.ECO && g.ECO.recordGearDeed && enemies.some(e=>e && e.dead)) {
        g.ECO.recordGearDeed(W,n,'kill',1);
      }
      if(!serious||!qualified)continue;
      if(f.kind==='raid' && side==='A' && won)ET.emit(W,n,'DEFEND_GATE_RAID');
      if(f.kind==='raid' && ['ARRAY_TALISMAN','STRATEGY_GOVERNANCE'].includes(n.cult&&n.cult.path))ET.emit(W,n,'SIEGE_ARRAY_PARTICIPATION');
      if(own.some(i=>{const u=C.unit(W,i);return u&&u.dead;}))ET.emit(W,n,'PARTY_CASUALTY_SURVIVED');
      if(won) {
        if(enemy.length>=3 && enemy.length>own.length)C.noteMastery(W,f,n,'outnumberedFights',1,enemies[0]);
        if(C.hp(n)<C.hpMax(n)*0.35)C.noteMastery(W,f,n,'lowHpCombatWins',1,enemies[0]);
        if(f.kind==='wild') {
          if(enemies.some(e=>e.wild&&e.tier>=5&&e.dead))ET.emit(W,n,'GREAT_BEAST_HUNTED');
          // Record success now; award return/travel learning only after physically back inside.
          life.pendingHunt={t:W.t,prepared:!!(f.ctx && f.ctx.prepared),sourceFight:f.id};
        }
        if((n.pets||[]).some(p=>p.active&&!p.dead&&(p.bond||0)>=80))ET.grantAcquired(W,n,'TR_AC_SPIRIT_BEAST_BLOOD_PACT','won-with-bonded-pet');
      }
      if(f.kind==='raid' && won)ET.grantAcquired(W,n,'TR_AC_PRISON_IRON_WILL','survived-raid');
      if(!won && stage>CULT.equivalentStage(n) && !n.fled)ET.grantAcquired(W,n,'TR_AC_SEVEN_SWORD_HEART_SCAR','survived-stronger-foe');
    }
  };

  const strikeWithLifeScope=C.strike;
  C.hit=C.strike=function(W,f,a,d,o){
    const old=C.lifeStatusContext;if(W&&W.byId)C.lifeStatusContext={W,f,actor:a};
    try{return strikeWithLifeScope(W,f,a,d,o);}finally{C.lifeStatusContext=old;}
  };

})(typeof globalThis !== 'undefined' ? globalThis : this);

/* === CARBON_COMPENDIA_COMBAT_ENGINE_V260 === */
(function initCarbonCombatEngine(g) {
  const C = g.COMBAT, SK = g.SK, CULT = g.CULT, SECT = g.SECT, ST = g.STATS, HC = g.HC, U = g.U;
  if (!C) return;

  // 1. Sovereign, Transcendent, Expansion & Low-Tier Keywords Catalog (preserving C.KEYWORDS_CATALOG length === 16)
  C.SOVEREIGN_KEYWORDS_CATALOG = Object.freeze({
    // Patriarch Regalia 10 Sovereign Keywords
    KW_SOV_ROLE_TRANSMUTE: { id: 'KW_SOV_ROLE_TRANSMUTE', group: 'REGALIA', nameTh: 'จำแลงบทบาทศาสตราไร้ลักษณ์' },
    KW_SOV_MOMENTUM_EQUALIZE: { id: 'KW_SOV_MOMENTUM_EQUALIZE', group: 'REGALIA', nameTh: 'หักล้างแรงกดดันขอบเขต' },
    KW_SOV_ORIGIN_SIPHON: { id: 'KW_SOV_ORIGIN_SIPHON', group: 'REGALIA', nameTh: 'สูบปราณต้นกำเนิดกลับคืน' },
    KW_SOV_DUAL_LAW_CONVERGE: { id: 'KW_SOV_DUAL_LAW_CONVERGE', group: 'REGALIA', nameTh: 'ประสานทวิธาตุปฐมกาล' },
    KW_SOV_MORPH_MASTERY: { id: 'KW_SOV_MORPH_MASTERY', group: 'REGALIA', nameTh: 'เชี่ยวชาญหมื่นศาสตราร่วมสาย' },
    KW_SOV_LINEAGE_CHORD: { id: 'KW_SOV_LINEAGE_CHORD', group: 'REGALIA', nameTh: 'เงาบูรพาจารย์เจ็ดรุ่นประสานคม' },
    KW_SOV_SPATIAL_TETHER: { id: 'KW_SOV_SPATIAL_TETHER', group: 'REGALIA', nameTh: 'ตรึงมิติห้ามหลบหนี' },
    KW_SOV_VEIL_BLINDSPOT: { id: 'KW_SOV_VEIL_BLINDSPOT', group: 'REGALIA', nameTh: 'เร้นหินเทาไร้กลิ่นอาย' },
    KW_SOV_AURA_CONCEALMENT: { id: 'KW_SOV_AURA_CONCEALMENT', group: 'REGALIA', nameTh: 'ซ่อนรัศมีศาสตราบรรพชน' },
    KW_SOV_ZERO_EQUILIBRIUM: { id: 'KW_SOV_ZERO_EQUILIBRIUM', group: 'REGALIA', nameTh: 'สมดุลศูนย์ไร้พ่าย' },
    // Sovereign Combat Keywords
    KW_TCMB_REALM_DEFIANCE: { id: 'KW_TCMB_REALM_DEFIANCE', group: 'SOV_COMBAT', nameTh: 'ท้าทายขอบเขตสวรรค์' },
    KW_TCMB_UNBROKEN_FLOW: { id: 'KW_TCMB_UNBROKEN_FLOW', group: 'SOV_COMBAT', nameTh: 'สามบทไร้รอยต่อ' },
    KW_TCMB_WEAPON_OMNI_FORM: { id: 'KW_TCMB_WEAPON_OMNI_FORM', group: 'SOV_COMBAT', nameTh: 'ไร้จำกัดตระกูลอาวุธ' },
    KW_TCMB_AUTHORED_SOUL_VERSE: { id: 'KW_TCMB_AUTHORED_SOUL_VERSE', group: 'SOV_COMBAT', nameTh: 'บัญญัติบทที่สี่ด้วยจิตตน' },
    KW_TCMB_SCAR_DETONATOR: { id: 'KW_TCMB_SCAR_DETONATOR', group: 'SOV_COMBAT', nameTh: 'ระเบิดรอยแผลเต๋าสนามรบ' },
    // Sovereign Material Keywords
    KW_MAT_OMNI_SET_AND_ELEMENT_CHAMELEON: { id: 'KW_MAT_OMNI_SET_AND_ELEMENT_CHAMELEON', group: 'SOV_MAT', nameTh: 'ปรอทสุญตาผสานทุกชุดและธาตุ' },
    KW_MAT_TEMPORAL_ECHO_SEAL: { id: 'KW_MAT_TEMPORAL_ECHO_SEAL', group: 'SOV_MAT', nameTh: 'อำพันกาลเวลาสะท้อนซ้ำ' },
    KW_MAT_REALM_GROWTH_SYMBIOSIS: { id: 'KW_MAT_REALM_GROWTH_SYMBIOSIS', group: 'SOV_MAT', nameTh: 'แก่นพฤกษานิพพานเติบโตตามขั้น' },
    KW_MAT_HEAVEN_PUNISHMENT_DETONATOR: { id: 'KW_MAT_HEAVEN_PUNISHMENT_DETONATOR', group: 'SOV_MAT', nameTh: 'ผลึกอสนีทัณฑ์สวรรค์ผ่าซ้ำ' },
    KW_MAT_PHASE_BYPASS: { id: 'KW_MAT_PHASE_BYPASS', group: 'SOV_MAT', nameTh: 'ผลึกกระจกหมื่นจิตทะลวงเกราะ' },
    KW_MAT_SINGULARITY_MASS: { id: 'KW_MAT_SINGULARITY_MASS', group: 'SOV_MAT', nameTh: 'ทรายดารายุบตัวถ่วงมิติ' },
    KW_MAT_KARMIC_SILK_LINK: { id: 'KW_MAT_KARMIC_SILK_LINK', group: 'SOV_MAT', nameTh: 'ไหมสังสารวัฏผูกชะตาร่วมรับ' },
    KW_MAT_DRAGON_DEVOUR_SCALE: { id: 'KW_MAT_DRAGON_DEVOUR_SCALE', group: 'SOV_MAT', nameTh: 'เกล็ดย้อนมังกรกลืนคมศาสตรา' },
    KW_MAT_LAW_CALIBRATION: { id: 'KW_MAT_LAW_CALIBRATION', group: 'SOV_MAT', nameTh: 'หยกตราชั่งปรับสมดุลความเสียหาย' },
    KW_MAT_CHAOS_EMBER_MELT: { id: 'KW_MAT_CHAOS_EMBER_MELT', group: 'SOV_MAT', nameTh: 'เถ้าไฟปฐมกาลหลอมเกราะ' },
    // Sovereign Non-Combat Keywords
    KW_TMNT_SELF_CONTAINED_STAR: { id: 'KW_TMNT_SELF_CONTAINED_STAR', group: 'SOV_MANTRA', nameTh: 'จักรวาลภายในผลิตปราณเอง' },
    KW_TMNT_REJUVENATION_MOLT: { id: 'KW_TMNT_REJUVENATION_MOLT', group: 'SOV_MANTRA', nameTh: 'ผลัดคราบนิรันดร์ย้อนวัย' },
    KW_TMNT_VOID_MIND_REFLECT: { id: 'KW_TMNT_VOID_MIND_REFLECT', group: 'SOV_MANTRA', nameTh: 'กระจกจิตสะท้อนมาร' },
    KW_TMNT_OMNI_DIGESTION: { id: 'KW_TMNT_OMNI_DIGESTION', group: 'SOV_MANTRA', nameTh: 'เตาหลอมย่อยหมื่นพิษ' },
    KW_TMNT_GODSLAYER_HEARTBEAT: { id: 'KW_TMNT_GODSLAYER_HEARTBEAT', group: 'SOV_MANTRA', nameTh: 'หัวใจปุถุชนสยบเซียน' },
    KW_TQGG_METEOR_LANDING: { id: 'KW_TQGG_METEOR_LANDING', group: 'SOV_QGG', nameTh: 'ก้าวย่อแผ่นดินพุ่งชนดารา' },
    KW_TQGG_CAUSAL_ERASURE: { id: 'KW_TQGG_CAUSAL_ERASURE', group: 'SOV_QGG', nameTh: 'ไร้ร่องรอยลบเหตุผล' },
    KW_TQGG_OMNISCIENT_EYE: { id: 'KW_TQGG_OMNISCIENT_EYE', group: 'SOV_QGG', nameTh: 'เนตรทิพย์สดับเก้าพิภพ' },
    KW_TDEF_SUMERU_CAP: { id: 'KW_TDEF_SUMERU_CAP', group: 'SOV_DEF', nameTh: 'ขุนเขาพระสุเมรุจำกัดความเสียหายต่อฮิต' },
    KW_TDEF_ORIGIN_RESERVOIR: { id: 'KW_TDEF_ORIGIN_RESERVOIR', group: 'SOV_DEF', nameTh: 'สี่ตำลึงปัดหมื่นชั่งคืนฟ้าดิน' },
    KW_TDEF_SQUAD_AEGIS: { id: 'KW_TDEF_SQUAD_AEGIS', group: 'SOV_DEF', nameTh: 'โดมเก้าบงกชรับแทนหมู่คณะ' },
    KW_TDEF_PHASE_IMMUNITY: { id: 'KW_TDEF_PHASE_IMMUNITY', group: 'SOV_DEF', nameTh: 'กายาว่างเปล่าไร้ที่ให้ฟันต้อง' },
    KW_TSUP_YAMA_RECALL: { id: 'KW_TSUP_YAMA_RECALL', group: 'SOV_SUP', nameTh: 'เข็มทองคำยื้อวิญญาณจากยมโลก' },
    KW_TSUP_DAO_SYMPHONY: { id: 'KW_TSUP_DAO_SYMPHONY', group: 'SOV_SUP', nameTh: 'สังคีตประสานสี่สิบสามมรรคา' },
    KW_TSUP_WAR_MATRIX: { id: 'KW_TSUP_WAR_MATRIX', group: 'SOV_SUP', nameTh: 'พยุหะธงแปดทิศพลิกกระดานศึก' },
    KW_TSUP_CALAMITY_NECTAR: { id: 'KW_TSUP_CALAMITY_NECTAR', group: 'SOV_SUP', nameTh: 'พิรุณโพธิ์แปรพิษเป็นน้ำอมฤต' },
    KW_TFRB_STEAL_MANDATE: { id: 'KW_TFRB_STEAL_MANDATE', group: 'SOV_FRB', nameTh: 'ช่วงชิงอาณัติสวรรค์' },
    KW_TFRB_OBLIVION_SAVE: { id: 'KW_TFRB_OBLIVION_SAVE', group: 'SOV_FRB', nameTh: 'ลบนามตนเองคุ้มครองสหาย' },
    KW_TFRB_ASURA_AVATAR: { id: 'KW_TFRB_ASURA_AVATAR', group: 'SOV_FRB', nameTh: 'จุติร่างอสูรโลหิตผ่าอเวจี' },
    KW_TFRB_REINCARNATION_SEED: { id: 'KW_TFRB_REINCARNATION_SEED', group: 'SOV_FRB', nameTh: 'ฝากเมล็ดพันธุ์นิพพาน' }
  });

  // Renderer snapshots live outside the world/save and do not consume simulation RNG.
  const visualProcs = new WeakMap();
  C.transcendentVisualProcs = actor => visualProcs.get(actor);
  C.noteTranscendentVisual = (W, actor, kind, target = actor, gear = null) => {
    if (!W || !actor || !target || !Number.isFinite(actor.x) || !Number.isFinite(actor.y) ||
        !Number.isFinite(target.x) || !Number.isFinite(target.y)) return;
    let pending = visualProcs.get(actor);
    if (!pending) visualProcs.set(actor, pending = new Map());
    pending.set(kind, { kind, t: W.t, x: target.x, y: target.y, originX: actor.x, originY: actor.y,
      gear: gear && { id: gear.id, currentForm: gear.currentForm, awakeningStage: gear.awakeningStage,
        element: gear.element, secondaryElement: gear.secondaryElement, gradeRank:gear.gradeRank, nameTh:gear.nameTh } });
  };

  // 2. Persistent Battlefield Dao-Scars (max 3 active scars per arena)
  C.spawnBattlefieldDaoScar = (W, f, spec) => {
    if (!f) return null;
    f.daoScars = Array.isArray(f.daoScars) ? f.daoScars : [];
    const scar = Object.assign({
      id: 'SCAR_' + ((f.daoScars.length + 1)) + '_' + ((W && W.t) || 0),
      kind: (spec && spec.kind) || 'SCAR_VOID_ZERO_RIFT',
      nameTh: (spec && spec.nameTh) || 'รอยแผลเต๋าสุญตา',
      casterId: spec && spec.casterId,
      side: (spec && spec.side) || 'A',
      x: (spec && Number.isFinite(spec.x)) ? spec.x : ((f.arena && f.arena.x) || 180),
      y: (spec && Number.isFinite(spec.y)) ? spec.y : ((f.arena && f.arena.y) || 140),
      radius: (spec && spec.radius) || 4.5,
      remainingTicks: (spec && spec.dur) || 10,
      potency: (spec && spec.potency) || 0.18
    }, spec || {});
    if (f.daoScars.length >= 3) f.daoScars.shift();
    f.daoScars.push(scar);
    return scar;
  };

  C.tickBattlefieldDaoScars = (W, f) => {
    if (!f || !Array.isArray(f.daoScars) || !f.daoScars.length) return 0;
    let triggered = 0;
    for (let i = f.daoScars.length - 1; i >= 0; i--) {
      const sc = f.daoScars[i];
      if (!sc || sc.remainingTicks <= 0) {
        f.daoScars.splice(i, 1);
        continue;
      }
      sc.remainingTicks--;
      const enemyIds = sc.side === 'A' ? (f.B || []) : (f.A || []);
      for (const eid of enemyIds) {
        const u = C.unit ? C.unit(W, eid) : (W && W.byId && W.byId[eid]);
        if (u && C.alive && C.alive(u) && Number.isFinite(u.x) && Number.isFinite(u.y) &&
            Math.hypot(u.x - sc.x, u.y - sc.y) <= sc.radius) {
          const dmg = Math.max(4, Math.round(C.hpMax(u) * 0.035 * (sc.potency || 0.18) / 0.18));
          const scarCaster = sc.casterId ? (C.unit ? C.unit(W, sc.casterId) : (W && W.byId && W.byId[sc.casterId])) : null;
          C.applyProcDamage(W, f, scarCaster, u, dmg, sc.nameTh || 'รอยแผลเต๋า');
          triggered++;
        }
      }
      if (sc.remainingTicks <= 0) f.daoScars.splice(i, 1);
    }
    return triggered;
  };

  // 3. Linked 3-Verse Kata State Machine & Self-Authored 4th Verse Execution
  C.advanceSovereignVerseFlow = (W, f, actor, target, techOrId) => {
    if (!actor) return null;
    const t = typeof techOrId === 'string' ? ((CULT && CULT.tech && CULT.tech(techOrId)) || (SK && SK.SOVEREIGN_COMBAT_TECHS && SK.SOVEREIGN_COMBAT_TECHS[techOrId])) : techOrId;
    if (!t) return null;
    const prev = actor._tcmbFlow;
    const maxVerse = (actor.authoredSovereignVerses && actor.authoredSovereignVerses[t.id]) ? 4 : 3;
    let nextVerse = 1;
    if (prev && prev.techId === t.id && prev.currentVerse < maxVerse) {
      nextVerse = prev.currentVerse + 1;
    }
    const multBonus = nextVerse === 1 ? 1.0 : (nextVerse === 2 ? 1.18 : (nextVerse === 3 ? 1.35 : 1.60));
    actor._tcmbFlow = {
      techId: t.id,
      currentVerse: nextVerse,
      maxVerse,
      multBonus,
      lastCastTick: (W && W.t) || 0,
      chainCount: ((prev && prev.chainCount) || 0) + 1
    };
    if (nextVerse >= 3 && f) {
      C.spawnBattlefieldDaoScar(W, f, {
        kind: t.scarKind || 'SCAR_VOID_ZERO_RIFT',
        nameTh: 'รอยแผลเต๋า · ' + t.nameTh,
        casterId: actor.id,
        x: (target || actor).x, y: (target || actor).y,
        side: (f.A && f.A.includes(actor.id)) ? 'A' : 'B',
        dur: 10
      });
    }
    return actor._tcmbFlow;
  };

  // 4. Off-Turn Clash Cut-In (14-Tick ICD)
  C.tryTranscendentCutIn = (W, f, defender, attacker, incomingMove) => {
    if (!defender || !attacker || defender.dead || !C.alive(attacker)) return { triggered: false };
    const tNow = (W && W.t) || 0;
    if (defender._lastSovCutInTick != null && (tNow - defender._lastSovCutInTick) < 14) {
      return { triggered: false, reason: 'icd' };
    }
    const hasSovTech = !!(defender.cult && Array.isArray(defender.cult.techs) && defender.cult.techs.some(id => /^TCMB_SOV_/.test(id)));
    const reg = W?.sect?.masterId === defender.id ? W.sect.patriarchRegalia :
      Object.values(defender.equip || {}).find(it => it?.isPatriarchRegalia);
    if (!hasSovTech && !(reg && (reg.awakeningStage || 0) >= 2)) {
      return { triggered: false, reason: 'no-sovereign-capability' };
    }
    const isHeavyIncoming = !incomingMove || (incomingMove.M || 1.5) >= 1.8 || incomingMove.arch === 'burst';
    if (!isHeavyIncoming) return { triggered: false, reason: 'not-heavy-cast' };

    defender._lastSovCutInTick = tNow;
    const rawCounterDmg = Math.max(15, Math.round((C.hpMax ? C.hpMax(attacker) : 200) * 0.14));
    const counterDmg = C.applyProcDamage(W, f, defender, attacker, rawCounterDmg, 'สวนคมเหนือตำนาน');
    defender.fx = { t: tNow, text: '⚡ สวนคมเหนือตำนานผ่าจังหวะ!' };
    if (f) {
      f.lastTranscendentCutIn = { t: tNow, defenderId: defender.id, attackerId: attacker.id, counterDmg };
    }
    C.noteTranscendentVisual(W, defender, 'clash', attacker);
    return { triggered: true, mitigationMult: 0.65, counterDmg };
  };

  // 5. Transcendent Armor, Accessory & Weapon Runtime Combat Hooks
  C.processTranscendentArmorHit = (W, f, defender, attacker, rawDmg) => {
    if (!defender || !defender.equip || !defender.equip.ARMOR) return { dmg: rawDmg, cocoonTriggered: false };
    const arm = defender.equip.ARMOR;
    if (!arm.isTranscendentArmor && arm.id !== 'ARM_TRANSCENDENT_LOOM_OF_SCARS') return { dmg: rawDmg, cocoonTriggered: false };
    if (g.MARTIAL && !g.MARTIAL.gearUsable(defender, arm)) return { dmg:rawDmg, cocoonTriggered:false };
    const tNow = (W && W.t) || 0;
    arm._woundLedgerPool = Math.min(2500, (arm._woundLedgerPool || 0) + Math.round(rawDmg * 0.25));
    let adjDmg = Math.round(rawDmg * 0.82);
    if (defender._cocoonStasisUntil && tNow < defender._cocoonStasisUntil) {
      adjDmg = Math.max(1, Math.round(adjDmg * 0.20));
    }
    const curHp = C.hp ? C.hp(defender) : 100;
    const maxHp = C.hpMax ? C.hpMax(defender) : 100;
    if (curHp - adjDmg <= 0 && f && !f.sovereignCocoons?.[defender.id]) {
      f.sovereignCocoons = f.sovereignCocoons || {};
      f.sovereignCocoons[defender.id] = true;
      defender._cocoonStasisUntil = tNow + 4;
      const rebHp = Math.max(10, Math.round(maxHp * 0.38));
      if (C.setHp) C.setHp(defender, rebHp);
      defender.fx = { t: tNow, text: '🦋 ดักแด้ภูษาหมื่นชะตาชุบชีวิต!' };
      C.noteTranscendentVisual(W, defender, 'chrysalis');
      return { dmg: 0, cocoonTriggered: true, woundPool: arm._woundLedgerPool };
    }
    return { dmg: adjDmg, cocoonTriggered: false, woundPool: arm._woundLedgerPool };
  };

  C.processTranscendentAccessoryCast = (W, f, actor, target, skillProfile) => {
    if (!actor || !actor.equip || !actor.equip.ACCESSORY) return { echoTriggered: false, rewindTriggered: false };
    const acc = actor.equip.ACCESSORY;
    if (!acc.isTranscendentAccessory && acc.id !== 'ACC_TRANSCENDENT_OUROBOROS_SUNDIAL') return { echoTriggered: false, rewindTriggered: false };
    const tNow = (W && W.t) || 0;
    acc._chronoBookmarks = Array.isArray(acc._chronoBookmarks) ? acc._chronoBookmarks : [];
    const curHp = C.hp ? C.hp(actor) : 100;
    const maxHp = C.hpMax ? C.hpMax(actor) : 100;
    const curQi = (actor.h && actor.h.state && actor.h.state.qi) || 100;
    acc._chronoBookmarks.push({ t: tNow, hp: curHp, qi: curQi });
    if (acc._chronoBookmarks.length > 4) acc._chronoBookmarks.shift();

    let rewindTriggered = false;
    if (curHp < maxHp * 0.35 && acc._chronoBookmarks.length >= 2 && (!actor._lastChronoRewindTick || tNow - actor._lastChronoRewindTick >= 18)) {
      const snap = acc._chronoBookmarks[0];
      if (snap && snap.hp > curHp && C.setHp) {
        C.setHp(actor, snap.hp);
        actor._lastChronoRewindTick = tNow;
        rewindTriggered = true;
        C.noteTranscendentVisual(W, actor, 'rewind');
      }
    }

    acc._castCounter = (acc._castCounter || 0) + 1;
    const echoTriggered = (acc._castCounter % 3 === 0);
    if (echoTriggered) {
      actor._pendingChronoEcho = { t: tNow, potency: 0.55, skillId: skillProfile && skillProfile.id };
      if (target && C.alive && C.alive(target)) {
        const isHeal = skillProfile && ['heal','support','harmonize','buff'].includes(skillProfile.arch);
        if (isHeal) {
          const healAmt = Math.max(12, Math.round((C.hpMax ? C.hpMax(target) : 100) * 0.14));
          if (C.setHp && C.hp) C.setHp(target, Math.min(C.hpMax(target), C.hp(target) + healAmt));
        } else {
          const echoDmg = Math.max(12, Math.round((C.hpMax ? C.hpMax(target) : 100) * 0.11));
          C.applyProcDamage(W, f, actor, target, echoDmg, 'สะท้อนกาลเวลา');
        }
      }
    }
    if (echoTriggered) C.noteTranscendentVisual(W, actor, 'echo', target || actor);
    return { echoTriggered, rewindTriggered, castCounter: acc._castCounter };
  };

  C.processTranscendentWeaponStrike = (W, f, attacker, defender) => {
    if (!attacker || !attacker.equip || !attacker.equip.WEAPON) return { escortHits: 0, digestedCount: 0 };
    const wpn = attacker.equip.WEAPON;
    if (!wpn.isTranscendentWeapon && wpn.id !== 'WPN_TRANSCENDENT_MYRIAD_ARSENAL_COFFIN') return { escortHits: 0, digestedCount: 0 };
    wpn.digestedFamilies = Array.isArray(wpn.digestedFamilies) ? wpn.digestedFamilies : ['SWORD', 'BLADE', 'SPEAR', 'FIST'];
    if (defender && defender.equip && defender.equip.WEAPON) {
      const dFam = defender.equip.WEAPON.gearType || defender.equip.WEAPON.subType;
      if (dFam && !wpn.digestedFamilies.includes(dFam)) wpn.digestedFamilies.push(dFam);
    }
    const escortHits = Math.min(4, Math.max(1, Math.floor(wpn.digestedFamilies.length / 4) + 1));
    wpn.escortBladesCount = escortHits;
    if (defender && (defender.h || defender.foe) && C.alive && C.alive(defender)) {
      const bonusDmg = escortHits * Math.max(6, Math.round((C.hpMax ? C.hpMax(defender) : 100) * 0.03));
      C.applyProcDamage(W, f, attacker, defender, bonusDmg, 'ศาสตราคุ้มกัน');
    }
    C.noteTranscendentVisual(W, attacker, 'arsenal', defender || attacker);
    return { escortHits, digestedCount: wpn.digestedFamilies.length };
  };

  const lineageDisruptions = new Set(['slow','chill','blind','fear','weaken','exposed','armorbreak','silence','root','stun']);
  const lightDisruptions = new Set(['slow','chill','blind','fear']);
  const inflictedEffects = (unit, time, category) =>
    (unit.sx || []).filter(sx => sx && sx.until > time && category.has(sx.k));

  C.lineageAssistPower = (spec, distance, target, time) => {
    if (!spec) return 1;
    if (spec.familyId === 'KUNPENG') return distance >= 2.8 ? 1 + spec.impact * .34 : .56;
    if (spec.familyId === 'FOX') return inflictedEffects(target, time, lineageDisruptions).length ? 1 + spec.impact * .19 : .72;
    return spec.familyId === 'QILIN' ? .81 : .66;
  };

  C.applyLineageCompanion = (W, fight, actor, opponent, trigger) => {
    if (!fight || !actor?.pets?.length || (trigger !== 'onHit' && trigger !== 'onStruck')) return null;
    const ST = g.STATS;
    const candidates = CULT.activePets(actor).filter(p =>
      (p.growthStage || 1) >= 2 && p.hunger >= 30 && p.fatigue < 84 && CULT.lineageCompanionSpec(p.speciesId));
    if (!candidates.length) return null;
    const cds = C.ensureUnitTac(actor).procCds;
    for (const pet of candidates) {
      const spec = CULT.lineageCompanionSpec(pet.speciesId);
      const offense = spec.familyId === 'KUNPENG' || spec.familyId === 'FOX';
      if (offense !== (trigger === 'onHit') || (cds['lineage_' + spec.familyId] || 0) > W.t) continue;
      const rank = spec.gradeRank, maturity = (pet.growthStage || 1) / 4;
      let recipient;
      if (offense) {
        if (!opponent || !C.alive(opponent)) continue;
        const fits = spec.familyId === 'KUNPENG'
          ? C.unitDist(actor, opponent) >= 2.8
          : inflictedEffects(opponent, W.t, lineageDisruptions).length > 0;
        if (!fits) continue;
        recipient = opponent;
        if (spec.familyId === 'KUNPENG') {
          ST.addStatus(opponent, 'slow', Math.ceil((3 + rank * 2) * maturity), null, W.t);
          if (rank === 3 && maturity === 1) ST.addStatus(opponent, 'exposed', 5, null, W.t);
        } else {
          ST.addStatus(opponent, 'blind', Math.ceil((3 + rank * 2) * maturity), null, W.t);
          if (rank === 3 && maturity === 1) ST.addStatus(opponent, 'weaken', 5, null, W.t);
        }
      } else {
        const nearby = [actor, ...C.alliesOf(W, fight, actor.id).filter(unit =>
          unit !== actor && !unit.foe && C.alive(unit) && C.unitDist(actor, unit) <= 4.2)];
        if (spec.familyId === 'QILIN') {
          const injured = nearby.map(unit => [unit, C.hp(unit) / Math.max(1, C.hpMax(unit))])
            .filter(([unit, hp]) => hp <= .65 && !ST.has(unit, 'shield', W.t)).sort((a,b) => a[1] - b[1]);
          recipient = injured[0]?.[0];
          if (!recipient) continue;
          ST.addStatus(recipient, 'shield', 6 + rank * 2, {
            amt:Math.max(1, Math.round(C.hpMax(recipient) * [.07,.13,.22][rank - 1] * maturity))
          }, W.t);
        } else {
          const statuses = rank === 1 ? lightDisruptions : lineageDisruptions;
          const affected = nearby.map(unit => [unit, inflictedEffects(unit, W.t, statuses)])
            .filter(([, effects]) => effects.length).sort((a,b) => b[1].length - a[1].length);
          recipient = affected[0]?.[0];
          if (!recipient) continue;
          const selected = affected[0][1].slice(0, rank === 3 && maturity === 1 ? 2 : 1);
          ST.clearStatus(recipient, sx => selected.includes(sx));
          if (rank >= 2 && ST.applyNamedBuff) ST.applyNamedBuff(recipient, 'clarityLotus', rank === 3 ? 9 : 5, W.t);
        }
      }
      cds['lineage_' + spec.familyId] = W.t + spec.cooldown;
      pet.fatigue = Math.min(100, (pet.fatigue || 0) + spec.fatigue);
      ST.dirty(actor);
      C.noteTranscendentVisual(W, actor, 'lineage_' + spec.familyId, recipient, spec);
      return { familyId:spec.familyId, grade:spec.grade, recipientId:recipient.id };
    }
    return null;
  };

  C.processNewSovereignGear = (W, f, actor, target, trigger) => {
    const ST = g.STATS;
    if (!ST || !f || !actor.equip) return;
    const fan = trigger === 'onHit' && actor.equip.WEAPON?.id === 'WPN_TRANSCENDENT_MOURNING_WEATHER_FAN'
      && target && C.alive(target) && target.act?.ctx?.channeling;
    const robe = trigger === 'onDodge' && actor.equip.ARMOR?.id === 'ARM_TRANSCENDENT_PILGRIM_HORIZON_MAIL';
    if (!fan && (!robe || ST.has(actor, 'shield', W.t))) return;
    const item = fan ? actor.equip.WEAPON : actor.equip.ARMOR;
    if (g.MARTIAL && !g.MARTIAL.gearUsable(actor, item)) return;
    const key = fan ? 'stillWind' : 'horizon';
    const cds = C.ensureUnitTac(actor).procCds;
    if ((cds[key] || 0) > W.t) return;
    cds[key] = W.t + (fan ? 26 : 30);
    if (fan) {
      C.interruptChannel(W, f, target, 'ถูกพัดบัญชาลมเงียบสะกดเสียง', actor);
      ST.addStatus(target, 'silence', 5, null, W.t);
      C.noteTranscendentVisual(W, actor, key, target);
    } else {
      ST.addStatus(actor, 'shield', 9, { amt:Math.round(C.hpMax(actor) * .12) }, W.t);
      C.noteTranscendentVisual(W, actor, key);
    }
  };

  const baseUseSkill = C.useSkill;
  C.useSkill = function(W, f, a, target, profile) {
    const previous = a?.castFx;
    const result = baseUseSkill.apply(this, arguments);
    if (!a?.castFx || a.castFx === previous) return result;
    const tech = a.castFx.techId;
    if (/^TCMB_SOV_/.test(tech)) {
      if (a.cult && a.cult.tm && (a.cult.tm[tech] || 0) >= 100 && SK && SK.synthesizeFourthVerse && !(a.authoredSovereignVerses && a.authoredSovereignVerses[tech])) {
        SK.synthesizeFourthVerse(W, a, tech);
      }
      const flow = C.advanceSovereignVerseFlow(W, f, a, target, tech);
      if (flow) a.castFx.sovereignVerse = flow.currentVerse;
    }
    const sundial = a.equip?.ACCESSORY;
    if (sundial?.id === 'ACC_TRANSCENDENT_OUROBOROS_SUNDIAL' && (!g.MARTIAL || g.MARTIAL.gearUsable(a, sundial))) {
      const heal = ['heal','harmonize','support','buff'].includes(profile?.arch);
      const anchors = a.castFx.targetPoints || [];
      const units = (f?.A || []).concat(f?.B || []).map(id => C.unit(W, id));
      const recipient = units.find(n => n && C.alive(n) && anchors.some(p => p.team === heal && p.x === n.x && p.y === n.y));
      C.processTranscendentAccessoryCast(W, f, a, recipient || (heal ? a : null), profile);
    }
    if (f && C.runLegendaryDaoProc && a && a.cult && g.CULT && g.CULT.LEGENDARY_DAO && g.CULT.LEGENDARY_DAO.PROVENANCE[a.cult.path]) {
      const sideA = (f.A || []).includes(a.id);
      const allies = (sideA ? f.A : f.B || []).map(id => C.unit(W, id)).filter(Boolean);
      const foes = (sideA ? f.B : f.A || []).map(id => C.unit(W, id)).filter(Boolean);
      C.runLegendaryDaoProc(W, f, a, target, allies, foes, 'cast', 0);
    }
    return result;
  };

  const baseStrike = C.strike;
  C.hit = C.strike = function(W, f, a, d, o) {
    const result = baseStrike.apply(this, arguments);
    if (!result?.hit || !(result.dmg > 0) || o?.noProc || !f) return result;
    const receiver = C.unit(W, result.actualReceiverId) || d;
    const weapon = a?.equip?.WEAPON;
    if (weapon?.id === 'WPN_TRANSCENDENT_MYRIAD_ARSENAL_COFFIN' &&
        (!g.MARTIAL || g.MARTIAL.gearUsable(a, weapon))) {
      const cds = C.ensureUnitTac(a).procCds;
      if ((cds.coffinEscort || 0) <= W.t) {
        cds.coffinEscort = W.t + 14;
        C.processTranscendentWeaponStrike(W, f, a, receiver);
      }
    }
    return result;
  };

  // Wrap C.tick to automatically tick active Battlefield Dao-Scars (f.daoScars)
  if (typeof C.tick === 'function') {
    const _origTickCarbon = C.tick;
    C.tick = function(W) {
      if (W && Array.isArray(W.fights)) {
        for (let i = 0; i < W.fights.length; i++) {
          const f = W.fights[i];
          if (f && !f.over && f.state === 'fight' && Array.isArray(f.daoScars) && f.daoScars.length > 0) {
            C.tickBattlefieldDaoScars(W, f);
          }
        }
      }
      return _origTickCarbon.apply(this, arguments);
    };
  }

  /* JS2 v3.7.0a — Bounded Legendary & Transcendent Dao Combat Hooks (All 12 KW_DAO_* keywords)
   * Supports both live combat (W, f, actor, target, allies, foes, phase, dmgDealt)
   * and legacy 7-arg unit-test signature (W, actor, target, allies, foes, phase, dmgDealt). */
  C.runLegendaryDaoProc = function(W, fOrActor, actorOrTarget, targetOrAllies, alliesOrFoes, foesOrPhase, phaseOrDmg, dmgMaybe) {
    const ST = g.STATS;
    let f, actor, target, allies, foes, phase, dmgDealt;
    if (typeof foesOrPhase === 'string') {
      // Legacy 7-arg signature: (W, actor, target, allies, foes, phase, dmgDealt)
      f = null; actor = fOrActor; target = actorOrTarget; allies = targetOrAllies; foes = alliesOrFoes; phase = foesOrPhase; dmgDealt = phaseOrDmg || 0;
    } else {
      // Live 8-arg signature: (W, f, actor, target, allies, foes, phase, dmgDealt)
      f = fOrActor; actor = actorOrTarget; target = targetOrAllies; allies = alliesOrFoes; foes = foesOrPhase; phase = phaseOrDmg; dmgDealt = dmgMaybe || 0;
    }
    if (!actor || actor.dead || !actor.cult || !actor.cult.path) return 0;
    const p = actor.cult.path;
    if (!g.CULT || !g.CULT.LEGENDARY_DAO || !g.CULT.LEGENDARY_DAO.PROVENANCE[p]) return 0;
    const tNow = (W && Number.isFinite(W.t)) ? W.t : ((ST && Number.isFinite(ST.now)) ? ST.now : 0);
    if (!actor._daoIcd) actor._daoIcd = {};
    const ready = (key, icd) => {
      if ((actor._daoIcd[key] || -999) + icd > tNow) return false;
      actor._daoIcd[key] = tNow;
      return true;
    };

    const getHp = u => (u && u.h && u.h.state && Number.isFinite(u.h.state.hp)) ? u.h.state.hp : ((u && Number.isFinite(u.hp)) ? u.hp : 0);
    const getHpMax = u => (u && u.h && C.hpMax) ? C.hpMax(u) : ((u && Number.isFinite(u.hpMax)) ? u.hpMax : 300);
    const addHp = (u, amt) => {
      if (!u || !(amt > 0)) return 0;
      const mx = getHpMax(u), cur = getHp(u), next = Math.min(mx, cur + amt);
      if (u.h && u.h.state && Number.isFinite(u.h.state.hp)) u.h.state.hp = next;
      else u.hp = next;
      u.fx = { t: tNow, text: '+' + Math.round(next - cur) };
      return Math.round(next - cur);
    };
    const getQi = u => (u && u.h && u.h.state && Number.isFinite(u.h.state.qi)) ? u.h.state.qi : ((u && Number.isFinite(u.qi)) ? u.qi : 0);
    const spendQi = (u, cost) => {
      if (!u || getQi(u) < cost) return false;
      if (u.h && u.h.state && Number.isFinite(u.h.state.qi)) u.h.state.qi = Math.max(0, u.h.state.qi - cost);
      else u.qi = Math.max(0, (u.qi || 0) - cost);
      return true;
    };
    const refHp = u => (u && u.h && C.stageRefHp) ? C.stageRefHp(u) : getHpMax(u);
    const dealScaled = (tgt, frac, labelTh) => {
      if (!tgt || tgt.dead) return 0;
      const dmg = Math.max(8, Math.round(refHp(tgt) * frac));
      if (f && C.applyProcDamage) {
        C.applyProcDamage(W, f, actor, tgt, dmg, labelTh);
      } else {
        const cur = getHp(tgt);
        const nxt = Math.max(1, cur - dmg);
        if (tgt.h && tgt.h.state) tgt.h.state.hp = nxt; else tgt.hp = nxt;
      }
      tgt.fx = { t: tNow, text: '-' + dmg + ' ' + labelTh };
      return dmg;
    };
    const buffUnit = (u, buffId, dur) => {
      if (!u) return;
      if (ST && typeof ST.applyNamedBuff === 'function') ST.applyNamedBuff(u, buffId, dur, tNow, { casterId: actor.id });
    };
    const statusUnit = (u, sxKey, dur) => {
      if (!u) return;
      if (ST && typeof ST.addStatus === 'function') ST.addStatus(u, sxKey, dur, { src: actor.id }, tNow);
    };
    const isUnitSilenced = u => !!(u && ST && typeof ST.has === 'function' && ST.has(u, 'silence', tNow));

    let bonusDmg = 0;

    // 1. LEG_READ_FORM_BLADE (KW_DAO_READ_FORM): record repeated foe signatures & counter (ICD 6)
    if (p === 'LEG_READ_FORM_BLADE' && phase === 'hit' && target && !target.dead) {
      actor._formStacks = Math.min(3, (actor._formStacks || 0) + 1);
      if (actor._formStacks >= 2 && ready('read_form', 6)) {
        actor._formStacks = 0;
        bonusDmg = dealScaled(target, 0.14, 'อ่านช่องฟ้า');
        statusUnit(target, 'exposed', 6);
      }
    }
    // 2. LEG_TRIAGE_MERIDIAN (KW_DAO_TRIAGE_PULSE — Dedicated Legendary Support): targeted triage heal with per-target ICD 8 & qi cost
    else if (p === 'LEG_TRIAGE_MERIDIAN' && (phase === 'cast' || phase === 'hit') && Array.isArray(allies)) {
      const injured = allies.filter(a => a && !a.dead && getHp(a) < getHpMax(a) * 0.88)
        .sort((a, b) => (getHp(a) / getHpMax(a)) - (getHp(b) / getHpMax(b)))[0];
      if (injured && getQi(actor) >= 12 && ready('triage:' + injured.id, 8)) {
        spendQi(actor, 12);
        const healAmt = Math.max(12, Math.round(getHpMax(injured) * 0.14));
        addHp(injured, healAmt);
        buffUnit(injured, 'bodhiGrace', 6);
      }
    }
    // 3. LEG_STORM_CALLER_TEMPEST (KW_DAO_FRONT_SHIFT): weather-synced chain bolt (cap 3 targets, ICD 10)
    else if (p === 'LEG_STORM_CALLER_TEMPEST' && phase === 'hit' && Array.isArray(foes) && ready('storm', 10)) {
      const weatherKind = W && W.weather ? (W.weather.kind || W.weather) : '';
      const weatherBonus = /rain|storm|snow/i.test(String(weatherKind)) ? 1.20 : 1.0;
      const targets = foes.filter(fo => fo && !fo.dead).slice(0, 3);
      for (const fo of targets) {
        bonusDmg += dealScaled(fo, 0.08 * weatherBonus, 'พายุอสนี');
      }
    }
    // 4. LEG_JADE_CARAVAN_VOYAGER (KW_DAO_PROVISION_SHARE): bounded supply-backed team sustain & mobility ward (ICD 12)
    else if (p === 'LEG_JADE_CARAVAN_VOYAGER' && (phase === 'cast' || phase === 'hit') && Array.isArray(allies) && getQi(actor) >= 10 && ready('provision_share', 12)) {
      if (spendQi(actor, 10)) {
        const recipients = allies.filter(a => a && !a.dead).slice(0, 3);
        for (const a of recipients) {
          addHp(a, Math.max(8, Math.round(getHpMax(a) * 0.06)));
          buffUnit(a, 'tacticalCommand', 6);
        }
      }
    }
    // 5. LEG_OATH_JUDGE_WARDEN (KW_DAO_VERDICT_MARK): expose oathbreaker/high-aggression target & deal bounded verdict damage (ICD 10)
    else if (p === 'LEG_OATH_JUDGE_WARDEN' && phase === 'hit' && target && !target.dead && ready('verdict_mark', 10)) {
      const agg = (target.h && g.HC && g.HC.eff) ? g.HC.eff(target, 'personality.aggression') : 55;
      const mult = agg >= 60 ? 0.15 : 0.10;
      bonusDmg = dealScaled(target, mult, 'ตราตัดสินสัตย์');
      statusUnit(target, 'exposed', 8);
    }
    // 6. LEG_ASHEN_KILN_ALCHEMY (KW_DAO_ASHEN_GLAZE — Custom Dao #1): Ashen Glaze shatter counter-shrapnel on heavy hit (ICD 10)
    else if (p === 'LEG_ASHEN_KILN_ALCHEMY' && phase === 'struck' && target && !target.dead && (dmgDealt || 0) >= getHpMax(actor) * 0.08 && ready('ashen_glaze', 10)) {
      bonusDmg = dealScaled(target, 0.12, 'แตกเคลือบเถ้า');
      buffUnit(actor, 'aegisWard', 6);
    }
    // 7. TRANS_CONSTELLATION_RELAY (KW_DAO_STAR_RELAY — Dedicated Transcendent Support): shared relay heal/ward across 2-3 allies (breaks if silenced, ICD 12)
    else if (p === 'TRANS_CONSTELLATION_RELAY' && (phase === 'cast' || phase === 'hit') && Array.isArray(allies)) {
      const linked = allies.filter(a => a && !a.dead).slice(0, 3);
      if (!isUnitSilenced(actor) && linked.length >= 2 && getQi(actor) >= 16 && ready('star_relay', 12)) {
        spendQi(actor, 16);
        const totalFrac = 0.24 / linked.length;
        for (const a of linked) {
          addHp(a, Math.max(10, Math.round(getHpMax(a) * totalFrac)));
          buffUnit(a, 'clarityLotus', 6);
        }
      }
    }
    // 8. TRANS_FIELD_CLAUSE_SOVEREIGN (KW_DAO_FIELD_CLAUSE): symmetric local field clause (ICD 14)
    else if (p === 'TRANS_FIELD_CLAUSE_SOVEREIGN' && phase === 'cast' && target && !target.dead && ready('field_clause', 14)) {
      statusUnit(target, 'weaken', 8);
      buffUnit(actor, 'leylineBastion', 8);
    }
    // 9. TRANS_TEMPO_SOVEREIGN (KW_DAO_TEMPO_BANK): tempo bank up to 3 -> haste & slow (ICD 10)
    else if (p === 'TRANS_TEMPO_SOVEREIGN' && phase === 'hit' && target && !target.dead) {
      actor._tempoBank = Math.min(3, (actor._tempoBank || 0) + 1);
      if (actor._tempoBank >= 2 && ready('tempo_bank', 10)) {
        actor._tempoBank -= 2;
        buffUnit(actor, 'temporalHaste', 6);
        statusUnit(target, 'slow', 6);
      }
    }
    // 10. TRANS_SEALKEEPER_FORBIDDEN_KEY (KW_DAO_SEAL_KNOT): bounded single-target seal (ICD 14)
    else if (p === 'TRANS_SEALKEEPER_FORBIDDEN_KEY' && phase === 'hit' && target && !target.dead && ready('seal_knot', 14)) {
      statusUnit(target, 'meridianSeal', 8);
    }
    // 11. TRANS_PRIMAL_VORTEX_MIRROR (KW_DAO_MIRROR_ECHO): bounded 25% reflection capped by 0.14 * stageRefHp (ICD 12)
    else if (p === 'TRANS_PRIMAL_VORTEX_MIRROR' && phase === 'struck' && target && !target.dead && (dmgDealt || 0) > 0 && ready('mirror_echo', 12)) {
      const cap = Math.max(10, Math.round(refHp(target) * 0.14));
      const refl = Math.min(Math.round((dmgDealt || 0) * 0.25), cap);
      if (refl > 0) {
        if (f && C.applyProcDamage) C.applyProcDamage(W, f, actor, target, refl, 'สะท้อนกระจก');
        else { const cur = getHp(target); const nxt = Math.max(1, cur - refl); if (target.h && target.h.state) target.h.state.hp = nxt; else target.hp = nxt; }
        target.fx = { t: tNow, text: '-' + refl + ' สะท้อน' };
        bonusDmg = refl;
      }
    }
    // 12. TRANS_DYNASTIC_MANDATE_WEAVER (KW_DAO_MANDATE_THREAD — Custom Dao #2): reads live livingPolities era to shape combat buff (ICD 12)
    else if (p === 'TRANS_DYNASTIC_MANDATE_WEAVER' && (phase === 'cast' || phase === 'hit') && ready('mandate_thread', 12)) {
      const homePol = (W && W.sect && W.sect.homePolityId) || 'POL_YUNHE';
      const homeLp = W && W.world && W.world.continent && W.world.continent.courts && W.world.continent.courts[homePol] && W.world.continent.courts[homePol].livingPolity;
      const era = homeLp ? homeLp.era : 'STABLE';
      buffUnit(actor, (era === 'TURMOIL' || era === 'DECLINING') ? 'aegisWard' : 'tacticalCommand', 8);
    }
    // 13. FALLEN_STAR_DEFIANCE (KW_DAO_FALLEN_STAR): Star-pressure defiance bonus against equal/higher foes (ICD 10)
    else if (p === 'FALLEN_STAR_DEFIANCE' && (phase === 'hit' || phase === 'cast') && target && !target.dead && ready('fallen_star_defiance', 10)) {
      const aSt = (actor.cult && actor.cult.stage) || 1;
      const tSt = (target.cult && target.cult.stage) || 1;
      const subId = (actor.cult && actor.cult.sub) || '';
      if (subId === 'PEAR_BLOSSOM_MERCY') {
        buffUnit(actor, 'vitalRegen', 8);
      } else {
        buffUnit(actor, subId === 'STAR_SPEAR_OATH' ? 'leylineBastion' : 'astralShield', 8);
      }
      const cap = Math.max(10, Math.round(refHp(target) * 0.14));
      const scale = tSt >= aSt ? 0.18 : 0.10;
      const extra = Math.min(Math.max(6, Math.round((dmgDealt || 40) * scale)), cap);
      if (extra > 0) {
        if (f && C.applyProcDamage) C.applyProcDamage(W, f, actor, target, extra, 'เจตจำนงดาราคล้อย');
        else { const cur = getHp(target); const nxt = Math.max(1, cur - extra); if (target.h && target.h.state) target.h.state.hp = nxt; else target.hp = nxt; }
        bonusDmg = extra;
      }
    }
    return bonusDmg;
  };

})(typeof globalThis !== 'undefined' ? globalThis : this);

/* ==================== NECRO ENGINE (CORPSE / WRAITH / DEATHLESS CADAVER) ==================== */
(function (g) {
  'use strict';
  const C = g.COMBAT;
  if (!C) return;

  const PATHS = {
    CORPSE: 'CORPSE_SOVEREIGN',
    WRAITH: 'WRAITH_GRIEVANCE',
    CADAVER: 'DEATHLESS_CADAVER'
  };
  const SUB_ROLE = {
    CORPSE_BELL_HERDER: 'HORDE',
    BEAST_CARCASS_RIDER: 'BEAST',
    JADE_COFFIN_WARDEN: 'SINGLE',
    ARMORY_OF_THE_DEAD: 'ARMORY',
    GRIEVANCE_LEDGER_KEEPER: 'LEDGER',
    HUNGRY_GHOST_STEWARD: 'DEVOUR',
    LAST_WISH_MEDIUM: 'RELEASE',
    WAILING_CHORUS: 'CHORUS',
    UNDYING_FRAME: 'FRAME',
    ROT_BLOOM_HOST: 'ROT',
    MARROW_STILLNESS_SAGE: 'STILL',
    COLD_PULSE_REVENANT: 'INVERT'
  };
  const UNI = {
    CORPSE_SOVEREIGN: 'TECH_NECRO_UNI_01',
    WRAITH_GRIEVANCE: 'TECH_NECRO_UNI_02',
    DEATHLESS_CADAVER: 'TECH_NECRO_UNI_03'
  };
  const PATH_SET = new Set([PATHS.CORPSE, PATHS.WRAITH, PATHS.CADAVER]);
  const INVERT_DOTS = new Set(['poison', 'necroRot', 'curse', 'venomSeed', 'guLeech']);

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function fnvHash(str) {
    let h = 2166136261;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function npcName(n) {
    return (n && n.h && n.h.name && (n.h.name.given || n.h.name.full)) || (n && (n.nameTh || n.name)) || 'ผู้ฝึกตน';
  }

  function effStat(n, path, defVal) {
    if (g.HC && typeof g.HC.eff === 'function' && n && n.h) {
      const v = g.HC.eff(n, path);
      return Number.isFinite(v) ? v : (defVal != null ? defVal : 50);
    }
    return defVal != null ? defVal : 50;
  }

  const NECRO = { PATHS, SUB_ROLE, UNI };

  NECRO.ensure = n => {
    if (!n) return null;
    if (!n.necro || typeof n.necro !== 'object') {
      n.necro = {
        thralls: [],
        souls: [],
        nextUid: 1,
        frameUsedFight: null,
        released: 0,
        devoured: 0,
        stillLifeGranted: 0,
        witnessUntil: 0,
        nearDeathDay: -999
      };
    }
    const st = n.necro;
    if (!Array.isArray(st.thralls)) st.thralls = [];
    if (!Array.isArray(st.souls)) st.souls = [];
    if (!Number.isFinite(st.nextUid)) st.nextUid = 1;
    if (st.frameUsedFight === undefined) st.frameUsedFight = null;
    if (!Number.isFinite(st.released)) st.released = 0;
    if (!Number.isFinite(st.devoured)) st.devoured = 0;
    if (!Number.isFinite(st.stillLifeGranted)) st.stillLifeGranted = 0;
    if (!Number.isFinite(st.witnessUntil)) st.witnessUntil = 0;
    if (!Number.isFinite(st.nearDeathDay)) st.nearDeathDay = -999;
    return st;
  };

  NECRO.role = n => (n && n.cult && SUB_ROLE[n.cult.sub]) || null;

  NECRO.synergy = n => {
    if (!n || !n.cult || !Array.isArray(n.cult.techs)) return 1;
    const uId = UNI[n.cult.path];
    return (uId && n.cult.techs.includes(uId)) ? 1.15 : 1;
  };

  NECRO.capacity = n => {
    const r = NECRO.role(n);
    if (r === 'SINGLE') return 1;
    const st = (n && n.cult && n.cult.stage) || 1;
    return 1 + Math.floor(st / 3) + (r === 'HORDE' ? 2 : 0);
  };

  NECRO.soulCap = n => {
    const r = NECRO.role(n);
    const st = (n && n.cult && n.cult.stage) || 1;
    return 2 + Math.floor(st / 2) + (r === 'CHORUS' ? 1 : 0);
  };

  function buildFallenSnapshot(W, f, killer, victim) {
    const CULT = g.CULT, ST = g.STATS, SK = g.SK;
    const kind = (victim.wild || victim.kind === 'beast' || victim.kind === 'boss') ? 'BEAST' : 'NPC';
    const nameTh = (victim.h && victim.h.name && (victim.h.name.full || victim.h.name.given)) || victim.nameTh || victim.name || 'ผู้ล่วงลับ';
    const tier = (kind === 'NPC' && victim.h && CULT && CULT.equivalentStage)
      ? Math.max(1, Math.round(CULT.equivalentStage(victim)))
      : Math.max(1, victim.tier || 1);
    const element = (victim.cult && CULT && CULT.PATHS && CULT.PATHS[victim.cult.path] && CULT.PATHS[victim.cult.path].element) || victim.element || 'NEUTRAL';
    const sectId = victim.sectId || (victim.h && victim.h.sectId) || null;
    const speciesId = victim.speciesId || victim.species || null;
    const side = (f.A && f.A.includes(victim.id)) ? 'A' : ((f.B && f.B.includes(victim.id)) ? 'B' : null);

    const rawStats = (ST && ST.get) ? ST.get(victim) : {};
    const keys = (ST && ST.KEYS) ? ST.KEYS : ['hp', 'atk', 'matk', 'def', 'mdef', 'crit', 'critDmg', 'pen', 'eva', 'acc', 'cast', 'move'];
    const baseStats = {};
    for (const k of keys) {
      if (k === 'hp') baseStats.hp = Math.max(20, Math.round((C.hpMax ? C.hpMax(victim) : (victim.hpMax || 100)) * 0.6));
      else baseStats[k] = Number.isFinite(rawStats[k]) ? +(rawStats[k] * 0.55).toFixed(2) : 0;
    }

    let moves = [];
    let techIds = [];
    if (victim.cult && Array.isArray(victim.cult.techs) && CULT && CULT.tech) {
      const combatTechs = [];
      for (const tid of victim.cult.techs) {
        const t = CULT.tech(tid);
        if (!t) continue;
        if (t.kind === 'passive' || t.role === 'PASSIVE' || t.innateOnly) continue;
        if (t.cat === 'QI_MANTRA' || t.cat === 'BODY_MANTRA' || t.cat === 'FAITH_MANTRA') continue;
        combatTechs.push(t);
        if (combatTechs.length >= 3) break;
      }
      if (combatTechs.length) {
        techIds = combatTechs.map(t => t.id);
        moves = combatTechs.map(t => {
          const tt = Math.max(1, t.tier || 1);
          const arch = (SK && SK.ARCH && SK.ARCH[t.combatArch] && SK.ARCH[t.combatArch].off) ? t.combatArch : 'strike';
          const mType = (t.moveDefs && t.moveDefs[0] && t.moveDefs[0].type) || 'p';
          return {
            nameTh: t.nameTh || t.id,
            tier: tt,
            element: t.element || element,
            arch,
            type: mType,
            cd: 9,
            wind: 3,
            hits: 1,
            M: +(0.9 + 0.08 * tt).toFixed(2),
            costPct: 0,
            icon: '💀'
          };
        });
      }
    }
    if (!moves.length && Array.isArray(victim.skl) && victim.skl.length) {
      moves = victim.skl.slice(0, 2).map(s => Object.assign({}, s, { costPct: 0 }));
    }
    if (!moves.length) {
      moves = [{
        nameTh: 'ฟาดฟันด้วยความจำกาย',
        tier: 1,
        element,
        arch: 'strike',
        type: 'p',
        cd: 9,
        wind: 3,
        hits: 1,
        M: 1.0,
        costPct: 0,
        icon: '💀'
      }];
    }

    return {
      kind,
      nameTh,
      tier,
      element,
      sectId,
      speciesId,
      ownSect: !victim.foe && !!victim.h,
      side,
      killerId: killer ? killer.id : null,
      killerSectId: killer ? (killer.sectId || (killer.h && killer.h.sectId) || null) : null,
      killerSpeciesId: killer ? (killer.speciesId || killer.species || null) : null,
      baseStats,
      moves,
      techIds,
      claimed: false
    };
  }

  NECRO.destroyThrall = (W, owner, th, whyTh) => {
    if (!owner || !th) return false;
    const st = NECRO.ensure(owner);
    owner.inv = owner.inv || {};
    owner.inv.gear = owner.inv.gear || [];
    if (th.equip && typeof th.equip === 'object') {
      for (const slot of ['WEAPON', 'ARMOR', 'ACCESSORY']) {
        const it = th.equip[slot];
        if (it) {
          it.dur = Math.max(0, (it.dur == null ? 100 : it.dur) - 20);
          owner.inv.gear.push(it);
          delete th.equip[slot];
        }
      }
    }
    st.thralls = st.thralls.filter(x => x && x.uid !== th.uid);
    if (W && W.log && (th.tier || 1) >= 3) {
      W.log('cult', npcName(owner) + ' สูญเสียบริวาร「' + th.nameTh + '」' + (whyTh ? ' (' + whyTh + ')' : ''), [owner.id]);
    }
    return true;
  };

  NECRO.equipThrall = (W, owner, th) => {
    if (!owner || !th) return false;
    owner.inv = owner.inv || {};
    owner.inv.gear = owner.inv.gear || [];
    th.equip = th.equip || {};
    const slots = th.kind === 'BEAST' ? ['ACCESSORY'] : ['WEAPON', 'ARMOR', 'ACCESSORY'];
    const isArmory = NECRO.role(owner) === 'ARMORY';
    let changed = false;

    for (const slot of slots) {
      const cur = th.equip[slot] || null;
      if (cur && !isArmory) continue;

      let bestIdx = -1;
      let bestTier = cur ? (cur.tier || 1) : 0;
      let bestVal = cur ? (cur.value || 0) : -1;

      for (let i = 0; i < owner.inv.gear.length; i++) {
        const it = owner.inv.gear[i];
        if (!it || it.slot !== slot) continue;
        if (it.dur != null && it.dur <= 0) continue;
        const itTier = it.tier || 1;
        if (itTier > (th.tier || 1) + 1) continue;
        if (cur && itTier <= (cur.tier || 1)) continue;
        const itVal = it.value || 0;
        if (bestIdx === -1 || itTier > bestTier || (itTier === bestTier && itVal > bestVal)) {
          bestIdx = i;
          bestTier = itTier;
          bestVal = itVal;
        }
      }

      if (bestIdx >= 0) {
        const picked = owner.inv.gear.splice(bestIdx, 1)[0];
        if (cur) owner.inv.gear.push(cur);
        th.equip[slot] = picked;
        changed = true;
      }
    }
    return changed;
  };

  NECRO.claimCorpse = (W, owner, snap) => {
    if (!owner || !snap) return null;
    const st = NECRO.ensure(owner);
    const cap = NECRO.capacity(owner);
    if (st.thralls.length >= cap) {
      let minIdx = -1;
      let minTier = Infinity;
      for (let i = 0; i < st.thralls.length; i++) {
        const t = (st.thralls[i] && st.thralls[i].tier) || 1;
        if (t < minTier) { minTier = t; minIdx = i; }
      }
      if (minIdx >= 0 && (snap.tier || 1) > minTier) {
        NECRO.destroyThrall(W, owner, st.thralls[minIdx], 'ถูกแทนที่ด้วยร่างที่แข็งแกร่งกว่า');
      } else {
        return null;
      }
    }
    const r = NECRO.role(owner);
    const moveCount = r === 'SINGLE' ? 3 : 2;
    const th = {
      uid: st.nextUid++,
      kind: snap.kind,
      nameTh: 'ศพของ' + snap.nameTh,
      tier: snap.tier || 1,
      element: snap.element || 'YIN_SHADOW',
      baseStats: Object.assign({}, snap.baseStats || {}),
      moves: Array.isArray(snap.moves) ? snap.moves.slice(0, moveCount).map(m => Object.assign({}, m)) : [],
      techIds: Array.isArray(snap.techIds) ? snap.techIds.slice(0, moveCount) : [],
      equip: {},
      integrity: 100,
      bornDay: (W && W.day) || 0
    };
    st.thralls.push(th);
    NECRO.equipThrall(W, owner, th);
    return th;
  };

  NECRO.thrallStats = (owner, th) => {
    const ST = g.STATS;
    const keys = (ST && ST.KEYS) ? ST.KEYS : ['hp', 'atk', 'matk', 'def', 'mdef', 'crit', 'critDmg', 'pen', 'eva', 'acc', 'cast', 'move'];
    const r = NECRO.role(owner);
    let roleMult = 1.0;
    if (r === 'SINGLE') roleMult = 1.6;
    else if (r === 'HORDE') roleMult = 0.85;
    else if (r === 'BEAST' && th && th.kind === 'BEAST') roleMult = 1.25;

    const integ = (th && Number.isFinite(th.integrity)) ? th.integrity : 100;
    const integMult = 0.6 + 0.4 * (clamp(integ, 0, 100) / 100);
    const syn = NECRO.synergy(owner);
    const totalMult = roleMult * integMult * syn;

    const out = {};
    const base = (th && th.baseStats) || {};
    for (const k of keys) {
      let val = Number.isFinite(base[k]) ? base[k] : (k === 'critDmg' ? 150 : (k === 'cast' || k === 'move') ? 100 : 0);
      out[k] = val * totalMult;
    }

    const equip = (th && th.equip) || {};
    const gearMult = r === 'ARMORY' ? 1.35 : 1.0;
    for (const slot of ['WEAPON', 'ARMOR', 'ACCESSORY']) {
      const it = equip[slot];
      if (!it) continue;
      const dur = it.dur == null ? 100 : it.dur;
      if (dur <= 0) continue;
      const df = clamp(dur / 100, 0, 1);
      const gs = (ST && ST.gearStats) ? ST.gearStats(it) : (it.st || it.stats || {});
      for (const k of keys) {
        if (Number.isFinite(gs[k])) out[k] = (out[k] || 0) + gs[k] * df * gearMult;
      }
    }
    for (const k of keys) {
      if (!Number.isFinite(out[k])) out[k] = (k === 'critDmg' ? 150 : (k === 'cast' || k === 'move') ? 100 : 0);
      else out[k] = Math.round(out[k]);
    }
    out.hp = Math.max(20, out.hp || 20);
    return out;
  };

  NECRO.deployForFight = (W, f) => {
    if (!W || !f || f.over) return;
    const k = String(f.kind || '');
    if (k === 'spar' || k === 'duel' || k === 'leadership' || k === 'challenge' || k.includes('tourn')) return;
    W.foes = W.foes || [];
    W.foeById = W.foeById || {};

    for (const side of ['A', 'B']) {
      const ids = (f[side] || []).slice();
      for (const id of ids) {
        const owner = C.unit(W, id);
        if (!owner || owner.foe || owner.dead || !owner.cult || owner.cult.path !== PATHS.CORPSE) continue;
        const st = NECRO.ensure(owner);
        const cap = NECRO.capacity(owner);
        let deployed = 0;
        for (const th of st.thralls) {
          if (deployed >= cap) break;
          if (!th || (th.integrity || 0) < 25) continue;
          const sId = 'THR_' + owner.id + '_' + th.uid + '_' + (W.t || 0);
          if (W.foeById[sId]) continue;
          const summonStats = NECRO.thrallStats(owner, th);
          const hpMax = Math.max(20, summonStats.hp || 100);
          const hp = Math.max(1, Math.round(hpMax * Math.max(0.2, (th.integrity || 100) / 100)));
          const h = fnvHash(String(W.seed || 's') + ':' + owner.id + ':' + th.uid + ':' + (W.day || 0));
          const ox = ((h % 31) / 30 - 0.5) * 1.6;
          const oy = (((h >>> 5) % 31) / 30 - 0.5) * 1.6;
          const skl = (Array.isArray(th.moves) && th.moves.length ? th.moves : [{ nameTh: 'ฟาดฟัน', tier: 1, element: th.element || 'YIN_SHADOW', arch: 'strike', type: 'p', cd: 9, wind: 3, hits: 1, M: 1.0, costPct: 0, icon: '💀' }])
            .map((m, idx) => Object.assign({}, m, { id: 'S_' + sId + '_' + idx }));
          const unit = {
            id: sId,
            name: th.nameTh,
            nameTh: th.nameTh,
            isSummon: true,
            isNecroThrall: true,
            isConstruct: true,
            summonerId: owner.id,
            ownerId: owner.id,
            necroOwnerId: owner.id,
            thrallUid: th.uid,
            side,
            foe: true,
            element: th.element || 'YIN_SHADOW',
            tier: th.tier || 1,
            power: Math.max(1, Math.round(Math.max(summonStats.atk || 0, summonStats.matk || 0) / 0.55)),
            summonStats,
            hp,
            hpMax,
            speed: 1.0,
            x: (owner.x || 0) + ox,
            y: (owner.y || 0) + oy,
            px: owner.x || 0,
            py: owner.y || 0,
            act: { id: 'fight', ctx: { fid: f.id, target: null, cd: 2 } },
            skl
          };
          W.foeById[sId] = unit;
          W.foes.push(unit);
          if (!f[side].includes(sId)) f[side].push(sId);
          deployed++;
        }
      }
    }
  };

  NECRO.syncAfterFight = (W, f) => {
    if (!W || !f || f._necroSynced) return;
    f._necroSynced = true;
    const allUnits = [].concat(f.A || [], f.B || []).map(id => C.unit(W, id)).filter(Boolean);

    for (const u of allUnits) {
      if (!u.isNecroThrall) continue;
      const owner = C.unit(W, u.necroOwnerId || u.ownerId);
      if (!owner || !owner.necro) continue;
      const th = owner.necro.thralls.find(x => x && x.uid === u.thrallUid);
      if (!th) continue;
      if (u.dead || (u.hp || 0) <= 0) {
        th.integrity = (th.integrity || 100) - 45;
      } else {
        const hpRatio = clamp((u.hp || 0) / Math.max(1, u.hpMax || 1), 0, 1);
        th.integrity = clamp((th.integrity || 100) - 3 - Math.round(30 * (1 - hpRatio)), 0, 100);
      }
      if (th.integrity <= 0) {
        NECRO.destroyThrall(W, owner, th, 'ร่างแหลกสลายในสมรภูมิ');
      }
    }

    const fallen = Array.isArray(f._necroFallen) ? f._necroFallen : [];
    const fvPolicy = (W.sect && W.sect.forbiddenVault && W.sect.forbiddenVault.policy) || '';
    const corpUsers = allUnits.filter(u => !u.foe && !u.dead && u.cult && u.cult.path === PATHS.CORPSE);

    for (const snap of fallen) {
      if (!snap || snap.claimed) continue;
      for (const owner of corpUsers) {
        if (snap.ownSect && fvPolicy === 'STRICT_ORTHODOX_BAN') continue;
        const r = NECRO.role(owner);
        const amb = effStat(owner, 'personality.ambition', 50);
        const emp = effStat(owner, 'personality.empathy', 50);
        const will = 50 + 0.3 * amb - 0.3 * emp - (snap.ownSect ? 60 : 0) + (r === 'HORDE' ? 10 : 0);
        if (will > 30) {
          const th = NECRO.claimCorpse(W, owner, snap);
          if (th) {
            snap.claimed = true;
            if (snap.ownSect && W.log) {
              W.log('cult', '⚠️ เหตุอื้อฉาว: ' + npcName(owner) + ' ปลุกศพศิษย์ร่วมสำนัก「' + snap.nameTh + '」มาเป็นบริวาร!', [owner.id]);
            }
            break;
          }
        }
      }
    }

    for (const u of allUnits) {
      if (u.foe || !u.h) continue;
      if (fallen.length >= 3 && (!u.cult || u.cult.path !== PATHS.CORPSE)) {
        NECRO.ensure(u).witnessUntil = (W.day || 0) + 30;
      }
      if (!u.dead) {
        const curHp = u.hp != null ? u.hp : (u.h.state && u.h.state.hp);
        const maxHp = u.hpMax || (C.hpMax ? C.hpMax(u) : 100);
        if (curHp != null && curHp < maxHp * 0.10) {
          NECRO.ensure(u).nearDeathDay = W.day || 0;
        }
      }
    }
  };

  NECRO.grievanceMult = (soul, target, owner) => {
    if (!soul || !target) return 1.0;
    const isLedger = owner ? NECRO.role(owner) === 'LEDGER' : false;
    const tSect = target.sectId || (target.h && target.h.sectId) || null;
    const tSpec = target.speciesId || target.species || null;
    let m = 1.0;
    if (soul.killerId && target.id === soul.killerId) m = 2.0;
    else if ((soul.killerSectId && tSect === soul.killerSectId) || (soul.killerSpeciesId && tSpec === soul.killerSpeciesId)) m = 1.4;
    if (isLedger && m > 1.0) m += 0.5;
    return m;
  };

  NECRO.onHit = (W, f, a, d, r) => {
    if (!W || !f || !a || !d || !r || !(r.dmg > 0) || a.foe || !a.cult || d.dead) return;
    const p = a.cult.path;
    const ST = g.STATS;
    if (p === PATHS.WRAITH) {
      const st = NECRO.ensure(a);
      if (!st.souls.length) return;
      if (a._necroHauntAt != null && (W.t - a._necroHauntAt) < 6) return;
      a._necroHauntAt = W.t;

      let bestSoul = st.souls[0];
      let bestMult = NECRO.grievanceMult(bestSoul, d, a);
      for (let i = 1; i < st.souls.length; i++) {
        const m = NECRO.grievanceMult(st.souls[i], d, a);
        if (m > bestMult) { bestMult = m; bestSoul = st.souls[i]; }
      }
      const sa = (ST && ST.get) ? ST.get(a) : {};
      const matk = sa.matk || 40;
      const syn = NECRO.synergy(a);
      const refHp = C.stageRefHp ? C.stageRefHp(d) : (C.hpMax ? C.hpMax(d) : 200);
      const dmg = Math.max(1, Math.min(Math.round(matk * 0.28 * bestMult * syn), Math.round(refHp * 0.12 * bestMult)));

      const applySoulHaunt = (tgt, amount) => {
        if (!tgt || tgt.dead || amount <= 0) return;
        if (C.applyProcDamage) C.applyProcDamage(W, f, a, tgt, amount, 'วิญญาณแค้นตามหลอน');
        else C.applyDamage(W, f, a, tgt, amount, 'วิญญาณแค้นตามหลอน');
        if (ST && ST.addStatus) ST.addStatus(tgt, 'soulHaunt', 8, { src: a.id }, W.t);
        if (!tgt.foe && tgt.h && tgt.h.state && g.CULT && g.CULT.qiMax) {
          const qm = g.CULT.qiMax(tgt);
          tgt.h.state.qi = Math.max(0, (tgt.h.state.qi || 0) - qm * 0.04);
        }
      };

      applySoulHaunt(d, dmg);
      bestSoul.resolve = Math.max(0, (bestSoul.resolve || 100) - 12);

      if (NECRO.role(a) === 'CHORUS') {
        const oppSide = (f.A && f.A.includes(a.id)) ? f.B : f.A;
        let extra = 0;
        for (const eid of (oppSide || [])) {
          if (eid === d.id) continue;
          const eu = C.unit(W, eid);
          if (!eu || eu.dead) continue;
          applySoulHaunt(eu, Math.max(1, Math.round(dmg * 0.5)));
          if (++extra >= 2) break;
        }
      }
    } else if (p === PATHS.CADAVER && NECRO.role(a) === 'ROT') {
      if (ST && ST.addStatus) ST.addStatus(d, 'necroRot', 8, { per: 0.012, src: a.id }, W.t);
    }
  };

  NECRO.tryDeathlessFrame = (W, f, d) => {
    if (!W || !f || !d || d.foe || !d.cult || d.cult.path !== PATHS.CADAVER || (d.cult.stage || 1) < 2) return false;
    const ST = g.STATS;
    if (ST && ST.has && ST.has(d, 'deathlessFrame', W.t)) return true;
    const st = NECRO.ensure(d);
    if (st.frameUsedFight === f.id) return false;
    st.frameUsedFight = f.id;
    const dur = Math.round((NECRO.role(d) === 'FRAME' ? 15 : 10) * NECRO.synergy(d));
    if (ST && ST.applyNamedBuff) ST.applyNamedBuff(d, 'deathlessFrame', dur, W.t, { casterId: d.id });
    d.ext = d.ext || {};
    d.ext.burnedLifespanYears = (d.ext.burnedLifespanYears || 0) + 1;
    if (d.h && d.h.state) d.h.state.heartDemon = clamp((d.h.state.heartDemon || 0) + 4, 0, 100);
    d.fx = { t: W.t, text: '💀 กายไร้ชีพลุกขึ้นอีกครั้ง' };
    return true;
  };

  NECRO.recordDiscovery = (W, n, pid, sourceKind, evidenceTh) => {
    if (!n || !PATH_SET.has(pid)) return false;
    n.daoDiscoveries = n.daoDiscoveries || {};
    if (n.daoDiscoveries[pid]) return false;
    n.daoDiscoveries[pid] = {
      pathId: pid,
      grade: 'ORDINARY',
      discoveredDay: (W && W.day) || 0,
      sourceKind: sourceKind || 'EVENT',
      evidenceTh: evidenceTh || '',
      decision: 'PENDING'
    };
    if (g.HC && g.HC.bump) g.HC.bump(n);
    if (W && W.log) {
      const pName = (g.CULT && g.CULT.PATHS && g.CULT.PATHS[pid] && g.CULT.PATHS[pid].nameTh) || pid;
      W.log('cult', npcName(n) + ' ค้นพบร่องรอยแห่ง「' + pName + '」(' + (evidenceTh || sourceKind) + ')', [n.id]);
    }
    return true;
  };

  NECRO.evaluateAdoption = (W, n, pid) => {
    if (!W || !n || !n.daoDiscoveries || !n.daoDiscoveries[pid]) return null;
    const disc = n.daoDiscoveries[pid];
    if (disc.decision !== 'PENDING') return disc.decision;
    if (n.cult && n.cult.path === pid) { disc.decision = 'ADOPT'; return 'ADOPT'; }
    const CULT = g.CULT;
    if (!n.cult) {
      if (n.mortalCult && (n.mortalCult.qiFoundation || 0) >= 60 && CULT && CULT.MORTAL_INITIATION && CULT.MORTAL_INITIATION.triggerMeridianBreakthrough) {
        CULT.MORTAL_INITIATION.triggerMeridianBreakthrough(W, n, { path: pid, force: true, ignoreLibraryLock: true });
        disc.decision = 'ADOPT';
        return 'ADOPT';
      }
      return 'PENDING';
    }

    const eq = CULT && CULT.equivalentStage ? CULT.equivalentStage(n.cult) : (n.cult.stage || 1);
    const cur = effStat(n, 'personality.curiosity', 50);
    const amb = effStat(n, 'personality.ambition', 50);
    const disp = effStat(n, 'personality.discipline', 50);
    const comp = effStat(n, 'intellect.comprehension', 50);
    const caut = effStat(n, 'personality.caution', 50);
    const integ = effStat(n, 'personality.integrity', 50);
    const emp = effStat(n, 'personality.empathy', 50);

    let drive = 0.35 * cur + 0.30 * amb + 0.25 * disp + 0.30 * comp + 6;
    if (pid === PATHS.CORPSE || pid === PATHS.CADAVER) drive += (55 - integ) * 0.2;
    else if (pid === PATHS.WRAITH) drive += (emp - 50) * 0.15;

    const curDef = CULT && CULT.PATHS && CULT.PATHS[n.cult.path];
    const curGrade = curDef && curDef.grade ? curDef.grade : 'ORDINARY';
    const switchCost = Math.max(0, eq - 3) * 4 + caut * 0.25 + ((curGrade === 'LEGENDARY' || curGrade === 'TRANSCENDENT') ? 22 : 0);

    if (drive >= switchCost + 18) {
      const nextStage = clamp(Math.round(eq * 0.8), 1, 8);
      const scores = CULT && CULT.pathScores ? CULT.pathScores(n) : [];
      const subRows = scores.filter(r => r && r.path === pid).sort((a, b) => (b.score || 0) - (a.score || 0));
      const subList = (CULT && CULT.PATHS && CULT.PATHS[pid] && CULT.PATHS[pid].subPaths) || [];
      const pickSub = (subRows[0] && subRows[0].sub) || (subList[0] && subList[0].id) || 'NONE';

      n.cult.prevPath = n.cult.path;
      n.cult.path = pid;
      n.cult.sub = pickSub;
      n.cult.stage = nextStage;
      n.cult.prog = 0;
      delete n.cult.track;
      delete n.cult.mantra;

      delete n.mechState;
      delete n.karmaState;
      delete n.pathGauge;
      delete n.demonicRealmsGauge;
      delete n.grandDaoState;

      if (CULT && CULT.bestMantra) {
        const bm = CULT.bestMantra(pid, nextStage, n);
        if (bm) n.cult.mantra = bm.id || bm;
      }
      if (CULT && CULT.ensurePathGauge) CULT.ensurePathGauge(n);
      const M = g.MARTIAL;
      if (M) {
        if (n.equip && M.gearUsable) {
          n.inv = n.inv || {}; n.inv.gear = n.inv.gear || [];
          for (const sl of Object.keys(n.equip)) {
            if (n.equip[sl] && !M.gearUsable(n, n.equip[sl])) {
              n.inv.gear.push(n.equip[sl]);
              n.equip[sl] = null;
            }
          }
        }
        if (M.reconcileInnate) M.reconcileInnate(n, W);
        if (M.reconcilePassives) M.reconcilePassives(n);
      }
      if (CULT && CULT.refreshLifespan) CULT.refreshLifespan(n);
      if (g.HC && g.HC.bump) g.HC.bump(n);
      if (g.STATS && g.STATS.dirty) g.STATS.dirty(n);
      disc.decision = 'ADOPT';
      if (W.log) {
        const pName = (CULT && CULT.PATHS && CULT.PATHS[pid] && CULT.PATHS[pid].nameTh) || pid;
        W.log('cult', npcName(n) + ' ตัดสินใจเปลี่ยนวิถีเข้าสู่「' + pName + '」ด้วยตนเอง', [n.id]);
      }
      return 'ADOPT';
    }
    disc.decision = 'DECLINE';
    return 'DECLINE';
  };

  NECRO.daily = W => {
    if (!W || !Array.isArray(W.npcs)) return;
    const CULT = g.CULT, SECT = g.SECT, HC = g.HC;
    const day = W.day || 0;

    for (const n of W.npcs) {
      if (!n) continue;
      if (n.dead) {
        if (n.necro) {
          for (const th of (n.necro.thralls || []).slice()) NECRO.destroyThrall(W, n, th, 'ผู้คุมสิ้นชีพ');
          n.necro.souls = [];
        }
        continue;
      }

      const p = n.cult && n.cult.path;
      if (n.necro) {
        if (p !== PATHS.CORPSE && n.necro.thralls && n.necro.thralls.length) {
          for (const th of n.necro.thralls.slice()) NECRO.destroyThrall(W, n, th, 'ละทิ้งวิถีจอมคุมศพ');
        }
        if (p !== PATHS.WRAITH && n.necro.souls && n.necro.souls.length) {
          n.necro.released = (n.necro.released || 0) + n.necro.souls.length;
          n.necro.souls = [];
        }
        if (p !== PATHS.CADAVER && n.necro.stillLifeGranted) {
          if (n.cult) n.cult.lifeBonus = Math.max(0, (n.cult.lifeBonus || 0) - n.necro.stillLifeGranted);
          n.necro.stillLifeGranted = 0;
          if (CULT && CULT.refreshLifespan) CULT.refreshLifespan(n);
        }
      }

      if (p === PATHS.CORPSE) {
        const st = NECRO.ensure(n);
        const isJade = NECRO.role(n) === 'SINGLE';
        for (const th of st.thralls.slice()) {
          th.integrity = (th.integrity || 100) - (isJade ? 1 : 2);
          if (th.integrity < 60 && n.inv && (n.inv.stones || 0) >= 6) {
            n.inv.stones -= 6;
            th.integrity += 10;
          }
          if (th.integrity <= 0) NECRO.destroyThrall(W, n, th, 'ร่างผุพังตามกาล');
          else NECRO.equipThrall(W, n, th);
        }
      } else if (p === PATHS.WRAITH) {
        const st = NECRO.ensure(n);
        const cap = NECRO.soulCap(n);
        const r = NECRO.role(n);
        const emp = effStat(n, 'personality.empathy', 50);
        const integ = effStat(n, 'personality.integrity', 50);
        const amb = effStat(n, 'personality.ambition', 50);
        const agg = effStat(n, 'personality.aggression', 50);

        for (let i = 0; i < st.souls.length; i++) {
          st.souls[i].resolve = (st.souls[i].resolve || 100) - 3;
        }
        const keep = [];
        for (let i = 0; i < st.souls.length; i++) {
          const soul = st.souls[i];
          const overCap = (st.souls.length - i + keep.length) > cap;
          if ((soul.resolve || 0) <= 30 || overCap) {
            const relScore = emp * 0.5 + integ * 0.4 + (r === 'RELEASE' ? 25 : 0);
            const devScore = amb * 0.5 + agg * 0.3 + (100 - integ) * 0.3 + (r === 'DEVOUR' ? 25 : 0);
            const sTier = soul.tier || 1;
            if (relScore >= devScore) {
              if (CULT && CULT.gain) CULT.gain(n, 6 * sTier, W, 'necro_release');
              if (n.h && n.h.state) {
                n.h.state.heartDemon = clamp((n.h.state.heartDemon || 0) - 4, 0, 100);
                n.h.state.stress = clamp((n.h.state.stress || 0) - 3, 0, 100);
              }
              if (r === 'RELEASE' && W.sect && typeof W.sect.morale === 'number') {
                W.sect.morale = clamp(W.sect.morale + 0.2, 0, 100);
              }
              st.released++;
              if (sTier >= 3 && W.log) W.log('cult', npcName(n) + ' ส่ง「' + soul.nameTh + '」สู่สุคติ', [n.id]);
            } else {
              if (CULT && CULT.gain) CULT.gain(n, Math.round(10 * sTier * (r === 'DEVOUR' ? 1.2 : 1)), W, 'necro_devour');
              if (n.h && n.h.state) n.h.state.heartDemon = clamp((n.h.state.heartDemon || 0) + 5, 0, 100);
              if (r === 'DEVOUR' && CULT && CULT.gainPathGauge) CULT.gainPathGauge(n, 25);
              st.devoured++;
              if (sTier >= 3 && W.log) W.log('cult', npcName(n) + ' กลืนกิน「' + soul.nameTh + '」เพิ่มตบะและจิตมาร', [n.id]);
            }
          } else {
            keep.push(soul);
          }
        }
        st.souls = keep;
      } else if (p === PATHS.CADAVER) {
        const st = NECRO.ensure(n);
        const stage = (n.cult && n.cult.stage) || 1;
        const target = (NECRO.role(n) === 'STILL' ? 20 : 8) * stage;
        const delta = target - (st.stillLifeGranted || 0);
        if (delta !== 0) {
          n.cult.lifeBonus = (n.cult.lifeBonus || 0) + delta;
          st.stillLifeGranted = target;
          if (CULT && CULT.refreshLifespan) CULT.refreshLifespan(n);
        }
      }

      if (PATH_SET.has(p) && n.cult && CULT && CULT.equivalentStage) {
        const eq = CULT.equivalentStage(n.cult);
        const comp = effStat(n, 'intellect.comprehension', 50);
        const uniId = UNI[p];
        if (eq >= 3 && comp >= 55 && uniId && W.sect) {
          W.sect.library = W.sect.library || [];
          if (!W.sect.library.includes(uniId)) {
            W.sect.library.push(uniId);
            const tDef = CULT.tech ? CULT.tech(uniId) : null;
            if (W.log) W.log('cult', npcName(n) + ' จารึกวิชา「' + ((tDef && tDef.nameTh) || uniId) + '」ลงหอคัมภีร์สำนัก', [n.id]);
          }
        }
      }

      // Autonomous discovery & adoption
      const st = n.necro || {};
      const libUnlocked = (pid) => !!(SECT && SECT.PATH_LIBRARY && SECT.PATH_LIBRARY.isPathUnlocked && SECT.PATH_LIBRARY.isPathUnlocked(W, pid));
      const pers = (n.h && n.h.personality) || {};
      const affs = (n.h && n.h.affinities) || {};
      const cur = Number.isFinite(pers.curiosity) ? pers.curiosity : 50;
      const yinAff = Number.isFinite(affs.YIN_SHADOW) ? affs.YIN_SHADOW : 40;
      const soulAff = Number.isFinite(affs.SOUL_DIVINE) ? affs.SOUL_DIVINE : 40;
      const emp = Number.isFinite(pers.empathy) ? pers.empathy : 50;
      const amb = Number.isFinite(pers.ambition) ? pers.ambition : 50;
      const age = (HC && HC.ageYears) ? HC.ageYears(n) : 20;
      const lifeMax = n.lifespanMax || 80;

      for (const pid of [PATHS.CORPSE, PATHS.WRAITH, PATHS.CADAVER]) {
        if (p === pid) continue;
        const hasDisc = !!(n.daoDiscoveries && n.daoDiscoveries[pid]);
        if (!hasDisc) {
          const roll = fnvHash(String(W.seed || 's') + ':' + n.id + ':' + pid + ':' + day) % 1000;
          let hit = false, src = 'EVENT', ev = '';
          if (pid === PATHS.CORPSE && (st.witnessUntil || 0) >= day && (yinAff >= 55 || soulAff >= 55) && roll < 50) {
            hit = true; src = 'BATTLE_WITNESS'; ev = 'เห็นสมรภูมิเต็มไปด้วยศพ';
          } else if (pid === PATHS.WRAITH && (n.grief || 0) > 0 && Array.isArray(n.grudges) && n.grudges.length > 0 && emp >= 45 && roll < 20) {
            hit = true; src = 'GRIEF_GRUDGE'; ev = 'ความโศกเศร้าและหนี้แค้นปลุกเสียงวิญญาณ';
          } else if (pid === PATHS.CADAVER && ((age / Math.max(1, lifeMax)) >= 0.8 || (day - (st.nearDeathDay || -999)) <= 30) && amb >= 60 && roll < 30) {
            hit = true; src = 'NEAR_DEATH'; ev = 'เฉียดความตายและปรารถนาฝืนสังขาร';
          } else if (libUnlocked(pid) && cur >= 55 && roll < 10) {
            hit = true; src = 'SECT_LIBRARY'; ev = 'ศึกษาบันทึกในหอคัมภีร์สำนัก';
          }
          if (hit) {
            NECRO.recordDiscovery(W, n, pid, src, ev);
            NECRO.evaluateAdoption(W, n, pid);
          }
        } else if (n.daoDiscoveries[pid].decision === 'PENDING' && (day - (n.daoDiscoveries[pid].discoveredDay || 0)) % 10 === 0) {
          NECRO.evaluateAdoption(W, n, pid);
        }
      }
    }
  };

  NECRO.summary = n => {
    if (!n) return null;
    const st = n.necro || {};
    const thralls = Array.isArray(st.thralls) ? st.thralls : [];
    const souls = Array.isArray(st.souls) ? st.souls : [];
    return {
      path: (n.cult && n.cult.path) || null,
      sub: (n.cult && n.cult.sub) || null,
      thralls: thralls.map(th => ({
        uid: th.uid,
        kind: th.kind,
        nameTh: th.nameTh,
        tier: th.tier,
        integrity: th.integrity,
        moves: (th.moves || []).map(m => m.nameTh),
        equip: {
          WEAPON: th.equip && th.equip.WEAPON ? (th.equip.WEAPON.nameTh || th.equip.WEAPON.id) : null,
          ARMOR: th.equip && th.equip.ARMOR ? (th.equip.ARMOR.nameTh || th.equip.ARMOR.id) : null,
          ACCESSORY: th.equip && th.equip.ACCESSORY ? (th.equip.ACCESSORY.nameTh || th.equip.ACCESSORY.id) : null
        }
      })),
      souls: souls.map(s => ({
        uid: s.uid,
        nameTh: s.nameTh,
        tier: s.tier,
        resolve: s.resolve,
        killerId: s.killerId
      })),
      released: st.released || 0,
      devoured: st.devoured || 0,
      burnedLifespanYears: (n.ext && n.ext.burnedLifespanYears) || 0,
      stillLifeGranted: st.stillLifeGranted || 0
    };
  };

  // Wrap C.slay, C.startFight, C.strike, C.statusTick
  const _origSlay = C.slay;
  C.slay = function (W, f, killer, victim) {
    const res = _origSlay.apply(this, arguments);
    if (victim && victim.dead && !victim.isSummon && !victim._necroSnap && f) {
      const units = [].concat(f.A || [], f.B || []).map(id => C.unit(W, id)).filter(Boolean);
      const hasCorpse = units.some(u => !u.foe && !u.dead && u.cult && u.cult.path === PATHS.CORPSE);
      const wraiths = units.filter(u => !u.foe && !u.dead && u.cult && u.cult.path === PATHS.WRAITH);
      if (!hasCorpse && !wraiths.length) return res;
      const snap = buildFallenSnapshot(W, f, killer, victim);
      if (hasCorpse) {
        f._necroFallen = f._necroFallen || [];
        f._necroFallen.push(snap);
      }
      if (wraiths.length) {
        const sameSide = wraiths.filter(u => ((f.A && f.A.includes(u.id)) ? 'A' : 'B') === snap.side);
        const oppSide = wraiths.filter(u => ((f.A && f.A.includes(u.id)) ? 'A' : 'B') !== snap.side);
        const ordered = sameSide.concat(oppSide);
        for (const wOwner of ordered) {
          const st = NECRO.ensure(wOwner);
          if (st.souls.length < NECRO.soulCap(wOwner)) {
            st.souls.push({
              uid: st.nextUid++,
              nameTh: 'วิญญาณของ' + snap.nameTh,
              tier: snap.tier,
              element: snap.element,
              kind: snap.kind,
              killerId: snap.killerId,
              killerSectId: snap.killerSectId,
              killerSpeciesId: snap.killerSpeciesId,
              resolve: 100,
              bornDay: (W && W.day) || 0
            });
            break;
          }
        }
      }
      victim._necroSnap = true;
    }
    return res;
  };

  const _origStartFight = C.startFight;
  C.startFight = function (W, A, B, kind, opts) {
    const f = _origStartFight.apply(this, arguments);
    if (f) NECRO.deployForFight(W, f);
    return f;
  };

  const _origStrike = C.strike;
  C.hit = C.strike = function (W, f, a, d, o) {
    const r = _origStrike.apply(this, arguments);
    if (r && r.dmg > 0 && a && !a.foe && a.cult) {
      NECRO.onHit(W, f, a, d, r);
    }
    return r;
  };

  const _origStatusTick = C.statusTick;
  C.statusTick = function (W, f, u) {
    if (!u || u.foe || !u.cult || u.cult.path !== PATHS.CADAVER || NECRO.role(u) !== 'INVERT') {
      return _origStatusTick.apply(this, arguments);
    }
    const before = C.hp(u);
    const hasDot = Array.isArray(u.sx) && u.sx.some(x => x && INVERT_DOTS.has(x.k) && x.until > W.t);
    const res = _origStatusTick.apply(this, arguments);
    if (hasDot && !u.dead) {
      const after = C.hp(u);
      if (after < before) {
        C.setHp(u, Math.min(C.hpMax(u), after + Math.round((before - after) * 1.2)));
      }
    }
    return res;
  };

  g.NECRO = C.NECRO = NECRO;
})(typeof globalThis !== 'undefined' ? globalThis : this);