// =====================================================================
//  모여봐요 과학의숲 2 — 게임 엔진
// =====================================================================
// 주소 끝에 #all 을 붙이면 모든 단계를 끝낸 체험용 숲이 열려요 (학생 저장과 따로 저장)
const DEMO = location.hash === '#all' || !!window.SF_DEMO;
const SAVE_KEY = DEMO ? 'sciforest2_demo' : 'sciforest2_v1';
const N = 30, TW = 64, TH = 32, OX = N*TW/2, OY = 230;
const VIEW_MAX_W = 22*TW + 48; // 이보다 넓은 섬은 양옆이 잘리고 끌어서 둘러봐요
const landSize = () => LAND[S.land||0], landOff = () => (N - landSize())/2;
const inLand = (i,j) => { const o = landOff(), s = landSize(); return i >= o && j >= o && i < o+s && j < o+s; };
const IT = {}; ITEMS.forEach(i => IT[i.id] = i);
const $ = s => document.querySelector(s);
const now = () => Date.now();
const rnd = (a,b) => a + Math.random()*(b-a);
const pick = arr => arr[Math.floor(Math.random()*arr.length)];
const fmt = n => Math.floor(n).toLocaleString('ko-KR');

// ---------- 상태 ----------
function defState(){
  const res = {}; Object.keys(RES).forEach(k => res[k] = 0);
  return {
    name:'', gold:0, light:0, res, buildings:[], stored:{}, paths:{},
    questStep:1, qVer:3, qReady:false, qbase:{}, land:0, landVer:3, sizeVer:6, quiz:{1:0,2:0,3:0,4:0}, z4combo:false,
    night:true, weather:'calm', weatherAt:0,
    stats:{sells:0, crafts:{constel:0,compost:0,oxygen:0,cloud:0}, gen:{lantern:0,windmill:0}, harvest:0, bulk:0, fert:0,
      stars:0, starStreak:0, starBest:0, nightStar:0, balloons:0, lanternStreak:0, cones:0, chal:0, chalBest:0, chalFirstFail:0,
      arcade:0, arcBest:0, spins:0, jackpots:0, birdVisits:0, bearTaps:0, weatherSeen:{}, painted:0, correct:0, zoneBest:0, cropKinds:{}},
    treeLit:false, ending:0, treeDeco:{orn:[], lights:null}, achs:{}, achSeen:{},
    eco:{slots:Array(12).fill(null), p:0, h:0, c:0, gifts:0, good:false, everGood:false, everBad:false, giftTick:0, storm:0, status:'none'},
    introSeen:false, uid:1, zoom:1, panX:0, panY:0
  };
}
let S = load();
function load(){
  try{
    const raw = localStorage.getItem(SAVE_KEY);
    if(raw){
      const d = JSON.parse(raw), base = defState();
      const s = Object.assign(base, d);
      s.res = Object.assign(defState().res, d.res||{});
      if(s.res.veg > 0){ s.res.v_cabbage += s.res.veg; s.res.veg = 0; }
      s.stats = Object.assign(defState().stats, d.stats||{});
      s.stats.crafts = Object.assign(defState().stats.crafts, (d.stats||{}).crafts||{});
      s.stats.gen = Object.assign(defState().stats.gen, (d.stats||{}).gen||{});
      s.eco = Object.assign(defState().eco, d.eco||{});
      s.sizeVer = d.sizeVer || 1;
      if(!d.qVer && d.questStep >= 17) s.questStep = d.questStep + 1; if((d.qVer||1) < 3 && s.questStep >= 29) s.questStep++; s.qVer = 3; // 17번(첫 수확)·29번(생태 관찰소) 퀘스트가 새로 들어가서 그 뒤 번호를 밀기 (QUESTS는 아직 안 만들어진 때라 숫자로) // 17번(첫 수확) 퀘스트가 새로 들어가서 그 뒤 번호를 한 칸씩 밀기 (QUESTS는 아직 안 만들어진 때라 숫자로)
      if(d.landVer !== 3){ // 예전 저장(16칸·20칸 지도)을 30칸 지도 가운데로 옮기기
        const shift = d.landVer === 2 ? 5 : 7, oldSize = d.landVer === 2 ? [12,14,16,18,20][d.land||0] : 16;
        s.buildings.forEach(b => { b.x += shift; b.y += shift; });
        const np = {}; Object.entries(s.paths||{}).forEach(([k,v]) => { const [i,j] = k.split(',').map(Number); np[(i+shift)+','+(j+shift)] = v; }); s.paths = np;
        s.land = LAND.findIndex(x => x >= oldSize); s.landVer = 3;
      }
      return s;
    }
  }catch(e){ console.warn('save load fail', e); }
  return defState();
}
function save(){ try{ localStorage.setItem(SAVE_KEY, JSON.stringify(S)); }catch(e){} }

// ---------- 소리 ----------
let AC = null;
function beep(f=660, d=.08, type='sine', v=.06, delay=0){
  try{
    AC = AC || new (window.AudioContext||window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + delay;
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d + .02);
  }catch(e){}
}
const sndOK = () => { beep(784,.09); beep(1046,.12,'sine',.06,.08); };
const sndNo = () => { beep(220,.18,'triangle',.07); };
const sndCoin = () => { beep(1318,.06,'square',.03); beep(1760,.08,'square',.03,.05); };
const sndFan = () => { [523,659,784,1046].forEach((f,i)=>beep(f,.14,'triangle',.06,i*.1)); };

// ---------- 공통 UI ----------
function toast(msg, cls='', ms=2600){
  const t = document.createElement('div'); t.className = 'toast ' + cls; t.innerHTML = msg;
  $('#toasts').appendChild(t); setTimeout(() => t.remove(), ms);
  while($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
}
function banner(msg){ const b = $('#banner'); b.textContent = msg; b.style.opacity = 1; clearTimeout(banner._t); banner._t = setTimeout(()=>b.style.opacity=0, 6000); }
function modal(html, cls='', onClose){
  const bg = document.createElement('div'); bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal ${cls}"><button class="x">✕</button>${html}</div>`;
  const close = () => { bg.remove(); if(onClose) onClose(); };
  bg.querySelector('.x').onclick = close;
  bg.addEventListener('pointerdown', e => { if(e.target === bg) close(); });
  $('#modals').appendChild(bg); bg.close = close; return bg;
}
function closeModals(){ $('#modals').innerHTML = ''; }
const anyModal = () => $('#modals').children.length > 0;
const resLabel = (k, n) => `${RES[k].e} ${RES[k].n}${n!==undefined?' '+n:''}`;
const VEGS = () => CROPS.map(c => c.out);
const vegTotal = () => VEGS().reduce((a,k) => a + (S.res[k]||0), 0);
function payVeg(n){ VEGS().slice().sort((a,b) => S.res[b]-S.res[a]).forEach(k => { const t = Math.min(S.res[k], n); S.res[k] -= t; n -= t; }); return n; }
const amt = k => k === 'gold' ? S.gold : k === 'veg' ? vegTotal() : S.res[k];
function costText(cost){ return Object.entries(cost).map(([k,v]) => k==='gold' ? `🪙${fmt(v)}` : `${RES[k].e}${v}`).join(' + '); }
function canPay(cost){ return Object.entries(cost).every(([k,v]) => amt(k) >= v); }
function pay(cost){ Object.entries(cost).forEach(([k,v]) => { if(k==='gold') S.gold -= v; else if(k==='veg') payVeg(v); else S.res[k] -= v; }); }
function give(rw){ if(!rw) return; Object.entries(rw).forEach(([k,v]) => { if(k==='gold') S.gold += v; else S.res[k] = (S.res[k]||0) + v; }); }
function rewardText(rw){ return rw ? Object.entries(rw).map(([k,v]) => k==='gold' ? `🪙${v}G` : `${RES[k].e}${v}`).join(' ') : ''; }

// ---------- 계산 ----------
const count = id => S.buildings.filter(b => b.id === id).length;
const has = id => count(id) > 0;
const rawTotal = () => RAW.reduce((a,k) => a + S.res[k], 0);
const food = () => vegTotal() + S.res.pinecone;
function envScore(){
  let e = 0; S.buildings.forEach(b => { const it = itemOf(b.id); if(it) e += it.env||0; });
  if(S.eco.good) e += 100;
  return e;
}
function skyStage(){ if(S.ending >= 3) return 3; if(reached('q_deliver1')) return 2; if(reached('q_green')) return 1; return 0; }
function itemOf(id){
  if(IT[id]) return IT[id];
  if(id.startsWith('t_')){ const a = ACHS.find(x => 't_'+x.id === id); if(a) return {id, cat:'trophy', name:a.trophy+' 트로피', e:a.e, w:2, d:2, h:0, env:50, desc:a.title+' 업적 기념 트로피'}; }
  return null;
}
function fp(b){ const it = itemOf(b.id); return b.rot ? [it.d, it.w] : [it.w, it.d]; }
function qd(key){ // 퀘스트 시작 후 늘어난 값
  const cur = key.split('.').reduce((o,k) => o && o[k], S.stats) || 0;
  return cur - (S.qbase[key] || 0);
}

// ---------- 퀘스트 ----------
const st = (cur, max) => [Math.min(cur, max), max];
const QUESTS = [null,
 {id:'q_z1', t:'별빛 언덕 탐사', d:'🗺️ 탐험 → 🌌 별빛 언덕에서 밤하늘 퀴즈를 풀어 별빛을 모아요.', p:()=>st(S.quiz[1],3), rw:{starlight:5,gold:30}},
 {id:'q_z23', t:'겨울잠 숲·거품 온천 탐사', d:'🦔 겨울잠 숲과 🫧 거품 온천에서 퀴즈를 각각 10문제씩 맞혀요.', p:()=>st(Math.min(S.quiz[2],10)+Math.min(S.quiz[3],10),20), rw:{leaf:3,air:3}},
 {id:'q_z4', t:'눈구름 봉우리 5연속 도전', d:'🌨️ 눈구름 봉우리에서 5문제를 연속으로 맞혀요.', p:()=>st(S.z4combo?1:0,1), rw:{gold:50}},
 {id:'q_raw', t:'부지런한 채집가', d:'✨🍂🫧🌫️ 1차 자원을 합쳐 100개 모아요.', p:()=>st(rawTotal(),100), rw:{gold:100}},
 {id:'q_sell', t:'남는 자원 팔아 보기', d:'🪙 상점에서 자원을 5번 팔아 골드를 벌어요.', p:()=>st(qd('sells'),5), base:['sells'], rw:{gold:50}},
 {id:'q_tel', t:'제작소 첫걸음', d:'🛠️ 제작소에서 🔭 망원경탑을 사서 숲에 놓아요.', p:()=>st(count('telescope'),1), need:()=>[['air',30],['gold',100]], rw:{gold:50}},
 {id:'q_constel', t:'첫 별자리 조각', d:'🌙 밤에 망원경탑을 눌러 별자리 조각을 3개 만들어요. 낮에는 별이 안 보여서 쉬어요!', p:()=>st(qd('crafts.constel'),3), base:['crafts.constel'], rw:{gold:50}},
 {id:'q_compost', t:'분해자 퇴비함 짓기', d:'🛠️ 제작소에서 🪱 분해자 퇴비함을 놓아요.', p:()=>st(count('compost'),1), need:()=>[['starlight',30],['gold',200]], rw:{gold:50}},
 {id:'q_compostmake', t:'거름 만들기', d:'퇴비함을 눌러 낙엽으로 🟤 거름을 3개 만들어요.', p:()=>st(qd('crafts.compost'),3), base:['crafts.compost'], rw:{gold:50}},
 {id:'q_star', t:'별똥별을 잡아라', d:'🌠 밤하늘을 가로지르는 별똥별을 눌러 퀴즈를 맞혀요. (밤에만 떨어져요)', p:()=>st(qd('stars'),1), base:['stars'], rw:{gold:80}},
 {id:'q_collector', t:'기체 포집기 짓기', d:'🛠️ 제작소에서 🫙 기체 포집기를 놓아요.', p:()=>st(count('collector'),1), need:()=>[['leaf',30],['gold',300]], rw:{gold:50}},
 {id:'q_oxygen', t:'산소 모으기', d:'기체 포집기를 눌러 💨 산소를 3개 모아요.', p:()=>st(qd('crafts.oxygen'),3), base:['crafts.oxygen'], rw:{gold:50}},
 {id:'q_cloudlab', t:'구름 공방 짓기', d:'🛠️ 제작소에서 ☁️ 구름 공방을 놓아요. 앞에서 만든 가공품이 모두 필요해요!', p:()=>st(count('cloudlab'),1), need:()=>[['vapor',20],['constel',3],['compost',3],['oxygen',3],['gold',400]], rw:{gold:80}},
 {id:'q_gate', t:'1단계 최종 관문', d:'구름 공방에서 ☁️ 구름을 3개 만들어요.', p:()=>st(qd('crafts.cloud'),3), base:['crafts.cloud'], rw:{gold:150,seed:5}},
 {id:'q_land1', t:'땅 넓히기', d:'숲을 꾸밀 공간이 더 필요해요! 🛠️ 제작소 [🏝️ 땅] 탭에서 섬을 한 번 넓혀요.', p:()=>st(S.land,1), need:()=>[['gold',LAND_COST[1]]], rw:{seed:5,gold:50}},
 {id:'q_green', t:'온실 짓기', d:'이제 숲을 꾸밀 차례! 🛠️ 제작소 [농사] 탭에서 🏡 온실을 1개 놓아요. 크리스마스 장식도 열렸어요.', p:()=>st(count('greenhouse'),1), rw:{gold:50}},
 {id:'q_harvest', t:'첫 수확', d:'🏡 온실을 눌러 씨앗을 심고, 다 자라면 다시 눌러 채소를 2번 거둬요. 낮에는 2배 빨리 자라요!', p:()=>st(qd('harvest'),2), base:['harvest'], rw:{gold:60,seed:3}},
 {id:'q_path', t:'눈길 내기', d:'🛠️ 제작소 [길] 탭에서 길을 골라 숲에 10칸 칠해요.', p:()=>st(qd('painted'),10), base:['painted'], rw:{gold:50}},
 {id:'q_chal', t:'혹한 챌린지 입장', d:'🗺️ 탐험 지도에 ❄️ 혹한 챌린지가 열렸어요. 한 번 도전해요!', p:()=>st(qd('chal'),1), base:['chal'], rw:{gold:50}},
 {id:'q_flower', t:'겨울꽃 화단', d:'🌺 겨울꽃 화단을 3개 놓아요. 화단끼리 붙여 놓으면 하나로 이어져요.', p:()=>st(count('flowerbed'),3), rw:{gold:80}},
 {id:'q_ever', t:'숲의 허파', d:'🌲 상록수를 3그루 심어요.', p:()=>st(count('evergreen'),3), rw:{gold:80}},
 {id:'q_green6', t:'온실 넓히기', d:'🏡 온실 타일을 6개까지 늘려요.', p:()=>st(count('greenhouse'),6), rw:{gold:100}},
 {id:'q_cabin', t:'통나무 오두막', d:'🛖 통나무 오두막을 지어요. (채소 아무거나 20개 필요)', p:()=>st(count('cabin'),1), need:()=>[['veg',20],['gold',400]], rw:{gold:100}},
 {id:'q_bulk', t:'한 번에 수확', d:'🛖 오두막을 눌러 한 번에 수확하기를 3번 해요.', p:()=>st(qd('bulk'),3), base:['bulk'], rw:{gold:80}},
 {id:'q_cone', t:'솔방울 줍기', d:'🌲 상록수에 열린 🌰 솔방울을 5개 주워요.', p:()=>st(qd('cones'),5), base:['cones'], rw:{gold:80}},
 {id:'q_fert', t:'거름의 힘', d:'자라는 채소를 누르고 🟤 거름을 주어 바로 키우기를 5번 해요.', p:()=>st(qd('fert'),5), base:['fert'], rw:{gold:100}},
 {id:'q_eco1', t:'생태 숲 첫걸음', d:'🗺️ 탐험 → 🌳 생태 숲에서 생산자·초식 동물·분해자 서식지를 하나씩 들여요.', p:()=>{const c=ecoCounts(); return st((c.p>0)+(c.c1>0)+(c.d>0),3);}, rw:{gold:100}},
 {id:'q_eco2', t:'균형 잡힌 생태계', d:'🌳 생태 숲의 균형을 "좋음"으로 만들어요. 육식 동물도 필요해요!', p:()=>st(S.eco.good?1:0,1), rw:{gold:150}},
 {id:'q_lodge', t:'생태 관찰소', d:'🛠️ 제작소 [농사] 탭에서 🏕️ 생태 관찰소를 놓아요. 숲에서도 동물들의 선물을 받고, 생태 숲으로 바로 갈 수 있어요.', p:()=>st(count('ecolodge'),1), rw:{gold:100}},
 {id:'q_env', t:'아름다운 숲', d:'꽃, 나무, 장식으로 환경 점수 800을 달성해요.', p:()=>st(envScore(),800), rw:{gold:150}},
 {id:'q_deliver1', t:'대량 납품 계약', d:'⭐ 별자리 조각 10개와 🟤 거름 10개를 납품해요.', p:()=>st(Math.min(S.res.constel,10)+Math.min(S.res.compost,10),20), deliver:{constel:10,compost:10}, rw:{gold:300}},
 {id:'q_deliver2', t:'고급 납품 계약', d:'💨 산소 10개와 ☁️ 구름 10개를 납품해요.', p:()=>st(Math.min(S.res.oxygen,10)+Math.min(S.res.cloud,10),20), deliver:{oxygen:10,cloud:10}, rw:{gold:400}},
 {id:'q_land2', t:'더 넓은 섬', d:'세계수와 발전 시설이 들어설 자리를 마련해요. 🛠️ 제작소 [🏝️ 땅] 탭에서 섬을 한 번 더 넓혀요.', p:()=>st(S.land,2), need:()=>[['gold',LAND_COST[2]]], rw:{gold:150}},
 {id:'q_tree', t:'잠든 세계수', d:'🛠️ 제작소 [발전] 탭에서 🌲 잠든 세계수를 숲에 놓아요.', p:()=>st(count('worldtree'),1), need:()=>[['gold',1000]], rw:{gold:100}},
 {id:'q_power', t:'빛을 만드는 시설', d:'🏮 별빛 등불과 🌬️ 봄바람 풍차를 하나씩 놓아요.', p:()=>st(Math.min(count('lantern'),1)+Math.min(count('windmill'),1),2), rw:{gold:100}},
 {id:'q_orgel', t:'날씨 오르골', d:'🛠️ 제작소 [발전] 탭의 🎶 날씨 오르골을 놓고 태엽을 3번 감아 보세요 (한 번에 ☁️ 구름 2개). 바람이 불면 풍차가 더 힘차게 돌아요!', need:()=>[['cloud',2]], p:()=>st(qd('spins'),3), base:['spins'], rw:{gold:150}},
 {id:'q_lantern', t:'별빛 등불 켜기', d:'🏮 등불을 눌러 빛을 300 만들어요. (공기 10 + 산소 5)', p:()=>st(S.stats.gen.lantern,300), need:()=>[['air',10],['oxygen',5]], rw:{gold:150}},
 {id:'q_wind', t:'봄바람 불어오기', d:'🌬️ 풍차를 돌려 빛을 700 만들어요. (공기 10 + 구름 5)', p:()=>st(S.stats.gen.windmill,700), need:()=>[['air',10],['cloud',5]], rw:{gold:150}},
 {id:'q_lit', t:'꼭대기 별 점등', d:'빛 1000을 모아 🌲 세계수를 누르고 꼭대기 별을 켜요!', p:()=>st(S.treeLit?1:0,1), rw:{gold:500}},
 {id:'q_food', t:'마지막 준비', d:'식량(🥬채소+🌰솔방울) 50개와 🟤 거름 10개를 모아요.', p:()=>st(Math.min(food(),50)+Math.min(S.res.compost,10),60), rw:{}},
 {id:'q_sun', t:'봄을 기다리며', d:'🌲 세계수를 눌러 식량과 거름을 바치고, 따스한 기운을 불어넣어요.', p:()=>st(S.ending>=3?1:0,1), rw:{gold:1000}},
 {id:'q_arcade', t:'게임장 오픈!', d:'🗺️ 탐험 지도에 🎮 게임장이 열렸어요. 별자리 따라 잇기를 해 봐요.', p:()=>st(qd('arcade'),1), base:['arcade'], rw:{gold:100}},
 {id:'q_lux', t:'사치품 감상하기', d:'🛠️ 제작소 [사치품] 탭의 초호화 장식을 하나 들여 보세요.', p:()=>st(S.buildings.some(b=>itemOf(b.id)?.cat==='lux')?1:0,1), rw:{}}
];
const QIDX = {}; QUESTS.forEach((q,i) => { if(q) QIDX[q.id] = i; });
const qAt = id => QIDX[id] || 0;            // 그 퀘스트 번호
const reached = id => S.questStep >= qAt(id); // 그 퀘스트까지 왔는지
function curQuest(){ return QUESTS[S.questStep] || null; }
function startQuest(){ const q = curQuest(); S.qbase = {}; if(q && q.base) q.base.forEach(k => S.qbase[k] = k.split('.').reduce((o,kk)=>o&&o[kk], S.stats)||0); }
// 조건을 채우면 바로 넘어가지 않고 '완료!' 표시 → 보상 받기를 눌러야 다음 퀘스트로
function checkQuest(){
  const q = curQuest(); if(!q || q.deliver || S.qReady) return;
  const [c,m] = q.p();
  if(c >= m){ S.qReady = true; sndOK(); toast(`📜 퀘스트 완료! <b>${q.t}</b> · 위의 🎁 보상 받기를 눌러요`, 'gold', 3500); render(); save(); }
}
function completeQuest(){
  const q = curQuest(); if(!q) return;
  give(q.rw); sndFan(); S.qReady = false;
  toast(`🎁 보상을 받았어요! ${rewardText(q.rw)}`, 'gold', 3000);
  const prev = skyStage();
  S.questStep++; startQuest();
  const changed = skyStage() !== prev;
  if(changed) stageChanged();
  render(); save();
  const nq = curQuest(); if(nq) showNextQuest(nq);
}
function showNextQuest(nq){ // 이야기·엔딩 화면이 끝난 뒤에 새 퀘스트 창
  if(document.getElementById('ending') || document.getElementById('story')) return setTimeout(() => showNextQuest(nq), 800);
  if(curQuest() !== nq) return;
  const m = modal(`<div class="nq"><div class="nq-tag">📜 새 퀘스트</div><h2>Q${S.questStep}. ${nq.t}</h2><p>${nq.d}</p>${nq.rw && Object.keys(nq.rw).length ? `<div class="nq-rw">보상 ${rewardText(nq.rw)}</div>` : ''}<div class="qacts">${questActions(nq).slice(0,2).map((a,i) => `<button class="mbtn" data-a="${i}">${a.t} ▶</button>`).join('')}<button class="mbtn sub" id="nqok">좋아요!</button></div></div>`, '', () => checkQuest());
  const acts = questActions(nq);
  m.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { closeModals(); checkQuest(); acts[+b.dataset.a].go(); });
  m.querySelector('#nqok').onclick = () => m.close();
}
function deliverQuest(){
  const q = curQuest(); if(!q || !q.deliver) return;
  if(!canPay(q.deliver)) return toast('아직 재료가 모자라요', 'warn');
  pay(q.deliver); completeQuest();
}
function stageChanged(){
  const s = skyStage();
  const msg = ['❄️ 한파에 숲이 꽁꽁 얼고, 세계수가 잠들어 있어요.','✨ 숲에 별빛이 가득 찼어요. 이제 숲을 꾸며 볼까요?','🌤️ 숲에 조금씩 포근한 기운이 돌아요. 세계수를 밝혀요!','🌸 세계수에 꽃봉오리가 맺혔어요. 봄이 오려나 봐요!'][s];
  banner(msg); renderSky();
}

// ---------- 업적 ----------
const ACHS = [
 {id:'owl',e:'🦉',title:'올빼미족',desc:'밤에 별빛 언덕에서 별빛 100번 모으기',trophy:'부엉이',gold:300,v:()=>S.stats.nightStar,max:100},
 {id:'polaris',e:'🧭',title:'북극성 내비게이션',desc:'별자리 조각 12개 만들기 (북두칠성 7 + 카시오페이아 5)',trophy:'황금 나침반',gold:200,v:()=>S.stats.crafts.constel,max:12},
 {id:'chain',e:'🔗',title:'먹이사슬 완성',desc:'생태 숲 균형을 처음으로 "좋음"으로 만들기',trophy:'사슬 목걸이',gold:300,v:()=>S.eco.everGood?1:0,max:1},
 {id:'rabbit',e:'🐰',title:'풀이 남아나질 않아요',desc:'생태 숲에서 풀이 바닥나는 위험한 상태 만들기',trophy:'뚱뚱한 토끼',gold:50,v:()=>S.eco.everBad?1:0,max:1},
 {id:'bear',e:'😴',title:'겨울잠 방해꾼',desc:'겨울잠 자는 곰을 20번 깨우기',trophy:'졸린 곰',gold:30,v:()=>S.stats.bearTaps,max:20},
 {id:'worm',e:'🪱',title:'분해자의 친구',desc:'거름 100개 만들기',trophy:'황금 지렁이',gold:400,v:()=>S.stats.crafts.compost,max:100},
 {id:'balloon',e:'🎈',title:'열기구 조종사',desc:'열기구를 50번 띄우기',trophy:'미니 열기구',gold:150,v:()=>S.stats.balloons,max:50},
 {id:'bright',e:'🔥',title:'너무 밝아요',desc:'풍차는 쉬고 등불만 연속 20번 가동',trophy:'선글라스',gold:150,v:()=>S.stats.lanternStreak,max:20},
 {id:'stars',e:'☄️',title:'별똥별 사냥꾼',desc:'별똥별 퀴즈 100번 맞히기',trophy:'황금 잠자리채',gold:500,v:()=>S.stats.stars,max:100},
 {id:'weather',e:'📺',title:'일기예보관',desc:'날씨 4가지를 모두 겪기',trophy:'기상 캐스터 마이크',gold:200,v:()=>Object.keys(S.stats.weatherSeen).length,max:4},
 {id:'umbrella',e:'☂️',title:'맑은 날 우산',desc:'구름 50개를 쓰지 않고 쌓아 두기',trophy:'뒤집힌 우산',gold:100,v:()=>S.res.cloud,max:50},
 {id:'birds',e:'🐦',title:'철새 도래지',desc:'생태 숲에 철새가 50번 다녀가기',trophy:'철새 떼',gold:200,v:()=>S.stats.birdVisits,max:50},
 {id:'wish',e:'🌠',title:'소원 성취',desc:'별똥별 퀴즈 10연속 정답',trophy:'소원 별병',gold:300,v:()=>S.stats.starBest,max:10},
 {id:'snowmen',e:'⛄',title:'눈사람 공장장',desc:'눈사람 10개 놓기',trophy:'눈사람 가족',gold:100,v:()=>count('snowman'),max:10},
 {id:'spring',e:'🌸',title:'봄 마중',desc:'세계수 꽃봉오리 엔딩 보기',trophy:'꽃봉오리 세계수',gold:0,v:()=>S.ending>=3?1:0,max:1},
 {id:'donate',e:'💸',title:'돌아온 기부 천사',desc:'혹한 챌린지 첫 문제에서 5번 탈락',trophy:'날개 달린 돈',gold:10,v:()=>S.stats.chalFirstFail,max:5},
 // ---- 더 많은 업적 ----
 {id:'farmer',e:'🧑‍🌾',title:'겨울 농부',desc:'온실에서 채소 100번 거두기',trophy:'황금 호미',gold:300,v:()=>S.stats.harvest,max:100},
 {id:'veggies',e:'🧺',title:'채소 박사',desc:'6가지 채소를 모두 한 번씩 거두기',trophy:'채소 바구니',gold:200,v:()=>Object.keys(S.stats.cropKinds||{}).length,max:6},
 {id:'bulk',e:'🛖',title:'한 번에 쓱싹',desc:'통나무 오두막으로 모두 거두기 20번',trophy:'나무 수레',gold:150,v:()=>S.stats.bulk,max:20},
 {id:'fert',e:'💩',title:'거름 장인',desc:'온실에 거름 30번 주기',trophy:'거름 포대',gold:150,v:()=>S.stats.fert,max:30},
 {id:'cones',e:'🌰',title:'다람쥐 친구',desc:'솔방울 50개 줍기',trophy:'솔방울 왕관',gold:150,v:()=>S.stats.cones,max:50},
 {id:'merchant',e:'🏪',title:'숲속 상인',desc:'상점에서 200번 팔기',trophy:'황금 주판',gold:200,v:()=>S.stats.sells,max:200},
 {id:'oxygen',e:'🫧',title:'산소 공장',desc:'산소 100개 만들기',trophy:'산소 방울 병',gold:300,v:()=>S.stats.crafts.oxygen,max:100},
 {id:'cloudy',e:'☁️',title:'구름 조각가',desc:'구름 100개 만들기',trophy:'구름 솜사탕',gold:300,v:()=>S.stats.crafts.cloud,max:100},
 {id:'lampman',e:'🏮',title:'등불지기',desc:'별빛 등불로 빛 3000 만들기',trophy:'황금 등불',gold:300,v:()=>S.stats.gen.lantern,max:3000},
 {id:'windy',e:'🌬️',title:'바람의 주인',desc:'풍차로 빛 3000 만들기',trophy:'무지개 바람개비',gold:300,v:()=>S.stats.gen.windmill,max:3000},
 {id:'orgel',e:'🎶',title:'오르골 마니아',desc:'날씨 오르골 30번 돌리기',trophy:'태엽 열쇠',gold:200,v:()=>S.stats.spins,max:30},
 {id:'jackpot',e:'🎰',title:'날씨 대박',desc:'날씨 오르골 대박 3번',trophy:'무지개 오르골',gold:300,v:()=>S.stats.jackpots,max:3},
 {id:'chalfan',e:'🥶',title:'추위쯤이야',desc:'혹한 챌린지 10번 도전',trophy:'얼음 메달',gold:200,v:()=>S.stats.chal,max:10},
 {id:'chalpro',e:'👑',title:'혹한의 왕',desc:'혹한 챌린지 15문제 연속 맞히기',trophy:'눈꽃 왕관',gold:400,v:()=>S.stats.chalBest,max:15},
 {id:'scholar',e:'📚',title:'척척박사',desc:'구역 퀴즈 500개 맞히기',trophy:'두꺼운 백과사전',gold:500,v:()=>S.stats.correct,max:500},
 {id:'streak',e:'🔥',title:'멈출 수 없어',desc:'구역 퀴즈 20문제 연속 맞히기',trophy:'불꽃 연필',gold:300,v:()=>S.stats.zoneBest,max:20},
 {id:'gamer',e:'🎮',title:'게임장 단골',desc:'게임장 30판 하기',trophy:'황금 조이스틱',gold:100,v:()=>S.stats.arcade,max:30},
 {id:'quick',e:'⚡',title:'번개 손가락',desc:'번개 반응 평균 0.3초 안에 성공',trophy:'번개 시계',gold:150,v:()=>{ const b = (S.stats.arcBests||{}).flash; return b && b < 300 ? 1 : 0; },max:1},
 {id:'land',e:'🏝️',title:'개척자',desc:'섬을 끝까지 넓히기',trophy:'개척 깃발',gold:500,v:()=>S.land||0,max:LAND.length-1},
 {id:'builder',e:'🔨',title:'건축왕',desc:'숲에 건물·장식 60개 놓기',trophy:'황금 망치',gold:300,v:()=>S.buildings.filter(b => b.uid >= 0).length,max:60},
 {id:'green',e:'🌍',title:'초록 지구 지킴이',desc:'환경 점수 3000 만들기',trophy:'초록 지구본',gold:400,v:()=>envScore(),max:3000},
 {id:'xmas',e:'🎄',title:'메리 크리스마스',desc:'크리스마스트리 5그루 놓기',trophy:'황금 오너먼트',gold:200,v:()=>count('xtree')+count('xtreebig'),max:5},
 {id:'xmasall',e:'🎅',title:'크리스마스 수집가',desc:'크리스마스 소품 8가지 모두 놓기',trophy:'산타 모자',gold:300,v:()=>['candycane','wreath','stocking','candle','ornament','snowglobe','reindeer','bellarch','giftpile','gingerhouse'].filter(id => count(id) > 0).length,max:8},
 {id:'rich',e:'💎',title:'숲속 부자',desc:'사치품 3가지 놓기',trophy:'다이아 반지',gold:500,v:()=>ITEMS.filter(i => i.cat === 'lux' && count(i.id) > 0).length,max:3},
 {id:'florist',e:'💐',title:'꽃집 주인',desc:'화단에 서로 다른 꽃 6가지 피우기',trophy:'꽃다발',gold:200,v:()=>new Set(S.buildings.filter(b => b.id === 'flowerbed' && b.flower).map(b => b.flower)).size,max:6},
];
function checkAchs(){
  let changed = false;
  ACHS.forEach(a => {
    if(S.achs[a.id]) return;
    const p = Math.min(1, a.v()/a.max);
    if(p >= 1){ S.achs[a.id] = 'ready'; sndFan(); toast(`🏆 업적 달성! <b>${a.title}</b> — 업적 메뉴에서 보상을 받으세요`, 'gold', 4000); changed = true; return; }
    const tier = p >= .5 ? 2 : p >= .2 ? 1 : 0, seen = S.achSeen[a.id] || 0;
    if(tier > seen){ S.achSeen[a.id] = tier; toast(tier===1 ? `🔓 업적 '${a.title}' 이름이 공개됐어요` : `📖 업적 '${a.title}' 조건이 공개됐어요`, '', 3000); changed = true; }
  });
  return changed;
}

// ---------- 생태 숲 ----------
const HB = {}; HABITATS.forEach(h => HB[h.id] = h);
function ecoCounts(){ const c = {p:0,c1:0,c2:0,d:0,w:0}; S.eco.slots.forEach(s => { if(s) c[HB[s].role]++; }); return c; }
function ecoTick(){
  const E = S.eco, c = ecoCounts();
  const Gcap = 30*c.p;
  let grow = 4*c.p; if(E.storm > 0){ grow *= .3; E.storm--; }
  else if(c.p > 0 && Math.random() < .05){ E.storm = 8; showEcoEvent('🌨️ 눈보라가 불어와 풀이 잘 자라지 않아요!'); }
  E.p = Math.max(0, Math.min(Gcap, E.p + grow - E.h*1.5));
  const hcap = 3*c.c1;
  if(E.h > hcap) E.h = hcap;
  if(E.p >= E.h*1.5 + 2 && E.h < hcap) E.h = Math.min(hcap, E.h + 1);
  else if(E.p < E.h*1.5) E.h = Math.max(0, E.h - 1);
  const ccap = 2*c.c2;
  if(E.c > ccap) E.c = ccap;
  if(E.h >= E.c*2 + 2 && E.c < ccap) E.c = Math.min(ccap, E.c + 1);
  else if(E.h < E.c*2) E.c = Math.max(0, E.c - 1);
  E.h = Math.max(0, E.h - E.c*.3);
  // 철새
  if(S.eco.slots.includes('h_bird') && Math.random() < .12){ S.stats.birdVisits++; showEcoEvent('🦢 철새가 잠깐 쉬었다 날아갔어요'); }
  // 상태
  let status, msg;
  if(c.p === 0){ status='none'; msg='시작 전 · 생산자부터 들여 보세요'; }
  else if(c.c1 > 0 && E.p < .2*Gcap){ status='bad'; msg='위험 · 풀이 바닥나고 있어요!'; E.everBad = true; }
  else if(c.c1 === 0){ status='mid'; msg='보통 · 초식 동물을 불러 보세요'; }
  else if(c.d === 0){ status='mid'; msg='보통 · 분해자가 없어요'; }
  else if(c.c2 === 0){ status='mid'; msg='보통 · 육식 동물이 없으면 초식 동물이 너무 늘어요'; }
  else if(E.h < 1){ status='mid'; msg='보통 · 초식 동물이 오는 중이에요'; }
  else { status='good'; msg='좋음 · 생태계가 균형을 이루고 있어요'; }
  E.status = status; E.msg = msg;
  const wasGood = E.good; E.good = status === 'good';
  if(E.good){ E.everGood = true; E.giftTick++; if(E.giftTick >= 4){ E.giftTick = 0; if(E.gifts < 5) E.gifts++; } }
  if(E.good !== wasGood) toast(E.good ? '🌳 생태 숲 균형 좋음! 퇴비함 거름 2배, 환경 +100' : '🌳 생태 숲 균형이 흔들려요', E.good?'':'warn');
}
let ecoEventT = 0;
function showEcoEvent(t){ const e = $('#eco-event'); e.textContent = t; e.classList.remove('hidden'); ecoEventT = 5; }

// ---------- 화면 전환 ----------
let screen = 'forest', curZone = 1, LMEL = {};
function go(s){
  screen = s;
  ['forest','explore','zone','eco','chal','arcade'].forEach(n => $('#scr-'+n).classList.toggle('hidden', n !== s));
  if(typeof ART_DATA !== 'undefined') [['chal','bg_chal'],['arcade','bg_arcade'],['eco','bg_eco']].forEach(([n,k]) => { if(n === s && ART_DATA[k]) $('#scr-'+n).style.background = `linear-gradient(180deg,rgba(8,14,40,.5),rgba(8,14,40,.2) 45%,rgba(8,14,40,.5)),url(${ART_DATA[k]}) center/cover`; });
  document.querySelectorAll('#rail [data-go]').forEach(b => b.classList.toggle('on', b.dataset.go === s || (b.dataset.go==='explore' && s!=='forest')));
  $('#corner').classList.toggle('hidden', s !== 'forest');
  if(s !== 'forest') setEdit(false);
  hideShoot();
  $('#banner').style.display = s === 'forest' ? '' : 'none';
  render();
}

// ---------- 지도 (45도 아이소메트릭) ----------
const P = (i,j) => [OX + (i-j)*TW/2, OY + (i+j)*TH/2];
const NS = 'http://www.w3.org/2000/svg';
function sv(tag, attrs, parent){ const e = document.createElementNS(NS, tag); for(const k in attrs) e.setAttribute(k, attrs[k]); if(parent) parent.appendChild(e); return e; }
const pts = arr => arr.map(p => p.join(',')).join(' ');
function svgText(parent, x, y, size, txt, extra={}){ txt = untoken(txt); const t = sv('text', Object.assign({x, y, 'font-size':size, 'text-anchor':'middle', 'dominant-baseline':'central'}, extra), parent); t.textContent = txt; return t; }

let placing = null;  // {id, rot, moveB}
let painting = null; // path id or 'erase'
let editMode = false, selUid = null, ghostAt = null;

function occupied(ignoreUid){
  const g = {};
  S.buildings.forEach(b => { if(b.uid === ignoreUid) return; const [w,d] = fp(b); for(let i=0;i<w;i++) for(let j=0;j<d;j++) g[(b.x+i)+','+(b.y+j)] = b.uid; });
  return g;
}
function canPlace(id, x, y, rot, ignoreUid){
  const it = itemOf(id); const [w,d] = rot ? [it.d,it.w] : [it.w,it.d];
  const o = landOff(), ls = landSize();
  if(x < o || y < o || x + w > o + ls || y + d > o + ls) return false;
  const g = occupied(ignoreUid);
  for(let i=0;i<w;i++) for(let j=0;j<d;j++) if(g[(x+i)+','+(y+j)]) return false;
  return true;
}

const effZoom = () => S.zoom * Math.max(1, mapBox().w / VIEW_MAX_W);
function mapBox(){ // 지금 섬 크기에 맞춘 화면 범위 (다음 확장 자리까지 살짝 보이게)
  const o = landOff(), ls = landSize(), m = S.land < LAND.length-1 ? (LAND[S.land+1]-ls)/2 : 0;
  const L = P(o-m, o+ls+m), R = P(o+ls+m, o-m), T = P(o-m, o-m), B = P(o+ls+m, o+ls+m);
  return {x:L[0]-24, y:T[1]-250, w:R[0]-L[0]+48, h:B[1]-T[1]+250+70};
}
function applyView(){ // 확대·이동은 viewBox만 바꿔요 (다시 그리지 않아 부드러워요)
  const bx = mapBox(), z = effZoom(), vw = bx.w/z, vh = bx.h/z;
  const cx = bx.x + bx.w/2 + S.panX, cy = bx.y + bx.h/2 + S.panY;
  $('#map').setAttribute('viewBox', `${cx-vw/2} ${cy-vh/2} ${vw} ${vh}`);
}
const ZOOM_MIN = 1, ZOOM_MAX = 4;
function worldAt(sx, sy){ const svg = $('#map'), m = svg.getScreenCTM(); if(!m) return [0,0]; const p = new DOMPoint(sx, sy).matrixTransform(m.inverse()); return [p.x, p.y]; }
// (sx,sy) 화면 위치에 있는 땅이 그대로 그 자리에 있도록 확대·축소
function zoomAt(z, sx, sy){
  z = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z)); if(Math.abs(z - S.zoom) < 1e-4) return;
  const a = worldAt(sx, sy); S.zoom = z; applyView();
  const b = worldAt(sx, sy); S.panX += a[0] - b[0]; S.panY += a[1] - b[1]; clampPan(); applyView();
  clearTimeout(zoomAt._t); zoomAt._t = setTimeout(save, 400);
}
function renderMap(){
  const svg = $('#map');
  applyView();
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.innerHTML = '';
  const defs = sv('defs', {}, svg);
  const g1 = sv('radialGradient', {id:'glow'}, defs); sv('stop',{offset:'0%','stop-color':'#fde68a','stop-opacity':.6},g1); sv('stop',{offset:'100%','stop-color':'#fde68a','stop-opacity':0},g1);
  const g2 = sv('radialGradient', {id:'tglow'}, defs); sv('stop',{offset:'0%','stop-color':'#fff7c2','stop-opacity':.55},g2); sv('stop',{offset:'100%','stop-color':'#fff7c2','stop-opacity':0},g2);
  // 섬 옆면
  const lo = landOff(), ls = landSize();
  // 다음에 넓힐 자리 미리 보기
  if(S.land < LAND.length-1){ const ns = LAND[S.land+1], no = (N - ns)/2; sv('polygon', {points:pts([P(no,no),P(no+ns,no),P(no+ns,no+ns),P(no,no+ns)]), fill:'rgba(220,230,250,.10)', stroke:'rgba(220,230,250,.55)', 'stroke-width':2, 'stroke-dasharray':'8 8'}, svg); const c = P(no+ns, no+ns); const lab = `다음에 넓힐 땅 ${ns}×${ns} · 🪙${fmt(LAND_COST[S.land+1])}`, lw = lab.length*13 + 30;
    sv('rect', {x:c[0]-lw/2, y:c[1]+10, width:lw, height:30, rx:15, fill:'rgba(255,255,255,.88)', stroke:'#a9c4e6', 'stroke-width':1.5}, svg);
    svgRich(svg, c[0], c[1]+26, 14, lab, {fill:'#2f4a7a', 'font-weight':800}); }
  const L = P(lo,lo+ls), B = P(lo+ls,lo+ls), R = P(lo+ls,lo);
  sv('polygon', {points:pts([L,B,[B[0],B[1]+14],[L[0],L[1]+14]]), fill:'#6b5a7a'}, svg);
  sv('polygon', {points:pts([B,R,[R[0],R[1]+14],[B[0],B[1]+14]]), fill:'#4e4064'}, svg);
  sv('polygon', {points:pts([[L[0],L[1]+14],[B[0],B[1]+14],[B[0],B[1]+40],[L[0],L[1]+40]]), fill:'#5b4636'}, svg);
  sv('polygon', {points:pts([[B[0],B[1]+14],[R[0],R[1]+14],[R[0],R[1]+40],[B[0],B[1]+40]]), fill:'#46352a'}, svg);
  // 바닥 타일
  const ground = sv('g', {}, svg);
  // 바닥·길 타일 그림: 마름모 격자에 맞춘 무늬(pattern)로 칠해요
  const tilePat = {};
  if(USE_TILES && typeof ART_DATA !== 'undefined' && ART_DATA.tile_snow){
    const defs = sv('defs', {}, svg);
    const mk = (id, key) => { if(!ART_DATA[key]) return; const pt = sv('pattern', {id, patternUnits:'userSpaceOnUse', x:OX-TW/2, y:OY, width:TW, height:TH}, defs);
      [[0,0],[-TW/2,-TH/2],[TW/2,-TH/2],[-TW/2,TH/2],[TW/2,TH/2]].forEach(([dx,dy]) => sv('image', {href:ART_DATA[key], x:dx, y:dy, width:TW, height:TH, preserveAspectRatio:'none'}, pt)); tilePat[key] = `url(#${id})`; };
    mk('pt-snow','tile_snow'); mk('pt-snow2','tile_snow2'); mk('pt-psnow','path_snow'); mk('pt-pice','path_ice'); mk('pt-pdeck','path_deck');
  }
  // 이음매 없는 정사각형 바닥 무늬(tex_*): 위에서 본 그림을 45도로 눕혀 TEX_CELLS칸마다 한 번 반복해요.
  // 칸마다 따로 붙이지 않고 땅 전체에 이어 깔기 때문에 격자 줄이 생기지 않아요.
  if(typeof ART_DATA !== 'undefined' && ART_DATA.tex_snow){
    const defs = sv('defs', {}, svg), R = TEX_CELLS;
    const mk = (id, key, as) => { if(!ART_DATA[key]) return; const pt = sv('pattern', {id, patternUnits:'userSpaceOnUse', x:0, y:0, width:R, height:R, patternTransform:`matrix(${TW/2} ${TH/2} ${-TW/2} ${TH/2} ${OX} ${OY})`}, defs);
      sv('image', {href:ART_DATA[key], x:0, y:0, width:R, height:R, preserveAspectRatio:'none'}, pt); tilePat[as] = `url(#${id})`; };
    mk('tx-snow','tex_snow','tile_snow'); mk('tx-psnow','tex_path_snow','path_snow'); mk('tx-pice','tex_ice','path_ice'); mk('tx-pdeck','tex_deck','path_deck');
  }
  const TILE_OF = {p_snow:'path_snow', p_ice:'path_ice', p_deck:'path_deck'};
  const day = !S.night;
  for(let i=lo;i<lo+ls;i++) for(let j=lo;j<lo+ls;j++){
    const k = i+','+j, pth = S.paths[k];
    let f;
    if(pth){ const pd = PATHS.find(p => p.id === pth); f = tilePat[TILE_OF[pth]] || pd.col[(i+j)%2]; }
    else if(tilePat.tile_snow) f = ((i*7 + j*13) % 5 === 0 && tilePat.tile_snow2) ? tilePat.tile_snow2 : tilePat.tile_snow;
    else f = (i+j)%2 ? '#e4eaf8' : '#e0e7f6';
    const grid = editMode || placing;
    sv('polygon', {points:pts([P(i,j),P(i+1,j),P(i+1,j+1),P(i,j+1)]), fill:f, stroke: grid ? 'rgba(90,100,150,.18)' : f, 'stroke-width':1, class:'tile', 'data-i':i, 'data-j':j}, ground);
  }
  // 온실·화단 칸 모음 (붙어 있으면 하나로 이어 그리기)
  BED = {}; S.buildings.forEach(b => { const it = itemOf(b.id); if(!it.bed) return; if(placing && placing.moveB === b) return; const [w,d] = fp(b); BED[b.id] = BED[b.id] || new Set(); for(let i=0;i<w;i++) for(let j=0;j<d;j++) BED[b.id].add((b.x+i)+','+(b.y+j)); });
  // 건물 (뒤에서 앞으로)
  const list = S.buildings.slice().sort((a,b) => { const [aw,ad] = fp(a), [bw,bd] = fp(b); return (a.x+aw+a.y+ad) - (b.x+bw+b.y+bd) || a.x - b.x; });
  FXL = sv('g', {'pointer-events':'none'}, svg);
  list.forEach(b => drawBuilding(svg, b));
  svg.appendChild(FXL);
  // 놓기 미리보기
  if(placing && ghostAt){
    const ok = canPlace(placing.id, ghostAt[0], ghostAt[1], placing.rot, placing.moveB ? placing.moveB.uid : null);
    const it = itemOf(placing.id), [w,d] = placing.rot ? [it.d,it.w] : [it.w,it.d], [x,y] = ghostAt;
    sv('polygon', {points:pts([P(x,y),P(x+w,y),P(x+w,y+d),P(x,y+d)]), fill: ok ? 'rgba(123,168,118,.45)' : 'rgba(239,68,68,.45)', stroke: ok ? '#4d7c47' : '#b91c1c', 'stroke-width':2, 'pointer-events':'none'}, svg);
    const g = sv('g', {opacity:.75, 'pointer-events':'none'}, svg);
    drawBody(g, {id:placing.id, x, y, rot:placing.rot, uid:-1});
  }
}

function box(g, i, j, w, d, h, c){
  const a = P(i,j), b = P(i+w,j), cc = P(i+w,j+d), dd = P(i,j+d), up = p => [p[0], p[1]-h];
  sv('polygon', {points:pts([dd,cc,up(cc),up(dd)]), fill:c[1]}, g);
  sv('polygon', {points:pts([cc,b,up(b),up(cc)]), fill:c[2]}, g);
  sv('polygon', {points:pts([up(a),up(b),up(cc),up(dd)]), fill:c[0]}, g);
  return [(a[0]+cc[0])/2, (a[1]+cc[1])/2 - h];
}
// 온실·화단: 칸 단위로 그려서 붙어 있으면 테두리 없이 하나로 이어져요
const jo = (w, a, b) => w + (((w.charCodeAt(w.length-1) - 0xAC00) % 28) ? a : b);
const cropOf = id => CROPS.find(c => c.id === id) || CROPS[1];
function drawCrop(g, c, crop){
  const ready = crop.prog >= 100, k = cropOf(crop.type).id, x = c[0], y = c[1];
  const leaf = (cx, cy, rx, ry, rot, col) => sv('ellipse', {cx, cy, rx, ry, fill:col, transform:`rotate(${rot} ${cx} ${cy})`}, g);
  if(!ready){ leaf(x-3, y-5, 4, 2.2, -30, '#7fc46a'); leaf(x+3, y-5, 4, 2.2, 30, '#9bd47f'); return; }
  if(k === 'spinach'){ [-40,0,40].forEach(r => leaf(x + r/8, y-7, 3.2, 7, r, '#2f7d3a')); leaf(x, y-6, 2.5, 5, 0, '#3f9a4a'); }
  else if(k === 'cabbage'){ sv('ellipse', {cx:x, cy:y-5, rx:9, ry:7, fill:'#7fc46a'}, g); sv('ellipse', {cx:x, cy:y-7, rx:6, ry:5, fill:'#bfe8a5'}, g); }
  else if(k === 'carrot'){ sv('path', {d:`M${x-4} ${y-3} L${x+4} ${y-3} L${x} ${y+5} Z`, fill:'#f08a24'}, g); [-25,0,25].forEach(r => leaf(x + r/10, y-9, 1.6, 6, r, '#58a84a')); }
  else if(k === 'garlic'){ sv('path', {d:`M${x-5} ${y-2} Q${x-6} ${y-9} ${x} ${y-11} Q${x+6} ${y-9} ${x+5} ${y-2} Q${x} ${y+2} ${x-5} ${y-2} Z`, fill:'#f5efe6', stroke:'#d8c8b0', 'stroke-width':1}, g); sv('path', {d:`M${x} ${y-10} L${x} ${y-15}`, stroke:'#7aa86a', 'stroke-width':1.6}, g); sv('line', {x1:x, y1:y-9, x2:x, y2:y-2, stroke:'#e0d2bd', 'stroke-width':1}, g); }
  else if(k === 'radish'){ sv('ellipse', {cx:x, cy:y-3, rx:5.5, ry:6, fill:'#f8fafc', stroke:'#dfe7f0', 'stroke-width':1}, g); [-30,30].forEach(r => leaf(x + r/7, y-11, 2.6, 6.5, r, '#4f9a4a')); }
  else if(k === 'berry'){ leaf(x-4, y-5, 5, 3, -20, '#3f8f45'); leaf(x+4, y-5, 5, 3, 20, '#3f8f45'); [[-4,-2],[3,-1],[0,-6]].forEach(([dx,dy]) => { sv('path', {d:`M${x+dx-2.6} ${y+dy-1} Q${x+dx} ${y+dy+4} ${x+dx+2.6} ${y+dy-1} Z`, fill:'#e8364c'}, g); }); }
}
function drawFlower(g, c, fl, n){
  let f = FLOWERS.find(x => x.id === fl) || FLOWERS[0];
  if(f.id === 'mix') f = FLOWERS[n % 6];
  const x = c[0], y = c[1];
  sv('ellipse', {cx:x, cy:y-3, rx:12, ry:6, fill:f.leaf}, g);
  if(f.rosette){ [[0,-6,7,'#e9d5ff'],[0,-7,4.5,f.core]].forEach(([dx,dy,r,col]) => sv('circle', {cx:x+dx, cy:y+dy, r, fill:col}, g)); return; }
  const spots = [[-6,-6],[1,-9],[6,-5],[-1,-3]];
  spots.forEach(([dx,dy]) => {
    if(f.star){ const cx = x+dx, cy = y+dy; sv('path', {d:`M${cx} ${cy-4} L${cx+1.2} ${cy-1.2} L${cx+4} ${cy} L${cx+1.2} ${cy+1.2} L${cx} ${cy+4} L${cx-1.2} ${cy+1.2} L${cx-4} ${cy} L${cx-1.2} ${cy-1.2} Z`, fill:f.petal}, g); sv('circle', {cx, cy, r:1, fill:f.core}, g); }
    else { sv('circle', {cx:x+dx, cy:y+dy, r:2.9, fill:f.petal}, g); sv('circle', {cx:x+dx, cy:y+dy, r:1, fill:f.core}, g); }
  });
}
// 온실: 빈 칸을 누르면 작물 고르기
function cropUnlocked(cp){ return !cp.unlockQ || reached(cp.unlockQ); }
function tapGreenhouse(b){
  if(b.crop && b.crop.prog >= 100){ harvest(b); afterChange(); return; }
  if(b.crop){
    if(S.res.compost > 0){
      const m = modal(`<h2>🌱 ${cropOf(b.crop.type).name} 자라는 중 (${Math.floor(b.crop.prog)}%)</h2><p style="margin-bottom:12px">🟤 거름 1개를 주면 바로 다 자라요. (거름: ${S.res.compost}개)</p><button class="mbtn" id="fz">🟤 거름 주기</button>`);
      m.querySelector('#fz').onclick = () => { S.res.compost--; b.crop.prog = 100; S.stats.fert++; m.close(); toast('🟤 거름의 힘! 채소가 쑥 자랐어요'); afterChange(); };
    } else toast(`🌱 ${cropOf(b.crop.type).name} 자라는 중이에요 (${Math.floor(b.crop.prog)}%)`);
    return;
  }
  const empty = S.buildings.filter(x => x.id === 'greenhouse' && !x.crop).length;
  const card = cp => { const have = S.res[cp.seed], lock = !cropUnlocked(cp);
    const t = Math.round(20 / cp.speed);
    return `<div class="card crop ${lock?'lock':''}"><div class="ic">${cropIcon(cp)}</div><div class="nm">${cp.name}</div>
      <div class="ds">${lock ? `퀘스트 ${qAt(cp.unlockQ)}에서 열려요` : cp.desc}</div>
      <div class="cs">⏱ 낮 약 ${Math.round(t*2/(cp.day||2))}초${cp.nightOK?' (밤에도 같아요)':''} · 수확 ${RES[cp.out].e}${cp.n}개(${RES[cp.out].sell}G) · ${RES[cp.seed].n} ${have}개</div>
      <div class="row"><button class="mbtn" data-c="${cp.id}" ${lock||have<1?'disabled':''}>심기</button><button class="mbtn sub" data-all="${cp.id}" ${lock||have<1||empty<2?'disabled':''}>빈 온실 모두</button></div></div>`; };
  const m = modal(`<h2>🌱 무엇을 심을까요?</h2><p style="margin-bottom:12px;font-size:13px">씨앗은 🪙 상점에서 사요. 빈 온실 ${empty}칸</p><div class="cards" style="grid-template-columns:repeat(3,1fr)">${CROPS.map(card).join('')}</div>`, 'wide');
  const plant = (x, cp) => { S.res[cp.seed]--; x.crop = {prog:0, type:cp.id}; };
  m.querySelectorAll('[data-c]').forEach(el => el.onclick = () => { const cp = cropOf(el.dataset.c); plant(b, cp); beep(600,.05); m.close(); toast(`🌱 ${jo(cp.name,'을','를')} 심었어요`); afterChange(); });
  m.querySelectorAll('[data-all]').forEach(el => el.onclick = () => { const cp = cropOf(el.dataset.all); let n = 0;
    S.buildings.filter(x => x.id === 'greenhouse' && !x.crop).forEach(x => { if(S.res[cp.seed] > 0){ plant(x, cp); n++; } });
    beep(600,.05); m.close(); toast(`🌱 ${jo(cp.name,'을','를')} ${n}칸에 심었어요`); afterChange(); });
}
function cropIcon(cp){
  if(typeof ART_DATA !== 'undefined' && ART_DATA['crop_'+cp.id]) return `<img src="${ART_DATA['crop_'+cp.id]}" style="width:60px;height:60px;object-fit:contain">`;
  const svgEl = document.createElementNS('http://www.w3.org/2000/svg','svg'); svgEl.setAttribute('viewBox','-14 -20 28 28'); svgEl.setAttribute('width','56'); svgEl.setAttribute('height','56');
  drawCrop(svgEl, [0,0], {prog:100, type:cp.id}); return svgEl.outerHTML;
}
function flowerIcon(f){
  if(typeof ART_DATA !== 'undefined' && ART_DATA['flower_'+f.id]) return `<img src="${ART_DATA['flower_'+f.id]}" style="width:60px;height:52px;object-fit:contain">`;
  const svgEl = document.createElementNS('http://www.w3.org/2000/svg','svg'); svgEl.setAttribute('viewBox','-15 -16 30 22'); svgEl.setAttribute('width','60'); svgEl.setAttribute('height','44');
  drawFlower(svgEl, [0,0], f.id, 0); return svgEl.outerHTML;
}
function tapFlowerbed(b){
  const cur = b.flower || 'camellia';
  const m = modal(`<h2>🌺 어떤 꽃을 심을까요?</h2><p style="margin-bottom:12px;font-size:13px">꾸미기용이에요. 언제든 바꿀 수 있어요. 붙어 있는 화단은 하나로 이어져요.</p>
    <div class="flw">${FLOWERS.map(f => `<button class="fl ${f.id===cur?'on':''}" data-f="${f.id}">${f.id==='mix' && !(typeof ART_DATA !== 'undefined' && ART_DATA.flower_mix) ? `<span style="display:flex;gap:0;height:44px;align-items:center">${FLOWERS.slice(0,3).map(flowerIcon).join('').replace(/width="60" height="44"/g,'width="30" height="22"')}</span>` : flowerIcon(f)}<span>${f.name}</span></button>`).join('')}</div>
    <button class="mbtn sub" id="fall" style="margin-top:12px">이 꽃으로 화단 모두 바꾸기</button>`);
  let pickF = cur;
  m.querySelectorAll('[data-f]').forEach(el => el.onclick = () => { pickF = el.dataset.f; b.flower = pickF; beep(700,.04); m.close(); toast(`🌺 ${FLOWERS.find(f=>f.id===pickF).name}`); afterChange(); });
  m.querySelector('#fall').onclick = () => { S.buildings.filter(x => x.id === 'flowerbed').forEach(x => x.flower = pickF); m.close(); toast('🌺 화단을 모두 바꿨어요'); afterChange(); };
}
// 가공소가 돌아갈 때: 건물이 살짝 들썩이고, 위로 작은 입자가 피어올라요
// (지도는 1초마다 다시 그려지므로 now()로 애니메이션 위치를 이어 붙여 끊기지 않게)
const FX = {telescope:{c:['#ffd54a','#fff1a8','#a5b4fc'], s:'star'}, compost:{c:['#e07b2e','#c9622a','#9a5a2c'], s:'leaf'},
  collector:{c:['#38bdf8','#0ea5e9','#7dd3fc'], s:'bubble'}, cloudlab:{c:['#ffffff','#f1f6ff','#e3edff'], s:'puff'}};
// 풍차: 날개 자리에 도는 바람 줄무늬 + 옆으로 흘러가는 바람 (바람 부는 날엔 더 빨리)
function windFx(cx, left, top, W, H, mir){
  let hx = left + W*.417; if(mir) hx = 2*cx - hx; const hy = top + H*.34, R = W*.5;
  const fast = S.weather === 'wind', dur = fast ? 1100 : 2400;
  const o = sv('g', {transform:`translate(${hx} ${hy})`, 'pointer-events':'none'}, FXL);
  const sp = sv('g', {class:'spinr', style:`animation-duration:${dur}ms;animation-delay:-${now() % dur}ms;${mir?'animation-direction:reverse':''}`}, o);
  [[R, 4, .7], [R*.74, 3, .5]].forEach(([r, w, op]) => {
    for(let k = 0; k < 4; k++){ const a0 = k*Math.PI/2 + .25, a1 = a0 + .8, d = `M${(r*Math.cos(a0)).toFixed(1)} ${(r*Math.sin(a0)).toFixed(1)} A${r} ${r} 0 0 1 ${(r*Math.cos(a1)).toFixed(1)} ${(r*Math.sin(a1)).toFixed(1)}`;
      sv('path', {d, fill:'none', stroke:'#6f8fc4', 'stroke-width':w+2.5, 'stroke-linecap':'round', opacity:op*.55}, sp);
      sv('path', {d, fill:'none', stroke:'#fff', 'stroke-width':w, 'stroke-linecap':'round', opacity:op}, sp); }
  });
  for(let k = 0; k < (fast ? 4 : 2); k++){
    const y = (k - 1)*H*.16 + H*.05, d0 = 2600;
    const wv = sv('g', {transform:`translate(${-R*1.4} ${y})`}, o);
    sv('path', {class:'windl', d:`M0 0 q ${R*.35} -10 ${R*.7} 0 t ${R*.7} 0`, fill:'none', stroke:'#7d9bd0', 'stroke-width':3, 'stroke-linecap':'round', style:`animation-duration:${fast?1600:d0}ms;animation-delay:-${(now() + k*900) % d0}ms`}, wv);
  }
}
function workFx(g, id, cx, bottom, W, H){
  const f = FX[id]; if(!f) return;
  const top = bottom - H*.7;
  for(let k=0;k<6;k++){
    const x = cx + (k-2.5)*W*.12, dur = 2200, col = f.c[k % f.c.length];
    const o = sv('g', {transform:`translate(${x} ${top})`, 'pointer-events':'none'}, FXL || g);
    const p = sv('g', {class:'fxp', style:`animation-delay:-${(now() + k*440) % dur}ms`}, o);
    if(f.s === 'star'){ sv('circle', {r:9, fill:'url(#glow)'}, p); sv('path', {d:'M0 -8 L2 -2 L8 0 L2 2 L0 8 L-2 2 L-8 0 L-2 -2 Z', fill:col}, p); }
    else if(f.s === 'leaf') sv('ellipse', {rx:6, ry:3.2, fill:col, stroke:'#fff', 'stroke-width':.8, transform:`rotate(${k*50})`}, p);
    else if(f.s === 'bubble'){ sv('circle', {r:5 + (k%2)*1.5, fill:'rgba(186,230,253,.35)', stroke:col, 'stroke-width':2}, p); sv('circle', {cx:-1.6, cy:-1.6, r:1.2, fill:'#fff'}, p); }
    else sv('circle', {r:8 + (k%3)*3, fill:col, stroke:'#8fb0e3', 'stroke-width':2}, p);
  }
}
function drawBed(g, b, w, d){
  const gh = b.id === 'greenhouse';
  const own = new Set(); for(let i=0;i<w;i++) for(let j=0;j<d;j++) own.add((b.x+i)+','+(b.y+j));
  const set = b.uid < 0 ? own : (BED[b.id] || own);
  const has = (i,j) => set.has(i+','+j);
  const Hh = 7, up = p => [p[0], p[1]-Hh];
  const cells = [...own].map(k => k.split(',').map(Number)).sort((p,q) => (p[0]+p[1]) - (q[0]+q[1]));
  const A = k => typeof ART_DATA !== 'undefined' && ART_DATA[k];
  // 흙 (조금 올라온 두둑)
  cells.forEach(([i,j]) => sv('polygon', {points:pts([up(P(i,j)),up(P(i+1,j)),up(P(i+1,j+1)),up(P(i,j+1))]), fill: gh ? ((i+j)%2 ? '#7c5538' : '#77512f') : ((i+j)%2 ? '#6e5a44' : '#6a563f')}, g));
  // 뒤쪽 테두리(눈 덮인 나무 턱)
  const rim = (a, c) => { sv('line', {x1:a[0], y1:a[1], x2:c[0], y2:c[1], stroke:'#b07c4f', 'stroke-width':5, 'stroke-linecap':'round'}, g);
    sv('line', {x1:a[0], y1:a[1]-2, x2:c[0], y2:c[1]-2, stroke:'#ffffff', 'stroke-width':3.5, 'stroke-linecap':'round'}, g); };
  cells.forEach(([i,j]) => { const T = up(P(i,j)), Rr = up(P(i+1,j)), L = up(P(i,j+1));
    if(!has(i,j-1)) rim(T, Rr); if(!has(i-1,j)) rim(L, T); });
  // 작물·꽃 (뒤에서 앞으로)
  cells.forEach(([i,j]) => {
    const c = P(i+.5, j+.5); c[1] -= Hh;
    if(gh){
      if(!b.crop) return;
      const cp = cropOf(b.crop.type), pr = b.crop.prog;
      const key = pr >= 100 ? 'crop_' + cp.id : pr >= 50 ? 'crop_' + cp.id : 'crop_sprout';
      if(A(key)){
        const size = pr >= 100 ? 40 : pr >= 50 ? 27 : 20, dm = ART_DIM[key] || [1,1], k = size / Math.max(dm[0], dm[1]);
        sv('ellipse', {cx:c[0], cy:c[1]+1, rx:size*.32, ry:size*.12, fill:'rgba(40,25,10,.25)'}, g);
        sv('image', {href:A(key), x:c[0]-dm[0]*k/2, y:c[1]+2-dm[1]*k, width:dm[0]*k, height:dm[1]*k, opacity: pr >= 100 || pr < 50 ? 1 : .92}, g);
      } else drawCrop(g, c, b.crop);
    } else {
      let f = FLOWERS.find(x => x.id === b.flower) || FLOWERS[0]; if(f.id === 'mix') f = FLOWERS[(i+j) % 6];
      const key = 'flower_' + f.id;
      if(A(key)){ const dm = ART_DIM[key] || [1,1], k = 36 / Math.max(dm[0], dm[1]);
        sv('image', {href:A(key), x:c[0]-dm[0]*k/2, y:c[1]+3-dm[1]*k, width:dm[0]*k, height:dm[1]*k}, g); }
      else drawFlower(g, c, b.flower, i+j);
    }
  });
  // 앞쪽 나무 벽 + 눈 덮인 턱
  cells.forEach(([i,j]) => { const Rr = P(i+1,j), B = P(i+1,j+1), L = P(i,j+1);
    if(!has(i+1,j)) sv('polygon', {points:pts([Rr,B,up(B),up(Rr)]), fill:'#9a6a42'}, g);
    if(!has(i,j+1)) sv('polygon', {points:pts([B,L,up(L),up(B)]), fill:'#bd875a'}, g); });
  cells.forEach(([i,j]) => { const Rr = up(P(i+1,j)), B = up(P(i+1,j+1)), L = up(P(i,j+1));
    if(!has(i+1,j)) rim(Rr, B); if(!has(i,j+1)) rim(B, L); });
}
function drawBuilding(svg, b){
  const g = sv('g', {class:'bld' + (b.uid === selUid ? ' sel' : ''), 'data-uid':b.uid}, svg);
  if(placing && placing.moveB && placing.moveB.uid === b.uid) g.setAttribute('opacity', .25);
  drawBody(g, b);
}
function mirrorAttr(x){ return `translate(${x},0) scale(-1,1) translate(${-x},0)`; }
function drawBody(g, b){
  const it = itemOf(b.id); const [w,d] = fp(b), x = b.x, y = b.y;
  const base = P(x + w/2, y + d/2); // 바닥 중심
  const foot = [P(x,y),P(x+w,y),P(x+w,y+d),P(x,y+d)];
  // 선택 테두리
  sv('polygon', {points:pts(foot), fill:'rgba(253,230,138,.35)', stroke:'#f59e0b', 'stroke-width':3, class:'hl'}, g);
  const size = 30 + 12*Math.max(w,d);
  const SPLITMILL = b.id === 'windmill' && typeof ART_DATA !== 'undefined' && ART_DATA.windmill_body && ART_DATA.windmill_blades;
  const art = SPLITMILL ? ART_DATA.windmill_body : (it.img || ART[b.id]);
  if(it.bed){ drawBed(g, b, w, d); }
  else if(art){
    const W0 = (w+d)*TW/2, bottomV = P(x+w, y+d)[1];
    const dim = (typeof ART_DIM !== 'undefined' && ART_DIM[b.id]) || [1,1];
    const boxed = b.id.startsWith('lux_');   // 사치품은 받침 있는 정사각형 그림
    let W, H, bottom;
    if(boxed){ W = W0*1.25; H = W; bottom = bottomV + W0*.06; }
    else {
      const small = w*d <= 2, maxW = W0*(b.id.startsWith('t_') ? .8 : small ? 1.05 : .9), maxH = W0*(small ? 1.6 : 1.2);
      const k = Math.min(maxW/dim[0], maxH/dim[1]); W = dim[0]*k; H = dim[1]*k;
      bottom = base[1] + (bottomV - base[1])*.5;
      sv('ellipse', {cx:base[0], cy:bottom-2, rx:Math.min(W*.5, W0*.38), ry:Math.min(W*.5, W0*.38)*.42, fill:'rgba(40,55,100,.18)'}, g);
    }
    const bx = base[0] - W/2;
    const tree = b.id === 'worldtree';
    const litNow = S.treeLit && !treeShow;
    if(tree){ TREE_POS = {cx:base[0], bottom, W, H, rot:!!b.rot}; sv('ellipse', {cx:base[0], cy:bottom-H*.55, rx:W*.75, ry:H*.6, fill:'url(#tglow)', opacity: litNow ? 1 : .25}, g); }
    const working = it.recipe && b.q > 0 && b.uid >= 0 && !(it.recipe.night && !S.night);
    const floaty = b.id === 'balloon';
    const holder = working ? sv('g', {class:'wk', style:`animation-delay:-${now() % 1400}ms`}, g) : floaty ? sv('g', {class:'bob', style:`animation-delay:-${(now() + b.uid*700) % 3600}ms`}, g) : g;
    const im = sv('image', {href:art, x:bx, y:bottom - H, width:W, height:H}, holder);
    if(tree && !litNow) im.setAttribute('style', `filter:brightness(${.7 + .3*Math.min(1, S.light/1000)}) saturate(.75)`);
    if(b.rot) im.setAttribute('transform', mirrorAttr(base[0]));
    if(working) workFx(g, b.id, base[0], bottom, W, H);
    if(SPLITMILL){ // 날개 그림이 따로 있으면 진짜로 돌려요 (가이드 2-K: 날개 중심 = 몸통 캔버스의 (50%, 36%))
      let hx = bx + W*.5; if(b.rot) hx = 2*base[0] - hx; const hy = bottom - H + H*.36, s = W*.95, dur = S.weather === 'wind' ? 1600 : 3600;
      const o = sv('g', {transform:`translate(${hx} ${hy})`, 'pointer-events':'none'}, holder);
      sv('image', {href:ART_DATA.windmill_blades, x:-s/2, y:-s/2, width:s, height:s, class:'spinr', style:`animation-duration:${dur}ms;animation-delay:-${now() % dur}ms`}, o);
    if(b.id === 'ecolodge' && S.eco.gifts > 0) readyBadge(g, base[0], bottom - H - 10, `🎁 선물 ${S.eco.gifts}`);
    } else if(b.id === 'windmill' && b.uid >= 0) windFx(base[0], bx, bottom - H, W, H, !!b.rot);
    if(tree && S.ending >= 3 && S.treeDeco) drawTreeDeco(g, base[0] - W/2, bottom - H, W, H, !!b.rot);
    if(tree && litNow){ sv('circle', {cx:base[0], cy:bottom-H*.93, r:W*.18, fill:'url(#glow)'}, g);
      if(typeof ART_DATA !== 'undefined' && ART_DATA.fx_tree_star){ const sz = W*.2; sv('image', {href:ART_DATA.fx_tree_star, x:base[0]-sz/2, y:bottom-H*.93-sz/2, width:sz, height:sz, class:'tstar'}, g); } }
    if(tree && S.ending >= 3){ if(typeof ART_DATA !== 'undefined' && ART_DATA.fx_bud) sv('image', {href:ART_DATA.fx_bud, x:base[0]+W*.12, y:bottom-H*.74, width:W*.2, height:W*.2}, g); else svgText(g, base[0]+W*.2, bottom-H*.62, 26, '🌸'); }
  } else if(it.tile){
    sv('polygon', {points:pts(foot), fill:it.c[0], stroke:'#3f6a63', 'stroke-width':1.5}, g);
    sv('polygon', {points:pts(foot.map(p=>[p[0],p[1]])), fill:'rgba(255,255,255,.12)'}, g);
  } else if(b.id === 'worldtree'){
    sv('ellipse', {cx:base[0], cy:base[1]-110, rx:180, ry:160, fill:'url(#tglow)', opacity: S.treeLit ? 1 : .35}, g);
    box(g, x, y, w, d, it.h, it.c);
    svgText(g, base[0], base[1]-100, 190, '🌲');
    const lights = [[-40,-70,'#f87171'],[30,-95,'#fde68a'],[-20,-135,'#60a5fa'],[45,-40,'#34d399'],[-55,-30,'#fde68a'],[10,-165,'#f472b6'],[-10,-55,'#60a5fa'],[25,-125,'#f87171']];
    const lit = Math.min(1, S.light/1000);
    lights.forEach((l,k) => { if(S.treeLit || k < Math.round(lit*lights.length)){ sv('circle',{cx:base[0]+l[0],cy:base[1]+l[1]-20,r:5,fill:l[2]},g); sv('circle',{cx:base[0]+l[0],cy:base[1]+l[1]-20,r:11,fill:l[2],opacity:.25},g);} });
    svgText(g, base[0], base[1]-218, 46, '⭐', {opacity: S.treeLit ? 1 : .3});
    if(S.treeLit) sv('circle', {cx:base[0], cy:base[1]-218, r:34, fill:'url(#glow)'}, g);
    if(S.ending >= 3) svgText(g, base[0]+34, base[1]-150, 26, '🌸');
  } else if(b.id === 'flowerbed'){
    box(g, x, y, w, d, it.h, it.c);
    for(let i=0;i<w;i++) for(let j=0;j<d;j++){ const c = P(x+i+.5, y+j+.5); svgText(g, c[0]-9, c[1]-14, 20, (i+j)%2?'🌼':'🌺'); svgText(g, c[0]+10, c[1]-10, 18, (i+j)%2?'🌺':'🌷'); }
  } else if(it.h > 0){
    const top = box(g, x, y, w, d, it.h, it.c);
    if(b.id === 'windmill'){
      const cx = top[0], cy = top[1]-26, spin = (now()/40) % 360;
      const bl = sv('g', {transform:`rotate(${spin} ${cx} ${cy})`}, g);
      for(let k=0;k<4;k++){ const an = k*Math.PI/2; sv('line',{x1:cx,y1:cy,x2:cx+Math.cos(an)*38,y2:cy+Math.sin(an)*38,stroke:'#f5ecd7','stroke-width':7,'stroke-linecap':'round'},bl); }
      sv('circle', {cx, cy, r:5, fill:'#5e4630'}, g);
    } else {
      const t = svgText(g, top[0], top[1] - size*.4, size*1.1, it.e);
      if(b.rot) t.setAttribute('transform', mirrorAttr(top[0]));
    }
    if(b.id === 'lantern' && S.night) sv('ellipse', {cx:base[0], cy:base[1], rx:90, ry:45, fill:'url(#glow)', 'pointer-events':'none'}, g);
  } else {
    // 서 있는 장식
    let s = size*1.05; if(b.id==='xtree') s *= 1.15;
    if(b.id === 'lamp' && S.night) sv('ellipse', {cx:base[0], cy:base[1], rx:50, ry:25, fill:'url(#glow)'}, g);
    const yy = it.float ? base[1] - 70 : base[1] - s*.42;
    const t = svgText(g, base[0], yy, s, it.e);
    if(it.float){ t.setAttribute('class','bob'); t.style.transformBox = 'fill-box'; }
    if(b.rot) t.setAttribute('transform', mirrorAttr(base[0]));
    if(it.float) sv('ellipse', {cx:base[0], cy:base[1], rx:16, ry:7, fill:'rgba(0,0,0,.15)'}, g);
  }
  // 상태 표시
  if(b.uid < 0) return;
  if(b.id === 'evergreen' && b.cones > 0){ svgRich(g, base[0]+16, base[1]-10, 16, '🌰'); if(b.cones>1) badgeNum(g, base[0]+26, base[1]-26, b.cones); }
  const it2 = it;
  if(it2.recipe){
    const topY = base[1] - it2.h - 40;
    // 완료된 것과 아직 만드는 중인 것을 둘 다 보여줘요 (완료는 위, 진행은 아래)
    if(b.q > 0){
      if(it2.recipe.night && !S.night) readyBadge(g, base[0], topY-10, `🌙 밤에 작동 · 대기 ${b.q}`, '#475569');
      else { const left = Math.max(0, Math.ceil((b.t - now())/1000)); readyBadge(g, base[0], topY-10, `⏳ ${left}초 · 대기 ${b.q}`, '#4a6fa5'); }
    }
    if(b.done > 0) readyBadge(g, base[0], b.q > 0 ? topY-37 : topY-10, `완료! ${RES[it2.recipe.out].e}${b.done}`);
  }
}
// 지도(SVG) 글자 속 이모지·자원 표시를 그림 아이콘으로 바꿔 그리기
function svgRich(parent, x, y, size, txt, extra={}){
  if(typeof ART_DATA === 'undefined' || !EMO_RE){ return svgText(parent, x, y, size, txt, extra); }
  const segs = []; let last = 0, m; EMO_RE.lastIndex = 0;
  while((m = EMO_RE.exec(txt))){ if(m.index > last) segs.push({t:txt.slice(last, m.index)}); segs.push({i:ART_DATA[EMO_ICON[m[1]]]}); last = m.index + m[0].length; }
  if(last < txt.length) segs.push({t:txt.slice(last)});
  if(!segs.some(sg => sg.i)) return svgText(parent, x, y, size, txt, extra);
  const cw = ch => /[ㄱ-힝]/.test(ch) ? size*.98 : size*.6, iw = size*1.35;
  segs.forEach(sg => sg.w = sg.i ? iw : [...sg.t].reduce((a,c) => a + cw(c), 0));
  let cx = x - segs.reduce((a,sg) => a + sg.w, 0)/2;
  segs.forEach(sg => {
    if(sg.i) sv('image', {href:sg.i, x:cx, y:y - iw/2, width:iw, height:iw, class:extra.class||''}, parent);
    else svgText(parent, cx + sg.w/2, y, size, sg.t, extra);
    cx += sg.w;
  });
}
function readyBadge(g, x, y, txt, col='#7BA876'){
  const w = txt.length*10 + 18;
  sv('rect', {x:x-w/2, y:y-12, width:w, height:24, rx:12, fill:col, class:'ready-badge'}, g);
  svgRich(g, x, y+1, 12, txt, {fill: col==='#7BA876' ? '#111' : '#fff', 'font-weight':800, class:'ready-badge'});
}
function badgeNum(g, x, y, n){ sv('circle',{cx:x,cy:y,r:9,fill:'#ef4444'},g); svgText(g,x,y+1,11,String(n),{fill:'#fff','font-weight':800}); }

// 화면 좌표 → 칸
function svgPoint(e){ const svg = $('#map'), p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); }
function cellAt(e){ const p = svgPoint(e); const a = (p.x - OX)/(TW/2), bb = (p.y - OY)/(TH/2); return [Math.floor((a+bb)/2), Math.floor((bb-a)/2)]; }

// 입력
let drag = null, dragB = null;
let BED = {}, FXL = null;
const TEX_CELLS = 4;    // 바닥 무늬 한 장이 덮는 칸 수(가로·세로)
const USE_TILES = false; // 바닥 타일 그림: 칸마다 테두리가 보여 지도가 복잡해져서 끔 (true로 켤 수 있어요)
function setupMapInput(){
  const svg = $('#map');
  // 두 손가락 핀치(태블릿) · 마우스 휠/트랙패드(컴퓨터)로 자유롭게 확대·축소
  const touches = new Map(); let pinch = null;
  const pinchInfo = () => { const [a,b] = [...touches.values()]; return {d:Math.hypot(a.x-b.x, a.y-b.y), x:(a.x+b.x)/2, y:(a.y+b.y)/2}; };
  svg.addEventListener('pointerdown', e => { if(e.pointerType !== 'mouse') touches.set(e.pointerId, {x:e.clientX, y:e.clientY});
    if(touches.size === 2 && !placing){ const p = pinchInfo(); pinch = {d0:Math.max(20,p.d), z0:S.zoom}; drag = null; if(dragB){ dragB = null; placing = null; ghostAt = null; renderMap(); } } }, true);
  svg.addEventListener('pointermove', e => {
    if(!touches.has(e.pointerId)) return; touches.set(e.pointerId, {x:e.clientX, y:e.clientY});
    if(pinch && touches.size >= 2){ const p = pinchInfo(); zoomAt(pinch.z0 * p.d / pinch.d0, p.x, p.y); e.stopImmediatePropagation(); }
  }, true);
  const endTouch = e => { touches.delete(e.pointerId); if(pinch){ if(touches.size < 2){ pinch = null; drag = null; } e.stopImmediatePropagation(); } };
  svg.addEventListener('pointerup', endTouch, true); svg.addEventListener('pointercancel', endTouch, true);
  svg.addEventListener('wheel', e => { e.preventDefault(); const k = Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0012)); zoomAt(S.zoom * k, e.clientX, e.clientY); }, {passive:false});
  svg.addEventListener('pointerdown', e => {
    if(pinch) return;
    // 편집 모드: 건물을 누르고 그대로 끌면 바로 옮겨요
    if(editMode && !placing && !painting){
      const el = e.target.closest && e.target.closest('[data-uid]');
      const b = el ? S.buildings.find(x => x.uid == el.dataset.uid) : null;
      if(b){ dragB = {b, c0:cellAt(e), moved:false}; selUid = b.uid; try{ svg.setPointerCapture(e.pointerId); }catch(_){} updateEditBar(); return; }
    }
    drag = {x:e.clientX, y:e.clientY, moved:false, px:S.panX, py:S.panY}; if(painting){ paintAt(cellAt(e)); }
  });
  svg.addEventListener('pointermove', e => {
    if(dragB){
      const c = cellAt(e), nx = dragB.b.x + c[0] - dragB.c0[0], ny = dragB.b.y + c[1] - dragB.c0[1];
      if(!dragB.moved && (nx !== dragB.b.x || ny !== dragB.b.y)){ dragB.moved = true; placing = {id:dragB.b.id, rot:dragB.b.rot, moveB:dragB.b, drag:true}; }
      if(dragB.moved && (!ghostAt || ghostAt[0] !== nx || ghostAt[1] !== ny)){ ghostAt = [nx, ny]; renderMap(); }
      return;
    }
    if(placing){ const c = cellAt(e); const it = itemOf(placing.id); const [w,d] = placing.rot ? [it.d,it.w] : [it.w,it.d]; const g = [c[0]-Math.floor((w-1)/2), c[1]-Math.floor((d-1)/2)]; if(!ghostAt || g[0]!==ghostAt[0] || g[1]!==ghostAt[1]){ ghostAt = g; renderMap(); } }
    if(!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if(Math.abs(dx) + Math.abs(dy) > 10) drag.moved = true;
    if(painting && e.buttons){ paintAt(cellAt(e)); return; }
    if(drag.moved && effZoom() > 1 && !placing){ const k = mapBox().w/effZoom() / svg.clientWidth; S.panX = drag.px - dx*k; S.panY = drag.py - dy*k; clampPan(); applyView(); }
  });
  svg.addEventListener('pointerup', e => {
    if(dragB){
      const {b, moved} = dragB; dragB = null;
      if(moved && ghostAt){
        if(canPlace(b.id, ghostAt[0], ghostAt[1], b.rot, b.uid)){ b.x = ghostAt[0]; b.y = ghostAt[1]; beep(520,.06); save(); }
        else { sndNo(); toast('여기에는 놓을 수 없어요', 'warn'); }
      }
      placing = null; ghostAt = null; renderMap(); updateEditBar(); return;
    }
    const d = drag; drag = null;
    if(!d || (d.moved && !placing)) return;
    if(painting) return;
    onMapTap(e);
  });
}
function clampPan(){ const bx = mapBox(), z = effZoom(), mx = bx.w*(1-1/z)/2, my = bx.h*(1-1/z)/2; S.panX = Math.max(-mx, Math.min(mx, S.panX)); S.panY = Math.max(-my, Math.min(my, S.panY)); }
function onMapTap(e){
  if(placing){
    const c = cellAt(e); const it = itemOf(placing.id); const [w,d] = placing.rot ? [it.d,it.w] : [it.w,it.d];
    const g = [c[0]-Math.floor((w-1)/2), c[1]-Math.floor((d-1)/2)];
    ghostAt = g;
    if(!canPlace(placing.id, g[0], g[1], placing.rot, placing.moveB ? placing.moveB.uid : null)){ sndNo(); toast('여기에는 놓을 수 없어요', 'warn'); renderMap(); return; }
    if(placing.moveB){ placing.moveB.x = g[0]; placing.moveB.y = g[1]; placing.moveB.rot = placing.rot; }
    else {
      S.stored[placing.id]--; if(S.stored[placing.id] <= 0) delete S.stored[placing.id];
      S.buildings.push({uid:S.uid++, id:placing.id, x:g[0], y:g[1], rot:placing.rot, q:0, t:0, done:0, cones:0, conesAt:now()+rnd(20e3,40e3)});
      if(placing.id === 'worldtree') banner('🌲 세계수가 자리를 잡았어요. 빛을 모아 꼭대기 별을 켜 봐요!');
    }
    beep(520,.06); const id = placing.id, wasMove = !!placing.moveB, keep = !wasMove && (S.stored[id]||0) > 0;
    placing = keep ? {id, rot:placing.rot} : null; if(!keep) ghostAt = null;
    // 제작소·가방에서 꺼내 놓으러 들어온 편집 모드는 다 놓으면 저절로 끝나요
    if(!keep && !wasMove && autoEdit){ autoEdit = false; setEdit(false); toast(`${itemOf(id).e} 다 놓았어요!`); }
    afterChange(); updateEditBar(); return;
  }
  const el = e.target.closest && e.target.closest('[data-uid]');
  const b = el ? S.buildings.find(x => x.uid == el.dataset.uid) : null;
  if(editMode){ selUid = b ? b.uid : null; renderMap(); updateEditBar(); return; }
  if(b) tapBuilding(b);
}
function paintAt(c){
  const [i,j] = c; if(!inLand(i,j)) return;
  const k = i+','+j;
  if(painting === 'erase'){ if(S.paths[k]){ delete S.paths[k]; renderMap(); } return; }
  if(S.paths[k] !== painting){ S.paths[k] = painting; S.stats.painted++; renderMap(); checkQuest(); }
}

// ---------- 편집 모드 ----------
function setEdit(on){
  editMode = on; selUid = null; if(!on) autoEdit = false;
  if(!on){ placing = null; painting = null; ghostAt = null; }
  $('#btn-edit').classList.toggle('edit-on', on);
  updateEditBar(); if(screen === 'forest') renderMap();
}
function updateEditBar(){
  const bar = $('#editbar');
  if(placing){
    const it = itemOf(placing.id);
    bar.innerHTML = `<span class="msg">${it.e} ${it.name} 놓을 곳을 눌러요</span><button class="eb" id="eb-rot">🔄 회전</button><button class="eb warn" id="eb-cancel">✕ 그만</button>`;
    bar.classList.remove('hidden');
    $('#eb-rot').onclick = () => { placing.rot = placing.rot ? 0 : 1; renderMap(); };
    $('#eb-cancel').onclick = () => { placing = null; ghostAt = null; if(autoEdit){ autoEdit = false; return setEdit(false); } renderMap(); updateEditBar(); };
    return;
  }
  if(painting){
    bar.innerHTML = `<span class="msg">${painting==='erase'?'🧹 지울 길을 눌러요':'🛤️ 칠할 칸을 누르거나 쓸어요'}</span>` + PATHS.map(p=>`<button class="eb ${painting===p.id?'go':''}" data-p="${p.id}">${p.name}</button>`).join('') + `<button class="eb ${painting==='erase'?'go':''}" data-p="erase">🧹 지우기</button><button class="eb warn" id="eb-cancel">✓ 끝</button>`;
    bar.classList.remove('hidden');
    bar.querySelectorAll('[data-p]').forEach(x => x.onclick = () => { painting = x.dataset.p; updateEditBar(); });
    $('#eb-cancel').onclick = () => { painting = null; updateEditBar(); save(); };
    return;
  }
  if(editMode){
    const b = S.buildings.find(x => x.uid === selUid);
    if(b){
      const it = itemOf(b.id);
      bar.innerHTML = `<span class="msg">${it.e} ${it.name}</span><button class="eb" id="eb-rot">🔄 회전</button><button class="eb" id="eb-move">✋ 옮기기</button><button class="eb warn" id="eb-store">📦 가방에 넣기</button>`;
      $('#eb-rot').onclick = () => { const r = b.rot ? 0 : 1; if(canPlace(b.id, b.x, b.y, r, b.uid)){ b.rot = r; afterChange(); } else toast('돌릴 공간이 부족해요', 'warn'); };
      $('#eb-move').onclick = () => { placing = {id:b.id, rot:b.rot||0, moveB:b}; selUid = null; renderMap(); updateEditBar(); };
      $('#eb-store').onclick = () => storeBuilding(b);
    } else {
      bar.innerHTML = `<span class="msg">✏️ 편집 모드 · 건물을 끌어서 옮기고, 눌러서 회전·보관</span><button class="eb" id="eb-paint">🛤️ 길 칠하기</button><button class="eb go" id="eb-done">✓ 편집 끝</button>`;
      $('#eb-paint').onclick = () => { if(!reached('q_path')) return toast('길은 퀘스트를 조금 더 진행하면 열려요', 'warn'); painting = 'p_snow'; updateEditBar(); };
      $('#eb-done').onclick = () => setEdit(false);
    }
    bar.classList.remove('hidden'); return;
  }
  bar.classList.add('hidden');
}
function storeBuilding(b){
  if(b.id === 'worldtree' && S.treeLit) return toast('별이 켜진 세계수는 옮기기만 할 수 있어요', 'warn');
  if(b.done > 0 && itemOf(b.id).recipe){ S.res[itemOf(b.id).recipe.out] += b.done; }
  if(b.q > 0 && itemOf(b.id).recipe){ Object.entries(itemOf(b.id).recipe.inp).forEach(([k,v]) => S.res[k] += v*b.q); }
  S.buildings = S.buildings.filter(x => x !== b);
  S.stored[b.id] = (S.stored[b.id]||0) + 1; selUid = null;
  toast(`📦 ${itemOf(b.id).name}을(를) 가방에 넣었어요`); afterChange(); updateEditBar();
}
let autoEdit = false;
function startPlacing(id){
  closeModals(); go('forest'); if(!editMode) autoEdit = true; editMode = true; $('#btn-edit').classList.add('edit-on');
  placing = {id, rot:0}; ghostAt = null; painting = null; updateEditBar();
  toast(`${itemOf(id).e} 숲에서 놓을 곳을 눌러요`);
}

// ---------- 건물 누르기 ----------
function tapBuilding(b){
  const it = itemOf(b.id);
  if(it.recipe) return craftPanel(b);
  if(it.gen) return genPanel(b);
  if(b.id === 'worldtree') return treePanel(b);
  if(b.id === 'musicbox') return orgelPanel(b);
  if(b.id === 'greenhouse') return tapGreenhouse(b);
  if(b.id === 'evergreen'){ if(b.cones > 0){ S.res.pinecone += b.cones; S.stats.cones += b.cones; toast(`🌰 솔방울 ${b.cones}개를 주웠어요`); b.cones = 0; sndCoin(); afterChange(); } else toast('🌲 아직 솔방울이 없어요'); return; }
  if(b.id === 'cabin') return bulkHarvest();
  if(b.id === 'ecolodge') return lodgePanel();
  if(b.id === 'flowerbed') return tapFlowerbed(b);
  if(b.id === 'balloon'){ S.stats.balloons++; toast('🎈 공기를 데우니 둥실! 부피가 커졌어요'); beep(880,.1); afterChange(); return; }
  if(b.id === 'snowman'){ toast('⛄ 안녕! 춥지만 즐거운 밤이야'); return; }
  toast(`${it.e} ${it.name}`);
}
// 재료 → 결과 카드 줄
function chip(k, n, opts={}){
  const isLight = k === 'light', r = isLight ? {e:'💡', n:'빛'} : RES[k];
  const have = isLight ? null : S.res[k];
  const lack = !isLight && opts.inp && have < n;
  return `<div class="chip ${lack?'lack':''} ${opts.out?'out':''}"><span class="ce">${r.e}</span><span class="cn">${r.n}</span><b class="cv">${opts.inp?'':'+'}${n}</b>${have!==null && opts.inp ? `<small>가진 것 ${fmt(have)}</small>` : (opts.note ? `<small>${opts.note}</small>` : '')}</div>`;
}
function recipeHTML(inp, outK, outN, outNote){
  return `<div class="rcp">${Object.entries(inp).map(([k,v]) => chip(k, v, {inp:true})).join('<span class="plus">+</span>')}<span class="arrow">➜</span>${chip(outK, outN, {out:true, note:outNote})}</div>`;
}
function pic(id, e, px){ return ART[id] ? `<img src="${ART[id]}" alt="" style="width:${px}px;height:${px}px;object-fit:contain;vertical-align:middle">` : e; }
function panelHead(it, sub){ return `<div class="pnl-head"><span class="pic">${pic(it.id, it.e, 54)}</span><div><h2>${it.name}</h2><p>${sub}</p></div></div>`; }
// 횟수 고르기: − / + 버튼과 밀기 막대 (꾹 누르면 빨리 바뀌어요)
function segHTML(maxN){
  const mx = Math.max(1, maxN), v = Math.min(1, maxN);
  return `<div class="cnt ${maxN<1?'off':''}"><button class="cb" data-d="-1" ${maxN<1?'disabled':''}>−</button><b class="cv"><span>${v}</span>번</b><button class="cb" data-d="1" ${maxN<1?'disabled':''}>＋</button>
    <input type="range" class="cr" min="${maxN<1?0:1}" max="${mx}" value="${v}" step="1" ${maxN<1?'disabled':''}><button class="cm" ${maxN<1?'disabled':''}>최대</button></div>`;
}
function bindCount(m, maxN, onChange){
  const box = m.querySelector('.cnt'); if(!box) return;
  const r = box.querySelector('.cr'), out = box.querySelector('.cv span');
  let n = Math.min(1, maxN);
  const set = v => { n = Math.max(Math.min(1, maxN), Math.min(maxN, v)); r.value = n; out.textContent = n; const pct = maxN > 1 ? (n-1)/(maxN-1)*100 : 100; r.style.setProperty('--p', pct + '%'); onChange(n); };
  box.querySelectorAll('.cb').forEach(b => {
    let t1, t2; const d = +b.dataset.d;
    const stop = () => { clearTimeout(t1); clearInterval(t2); };
    b.onpointerdown = e => { e.preventDefault(); set(n + d); beep(700 + d*80, .03, 'sine', .03); t1 = setTimeout(() => { t2 = setInterval(() => set(n + d), 70); }, 380); };
    b.onpointerup = b.onpointerleave = b.onpointercancel = stop;
  });
  r.oninput = () => set(+r.value);
  box.querySelector('.cm').onclick = () => set(maxN);
  set(n);
}
function craftPanel(b){
  const it = itemOf(b.id), r = it.recipe;
  if(b.done > 0 && b.q === 0){ collect(b); return; }
  const maxN = Math.min(...Object.entries(r.inp).map(([k,v]) => Math.floor(S.res[k]/v)));
  const bonus = b.id==='compost' && S.eco.good;
  const paused = r.night && !S.night;
  const left = b.q > 0 ? Math.max(0, Math.ceil((b.t - now())/1000)) : 0;
  // 기다리는 동안 풀 퀴즈: 이 가공소 재료와 같은 자원이 나오는 구역
  const waitZone = +(Object.keys(ZONES).find(z => r.inp[ZONES[z].res]) || (1 + Math.floor(Math.random()*4)));
  const pct = b.q > 0 ? Math.min(100, (1 - left/r.time)*100) : 0;
  const m = modal(`${panelHead(it, it.desc)}
    ${recipeHTML(r.inp, r.out, r.n*(bonus?2:1), `⏱ ${r.time}초${bonus?' · 생태 숲 ×2':''}`)}
    ${r.night ? `<div class="note ${paused?'warn':''}">${paused?'☀️ 지금은 낮이라 별이 안 보여요. 밤이 되면 다시 작동해요.':'🌙 밤이라 별을 관측하는 중이에요.'}</div>` : ''}
    <div class="status"><div class="sbar"><div style="width:${pct}%"></div></div><span>${b.q>0 ? (paused?'⏸ 쉬는 중':`⏳ ${left}초 남음`)+` · 대기 ${b.q}번` : '쉬는 중'}</span><span class="done">완료 ${RES[r.out].e} ${b.done}개</span></div>
    ${(b.q > 0 || paused) ? `<button class="waitq" id="cquiz">📝 ${paused ? '밤을 기다리는' : '기다리는'} 동안 퀴즈를 풀어 볼까요? <small>${ZONES[waitZone].e} ${ZONES[waitZone].name}</small></button>` : ''}
    <div class="acts"><div><div class="lbl">몇 번 가공할까요? <small>(최대 ${maxN}번)</small></div>${segHTML(maxN)}</div>
      <div class="btns"><button class="mbtn big" id="cgo" ${maxN<1?'disabled':''}>🛠️ 가공 시작</button>${b.done>0?`<button class="mbtn gold big" id="cget">받기 ${RES[r.out].e}${b.done}</button>`:''}</div></div>
    ${maxN<1?`<div class="note warn">재료가 모자라요. ${Object.entries(r.inp).map(([k])=>`${RES[k].e} ${RES[k].n}`).join(', ')}은(는) 탐험에서 모을 수 있어요.</div>`:''}`, 'panel');
  let pickN = Math.min(1, maxN);
  bindCount(m, maxN, n => { pickN = n; const g = m.querySelector('#cgo'); if(g && maxN > 0) g.innerHTML = g.innerHTML.replace(/(\d+번 )?(가공|가동) 시작/, `${n}번 $2 시작`); });
  m.querySelector('#cgo').onclick = () => { const n = Math.min(pickN, maxN); if(n < 1) return; for(let k=0;k<n;k++) pay(r.inp); if(b.q === 0) b.t = now() + r.time*1000; b.q += n; sndCoin(); toast(`🛠️ ${it.name}: ${n}번 가공을 시작했어요`); m.close(); afterChange(); };
  const g = m.querySelector('#cget'); if(g) g.onclick = () => { collect(b); m.close(); };
  const wq = m.querySelector('#cquiz'); if(wq) wq.onclick = () => { m.close(); startZoneQuiz(waitZone); };
}
function collect(b){
  const r = itemOf(b.id).recipe; if(b.done < 1) return;
  S.res[r.out] += b.done; S.stats.crafts[r.out] = (S.stats.crafts[r.out]||0) + b.done;
  toast(`${RES[r.out].e} ${RES[r.out].n} +${b.done}`); sndCoin(); b.done = 0; afterChange();
}
function genPanel(b){
  const it = itemOf(b.id), gdef = it.gen;
  const wind = b.id === 'windmill' && S.weather === 'wind';
  const amt = Math.round(gdef.light*(wind?(auroraOn()?3:1.5):1));
  const maxN = Math.min(...Object.entries(gdef.inp).map(([k,v]) => Math.floor(S.res[k]/v)));
  const m = modal(`${panelHead(it, it.desc)}
    ${recipeHTML(gdef.inp, 'light', amt, wind ? (auroraOn()?'🌌 오로라 ×3':'🌬️ 바람 ×1.5') : '한 번 가동할 때')}
    <div class="status"><div class="sbar light"><div style="width:${S.treeLit?100:Math.min(100,S.light/10)}%"></div></div><span>💡 지금 빛 <b>${fmt(S.light)}</b> / 1000</span>${S.treeLit?'<span class="done">⭐ 별 점등 완료</span>':''}</div>
    <div class="acts"><div><div class="lbl">몇 번 가동할까요? <small>(최대 ${maxN}번)</small></div>${segHTML(maxN)}</div>
      <div class="btns"><button class="mbtn big" id="g1" ${maxN<1?'disabled':''}>⚡ 가동하기</button></div></div>
    ${maxN<1?`<div class="note warn">재료가 모자라요.</div>`:''}`, 'panel');
  let pickN = Math.min(1, maxN);
  bindCount(m, maxN, n => { pickN = n; const g = m.querySelector('#g1'); if(g && maxN > 0) g.innerHTML = g.innerHTML.replace(/가동하기( \d+번)?/, `가동하기 ${n}번`); });
  m.querySelector('#g1').onclick = () => {
    const n = Math.min(pickN, maxN); if(n < 1) return;
    for(let k=0;k<n;k++){ pay(gdef.inp); S.light += amt; S.stats.gen[b.id] += amt; if(b.id === 'lantern') S.stats.lanternStreak++; else S.stats.lanternStreak = 0; }
    sndOK(); toast(`💡 빛 +${amt*n}`); m.close(); afterChange();
    if(S.light >= 1000 && !S.treeLit) banner('💡 빛이 1000이 되었어요! 세계수를 눌러 꼭대기 별을 켜요');
  };
}
function treePanel(b){
  if(!S.treeLit){
    const ok = S.light >= 1000;
    const m = modal(`<h2>🌲 잠든 세계수</h2><p style="margin-bottom:10px">별빛 등불과 봄바람 풍차로 빛을 모아 꼭대기 별을 켜 주세요.</p>
      <div class="pbar" style="height:14px"><div style="width:${Math.min(100,S.light/10)}%;background:#fbbf24"></div></div><p style="margin:8px 0 14px;font-weight:800">💡 ${fmt(S.light)} / 1000</p>
      <button class="mbtn" id="lit" ${ok?'':'disabled'}>🌟 꼭대기 별 켜기</button>`);
    m.querySelector('#lit').onclick = () => { m.close(); S.light -= 1000; S.treeLit = true; S.ending = Math.max(S.ending, 2); treeShow = true; afterChange(); treeStarShow(() => endingStar()); };
    return;
  }
  if(S.ending < 3){
    const ok = food() >= 50 && S.res.compost >= 10;
    const m = modal(`<h2>🌟 별이 켜진 세계수</h2><p style="margin-bottom:10px">마지막으로 식량과 거름을 바치면 세계수가 따스한 기운을 되찾을 거예요.</p>
      <p style="line-height:1.8;margin-bottom:12px">🥬 채소 + 🌰 솔방울: <b>${food()}</b> / 50<br>🟤 거름: <b>${S.res.compost}</b> / 10</p>
      <button class="mbtn" id="sun" ${ok?'':'disabled'}>🌸 따스한 기운 불어넣기</button>`);
    m.querySelector('#sun').onclick = () => {
      m.close(); let need = 50; const v = Math.min(vegTotal(), need); payVeg(v); need -= v; S.res.pinecone -= need; S.res.compost -= 10;
      S.ending = 3; afterChange(); endingSun();
    };
    return;
  }
  const mm = modal(`<h2>🌸 꽃봉오리 맺힌 세계수</h2><p>세계수에 꽃봉오리가 맺혔어요. 봄이 오려나 봐요! 씨앗은 바람을 타고 어디로 갔을까요?<br>이제 숲을 마음껏 꾸미고, 업적과 도감을 모아 보세요.</p><button class="mbtn" id="tdeco" style="width:100%;margin-top:14px">🎄 세계수 꾸미기 (전구·오너먼트)</button>`);
  mm.querySelector('#tdeco').onclick = () => { mm.close(); treeDecoPanel(); };
}
function harvest(b){ const cp = cropOf(b.crop.type); b.crop = null; S.res[cp.out] += cp.n; S.stats.harvest++; S.stats.cropKinds[cp.id] = 1; sndCoin(); toast(`${RES[cp.out].e} ${cp.name} +${cp.n}`); }
function bulkHarvest(){
  let v = 0, c = 0; const got = {};
  S.buildings.forEach(b => { if(b.id==='greenhouse' && b.crop && b.crop.prog >= 100){ const cp = cropOf(b.crop.type); b.crop = null; S.res[cp.out] += cp.n; S.stats.harvest++; S.stats.cropKinds[cp.id] = 1; v += cp.n; got[cp.out] = (got[cp.out]||0) + cp.n; } if(b.id==='evergreen' && b.cones>0){ c += b.cones; b.cones = 0; } });
  S.res.pinecone += c; S.stats.cones += c;
  if(v + c === 0) return toast('🛖 지금은 거둘 것이 없어요');
  S.stats.bulk++; sndCoin(); toast(`🛖 한 번에 수확! ${Object.entries(got).map(([k,n]) => RES[k].e + n).join(' ')} 🌰${c}`); afterChange();
}


// ---------- 날씨 오르골 ----------
function pickW(list){ const tot = list.reduce((a,x)=>a+(x.w||1),0); let r = Math.random()*tot; for(const x of list){ r -= (x.w||1); if(r < 0) return x; } return list[0]; }
const auroraOn = () => S.aurora && now() < S.aurora;
function orgelPanel(b){
  const it = itemOf(b.id), ok = canPay(ORGEL_COST);
  const reel = (id, sym, name) => `<div class="reel" id="${id}"><div class="rs">${sym}</div><div class="rn">${name}</div></div>`;
  const m = modal(`${panelHead(it, it.desc)}
    <div class="orgel"><div class="reels">${reel('r-time','🌙','시간')}${reel('r-weather','✨','날씨')}${reel('r-bonus','🎵','보너스')}</div>
    <div class="why" id="o-why">태엽을 감으면 음악이 흐르며 다이얼이 돌아가요 🎶</div></div>
    <div class="note">🌟 대박 조합: <b>밤 + 맑음 + 별똥별</b> → 별똥별 소나기 · <b>밤 + 바람 + 30초 연장</b> → 오로라 밤</div>
    <div class="acts"><div class="lbl">한 번 감는 데 ${RES.cloud.e} 구름 2개 <small>(가진 것 ${S.res.cloud})</small></div>
      <div class="btns"><button class="mbtn big" id="o-go" ${ok?'':'disabled'}>🎶 태엽 감기</button></div></div>`, 'panel');
  m.querySelector('#o-go').onclick = () => spinOrgel(m);
}
function spinOrgel(m){
  if(!canPay(ORGEL_COST)) return toast('구름이 모자라요. 구름 공방에서 만들 수 있어요', 'warn');
  pay(ORGEL_COST); S.stats.spins++;
  const btn = m.querySelector('#o-go'); btn.disabled = true; m.querySelector('#o-why').textContent = '🎶 띠리링~ 다이얼이 돌아가요...';
  const res = {time:pickW(ORGEL_REELS.time), weather:pickW(ORGEL_REELS.weather), bonus:pickW(ORGEL_REELS.bonus)};
  const melody = [784,988,1175,988,784,659,784,988,1175,1319,1175,988];
  melody.forEach((f,i) => beep(f,.22,'triangle',.05,i*.17));
  ['time','weather','bonus'].forEach((key,idx) => {
    const el = m.querySelector('#r-'+key), list = ORGEL_REELS[key]; let k = 0;
    el.classList.add('spin');
    const iv = setInterval(() => { const x = list[k++ % list.length]; el.querySelector('.rs').textContent = x.e; }, 90);
    setTimeout(() => { clearInterval(iv); el.classList.remove('spin'); el.classList.add('hit'); el.querySelector('.rs').textContent = res[key].e; el.querySelector('.rn').textContent = res[key].n; beep(1319,.12,'sine',.06); if(idx === 2) finishOrgel(m, res); }, 900 + idx*600);
  });
}
function finishOrgel(m, res){
  setPhase(res.time.k === 'night'); S.weather = res.weather.k; S.stats.weatherSeen[S.weather] = 1;
  let dur = 120e3; if(res.bonus.k === 'ext') dur += 30e3; S.weatherAt = now() + dur;
  let msg = `${res.time.e} ${res.time.n} · ${WEATHER[S.weather].e} ${WEATHER[S.weather].n}`, big = '';
  if(res.bonus.k === 'star'){ nextShootAt = 0; msg += ' · 🌠 별똥별이 곧 떨어져요!'; }
  if(S.night && S.weather === 'clear' && res.bonus.k === 'star'){ S.shower = now() + 30e3; S.stats.jackpots++; big = '🌠 대박! 별똥별 소나기가 30초 동안 쏟아져요!'; }
  if(S.night && S.weather === 'wind' && res.bonus.k === 'ext'){ S.aurora = S.weatherAt; S.stats.jackpots++; big = '🌌 대박! 오로라 밤 · 모든 날씨 보너스 2배!'; }
  m.querySelector('#o-why').innerHTML = `<b>${msg}</b><br>${ORGEL_WHY[res.time.k]} ${ORGEL_WHY[S.weather]}` + (big ? `<div class="jack">${big}</div>` : '');
  const btn = m.querySelector('#o-go'); btn.disabled = !canPay(ORGEL_COST); btn.textContent = '🎶 한 번 더 감기';
  if(big) sndFan();
  afterChange();
}

// ---------- 퀴즈 ----------
let session = null;
// ⚠️ 임시 테스트 모드: 객관식 정답은 항상 1번, 주관식은 1을 써도 정답. 배포 전에 false로!
const TEST_EASY = true;
function shuffledQ(q){ const idx = TEST_EASY ? [q.a, ...q.o.map((_,i)=>i).filter(i => i !== q.a)] : q.o.map((_,i)=>i).sort(()=>Math.random()-.5); return {q:q.q, o:idx.map(i=>q.o[i]), a:idx.indexOf(q.a), exp:q.exp}; }
const bags = {};
// 돌발 퀴즈는 OX (시즌 1 잡초 퀴즈처럼). 문제은행 OX가 없으면 객관식으로
const oxBags = {};
function nextOX(zone){
  const pool = typeof OX_QUIZ !== 'undefined' && OX_QUIZ[zone]; if(!pool || !pool.length) return nextQ(zone);
  if(!oxBags[zone] || !oxBags[zone].length) oxBags[zone] = pool.slice().sort(() => Math.random()-.5);
  const x = oxBags[zone].pop(), a = TEST_EASY ? 0 : (x.a ? 0 : 1);
  return {ox:true, q:x.q, o:['O (맞아요)','X (아니에요)'], a, exp:x.exp};
}
function nextQ(zone){ if(!bags[zone] || !bags[zone].length) bags[zone] = QUIZZES[zone].slice().sort(()=>Math.random()-.5); return shuffledQ(bags[zone].pop()); }
const STREAK_GOLD = 10; // 구역 퀴즈 5연속 정답마다 골드
function startZoneQuiz(zone){ session = {zone, streak:0, solved:0, got:0, gold:0}; askZone(); }
function askZone(){
  const z = ZONES[session.zone], q = nextQ(session.zone);
  const m = modal(`<div class="q-meta" style="--zbg:${z.bg}"><span>${z.e} ${z.name} · ${z.unit}</span><span>🔥 연속 ${session.streak} · 이번에 ${RES[z.res].e}${session.got} 🪙${session.gold}</span></div>
    <div class="q-text">${q.q}</div><div class="q-opts">${q.o.map((o,i)=>`<button class="q-opt" data-i="${i}"><i class="ol">${'ABCD'[i]}</i>${o}</button>`).join('')}</div>
    <div class="row" style="margin-top:14px"><span class="spacer"></span><button class="mbtn sub" id="qexit">🚪 그만 풀기</button></div>`, 'quiz', () => { session = null; render(); });
  m.querySelector('#qexit').onclick = () => m.close();
  m.querySelectorAll('.q-opt').forEach(btn => btn.onclick = () => {
    const sel = +btn.dataset.i;
    m.querySelectorAll('.q-opt').forEach((x,i) => { x.disabled = true; if(i===q.a) x.classList.add('correct'); else if(i===sel) x.classList.add('wrong'); });
    if(sel === q.a){
      sndOK(); const zone = session.zone;
      S.quiz[zone]++; session.streak++; session.solved++; S.stats.correct++; S.stats.zoneBest = Math.max(S.stats.zoneBest, session.streak);
      let amt = Math.random() < .8 ? 1 : 2;
      if((zone===1 && S.weather==='clear' && S.night) || (zone===4 && S.weather==='snow')) amt *= 2;
      if(auroraOn()) amt *= 2;
      if(zone === 1 && S.night) S.stats.nightStar++;
      let gold = 0;
      if(session.streak % 5 === 0){ amt += 2; gold = STREAK_GOLD; sndFan(); toast(`⚡ 5연속 정답 보너스! ${RES[z.res].e} +2 🪙+${STREAK_GOLD}`, 'gold'); if(zone === 4 && S.questStep === qAt('q_z4')) S.z4combo = true; }
      S.res[z.res] += amt; session.got += amt; S.gold += gold; session.gold += gold;
      afterChange(false);
      setTimeout(() => { if(!session) return; m.remove(); askZone(); }, 380);
    } else {
      sndNo(); session.streak = 0;
      setTimeout(() => { m.remove(); explain(q, () => { if(session) askZone(); }); }, 300);
    }
  });
}
function explain(q, next){
  const m = modal(`<h2>❌ 아쉬워요!</h2><p style="font-size:15px;margin-bottom:8px">정답: <b>${q.o[q.a]}</b></p><p style="line-height:1.7;margin-bottom:14px;word-break:keep-all">${q.exp}</p><button class="mbtn" id="nx">다음 문제 ▶</button>`, '', () => { if(next && !m._n) { session = null; render(); } });
  m.querySelector('#nx').onclick = () => { m._n = true; m.remove(); next && next(); };
}

// ---------- 별똥별 / 새 쪽지 ----------
let shoot = null, nextShootAt = now() + rnd(50e3, 80e3);
function spawnShoot(){
  const el = $('#shoot'), night = S.night;
  const fxk = night ? 'fx_shootstar' : 'fx_birdnote';
  if(typeof ART_DATA !== 'undefined' && ART_DATA[fxk]) el.querySelector('.core').innerHTML = `<img class="fxs ${night?'n':'d'}" src="${ART_DATA[fxk]}" alt="">`; else el.querySelector('.core').textContent = night ? '🌠' : '🐦';
  el.querySelector('.tail').style.display = night ? '' : 'none';
  const W = innerWidth, H = innerHeight;
  shoot = {t0:now(), dur:night?5200:6500, x0:W*rnd(.25,.45), y0:H*.14, x1:W*rnd(.7,.92), y1:H*rnd(.22,.34), night};
  el.classList.remove('hidden');
}
function hideShoot(){ shoot = null; $('#shoot').classList.add('hidden'); }
function animShoot(){
  if(shoot){
    const k = (now() - shoot.t0)/shoot.dur, el = $('#shoot');
    if(k >= 1){ hideShoot(); }
    else { const x = shoot.x0 + (shoot.x1-shoot.x0)*k, y = shoot.y0 + (shoot.y1-shoot.y0)*k + (shoot.night?0:Math.sin(k*20)*6); el.style.left = (x-45)+'px'; el.style.top = (y-30)+'px'; el.style.opacity = k > .85 ? (1-k)/.15 : 1; }
  }
  requestAnimationFrame(animShoot);
}
function catchShoot(){
  if(!shoot) return; const wasNight = shoot.night, inShower = shoot.shower; hideShoot();
  const zone = 1 + Math.floor(Math.random()*4), q = nextOX(zone);
  const m = modal(`<div class="q-meta" style="--zbg:${wasNight?'linear-gradient(120deg,#1e1b4b,#4c1d95 60%,#a855f7)':'linear-gradient(120deg,#0ea5e9,#38bdf8 60%,#7dd3fc)'}"><span>${wasNight?'🌠 별똥별 OX 퀴즈':'🐦✉️ 새가 물어 온 OX 쪽지'} · ${ZONES[zone].unit}</span><span>🔥 연속 ${S.stats.starStreak}</span></div>
    <div class="q-text">${q.q}</div><div class="q-opts ox">${q.ox ? `<button class="q-opt oxo" data-i="0"><b>O</b><small>맞아요</small></button><button class="q-opt oxx" data-i="1"><b>X</b><small>아니에요</small></button>` : q.o.map((o,i)=>`<button class="q-opt" data-i="${i}"><i class="ol">${'ABCD'[i]}</i>${o}</button>`).join('')}</div>`, 'quiz');
  m.querySelectorAll('.q-opt').forEach(btn => btn.onclick = () => {
    const sel = +btn.dataset.i;
    m.querySelectorAll('.q-opt').forEach((x,i) => { x.disabled = true; if(i===q.a) x.classList.add('correct'); else if(i===sel) x.classList.add('wrong'); });
    if(sel === q.a){
      sndFan(); S.stats.stars++; S.stats.starStreak++; S.stats.starBest = Math.max(S.stats.starBest, S.stats.starStreak);
      const r = ZONES[zone].res; S.res[r] += 2; S.gold += 20; if(inShower){ S.res.starlight += 5; toast('🌠 소나기 보너스 ✨+5'); }
      toast(`${wasNight?'🌠':'✉️'} 정답! 🪙20 ${RES[r].e}+2`, 'gold'); afterChange();
      setTimeout(() => m.close(), 700);
    } else { sndNo(); S.stats.starStreak = 0; setTimeout(() => { m.remove(); explain(q, null); }, 300); }
  });
}

// ---------- 하늘 ----------
function renderSky(){
  const sky = $('#sky'); const W = innerWidth, H = innerHeight; sky.setAttribute('viewBox', `0 0 ${W} ${H}`); sky.innerHTML = '';
  const stage = skyStage(), scr = $('#scr-forest');
  const newYear = stage === 3;
  const defs = sv('defs', {}, sky);
  const gD = sv('g', {id:'sky-day'}, sky), gN = sv('g', {id:'sky-night'}, sky);
  const rg = (id, stops) => { const g = sv('radialGradient', {id}, defs); stops.forEach(([o,c,a]) => sv('stop', {offset:o, 'stop-color':c, 'stop-opacity':a}, g)); };
  rg('sk-glow', [['0%','#fff',.9],['35%','#dbeafe',.35],['100%','#dbeafe',0]]);
  rg('sk-gold', [['0%','#fff7d6',1],['40%','#fde68a',.45],['100%','#fde68a',0]]);
  rg('sk-moon', [['0%','#fffdf2',.55],['55%','#e0e7ff',.12],['100%','#e0e7ff',0]]);
  rg('sk-band', [['0%','#c7d2fe',.22],['60%','#a5b4fc',.07],['100%','#a5b4fc',0]]);
  rg('sk-sun', [['0%','#fff3c4',1],['45%','#ffd27a',.75],['100%','#ffb36b',0]]);
  rg('sk-cloud', [['0%','#fff',.95],['70%','#f1f6ff',.85],['100%','#e6efff',0]]);
  // 반짝이는 별(네 갈래 빛) 하나 그리기
  const spark = (x, y, size, col='#fff', glow='url(#sk-glow)', tw=true, delay=0) => {
    const o = sv('g', {transform:`translate(${x} ${y})`}, gN);
    const g = sv('g', {class: tw ? 'twk' : '', style:`animation-delay:${delay}s`}, o);
    sv('circle', {r:size*2.6, fill:glow}, g);
    const l = size*2.2, t = size*.32;
    sv('path', {d:`M0 ${-l} L${t} ${-t} L${l} 0 L${t} ${t} L0 ${l} L${-t} ${t} L${-l} 0 L${-t} ${-t} Z`, fill:col}, g);
    sv('circle', {r:size*.45, fill:'#fff'}, g);
    return g;
  };
  if(!newYear){ // 낮: 해와 흰 구름
    sv('circle', {cx:W*.88, cy:H*.13, r:90, fill:'url(#sk-sun)', opacity:.8}, gD);
    sv('circle', {cx:W*.88, cy:H*.13, r:30, fill:'#fff6da'}, gD);
    [[.28,.16,1],[.58,.10,.8],[.78,.24,.7]].forEach(([x,y,k]) => { const g = sv('g', {transform:`translate(${W*x} ${H*y}) scale(${k})`, opacity:.9}, gD);
      [[-46,8,40,20],[0,0,56,30],[44,8,40,20],[-14,-14,34,24],[20,-12,30,20]].forEach(([cx,cy,rx,ry]) => sv('ellipse', {cx, cy, rx, ry, fill:'url(#sk-cloud)'}, g)); });
  } else { // 마지막 단계: 따스한 햇살
    sv('circle', {cx:W*.5+48, cy:H*.98, r:230, fill:'url(#sk-sun)', opacity:.9}, gD);
    sv('circle', {cx:W*.5+48, cy:H*.98, r:100, fill:'#ffe3a1'}, gD);
  }
  let seed = 11; const r = () => (seed = (seed*9301+49297)%233280)/233280;
  // 은하수: 아주 옅은 대각선 띠
  for(let i=0;i<9;i++){ const t = i/8; sv('ellipse', {cx:W*(.05+.9*t), cy:H*(.55-.45*t), rx:W*.16, ry:H*.09, fill:'url(#sk-band)', transform:`rotate(-28 ${W*(.05+.9*t)} ${H*(.55-.45*t)})`}, gN); }
  // 작은 별: 차가운 흰빛·하늘빛
  const nStars = [130, 200, 120, 200][stage];
  const tints = ['#ffffff','#ffffff','#e0ecff','#dbe7ff','#fff8e1'];
  for(let i=0;i<nStars;i++){ const x = r()*W, y = r()*H*.8, rr = r()*1.1+.35, c = tints[Math.floor(r()*tints.length)];
    sv('circle', {cx:x, cy:y, r:rr, fill:c, opacity:.35+r()*.55, class: i%5===0 ? 'twk' : '', style:`animation-delay:${(r()*3).toFixed(2)}s`}, gN); }
  // 밝은 별: 네 갈래로 반짝
  const nBright = [9, 16, 8, 16][stage];
  for(let i=0;i<nBright;i++) spark(r()*W, 40 + r()*H*.55, 1.6 + r()*1.8, r() < .25 ? '#fff4c2' : '#fff', 'url(#sk-glow)', true, +(r()*3).toFixed(2));
  {
    // 북두칠성과 북극성
    const ox = 140, oy = 150, dip = [[0,30],[40,22],[76,34],[104,56],[150,50],[170,88],[122,96]].map(([x,y])=>[ox+x, oy+y]);
    const known = S.res.constel > 0 || S.stats.crafts.constel > 0;
    const lineCol = known ? 'rgba(199,210,254,.75)' : 'rgba(199,210,254,.22)';
    const ln = (a,b) => sv('line', {x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:lineCol,'stroke-width':1.3,'stroke-dasharray':'3 4','stroke-linecap':'round'}, gN);
    for(let i=0;i<6;i++) ln(dip[i], dip[i+1]); ln(dip[6], dip[3]);
    dip.forEach((p,k) => spark(p[0], p[1], 1.7, '#fff', 'url(#sk-glow)', true, k*.4));
    spark(ox+30, oy-60, 2.6, '#fff1b8', 'url(#sk-gold)', true, .3);
    svgText(gN, ox+68, oy-58, 11, '북극성', {fill:'#fde68a','font-weight':700});
    if(auroraOn()){ [['#34d399',.28,0],['#a78bfa',.22,40],['#22d3ee',.2,80]].forEach(([c,o,dy]) => sv('path', {d:`M0 ${180+dy} C ${W*.25} ${90+dy}, ${W*.5} ${260+dy}, ${W*.75} ${140+dy} S ${W} ${200+dy}, ${W} ${200+dy}`, stroke:c, 'stroke-width':46, fill:'none', opacity:o, style:'filter:blur(10px)'}, gN)); }
    // 초승달: 빛무리 + 마스크로 깎은 달
    const mx = W-120, my = 130;
    sv('circle', {cx:mx, cy:my, r:80, fill:'url(#sk-moon)'}, gN);
    const m = sv('mask', {id:'sk-mask'}, defs); sv('rect', {x:0, y:0, width:W, height:H, fill:'#fff'}, m); sv('circle', {cx:mx+13, cy:my-9, r:24, fill:'#000'}, m);
    sv('circle', {cx:mx, cy:my, r:26, fill:'#fff8e1', mask:'url(#sk-mask)'}, gN);
  }
  applyDaylight();
}

// ---------- 낮과 밤이 저절로 바뀌어요 ----------
// 한 바퀴 5분: 밤 170초 → 새벽 25초 → 낮 80초 → 저녁 25초
const CYC = {night:288, dawn:30, day:227, dusk:30}; const CYC_LEN = CYC.night + CYC.dawn + CYC.day + CYC.dusk; // 초. 밤 음악 3바퀴(1:46×3), 낮 음악 2바퀴(2:08×2)에 맞춤 (새벽·저녁 절반씩 포함)
function cyclePos(){ return (((now() - (S.cycT0||0)) / 1000) % CYC_LEN + CYC_LEN) % CYC_LEN; }
// 초반(별똥별 퀘스트까지)은 망원경탑·별똥별을 배우도록 밤에 머물러요. 그 뒤부터 밤낮이 돌아요.
const nightLock = () => typeof S !== 'undefined' && S.questStep < qAt('q_collector') && !S.treeLit;
function daylight(){
  if(nightLock()) return 0;
  const p = cyclePos(), a = CYC.night, b = a + CYC.dawn, c = b + CYC.day;
  const ease = t => t*t*(3-2*t);
  if(p < a) return 0; if(p < b) return ease((p-a)/CYC.dawn); if(p < c) return 1; return 1 - ease((p-c)/CYC.dusk);
}
function setPhase(night){ S.cycT0 = now() - (night ? 0 : (CYC.night + CYC.dawn)*1000); S.night = night; }
const hex2 = h => [1,3,5].map(i => parseInt(h.slice(i,i+2),16));
const mixc = (a, b, t) => { const A = hex2(a), B = hex2(b); return '#' + A.map((v,i) => Math.round(v + (B[i]-v)*t).toString(16).padStart(2,'0')).join(''); };
const PAL = {night:['#0b1030','#18204a','#2c2a58','#3b3160'], dawnNight:['#141a42','#3a3570','#9a5a7a','#f0a36b'],
  dusk:['#2a2f6b','#6a5a9a','#e39a8f','#ffcf9a'], day:['#7fb4e6','#a9cdef','#cfe2f5','#e6f0fa'], newYear:['#3d5ea8','#8aa6d8','#f6c38b','#ffd79a']};
function applyDaylight(){
  const dl = daylight(), stage = skyStage(), scr = $('#scr-forest');
  const nightP = stage === 2 ? PAL.dawnNight : PAL.night, dayP = stage === 3 ? PAL.newYear : PAL.day;
  const col = dl < .5 ? nightP.map((c,i) => mixc(c, PAL.dusk[i], dl*2)) : PAL.dusk.map((c,i) => mixc(c, dayP[i], dl*2-1));
  scr.style.background = `linear-gradient(180deg,${col[0]} 0%,${col[1]} 45%,${col[2]} 80%,${col[3]} 100%)`;
  const gN = $('#sky-night'), gD = $('#sky-day');
  if(gN) gN.setAttribute('opacity', Math.max(0, 1 - dl*1.6).toFixed(3));
  if(gD) gD.setAttribute('opacity', Math.max(0, dl*1.4 - .4).toFixed(3));
  const tint = $('#nighttint'); if(tint) tint.style.opacity = ((1 - dl) * .55).toFixed(3);
}
// ---------- 배경음악 ----------
// 숲 밤/숲 낮/탐험·퀴즈/이야기 4곡. 화면에 맞춰 천천히 바꿔 틀고, 퀴즈 중엔 소리를 줄여요.
const BGM = {on: true, started: false, el: {}, cur: null, vol: .32};
try{ BGM.on = localStorage.getItem('sciforest2_bgm') !== 'off'; }catch(e){}
function bgmWant(){
  if(document.getElementById('story') || document.getElementById('ending')) return 'story';
  if(screen === 'forest') return S.night ? 'night' : 'day';
  return 'explore';
}
function bgmTick(){
  if(!BGM.started || typeof BGM_DATA === 'undefined') return;
  if(document.hidden){ Object.values(BGM.el).forEach(a => { if(!a.paused) a.pause(); }); return; } // 다른 앱·탭으로 가면 멈춰요
  const want = BGM.on ? bgmWant() : null;
  const duck = document.querySelector('#modals .quiz') ? .45 : 1;
  if(want && !BGM.el[want] && BGM_DATA[want]){ const a = new Audio(BGM_DATA[want]); a.loop = true; a.volume = 0; BGM.el[want] = a; }
  Object.entries(BGM.el).forEach(([k,a]) => {
    const target = k === want ? BGM.vol*duck : 0;
    const v = a.volume + Math.sign(target - a.volume)*Math.min(.012, Math.abs(target - a.volume));
    a.volume = Math.max(0, Math.min(1, v));
    if(target > 0 && a.paused) a.play().catch(()=>{});
    if(target === 0 && a.volume === 0 && !a.paused){ a.pause(); if(k !== 'explore') a.currentTime = 0; }
  });
}
function bgmButton(){ const b = $('#bgm-btn'); if(b) b.classList.toggle('off', !BGM.on); }
function setupBgm(){
  const start = () => { BGM.started = true; bgmTick(); };
  document.addEventListener('pointerdown', start, {once:true, capture:true});
  const b = $('#bgm-btn'); if(b) b.onclick = e => { e.stopPropagation(); BGM.on = !BGM.on; try{ localStorage.setItem('sciforest2_bgm', BGM.on ? 'on' : 'off'); }catch(e){} bgmButton(); toast(BGM.on ? '🎵 배경음악을 켰어요' : '배경음악을 껐어요'); };
  bgmButton(); setInterval(bgmTick, 100);
  document.addEventListener('visibilitychange', () => { if(document.hidden) Object.values(BGM.el).forEach(a => a.pause()); else bgmTick(); });
}

function cycleTick(){
  if(nightLock()) S.cycT0 = now(); // 풀리면 밤의 처음부터 시작
  const night = daylight() < .5;
  if(night !== S.night){
    S.night = night; hideShoot();
    if(screen === 'forest') toast(night ? '🌙 밤이 되었어요. 망원경탑이 일하고 별똥별이 떨어져요' : '☀️ 해가 떴어요. 온실 채소가 2배 빨리 자라요');
    afterChange(false);
  }
  if(screen === 'forest') applyDaylight();
}

// ---------- 상단 바·레일 ----------
function renderTop(){
  $('#t-name').textContent = S.name || '내 숲';
  $('#t-gold').textContent = fmt(S.gold);
  $('#t-env').textContent = fmt(envScore());
  $('#t-light').textContent = S.treeLit ? '🌟 별 점등 완료' : `💡 빛 ${fmt(S.light)}/1000`;
  $('#t-lightbar').style.width = (S.treeLit ? 100 : Math.min(100, S.light/10)) + '%';
  const q = curQuest();
  if(q){
    const [c,m] = q.p();
    $('#q-title').textContent = `📜 Q${S.questStep}. ${q.t}`;
    $('#q-goal').textContent = `${fmt(c)}/${fmt(m)}`;
    $('#q-bar').style.width = (m ? c/m*100 : 0) + '%';
    $('#q-reward').textContent = q.rw && Object.keys(q.rw).length ? '보상 ' + rewardText(q.rw) : '';
    const ready = !q.deliver && S.qReady;
    $('#quest').classList.toggle('ready', ready);
    $('#deliver').textContent = ready ? '🎁 보상 받기' : '납품!';
    $('#deliver').classList.toggle('hidden', !q.deliver && !ready);
    if(ready) $('#q-goal').textContent = '완료!';
    let needs = q.deliver ? Object.entries(q.deliver) : (q.need ? q.need() : []);
    if(needs.length) $('#q-need').innerHTML = '필요 ' + needs.map(([k,v]) => { const have = amt(k); const lab = k==='gold' ? '🪙 골드' : `${RES[k].e} ${RES[k].n}`; return `<span class="n ${have>=v?'ok':''}">${lab} ${fmt(have)}/${fmt(v)}</span>`; }).join('') + `<span style="margin-left:4px;overflow:hidden;text-overflow:ellipsis">${q.d}</span>`;
    else $('#q-need').textContent = q.d;
  } else {
    $('#q-title').textContent = '🌸 자유 플레이'; $('#q-goal').textContent = ''; $('#q-bar').style.width = '100%'; $('#q-reward').textContent = '';
    $('#quest').classList.remove('ready'); $('#deliver').classList.add('hidden'); $('#q-need').textContent = '업적, 동물 도감, 사치품을 모으며 나만의 숲을 꾸며 보세요.';
  }
  $('#tg-night').classList.toggle('on', S.night); $('#tg-day').classList.toggle('on', !S.night);
  const s = skyStage();
  $('#sky-dots').innerHTML = [0,1,2,3].map(i => `<span class="dot ${i<s?'on':''} ${i===s?'cur':''}"></span>`).join('');
  $('#sky-name').textContent = SKY_STAGES[s];
  const w = WEATHER[S.weather]; $('#wx').textContent = auroraOn() ? '🌌 오로라 밤 · 보너스 2배' : (S.shower && now() < S.shower) ? '🌠 별똥별 소나기!' : `${w.e} ${w.n}${S.weather!=='calm'?' · '+w.tip:''}`;
  const ready = ACHS.filter(a => S.achs[a.id] === 'ready').length;
  $('#bdg-ach').textContent = ready; $('#bdg-ach').classList.toggle('hidden', !ready);
  // 가방 배지: 가방을 연 뒤로 새로 들어온 것만 세요 (확인한 건 안 세요)
  const seen = S.bagSeen || {}; Object.keys(seen).forEach(k => { if((S.stored[k]||0) < seen[k]) seen[k] = S.stored[k]||0; }); const st = Object.entries(S.stored).reduce((a,[k,n]) => a + Math.max(0, n - (seen[k]||0)), 0);
  $('#bdg-bag').textContent = st; $('#bdg-bag').classList.toggle('hidden', !st);
}

// ---------- 탐험 지도 ----------
function renderExplore(){
  const wrap = $('#exmap'); wrap.innerHTML = '';
  const W = 1100, H = 520;
  const svg = sv('svg', {viewBox:`0 0 ${W} ${H}`, preserveAspectRatio:'xMidYMid meet', style:'width:100%;height:100%'}, wrap);
  const defs = sv('defs', {}, svg);
  const lg = (id, stops, x2='0', y2='1') => { const g = sv('linearGradient', {id, x1:0, y1:0, x2, y2}, defs); stops.forEach(([o,c,a]) => sv('stop', {offset:o, 'stop-color':c, 'stop-opacity':a??1}, g)); };
  const rg = (id, stops) => { const g = sv('radialGradient', {id}, defs); stops.forEach(([o,c,a]) => sv('stop', {offset:o, 'stop-color':c, 'stop-opacity':a??1}, g)); };
  lg('sea', [['0%','#1b2558'],['100%','#0e1638']]);
  lg('land', [['0%','#f4f7ff'],['100%','#d9e2f5']]);
  lg('wood', [['0%','#7a5636'],['100%','#4a3220']]);
  lg('pond', [['0%','#7fe0d6'],['100%','#2f9c9c']]);
  lg('ice', [['0%','#e6f8ff'],['100%','#9fd8f0']]);
  rg('homeglow', [['0%','#fff3b0',.8],['100%','#fff3b0',0]]);
  rg('fog', [['0%','#eef2ff',.97],['70%','#e3e8f8',.9],['100%','#e3e8f8',0]]);
  const blur = sv('filter', {id:'soft', x:'-30%', y:'-30%', width:'160%', height:'160%'}, defs); sv('feGaussianBlur', {stdDeviation:6}, blur);
  const T = (x, y, s, t, ex={}) => svgText(svg, x, y, s, t, ex);
  const MAPART = typeof ART_DATA !== 'undefined' && ART_DATA.map_bg;
  if(MAPART){
    // 그림 지도: 배경 한 장 + 장소 그림
    sv('image', {href:ART_DATA.map_bg, x:0, y:0, width:W, height:H, preserveAspectRatio:'xMidYMid slice'}, svg);
    sv('circle', {cx:550, cy:270, r:120, fill:'url(#homeglow)', opacity:.7}, svg);
    LMEL = {};
    const lm = (key, x, y, size) => { if(!ART_DATA[key]) return; const d = ART_DIM[key] || [1,1], k = size / Math.max(d[0], d[1]);
      LMEL[key] = sv('image', {href:ART_DATA[key], x:x - d[0]*k/2, y:y - d[1]*k, width:d[0]*k, height:d[1]*k, class:'lm', style:'cursor:pointer'}, svg); };
    lm('map_home', 550, 300, 175);
    [[1,175,215],[2,410,140],[3,700,145],[4,955,215]].forEach(([z,x,y]) => lm('map_z'+z, x, y, 150));
    lm('map_eco', 225, 440, 150); lm('map_chal', 550, 462, 140); lm('map_arcade', 870, 440, 140); lm('map_compass', 1040, 488, 80);
  } else {
  // 바다
    sv('rect', {x:0, y:0, width:W, height:H, rx:22, fill:'url(#sea)'}, svg);
    let sd = 7; const r = () => (sd = (sd*9301+49297)%233280)/233280;
    for(let i=0;i<70;i++) sv('circle', {cx:r()*W, cy:r()*H, r:r()*1.3+.3, fill:'#fff', opacity:.15+r()*.35}, svg);
    for(let i=0;i<14;i++){ const x = r()*W, y = r()*H; sv('path', {d:`M${x} ${y} q8 -6 16 0 t16 0`, stroke:'rgba(180,200,255,.25)', 'stroke-width':2, fill:'none'}, svg); }
    // 섬 모양
    const cx = 550, cy = 268, pts2 = [];
    for(let k=0;k<64;k++){ const a = k/64*Math.PI*2; const n = 1 + .05*Math.sin(a*3+1) + .035*Math.sin(a*7) + .02*Math.sin(a*13+2); pts2.push([cx + Math.cos(a)*505*n, cy + Math.sin(a)*228*n]); }
    const path = pts2.map((p,i) => { const q = pts2[(i+1)%pts2.length]; return (i?'':`M${(p[0]+q[0])/2},${(p[1]+q[1])/2} `) + `Q${q[0]},${q[1]} ${(q[0]+pts2[(i+2)%pts2.length][0])/2},${(q[1]+pts2[(i+2)%pts2.length][1])/2}`; }).join(' ') + 'Z';
    sv('path', {d:path, fill:'rgba(120,160,230,.25)', transform:'translate(0,6) scale(1.025) translate(-13.7,-6.7)'}, svg); // 얕은 바다
    sv('path', {d:path, fill:'#5b4636', transform:'translate(0,12)'}, svg); // 절벽
    sv('path', {d:path, fill:'url(#land)', stroke:'#b8c4e6', 'stroke-width':2}, svg);
    // ---- 지형 그림 ----
    const tree = (x, y, s=1, col='#3f6f4e') => { sv('polygon', {points:`${x},${y-26*s} ${x-13*s},${y} ${x+13*s},${y}`, fill:col}, svg); sv('polygon', {points:`${x},${y-26*s} ${x-6*s},${y-14*s} ${x+6*s},${y-14*s}`, fill:'#f4f7ff'}, svg); sv('rect', {x:x-2*s, y, width:4*s, height:5*s, fill:'#6b4a30'}, svg); };
    // 1 별빛 언덕
    [[110,190,95,45,'#b6addf'],[200,175,80,52,'#a79ed6'],[160,205,120,40,'#c4bde8']].forEach(([x,y,rx,ry,c]) => sv('ellipse', {cx:x, cy:y, rx, ry, fill:c}, svg));
    [[120,130],[175,118],[230,140],[95,160],[250,170]].forEach(([x,y],i) => T(x, y, 12+i%2*6, '✦', {fill:'#fde68a'}));
    T(215, 150, 34, '🔭');
    // 2 겨울잠 숲
    for(let i=0;i<16;i++){ const x = 320 + (i%6)*30 + (Math.floor(i/6)%2)*14, y = 85 + Math.floor(i/6)*26; tree(x, y, .85 + (i%3)*.1); }
    T(470, 110, 20, '🦔');
    // 3 거품 온천
    sv('ellipse', {cx:700, cy:118, rx:95, ry:40, fill:'url(#pond)', stroke:'#c9d6f0', 'stroke-width':4}, svg);
    [[670,110],[720,124],[745,104],[690,128]].forEach(([x,y],i) => sv('circle', {cx:x, cy:y, r:4+i%2*3, fill:'none', stroke:'rgba(255,255,255,.8)', 'stroke-width':2}, svg));
    [[660,70],[705,62],[750,72]].forEach(([x,y]) => sv('path', {d:`M${x} ${y+22} q-8 -10 0 -20 t0 -20`, stroke:'rgba(255,255,255,.75)', 'stroke-width':3, fill:'none', 'stroke-linecap':'round'}, svg));
    // 4 눈구름 봉우리
    [[880,200,70,100,'#8e9fc9'],[960,205,85,125,'#7d8fbd'],[1030,210,55,80,'#93a3cc']].forEach(([x,y,w,h,c]) => { sv('polygon', {points:`${x},${y-h} ${x-w},${y} ${x+w},${y}`, fill:c}, svg); sv('polygon', {points:`${x},${y-h} ${x-w*.32},${y-h*.68} ${x-w*.1},${y-h*.74} ${x+w*.1},${y-h*.62} ${x+w*.32},${y-h*.68}`, fill:'#f4f7ff'}, svg); });
    [[910,90],[985,72]].forEach(([x,y]) => { sv('ellipse', {cx:x, cy:y, rx:34, ry:13, fill:'#fff', opacity:.9}, svg); sv('ellipse', {cx:x+18, cy:y-8, rx:20, ry:12, fill:'#fff', opacity:.9}, svg); });
    // 생태 숲
    for(let i=0;i<11;i++){ const x = 160 + (i%4)*42 + (Math.floor(i/4)%2)*20, y = 390 + Math.floor(i/4)*22; sv('circle', {cx:x, cy:y-14, r:15, fill:['#5c9a5a','#4c8a4c','#6aa866'][i%3]}, svg); sv('rect', {x:x-2, y:y-2, width:4, height:8, fill:'#6b4a30'}, svg); }
    T(300, 420, 18, '🐇'); T(140, 430, 18, '🦊'); T(250, 440, 16, '🍄');
    // 혹한 챌린지: 얼음 호수
    sv('ellipse', {cx:550, cy:440, rx:110, ry:34, fill:'url(#ice)', stroke:'#c9e9f7', 'stroke-width':3}, svg);
    [['M500 445 l20 6 l15 -8 l18 10'],['M565 458 l14 -10 l20 4']].forEach(([d]) => sv('path', {d, stroke:'rgba(80,140,190,.6)', 'stroke-width':2, fill:'none'}, svg));
    T(600, 445, 16, '❄️');
    // 게임장: 천막
    [[850,420,1],[905,428,.75]].forEach(([x,y,s]) => {
      sv('polygon', {points:`${x},${y-58*s} ${x-42*s},${y} ${x+42*s},${y}`, fill:'#f5f0e6'}, svg);
      for(let k=-2;k<=1;k+=2) sv('polygon', {points:`${x},${y-58*s} ${x+k*21*s},${y} ${x+(k+1)*21*s},${y}`, fill:'#e25555'}, svg);
      sv('line', {x1:x, y1:y-58*s, x2:x, y2:y-74*s, stroke:'#6b4a30', 'stroke-width':2}, svg);
      sv('polygon', {points:`${x},${y-74*s} ${x+14*s},${y-69*s} ${x},${y-64*s}`, fill:'#fbbf24'}, svg);
    });
    T(800, 430, 18, '✨');
    // 내 숲 마을
    sv('circle', {cx:550, cy:270, r:110, fill:'url(#homeglow)'}, svg);
    [[500,300],[600,300],[525,320],[580,322]].forEach(([x,y]) => { sv('rect', {x:x-14, y:y-14, width:28, height:18, fill:'#9a6b43'}, svg); sv('polygon', {points:`${x-18},${y-14} ${x},${y-30} ${x+18},${y-14}`, fill:'#f4f7ff', stroke:'#b8c4e6'}, svg); sv('rect', {x:x-4, y:y-8, width:8, height:8, fill:'#fde68a'}, svg); });
    T(550, 250, 64, '🌲'); T(550, 208, 20, S.treeLit ? '⭐' : '☆', {fill:'#fde68a'});
    // 나침반
    const cpx = 1040, cpy = 455;
    sv('circle', {cx:cpx, cy:cpy, r:34, fill:'#f3e2bd', stroke:'#4a3220', 'stroke-width':3}, svg);
    sv('polygon', {points:`${cpx},${cpy-28} ${cpx-7},${cpy} ${cpx+7},${cpy}`, fill:'#dc2626'}, svg);
    sv('polygon', {points:`${cpx},${cpy+28} ${cpx-7},${cpy} ${cpx+7},${cpy}`, fill:'#4a3220'}, svg);
    T(cpx, cpy-40, 13, 'N', {fill:'#fde68a','font-weight':900});
  }
  // ---- 장소 ----
  const nodes = [
    {k:'forest',x:550,y:330,t:'🏠 내 숲',s:'돌아가기'},
    ...[1,2,3,4].map((z,i) => ({k:'z'+z,x:[175,410,700,955][i],y:[250,175,180,250][i],t:`${z} ${ZONES[z].name}`,s:`${ZONES[z].unit} · ${RES[ZONES[z].res].e} ${S.res[ZONES[z].res]}`,col:ZONES[z].col})),
    {k:'eco',x:220,y:478,t:'🌳 생태 숲',s:'미니게임·보너스',lock:S.quiz[2]<10,why:'겨울잠 숲 10문제 정답',col:'#5c9a5a',fx:225,fy:410},
    {k:'chal',x:550,y:494,t:'❄️ 혹한 챌린지',s:'주관식 도전',lock:!reached('q_chal'),why:`퀘스트 ${qAt('q_chal')}에서 열려요`,col:'#60a5c8',fx:550,fy:440},
    {k:'arcade',x:870,y:478,t:'🎮 게임장',s:'미니게임 6가지',lock:!S.treeLit,why:'세계수 별을 켜면',col:'#e25555',fx:870,fy:405}
  ];
  // 길
  const paths = sv('g', {}, svg);
  nodes.slice(1).forEach((n,i) => {
    const tx = n.fx ?? n.x, ty = (n.fy ?? n.y) - 20, mx = (550 + tx)/2 + (i%2 ? 40 : -40), my = (270 + ty)/2 + (i%2 ? -30 : 30);
    const d = `M550 285 Q${mx} ${my} ${tx} ${ty}`;
    sv('path', {d, stroke:'rgba(255,255,255,.7)', 'stroke-width':9, fill:'none', 'stroke-linecap':'round', opacity:n.lock?.35:1}, paths);
    sv('path', {d, stroke:'#8b6a45', 'stroke-width':4, fill:'none', 'stroke-dasharray':'1 11', 'stroke-linecap':'round', opacity:n.lock?.35:1}, paths);
  });
  svg.insertBefore(paths, MAPART ? svg.querySelector('.lm') : svg.querySelector('circle[fill="url(#homeglow)"]'));
  // 잠긴 곳 안개
  nodes.filter(n => n.lock).forEach(n => {
    if(MAPART && ART_DATA.map_fog){ const d = ART_DIM.map_fog, k = 220/d[0]; LMEL['fog_'+n.k] = sv('image', {style:'cursor:pointer', href:ART_DATA.map_fog, x:n.fx-d[0]*k/2, y:n.fy-d[1]*k/2-10, width:d[0]*k, height:d[1]*k, opacity:.96}, svg); T(n.fx, n.fy, 26, '🔒'); return; }
    const g = sv('g', {filter:'url(#soft)'}, svg);
    [[0,0,90,55],[-55,10,55,40],[55,8,60,40],[0,-30,60,35]].forEach(([dx,dy,rx,ry]) => sv('ellipse', {cx:n.fx+dx, cy:n.fy+dy, rx, ry, fill:'#eef2ff', opacity:.92}, g));
    T(n.fx, n.fy, 30, '🔒');
  });
  // 표지판
  nodes.forEach(n => {
    const g = sv('g', {class:'mapnode', style:'cursor:pointer'}, svg);
    const tw = Math.max(110, n.t.length*15 + 24), sw = Math.max(110, n.s.length*11 + 20);
    const sub = n.lock ? n.why : n.s;
    const subw = Math.max(sw, sub.length*11 + 20);
    sv('rect', {x:n.x-tw/2, y:n.y-36, width:tw, height:32, rx:16, fill:'rgba(255,255,255,.9)', stroke:'#a9c4e6', 'stroke-width':2}, g);
    if(n.col) sv('circle', {cx:n.x-tw/2+14, cy:n.y-20, r:5, fill:n.col}, g);
    if(n.k === 'forest') sv('rect', {x:n.x-tw/2, y:n.y-36, width:tw, height:32, rx:16, fill:'#5aa9e6', stroke:'#fff', 'stroke-width':2}, g);
    svgText(g, n.x, n.y-19, 15, n.t, {fill: n.k === 'forest' ? '#fff' : '#1f3d6b', 'font-weight':900});
    sv('rect', {x:n.x-subw/2, y:n.y-2, width:subw, height:20, rx:10, fill:n.lock?'rgba(71,85,105,.9)':'rgba(230,240,252,.95)', stroke:n.lock?'none':'#a9c4e6', 'stroke-width':1.2}, g);
    svgRich(g, n.x, n.y+8.5, 11, sub, {fill:n.lock?'#fff':'#2f5f9e', 'font-weight':700});
    const open = () => {
      if(n.lock) return toast('🔒 ' + n.why, 'warn');
      if(n.k === 'forest') return go('forest');
      if(n.k[0] === 'z'){ curZone = +n.k[1]; return go('zone'); }
      go(n.k);
    };
    g.addEventListener('click', open);
    // 표지판뿐 아니라 장소 그림(안개 포함)을 눌러도 이동
    [LMEL[n.k === 'forest' ? 'map_home' : 'map_' + n.k], LMEL['fog_'+n.k]].forEach(el => el && el.addEventListener('click', open));
  });
  T(650, 362, 13, '📍 지금 여기', {fill:'#3a2c20', 'font-weight':800});
}

function renderZone(){
  const z = ZONES[curZone];
  $('#scr-zone').style.background = (typeof ART_DATA !== 'undefined' && ART_DATA['bg_z'+curZone]) ? `linear-gradient(180deg,rgba(8,14,40,.55),rgba(8,14,40,.25) 45%,rgba(8,14,40,.55)),url(${ART_DATA['bg_z'+curZone]}) center/cover` : z.bg;
  $('#zone-name').textContent = `${z.e} ${curZone}구역 · ${z.name}`;
  $('#zone-desc').textContent = `${z.desc} (${z.unit} 단원)`;
  $('#zone-res').textContent = `가진 ${RES[z.res].e} ${RES[z.res].n}: ${S.res[z.res]}개 · 맞힌 문제 ${S.quiz[curZone]}개`;
  let tip = z.tip;
  if(curZone===1 && S.weather==='clear' && S.night) tip = '✨ 지금은 맑은 밤! 별빛을 2배로 모아요';
  if(curZone===4 && S.weather==='snow') tip = '❄️ 지금은 눈 오는 날! 수증기를 2배로 모아요';
  $('#zone-tip').textContent = tip;
}

// ---------- 생태 숲 화면 ----------
function renderEco(){
  const E = S.eco, c = ecoCounts();
  const st = $('#eco-status'); st.className = 'st-' + (E.status||'none'); st.textContent = E.msg || '시작 전 · 생산자부터 들여 보세요';
  $('#eco-tip').textContent = E.good ? '🎁 균형이 좋으면 동물들이 선물을 남겨요 (최대 5개)' : '서식지를 들이거나 치워서 균형을 맞춰요';
  // 동물을 서식지에 나눠 보여 주기
  const c1s = [], c2s = []; E.slots.forEach((s,i) => { if(s && HB[s].role==='c1') c1s.push(i); if(s && HB[s].role==='c2') c2s.push(i); });
  const per = {}; const hn = Math.round(E.h), cn = Math.round(E.c);
  c1s.forEach((i,k) => per[i] = Math.floor(hn/c1s.length) + (k < hn % c1s.length ? 1 : 0));
  c2s.forEach((i,k) => per[i] = Math.floor(cn/c2s.length) + (k < cn % c2s.length ? 1 : 0));
  const sl = $('#eco-slots'); sl.innerHTML = '';
  E.slots.forEach((s,i) => {
    const d = document.createElement('div'); d.className = 'slot' + (s?' full':'');
    if(s){
      const h = HB[s]; let ani = '';
      if(h.role==='c1'||h.role==='c2') ani = h.ani.repeat(Math.min(per[i]||0, 6));
      else if(h.role==='w') ani = h.id==='h_bird' ? (Math.random()<.5?'🦢':'') : h.ani + '💤';
      else if(h.role==='p') ani = E.p > 0 ? (h.id==='h_moss'?'🟩':'🌱').repeat(Math.max(1, Math.min(5, Math.round(E.p/(30*Math.max(1,c.p))*5)))) : '';
      else if(h.role==='d') ani = h.ani || '';
      d.innerHTML = `<span class="role r-${h.role}">${ROLE_NAME[h.role]}</span><span class="hab">${pic(h.id, h.e, 96)}</span><span class="ani">${ani}</span>${h.name}`;
    } else d.innerHTML = '<span style="font-size:22px;opacity:.5">＋</span>빈 자리';
    d.onclick = () => s ? slotPanel(i) : toast('오른쪽 목록에서 서식지를 골라 들여요');
    sl.appendChild(d);
  });
  const Gcap = Math.max(1, 30*c.p);
  $('#g-p').textContent = `${Math.round(E.p)}/${30*c.p}`; $('#gb-p').style.width = (E.p/Gcap*100)+'%';
  $('#g-h').textContent = `${hn}/${3*c.c1}`; $('#gb-h').style.width = (c.c1 ? E.h/(3*c.c1)*100 : 0)+'%';
  $('#g-c').textContent = `${cn}/${2*c.c2}`; $('#gb-c').style.width = (c.c2 ? E.c/(2*c.c2)*100 : 0)+'%';
  $('#g-d').textContent = `${c.d}곳`; $('#gb-d').style.width = Math.min(100, c.d*34)+'%';
  $('#eco-bonus').innerHTML = E.good ? '✅ <b class="okg">보너스 적용 중</b>: 퇴비함 거름 2배, 환경 점수 +100' : '균형이 "좋음"이면 내 숲에 보너스가 생겨요: 퇴비함 거름 2배, 환경 점수 +100';
  $('#eco-gifts').innerHTML = Array.from({length:E.gifts}).map((_,k)=>`<span class="gift" data-k="${k}">🎁</span>`).join('');
  $('#eco-gifts').querySelectorAll('.gift').forEach(g => g.onclick = openGift);
  // 상점
  const shop = $('#eco-shop');
  shop.innerHTML = `<div style="font-weight:900;font-size:14px;margin-bottom:8px">🏕️ 서식지 들이기 <small style="color:var(--muted);font-weight:600">(빈 자리 ${E.slots.filter(x=>!x).length})</small></div>` +
    HABITATS.map(h => `<div class="hb"><span class="ic">${ART[h.id] ? pic(h.id, h.e, 44) : h.e + (h.ani||'')}</span><span class="nm">${h.name} <small>${ROLE_NAME[h.role]} · ${h.desc}</small></span><button data-h="${h.id}" ${S.gold<h.cost||!E.slots.includes(null)?'disabled':''}>🪙${h.cost}</button></div>`).join('');
  shop.querySelectorAll('[data-h]').forEach(b => b.onclick = () => buyHabitat(b.dataset.h));
}
function buyHabitat(id){
  const h = HB[id], i = S.eco.slots.indexOf(null);
  if(i < 0) return toast('빈 자리가 없어요. 서식지를 눌러 치울 수 있어요', 'warn');
  if(S.gold < h.cost) return toast('골드가 부족해요', 'warn');
  S.gold -= h.cost; S.eco.slots[i] = id; sndCoin();
  toast(`${h.e} ${h.name}을(를) 들였어요${h.role==='c1'?' · 먹이가 있으면 동물이 찾아와요':''}`);
  afterChange();
}
function slotPanel(i){
  const h = HB[S.eco.slots[i]];
  if(h.id === 'h_bear'){ S.stats.bearTaps++; toast('🐻💤 쿨쿨... 겨울잠 자는 중이니 깨우지 말아 주세요!'); afterChange(); return; }
  const m = modal(`<div style="text-align:center">${pic(h.id, '', 140)}</div><h2>${h.e} ${h.name}</h2><p style="margin-bottom:6px">${ROLE_NAME[h.role]} · ${h.desc}</p><p style="font-size:13px;margin-bottom:14px;color:#6b5940">치우면 들인 골드의 절반(🪙${Math.floor(h.cost/2)})을 돌려받아요.</p><button class="mbtn sub" id="rm">🧹 치우기</button>`);
  m.querySelector('#rm').onclick = () => { S.eco.slots[i] = null; S.gold += Math.floor(h.cost/2); m.close(); afterChange(); };
}
function lodgePanel(){
  const E = S.eco, c = ecoCounts(), st = E.status === 'good' ? '😊 좋음' : E.status === 'bad' ? '😟 위험' : E.status === 'none' ? '아직 비어 있어요' : '🙂 보통';
  const m = modal(`<div class="pnl-head"><span class="pic">${pic('ecolodge','🏕️',54)}</span><div><h2>🏕️ 생태 관찰소</h2><p>생태 숲 균형: <b>${st}</b> · 생산자 ${c.p} · 소비자 ${c.c1 + (c.c2||0)} · 분해자 ${c.d}</p></div></div>
    <p style="margin:10px 0;font-size:14px">${E.gifts ? `동물들이 놓고 간 선물이 <b>🎁 ${E.gifts}개</b> 있어요!` : E.good ? '균형이 좋으면 동물들이 가끔 선물을 놓고 가요.' : '생태 숲 균형이 "좋음"이면 동물들이 선물을 놓고 가요.'}</p>
    <div class="row" style="gap:8px"><button class="mbtn" id="lg-g" style="flex:1" ${E.gifts?'':'disabled'}>🎁 선물 모두 받기</button><button class="mbtn sub" id="lg-go" style="flex:1">🌳 생태 숲으로 가기</button></div>`, 'panel');
  m.querySelector('#lg-g').onclick = () => { const n = E.gifts; for(let k = 0; k < n; k++) openGift(); m.close(); };
  m.querySelector('#lg-go').onclick = () => { closeModals(); go('eco'); };
}
function openGift(){
  if(S.eco.gifts < 1) return; S.eco.gifts--;
  const r = pick([{gold:40},{gold:60},{leaf:3},{compost:1},{pinecone:2},{gold:30,leaf:2}]);
  give(r); sndCoin(); toast(`🎁 동물들의 선물! ${rewardText(r)}`, 'gold'); afterChange();
}

// 재료가 모자랄 때: 무엇이 얼마나 모자라는지 보여주고, 모으러 갈 곳으로 안내
function whereToGet(k){
  if(k === 'gold') return {t:'🏪 상점에서 자원 팔기', go:() => openShop(), hint:'남는 자원을 팔거나, 퀴즈 5연속 정답·퀘스트 보상으로 모아요'};
  const z = Object.keys(ZONES).find(z => ZONES[z].res === k);
  if(z) return {t:`🗺️ ${ZONES[z].e} ${ZONES[z].name} 퀴즈 풀러 가기`, go:() => { curZone = +z; go('zone'); }, hint:`${ZONES[z].unit} 퀴즈를 맞히면 모여요`};
  const maker = ITEMS.find(i => i.recipe && i.recipe.out === k);
  if(maker){ const b = S.buildings.find(x => x.id === maker.id);
    return b ? {t:`${maker.e} ${maker.name}에서 만들기`, go:() => { go('forest'); craftPanel(b); }, hint:`${maker.name}에서 가공하면 생겨요`}
             : {t:`🛠️ ${maker.name} 먼저 짓기`, go:() => openBuild('craft'), hint:`${maker.name}을(를) 지어야 만들 수 있어요`}; }
  if(k === 'veg' || k.startsWith('v_')) return {t:'🏡 온실에서 채소 기르기', go:() => go('forest'), hint:'온실에 씨앗을 심고 다 자라면 거둬요'};
  if(k === 'pinecone') return {t:'🌲 상록수에서 솔방울 줍기', go:() => go('forest'), hint:'숲의 상록수에 솔방울이 열리면 눌러서 주워요'};
  if(RES[k] && RES[k].buy) return {t:'🏪 상점에서 사기', go:() => openShop(), hint:'상점에서 살 수 있어요'};
  return {t:'🗺️ 탐험하러 가기', go:() => go('explore'), hint:'탐험과 퀘스트에서 모아요'};
}
// 퀘스트 창: 할 일을 보고 바로 하러 가기
// 바로 가기는 처음 퀴즈 퀘스트(Q1~Q4)에만: 그 뒤로는 퀘스트 글을 읽고 스스로 찾아가요
const QUEST_SHORTCUT = ['q_z1','q_z23','q_z4','q_raw'];
function questActions(q){
  if(!QUEST_SHORTCUT.includes(q.id)) return [];
  const acts = [], seen = new Set(), add = (t, go) => { if(!seen.has(t)){ seen.add(t); acts.push({t, go}); } };
  const needs = q.deliver ? Object.entries(q.deliver) : (q.need ? q.need() : []);
  needs.filter(([k,v]) => amt(k) < v).forEach(([k]) => { const w = whereToGet(k); add(w.t, w.go); });
  const d = q.d;
  Object.keys(ZONES).forEach(z => { if(d.includes(ZONES[z].name)) add(`${ZONES[z].e} ${ZONES[z].name} 퀴즈 풀러 가기`, () => { curZone = +z; go('zone'); }); });
  if(d.includes('1차 자원')) add('🗺️ 탐험 지도로 가기', () => go('explore'));
  if(d.includes('상점')) add('🏪 상점 가기', () => openShop());
  if(d.includes('[🏝️ 땅]') || d.includes('섬을')) add('🏝️ 제작소 땅 탭 열기', () => openBuild('land'));
  if(d.includes('[길]')) add('🛤️ 제작소 길 탭 열기', () => openBuild('path'));
  if(d.includes('사치품')) add('💎 제작소 사치품 탭 열기', () => openBuild('lux'));
  [['혹한 챌린지','chal','❄️'],['생태 숲','eco','🌳'],['게임장','arcade','🎮']].forEach(([n,k,e]) => { if(d.includes(n)) add(`${e} ${n} 가기`, () => go(k)); });
  if(d.includes('[농사]')) add('🌾 제작소 농사 탭 열기', () => openBuild('farm'));
  if(d.includes('씨앗을 심')){ const g = S.buildings.find(x => x.id === 'greenhouse'); if(g) add('🏡 온실 열기', () => { go('forest'); tapBuilding(g); }); if(!S.res.seed) add('🏪 상점에서 씨앗 사기', () => openShop()); }
  if(d.includes('환경 점수')) add('🎄 제작소 꾸미기 탭 열기', () => openBuild('deco'));
  if(d.includes('식량') || d.includes('채소를 누르고')) add('🏡 숲의 온실 보기', () => go('forest'));
  if(d.includes('솔방울')) add('🌲 숲의 상록수 보기', () => go('forest'));
  if(d.includes('거름') && !d.includes('퇴비함')){ const b = S.buildings.find(x => x.id === 'compost'); if(b) add('🪱 분해자 퇴비함 열기', () => { go('forest'); tapBuilding(b); }); }
  if(d.includes('빛') && /\d00/.test(d) && !S.treeLit) ['lantern','windmill'].forEach(id => { const b = S.buildings.find(x => x.id === id); if(b) add(`${itemOf(id).e} ${itemOf(id).name} 열기`, () => { go('forest'); tapBuilding(b); }); });
  if(d.includes('별똥별')) add('🌠 숲에서 밤하늘 보기', () => { go('forest'); toast('🌠 별똥별이 밤하늘을 지나가면 눌러요!'); });
  // 이름이 나온 건물: 이미 있으면 눌러서 열고, 없으면 제작소의 그 탭으로
  ITEMS.slice().sort((a,b) => b.name.length - a.name.length).forEach(it => {
    const short = it.name.replace(/^(분해자|별빛|봄바람|잠든|통나무|겨울꽃) /, '');
    if(!(d.includes(it.name) || (short.length >= 2 && d.includes(short)))) return;
    const b = S.buildings.find(x => x.id === it.id);
    const build = /놓|짓|지어|심어|늘려|들여/.test(d) && !/눌러|돌려/.test(d);
    if(b && !build) add(`${it.e} ${it.name} 열기`, () => { go('forest'); tapBuilding(b); });
    else if(it.cat) add(`🛠️ 제작소에서 ${it.name} 찾기`, () => openBuild(it.cat));
  });
  return acts.slice(0, 5);
}
function questPopup(q){
  const acts = questActions(q);
  const m = modal(`<div class="nq"><div class="nq-tag">📜 지금 퀘스트</div><h2>Q${S.questStep}. ${q.t}</h2><p>${q.d}</p>${q.rw && Object.keys(q.rw).length ? `<div class="nq-rw">보상 ${rewardText(q.rw)}</div>` : ''}
    ${acts.length ? `<div class="qacts">${acts.map((a,i) => `<button class="mbtn" data-a="${i}">${a.t} ▶</button>`).join('')}</div>` : ''}</div>`);
  m.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { closeModals(); acts[+b.dataset.a].go(); });
}
function lackPopup(it){
  const lack = Object.entries(it.cost).filter(([k,v]) => amt(k) < v);
  const m = modal(`<h2>${pic(it.id, it.e, 40)} ${it.name}</h2><p style="margin:4px 0 12px;font-size:15px">재료가 조금 모자라요. <b>모으러 가 볼까요?</b></p>
    <div class="lacks">${lack.map(([k,v],i) => { const w = whereToGet(k), have = amt(k), lab = k==='gold' ? '🪙 골드' : `${RES[k].e} ${RES[k].n}`;
      return `<div class="lk"><div class="lk-h"><b>${lab}</b><span>${fmt(have)} / ${fmt(v)} <em>(${fmt(v-have)} 모자라요)</em></span></div><div class="lk-hint">${w.hint}</div><button class="mbtn" data-go="${i}">${w.t} ▶</button></div>`; }).join('')}</div>`);
  m.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { const w = whereToGet(lack[+b.dataset.go][0]); closeModals(); w.go(); });
}

// 농사·꾸미기·사치품은 여러 개를 한꺼번에 사서 차례로 놓을 수 있어요
function buyMany(it){
  const maxN = Math.min(30, ...Object.entries(it.cost).map(([k,v]) => Math.floor(amt(k)/v)));
  const total = n => Object.fromEntries(Object.entries(it.cost).map(([k,v]) => [k, v*n]));
  const m = modal(`<div class="pnl-head"><span class="pic">${pic(it.id, it.e, 54)}</span><div><h2>${it.name}</h2><p>${it.w}×${it.d}칸 · 하나에 ${costText(it.cost)}${it.env?` · 환경 +${it.env}`:''}</p></div></div>
    <div class="lbl" style="margin-top:12px;font-weight:800">몇 개 살까요? <small>(최대 ${maxN}개)</small></div>${segHTML(maxN).replace(/번</g,'개<')}
    <div class="bm-total">모두 <b id="bm-cost">${costText(it.cost)}</b></div>
    <button class="mbtn big" id="bm-go" style="width:100%">🛒 1개 사서 놓기</button>`, 'panel');
  let pick = 1;
  bindCount(m, maxN, n => { pick = n; m.querySelector('#bm-cost').innerHTML = costText(total(n)); m.querySelector('#bm-go').textContent = `🛒 ${n}개 사서 놓기`; });
  m.querySelector('#bm-go').onclick = () => {
    const n = Math.min(pick, maxN); if(n < 1 || !canPay(total(n))) return;
    pay(total(n)); S.stored[it.id] = (S.stored[it.id]||0) + n; sndCoin(); afterChange();
    if(n > 1) toast(`🛒 ${it.name} ${n}개! 숲에 차례로 놓아요 (남은 건 가방에)`);
    startPlacing(it.id);
  };
}

// ---------- 메뉴 모달 ----------
function openBuild(tab='craft'){
  const tabs = [['craft','🏭 가공소'],['power','⚡ 발전'],['farm','🌾 농사'],['deco','🎄 꾸미기'],['path','🛤️ 길'],['land','🏝️ 땅'],['lux','💎 사치품']];
  const m = modal(`<h2>🛠️ 제작소</h2><div class="tabs">${tabs.map(([k,n])=>`<button data-t="${k}" class="${k===tab?'on':''}">${n}</button>`).join('')}</div><div id="bcards"></div>`, 'wide');
  m.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { m.close(); openBuild(b.dataset.t); });
  const box = m.querySelector('#bcards');
  if(tab === 'path'){
    if(!reached('q_path')){ box.innerHTML = `<p>🔒 길은 퀘스트 ${qAt('q_path')}에서 열려요.</p>`; return; }
    box.innerHTML = `<div class="cards">${PATHS.map(p=>`<div class="card"><div class="ic"><span style="display:inline-block;width:50px;height:26px;background:${p.col[0]};transform:skewX(-30deg);border-radius:4px"></span></div><div class="nm">${p.name}</div><div class="ds">드래그해서 칠해요. 무료!</div><button class="mbtn" data-p="${p.id}">칠하기</button></div>`).join('')}</div>`;
    box.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { closeModals(); go('forest'); editMode = true; $('#btn-edit').classList.add('edit-on'); painting = b.dataset.p; updateEditBar(); });
    return;
  }
  if(tab === 'land'){
    const lv = S.land, max = LAND.length-1, next = LAND[lv+1], cost = LAND_COST[lv+1];
    box.innerHTML = `<div class="land"><div class="lsteps">${LAND.map((s,i)=>`<div class="ls ${i<=lv?'on':''} ${i===lv+1?'nx':''}"><b>${s}×${s}</b><small>${i===0?'처음':i<=lv?'완료':'🪙'+fmt(LAND_COST[i])}</small></div>`).join('<i>›</i>')}</div>
      ${lv < max ? `<p>지금 섬: <b>${LAND[lv]}×${LAND[lv]}칸</b> → 넓히면 <b>${next}×${next}칸</b> (테두리가 두 겹씩 늘어나요)</p><button class="mbtn gold big" id="land-go" ${S.gold<cost?'disabled':''}>🏝️ 섬 넓히기 (🪙${fmt(cost)})</button>${S.gold<cost?`<p class="lack">골드가 ${fmt(cost-S.gold)} 모자라요. 자원을 팔거나 퀘스트를 깨서 모아 보세요.</p>`:''}` : `<p>🎉 섬을 가장 넓게(${LAND[max]}×${LAND[max]}칸) 넓혔어요!</p>`}</div>`;
    const lgo = box.querySelector('#land-go');
    if(lgo) lgo.onclick = () => { if(S.gold < cost) return; S.gold -= cost; S.land++; sndFan(); m.close(); afterChange(); go('forest'); banner(`🏝️ 섬이 ${next}×${next}칸으로 넓어졌어요!`); };
    return;
  }
  if(tab === 'lux' && !S.treeLit){ box.innerHTML = '<p>🔒 세계수 꼭대기 별을 켜면 초호화 사치품이 열려요.</p>'; return; }
  const list = ITEMS.filter(i => i.cat === tab);
  box.innerHTML = `<div class="cards">${list.map(it => {
    const lock = it.unlockQ && !reached(it.unlockQ) && !(tab==='lux');
    const ok = canPay(it.cost);
    return `<div class="card ${lock?'lock':''}"><div class="ic">${lock?'🔒':pic(it.id, it.e, 72)}</div><div class="nm">${it.name} <small style="font-weight:600;color:#8b7355">${it.w}×${it.d}칸</small></div><div class="ds">${lock?`퀘스트 ${qAt(it.unlockQ)}에서 열려요`:it.desc}</div><div class="cs">${costText(it.cost)}${it.env?` · 환경 +${it.env}`:''}</div><button class="mbtn ${!ok&&!lock?'lackb':''}" data-b="${it.id}" ${lock?'disabled':''}>${ok||lock?'사서 놓기':'재료 부족 · 모으러 가기'}</button></div>`;
  }).join('')}</div>`;
  box.querySelectorAll('[data-b]').forEach(b => b.onclick = () => {
    const it = IT[b.dataset.b]; if(!canPay(it.cost)) return lackPopup(it);
    if(it.id === 'worldtree' && (has('worldtree') || S.stored.worldtree)) return toast('세계수는 하나뿐이에요', 'warn');
    if(['farm','deco','lux'].includes(it.cat) && it.id !== 'worldtree') return buyMany(it);
    pay(it.cost); S.stored[it.id] = (S.stored[it.id]||0) + 1; sndCoin(); afterChange(); startPlacing(it.id);
  });
}
function openShop(){
  const sellable = Object.keys(RES).filter(k => RES[k].sell > 0);
  const m = modal(`<h2>🪙 상점</h2>
    ${reached('q_green')?`<p style="font-weight:800;margin-bottom:8px">🌱 씨앗 사기</p><div class="cards seeds" style="margin-bottom:14px;grid-template-columns:repeat(6,1fr)">${CROPS.map(cp => { const lock = !cropUnlocked(cp), r = RES[cp.seed]; return `<div class="card ${lock?'lock':''}" style="padding:8px"><div class="nm">${r.n} <small style="font-weight:600">${r.buy}G</small></div><div class="ds" style="font-size:11.5px">${lock?`퀘스트 ${qAt(cp.unlockQ)}에서 열려요`:`가진 것 ${S.res[cp.seed]}개`}</div><div class="row"><button class="mbtn sub" data-b="${cp.seed}" data-n="1" ${lock?'disabled':''}>1개</button><button class="mbtn sub" data-b="${cp.seed}" data-n="10" ${lock?'disabled':''}>10개</button></div></div>`; }).join('')}</div>`:`<p style="margin-bottom:12px;font-size:13px">🔒 씨앗은 퀘스트 ${qAt('q_green')}에서 열려요.</p>`}
    <p style="font-weight:800;margin-bottom:8px">남는 자원 팔기</p>
    <div class="inv">${sellable.map(k => `<div class="it">${RES[k].e} ${RES[k].n}<b>${S.res[k]}</b></div>`).join('')}</div>
    <div class="cards" style="margin-top:10px;grid-template-columns:repeat(6,1fr)">${sellable.map(k => `<div class="card" style="padding:8px"><div class="nm">${RES[k].e} ${RES[k].n} <small style="font-weight:600">${RES[k].sell}G</small></div><div class="row"><button class="mbtn sub" data-s="${k}" data-n="1" ${S.res[k]<1?'disabled':''}>1개</button><button class="mbtn sub" data-s="${k}" data-n="10" ${S.res[k]<10?'disabled':''}>10개</button></div></div>`).join('')}</div>`, 'wide');
  m.querySelectorAll('[data-b]').forEach(el => el.onclick = () => { const k = el.dataset.b, n = +el.dataset.n, cost = RES[k].buy*n; if(S.gold < cost) return toast('골드가 부족해요', 'warn'); S.gold -= cost; S.res[k] += n; S.stats.sells++; sndCoin(); m.close(); afterChange(); openShop(); });
  m.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { const k = b.dataset.s, n = +b.dataset.n; if(S.res[k] < n) return; S.res[k] -= n; S.gold += RES[k].sell*n; S.stats.sells++; sndCoin(); m.close(); afterChange(); openShop(); });
}
function openBag(){
  S.bagSeen = {...S.stored}; save(); setTimeout(render, 0);
  const st = Object.entries(S.stored).filter(([,n]) => n > 0);
  const m = modal(`<h2>🎒 내 가방</h2><div class="inv">${Object.keys(RES).filter(k => !RES[k].virtual).map(k => `<div class="it">${RES[k].e} ${RES[k].n}<b>${S.res[k]}</b></div>`).join('')}</div>
    <p style="font-weight:800;margin:14px 0 8px">📦 보관 중인 건물·장식 ${st.length?'':'(없음)'}</p>
    <div class="cards">${st.map(([id,n]) => { const it = itemOf(id); return `<div class="card"><div class="ic">${pic(it.id, it.e, 72)}</div><div class="nm">${it.name} ×${n}</div><button class="mbtn" data-p="${id}">숲에 놓기</button></div>`; }).join('')}</div>`, 'wide');
  m.querySelectorAll('[data-p]').forEach(b => b.onclick = () => startPlacing(b.dataset.p));
}
// 시즌1과 같은 업적 화면: 정사각형 칸 격자 → 누르면 상세
// 20% 미만 ❓ / 20% 이상 이름 공개(흐린 아이콘 + 작은 !) / 50% 이상 조건·진행도 공개(빛나는 금색 !) / 달성 🎁 / 받음 ✅ + 반짝임
const ACH_COMMENT = {owl:'밤하늘은 내가 지킨다!',polaris:'이제 길 잃을 걱정은 없어요.',chain:'먹고 먹히며 모두가 함께 살아가요.',rabbit:'토끼들아... 풀도 좀 남겨 줘.',bear:'곰: "제발 봄까지만 자게 해 줘..."',worm:'흙을 살리는 진짜 숨은 일꾼!',balloon:'공기를 데우면 둥실~ 부피가 커져요.',bright:'산소가 너무 많아서 눈이 부셔요!',stars:'소원을 몇 개나 빌었나요?',weather:'오늘의 날씨를 전해 드리겠습니다.',umbrella:'구름 부자가 되었네요. 비는 언제 올까?',birds:'철새들의 단골 쉼터가 되었어요.',wish:'열 번 연속이면 소원도 열 개!',snowmen:'숲이 눈사람 마을이 되었어요.',spring:'꽃봉오리가 피면 봄이 와요.',donate:'시즌1의 그 친구가 돌아왔다...!'};
function achIcon(a, cls=''){ const art = ART['t_'+a.id]; return art ? `<img src="${art}" class="${cls}" alt="">` : `<span class="${cls}">${a.e}</span>`; }
function openAch(){
  const m = modal(`<h2 style="text-align:center">🏆 달성 현황</h2><p class="ach-sub">업적을 누르면 자세한 내용이 나타나요.</p><div class="ach-grid"></div>`, 'achm');
  m.querySelector('.ach-grid').innerHTML = ACHS.map(a => {
    const st = S.achs[a.id], p = Math.min(1, a.v()/a.max), done = !!st, hidden = !done && p < .2;
    let inner, badge = '';
    if(hidden) inner = '<span class="q">❓</span>';
    else inner = `<div class="${done?'':'dim'}">${achIcon(a,'ti')}</div>`;
    if(!done && !hidden) badge = p >= .5 ? '<i class="mid gold">!</i>' : '<i class="mid">!</i>';
    if(st === 'ready') badge = '<i class="corner">🎁</i>';
    if(st === 'done') badge = '<i class="corner">✅</i>';
    return `<button class="ach-tile ${st==='ready'?'ready':''} ${st==='done'?'claimed':''}" data-a="${a.id}">${inner}${badge}</button>`;
  }).join('');
  m.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { beep(700,.05); achDetail(b.dataset.a, m); });
}
function achDetail(id, parent){
  const a = ACHS.find(x => x.id === id), st = S.achs[a.id], p = Math.min(1, a.v()/a.max), done = !!st;
  const nameHidden = !done && p < .2, descHidden = !done && p < .5;
  const cur = Math.floor(Math.min(a.v(), a.max)), pct = Math.floor(p*100);
  const reward = `${a.gold?`🪙${a.gold}G + `:''}${a.trophy} 트로피`;
  let html = `<div class="ach-dt"><div class="dico ${done?'':(nameHidden?'':'dim')}">${nameHidden ? '❓' : achIcon(a,'ti')}</div>
    <h2 style="${st==='done'?'color:#b7791f':st==='ready'?'color:#4d7c47':''}">${nameHidden ? '??? (미공개 업적)' : a.title}</h2>`;
  if(nameHidden) html += `<p class="hint">조건을 20% 이상 달성하면 이름이 공개돼요.</p>`;
  else if(descHidden) html += `<p class="hint">??? (50% 달성하면 조건과 진행도가 공개돼요)</p>`;
  else html += `<p class="desc">${a.desc}</p>`;
  if(done && ACH_COMMENT[a.id]) html += `<p class="cmt">"${ACH_COMMENT[a.id]}"</p>`;
  if(st === 'done'){ html += `<p class="ok">✅ 보상 받기 완료</p><button class="mbtn sub" id="ad-rebuy" style="width:100%">🔁 트로피 하나 더 사기 (1,000G)</button>`; }
  else if(st === 'ready'){ html += `<p class="rw">보상: ${reward}</p><button class="mbtn gold big" id="ad-claim" style="width:100%">🎁 보상 받기</button>`; }
  else if(!nameHidden){ html += `<p class="rw">보상: ${reward}</p>${descHidden ? '' : `<div class="apbar"><div style="width:${pct}%"></div><span>${cur} / ${a.max}</span></div>`}`; }
  html += '</div>';
  const m = modal(html, 'achd');
  const c = m.querySelector('#ad-claim');
  if(c) c.onclick = () => { S.achs[a.id] = 'done'; S.gold += a.gold; S.stored['t_'+a.id] = (S.stored['t_'+a.id]||0) + 1; sndFan(); toast(`🏆 ${a.trophy} 트로피가 가방에 들어왔어요!`, 'gold'); m.close(); parent && parent.close(); afterChange(); openAch(); };
  const r = m.querySelector('#ad-rebuy');
  if(r) r.onclick = () => { if(S.gold < 1000) return toast('골드가 부족해요', 'warn'); S.gold -= 1000; S.stored['t_'+a.id] = (S.stored['t_'+a.id]||0) + 1; sndCoin(); toast(`🏆 ${a.trophy} 트로피를 하나 더 샀어요. 가방을 확인하세요`); m.close(); afterChange(false); };
}

// ---------- 혹한 챌린지 ----------
// ---------- 화면 키보드 (두벌식 한글) ----------
// 태블릿 자체 키보드가 올라오면 화면이 줄었다 늘었다 해서, 게임 안 키보드로 입력해요
const HG = {
  CHO:'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', JUNG:'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ', JONG:' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ',
  V2:{'ㅗㅏ':'ㅘ','ㅗㅐ':'ㅙ','ㅗㅣ':'ㅚ','ㅜㅓ':'ㅝ','ㅜㅔ':'ㅞ','ㅜㅣ':'ㅟ','ㅡㅣ':'ㅢ'},
  J2:{'ㄱㅅ':'ㄳ','ㄴㅈ':'ㄵ','ㄴㅎ':'ㄶ','ㄹㄱ':'ㄺ','ㄹㅁ':'ㄻ','ㄹㅂ':'ㄼ','ㄹㅅ':'ㄽ','ㄹㅌ':'ㄾ','ㄹㅍ':'ㄿ','ㄹㅎ':'ㅀ','ㅂㅅ':'ㅄ'}
};
function hangulCompose(keys){
  let out = '', c = null; // c = {cho, jung, jp:[받침 낱자]}
  const isV = k => HG.JUNG.includes(k), isC = k => HG.CHO.includes(k) || HG.JONG.includes(k) && k !== ' ';
  const flush = () => { if(!c) return; if(c.cho && c.jung){ const jong = c.jp.length === 2 ? HG.J2[c.jp.join('')] : (c.jp[0] || ' '); out += String.fromCharCode(0xAC00 + (HG.CHO.indexOf(c.cho)*21 + HG.JUNG.indexOf(c.jung))*28 + HG.JONG.indexOf(jong)); } else out += (c.cho || '') + (c.jung || ''); c = null; };
  for(const k of keys){
    if(isV(k)){
      if(!c) c = {jung:k, jp:[]};
      else if(c.cho && !c.jung) c.jung = k;
      else if(c.jung && !c.jp.length && HG.V2[c.jung + k]) c.jung = HG.V2[c.jung + k];
      else if(c.jp.length){ const mv = c.jp.pop(); flush(); c = {cho:mv, jung:k, jp:[]}; }
      else { flush(); c = {jung:k, jp:[]}; }
    } else if(isC(k)){
      if(c && c.cho && c.jung && !c.jp.length && HG.JONG.includes(k)) c.jp = [k];
      else if(c && c.cho && c.jung && c.jp.length === 1 && HG.J2[c.jp[0] + k]) c.jp.push(k);
      else { flush(); c = {cho:k, jp:[]}; }
    } else { flush(); out += k; }
  }
  flush(); return out;
}
function screenKeyboard(inp, onEnter){
  const SH = {'ㅂ':'ㅃ','ㅈ':'ㅉ','ㄷ':'ㄸ','ㄱ':'ㄲ','ㅅ':'ㅆ','ㅐ':'ㅒ','ㅔ':'ㅖ'};
  const rows = ['1234567890','ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ','ㅁㄴㅇㄹㅎㅗㅓㅏㅣ','⇧ㅋㅌㅊㅍㅠㅜㅡ⌫'];
  const kb = document.createElement('div'); kb.className = 'skb';
  let keys = [], prefix = '', shift = false;
  const draw = () => { kb.innerHTML = rows.map(r => `<div class="skr">${[...r].map(k => { const v = shift && SH[k] ? SH[k] : k; return `<button class="skk ${k==='⇧'?'sh'+(shift?' on':''):''} ${k==='⌫'?'bs':''} ${/\d/.test(k)?'num':''}" data-k="${v}">${v}</button>`; }).join('')}</div>`).join('') + `<div class="skr"><button class="skk sp" data-k=" ">띄어쓰기</button><button class="skk ok" data-k="⏎">확인 ✓</button></div>`; };
  const sync = () => { inp.value = prefix + hangulCompose(keys); };
  kb.addEventListener('pointerdown', e => {
    const b = e.target.closest('.skk'); if(!b) return; e.preventDefault();
    const k = b.dataset.k; beep(880, .025, 'sine', .025);
    if(k === '⇧'){ shift = !shift; draw(); return; }
    if(k === '⌫'){ if(keys.length) keys.pop(); else prefix = prefix.slice(0, -1); }
    else if(k === '⏎'){ return onEnter(); }
    else { keys.push(k); if(shift){ shift = false; draw(); } }
    sync();
  });
  // 컴퓨터 키보드로 직접 쳐도 되게: 직접 친 내용은 앞부분으로 두고 이어서 화면 키보드 입력
  inp.addEventListener('input', () => { prefix = inp.value; keys = []; });
  if(matchMedia('(pointer:coarse)').matches){ inp.readOnly = true; inp.setAttribute('inputmode', 'none'); }
  draw(); return kb;
}

function startChallenge(){
  S.stats.chal++; afterChange();
  let lives = 3, score = 0, first = true;
  const pool = CHALLENGE.slice().sort(() => Math.random()-.5); let qi = 0;
  const ask = () => {
    if(qi >= pool.length){ qi = 0; pool.sort(() => Math.random()-.5); }
    const q = pool[qi++];
    const m = modal(`<div class="q-meta" style="--zbg:linear-gradient(120deg,#0f1b3d,#1e3a6e 60%,#3b82c4)"><span>❄️ 혹한 챌린지</span><span>${'❤️'.repeat(lives)}${'🤍'.repeat(3-lives)} · 맞힌 문제 ${score}</span></div><div class="q-text">${q.q}</div><input class="q-input" id="ci" placeholder="정답을 써 보세요" autocomplete="off"><div class="row"><button class="mbtn" id="cs">확인</button><span class="spacer"></span><button class="mbtn sub" id="cq">그만하기</button></div>`, 'quiz', () => finish());
    const inp = m.querySelector('#ci');
    const kb = screenKeyboard(inp, () => submit()); m.querySelector('.modal').appendChild(kb);
    if(!matchMedia('(pointer:coarse)').matches) setTimeout(() => inp.focus(), 50);
    const submit = () => {
      const v = inp.value.replace(/\s/g,''); if(!v) return;
      const ok = (TEST_EASY && v === '1') || q.a.some(a => a.replace(/\s/g,'') === v);
      m.remove();
      if(ok){ score++; S.gold += 30; sndOK(); toast('⭕ 정답! 🪙30'); first = false; afterChange(false); ask(); }
      else {
        sndNo(); lives--; if(first){ S.stats.chalFirstFail++; first = false; }
        const mm = modal(`<h2>❌ 아쉬워요</h2><p style="margin-bottom:14px">정답은 <b>${q.a[0]}</b>이에요.</p><button class="mbtn" id="nx">${lives>0?'계속하기':'결과 보기'}</button>`, '', () => {});
        mm.querySelector('#nx').onclick = () => { mm.remove(); if(lives > 0) ask(); else finish(); };
      }
    };
    m.querySelector('#cs').onclick = submit; inp.addEventListener('keydown', e => { if(e.key === 'Enter') submit(); });
    m.querySelector('#cq').onclick = () => m.close();
  };
  let finished = false;
  const finish = () => { if(finished) return; finished = true; closeModals(); S.stats.chalBest = Math.max(S.stats.chalBest, score); afterChange(); modal(`<h2>❄️ 챌린지 결과</h2><p>맞힌 문제 <b>${score}개</b> · 🪙${score*30} 획득<br>최고 기록 ${S.stats.chalBest}개</p>`); };
  ask();
}

// ---------- 게임장: 별자리 따라 잇기 ----------
// ---------- 🧪 테스트 도구 (TEST_EASY일 때 골드 5번 탭) ----------
function testCharge(){ S.gold += 5000; Object.keys(RES).forEach(k => { if(!RES[k].virtual) S.res[k] = (S.res[k]||0) + 50; }); S.light = Math.min(1000, (S.light||0) + 300);
  sndFan(); toast('🧪 테스트 충전! 🪙+5000 · 모든 자원 +50 · 빛 +300', 'gold', 3000); afterChange(); }
function jumpQuest(n){
  n = Math.max(1, Math.min(QUESTS.length - 1, n));
  // 별 점등·꽃봉오리 엔딩은 이동한 단계에 맞춰 켜고 꺼요
  if(n <= qAt('q_lit')){ S.treeLit = false; S.ending = 0; }
  else { S.treeLit = true; S.ending = n <= qAt('q_sun') ? 2 : 3; }
  S.questStep = n; S.qReady = false; S.qbase = {}; startQuest(); afterChange(); render(); save();
  toast(`🧪 Q${n}. ${QUESTS[n].t} 로 이동했어요`, 'gold', 2500); showNextQuest(curQuest());
}
function testTools(){
  const opts = QUESTS.map((q,i) => q && i ? `<option value="${i}" ${i===S.questStep?'selected':''}>Q${i}. ${q.t}</option>` : '').join('');
  const m = modal(`<h2>🧪 테스트 도구</h2><p style="font-size:13px;margin-bottom:12px">테스트 모드(TEST_EASY)에서만 보여요. 배포 전에 꺼 주세요.</p>
    <button class="mbtn" id="tt-ch" style="width:100%">💰 충전 (🪙+5000 · 모든 자원 +50 · 빛 +300)</button>
    <div class="lbl" style="margin:14px 0 6px;font-weight:800">📜 퀘스트 단계로 이동 (앞뒤 모두)</div>
    <div class="row" style="gap:8px"><select id="tt-q" style="flex:1;font-size:15px;padding:8px;border-radius:10px">${opts}</select><button class="mbtn" id="tt-go">이동</button></div>
    <div class="row" style="gap:8px;margin-top:8px"><button class="mbtn sub" id="tt-prev" style="flex:1">◀ 이전 퀘스트</button><button class="mbtn sub" id="tt-next" style="flex:1">다음 퀘스트 ▶</button></div>
    <p style="font-size:12px;color:#55678f;margin-top:8px">숲에 지은 건물·자원은 그대로 두고 퀘스트만 바뀌어요. 세계수 별과 꽃봉오리 엔딩은 고른 단계에 맞춰 켜지거나 꺼져요.</p>
    <button class="mbtn sub" id="tt-reset" style="width:100%;margin-top:12px;color:#b91c1c">🗑️ 저장 지우고 처음부터</button>`);
  m.querySelector('#tt-ch').onclick = () => { testCharge(); };
  m.querySelector('#tt-go').onclick = () => { closeModals(); jumpQuest(+m.querySelector('#tt-q').value); };
  m.querySelector('#tt-prev').onclick = () => { closeModals(); jumpQuest(S.questStep - 1); };
  m.querySelector('#tt-next').onclick = () => { closeModals(); jumpQuest(S.questStep + 1); };
  m.querySelector('#tt-reset').onclick = () => { if(!confirmReset){ confirmReset = true; m.querySelector('#tt-reset').textContent = '정말요? 한 번 더 누르면 처음부터 시작해요'; return; } localStorage.removeItem(SAVE_KEY); location.reload(); };
  let confirmReset = false;
}

// ---------- 게임장 미니게임 ----------
const ARC_FEE = 150; // 게임장은 골드 버는 곳이 아니라 쉬어 가는 곳: 입장 150G, 가장 잘해도 상금 200G
const ARCADE = [
  {id:'memo',  e:'✨', n:'별자리 따라 잇기', d:'반짝이는 순서를 기억해요', run:() => startArcade()},
  {id:'snow',  e:'❄️', n:'눈송이 잡기',     d:'20초 동안 떨어지는 눈송이 톡톡!', run:() => arcSnow()},
  {id:'squir', e:'🐿️', n:'다람쥐 잡기',     d:'구멍에서 나온 다람쥐를 잡아요', run:() => arcSquirrel()},
  {id:'pair',  e:'🃏', n:'짝 맞추기',       d:'같은 그림 카드 6쌍 찾기', run:() => arcPair()},
  {id:'num',   e:'🔢', n:'1부터 16까지',    d:'숫자를 순서대로 빨리 누르기', run:() => arcNum()},
  {id:'flash', e:'⚡', n:'번개 반응',       d:'불이 켜지는 순간 누르기 5번', run:() => arcFlash()}
];
function renderArcadeList(){
  const box = $('#arc-list'); if(!box) return;
  box.innerHTML = ARCADE.map(g => `<button class="arc-card" data-g="${g.id}"><span class="ae">${g.e}</span><b>${g.n}</b><small>${g.d}</small><em>${arcBestText(g.id)}</em></button>`).join('');
  box.querySelectorAll('.arc-card').forEach(b => b.onclick = () => ARCADE.find(g => g.id === b.dataset.g).run());
}
function arcBestText(id){ const v = (S.stats.arcBests||{})[id]; if(id === 'memo') return S.stats.arcBest ? `최고 ${S.stats.arcBest}라운드` : '첫 도전!'; if(v == null) return '첫 도전!'; return id === 'flash' ? `최고 평균 ${v}ms` : id === 'num' || id === 'pair' ? `최고 ${(v/1000).toFixed(1)}초` : id === 'squir' ? `최고 ${v}마리` : `최고 ${v}점`; }
function arcPay(){ if(S.gold < ARC_FEE){ toast(`골드가 부족해요 (${ARC_FEE}G)`, 'warn'); return false; } S.gold -= ARC_FEE; S.stats.arcade++; afterChange(); return true; }
// 기록 저장 + 상금. lowBetter: 시간처럼 작을수록 좋은 기록
function arcEnd(id, score, prize, label, lowBetter){
  S.stats.arcBests = S.stats.arcBests || {}; const old = S.stats.arcBests[id];
  const best = old == null || (lowBetter ? score < old : score > old); if(best) S.stats.arcBests[id] = score;
  S.gold += prize; afterChange(); if(screen === 'arcade') renderArcadeList();
  if(prize) sndFan(); else sndNo();
  modal(`<div class="nq"><h2>${label}</h2>${best ? '<div class="nq-tag">🏅 새 최고 기록!</div>' : ''}<p style="margin-top:6px">${prize ? `상금 <b>🪙${prize}</b>` : '아쉽게 상금은 없어요. 다시 도전!'}</p></div>`);
}
function arcSnow(){
  if(!arcPay()) return;
  const m = modal(`<h2>❄️ 눈송이 잡기 <span class="arc-hud" id="as-hud">20초 · 0점</span></h2><div class="arc-field" id="as-f"></div><p class="arc-tip">눈송이 +1 · 반짝 눈송이 +3 · 🔥 불씨는 −2</p>`, 'wide', () => end(true));
  const f = m.querySelector('#as-f'); let score = 0, left = 20, over = false;
  const hud = () => m.querySelector('#as-hud').textContent = `${left}초 · ${score}점`;
  const spawn = () => { if(over) return; const r = Math.random(), k = r < .12 ? 'gold' : r < .24 ? 'fire' : 'n';
    const el = document.createElement('button'); el.className = 'as-it ' + k; el.textContent = k === 'fire' ? '🔥' : '❅'; const dur = 2400 + Math.random()*1600;
    el.style.cssText = `left:${5 + Math.random()*88}%;animation-duration:${dur}ms`; f.appendChild(el); setTimeout(() => el.remove(), dur);
    el.onpointerdown = e => { e.preventDefault(); if(over) return; score += k === 'gold' ? 3 : k === 'fire' ? -2 : 1; score = Math.max(0, score); beep(k === 'fire' ? 200 : 900 + Math.random()*300, .06); el.classList.add('pop'); el.onpointerdown = null; setTimeout(() => el.remove(), 200); hud(); };
    setTimeout(spawn, 260 + Math.random()*320); };
  const iv = setInterval(() => { left--; hud(); if(left <= 0) end(false); }, 1000); spawn();
  function end(closed){ if(over) return; over = true; clearInterval(iv); if(!closed) m.remove(); const prize = score >= 15 ? Math.min(200, (score - 10)*8) : 0; arcEnd('snow', score, prize, `❄️ ${score}점!`); }
}
function arcSquirrel(){
  if(!arcPay()) return;
  const m = modal(`<h2>🐿️ 다람쥐 잡기 <span class="arc-hud" id="aq-hud">20초 · 0마리</span></h2><div class="aq-grid">${Array.from({length:9}, (_,i) => `<button class="aq-h" data-i="${i}"><span></span></button>`).join('')}</div><p class="arc-tip">다람쥐 +1 · 🦉 부엉이는 자는 중이니 누르지 마세요 (−1)</p>`, '', () => end(true));
  const holes = [...m.querySelectorAll('.aq-h')]; let score = 0, left = 20, over = false;
  const hud = () => m.querySelector('#aq-hud').textContent = `${left}초 · ${score}마리`;
  const pop = () => { if(over) return; const free = holes.filter(h => !h.dataset.k); if(free.length){ const h = free[Math.floor(Math.random()*free.length)], owl = Math.random() < .2;
      h.dataset.k = owl ? 'owl' : 'sq'; h.querySelector('span').textContent = owl ? '🦉' : '🐿️'; h.classList.add('up'); iconize && iconize(h);
      const stay = Math.max(550, 1100 - (20 - left)*25); setTimeout(() => { if(h.dataset.k){ delete h.dataset.k; h.classList.remove('up'); } }, stay); }
    setTimeout(pop, Math.max(330, 700 - (20 - left)*15)); };
  holes.forEach(h => h.onpointerdown = e => { e.preventDefault(); if(over || !h.dataset.k) return; if(h.dataset.k === 'sq'){ score++; beep(1000, .07); } else { score = Math.max(0, score - 1); beep(220, .12); } delete h.dataset.k; h.classList.remove('up'); h.classList.add('hit'); setTimeout(() => h.classList.remove('hit'), 200); hud(); });
  const iv = setInterval(() => { left--; hud(); if(left <= 0) end(false); }, 1000); pop();
  function end(closed){ if(over) return; over = true; clearInterval(iv); if(!closed) m.remove(); const prize = score >= 12 ? Math.min(200, (score - 8)*12) : 0; arcEnd('squir', score, prize, `🐿️ ${score}마리!`); }
}
function arcPair(){
  if(!arcPay()) return;
  const em = ['🌲','⛄','🦊','🦉','🎁','🔔'], deck = [...em, ...em].sort(() => Math.random()-.5);
  const m = modal(`<h2>🃏 짝 맞추기 <span class="arc-hud" id="ap-hud">0.0초</span></h2><div class="ap-grid">${deck.map((e,i) => `<button class="ap-c" data-i="${i}"><span class="bk">❅</span><span class="fr">${e}</span></button>`).join('')}</div>`, '', () => end(true));
  iconize && iconize(m);
  const cs = [...m.querySelectorAll('.ap-c')], t0 = performance.now(); let open = [], got = 0, over = false, lock = false;
  const iv = setInterval(() => m.querySelector('#ap-hud').textContent = ((performance.now() - t0)/1000).toFixed(1) + '초', 100);
  cs.forEach(c => c.onclick = () => { if(over || lock || c.classList.contains('on')) return; c.classList.add('on'); beep(700, .05); open.push(c);
    if(open.length === 2){ const [a, b] = open; open = [];
      if(deck[+a.dataset.i] === deck[+b.dataset.i]){ got++; a.classList.add('ok'); b.classList.add('ok'); beep(1200, .1); if(got === em.length) setTimeout(() => end(false), 400); }
      else { lock = true; setTimeout(() => { a.classList.remove('on'); b.classList.remove('on'); lock = false; }, 650); } } });
  function end(closed){ if(over) return; over = true; clearInterval(iv); if(!closed) m.remove(); if(closed && got < em.length) return; const ms = Math.round(performance.now() - t0); const prize = ms < 15000 ? 200 : ms < 22000 ? 130 : ms < 32000 ? 70 : 0; arcEnd('pair', ms, prize, `🃏 ${(ms/1000).toFixed(1)}초!`, true); }
}
function arcNum(){
  if(!arcPay()) return;
  const nums = Array.from({length:16}, (_,i) => i+1).sort(() => Math.random()-.5);
  const m = modal(`<h2>🔢 1부터 16까지 <span class="arc-hud" id="an-hud">0.0초</span></h2><div class="an-grid">${nums.map(n => `<button class="an-c" data-n="${n}">${n}</button>`).join('')}</div><p class="arc-tip">다음 숫자: <b id="an-next">1</b></p>`, '', () => end(true));
  const t0 = performance.now(); let want = 1, over = false;
  const iv = setInterval(() => m.querySelector('#an-hud').textContent = ((performance.now() - t0)/1000).toFixed(1) + '초', 100);
  m.querySelectorAll('.an-c').forEach(c => c.onpointerdown = e => { e.preventDefault(); if(over) return; const n = +c.dataset.n;
    if(n === want){ c.classList.add('ok'); beep(500 + n*40, .05); want++; m.querySelector('#an-next').textContent = want; if(want > 16) end(false); }
    else { c.classList.add('no'); beep(200, .08); setTimeout(() => c.classList.remove('no'), 250); } });
  function end(closed){ if(over) return; over = true; clearInterval(iv); if(!closed) m.remove(); if(closed && want <= 16) return; const ms = Math.round(performance.now() - t0); const prize = ms < 12000 ? 200 : ms < 18000 ? 130 : ms < 26000 ? 70 : 0; arcEnd('num', ms, prize, `🔢 ${(ms/1000).toFixed(1)}초!`, true); }
}
function arcFlash(){
  if(!arcPay()) return;
  const m = modal(`<h2>⚡ 번개 반응 <span class="arc-hud" id="af-hud">1 / 5</span></h2><button class="af-pad" id="af-p">준비…</button><p class="arc-tip">노란 불이 켜지면 바로 누르세요! 너무 빨리 누르면 다시 해요.</p>`, '', () => end(true));
  const pad = m.querySelector('#af-p'); let tries = [], state = 'wait', t1 = 0, to = 0, over = false;
  const arm = () => { state = 'wait'; pad.className = 'af-pad'; pad.textContent = '기다려요…'; m.querySelector('#af-hud').textContent = `${tries.length+1} / 5`;
    to = setTimeout(() => { state = 'go'; t1 = performance.now(); pad.className = 'af-pad go'; pad.textContent = '지금!'; beep(1400, .05); }, 900 + Math.random()*2200); };
  pad.onpointerdown = e => { e.preventDefault(); if(over) return;
    if(state === 'wait'){ clearTimeout(to); pad.className = 'af-pad early'; pad.textContent = '앗, 너무 빨라요! 다시'; sndNo(); state = 'pause'; setTimeout(arm, 900); }
    else if(state === 'go'){ const ms = Math.round(performance.now() - t1); tries.push(ms); state = 'pause'; pad.className = 'af-pad done'; pad.textContent = `${ms}ms`; beep(900, .06); setTimeout(() => tries.length >= 5 ? end(false) : arm(), 700); } };
  arm();
  function end(closed){ if(over) return; over = true; clearTimeout(to); if(!closed) m.remove(); if(closed && tries.length < 5) return; const avg = Math.round(tries.reduce((a,b)=>a+b,0)/tries.length); const prize = avg < 300 ? 200 : avg < 380 ? 130 : avg < 480 ? 70 : 0; arcEnd('flash', avg, prize, `⚡ 평균 ${avg}ms!`, true); }
}

function startArcade(){
  if(!arcPay()) return;
  const pos = [[60,90],[140,70],[215,95],[275,150],[380,135],[430,230],[320,245]];
  const m = modal(`<h2>✨ 별자리 따라 잇기</h2><p id="sbmsg" style="margin-bottom:6px">별이 반짝이는 순서를 잘 보세요!</p><div id="star-board">${pos.map((p,i)=>`<div class="sb-star" data-i="${i}" style="left:${p[0]+40}px;top:${p[1]+10}px">⭐</div>`).join('')}</div><p id="sbround" style="text-align:center;font-weight:800"></p>`, 'wide', () => done(true));
  const stars = [...m.querySelectorAll('.sb-star')], seq = []; let input = [], round = 0, busy = true, ended = false;
  const flash = (i, d=380) => new Promise(r => { stars[i].classList.add('lit'); beep(440 + i*90, .2); setTimeout(() => { stars[i].classList.remove('lit'); setTimeout(r, 140); }, d); });
  const next = async () => { round++; seq.push(Math.floor(Math.random()*7)); input = []; busy = true; m.querySelector('#sbround').textContent = `라운드 ${round}`; m.querySelector('#sbmsg').textContent = '잘 보세요...'; await new Promise(r=>setTimeout(r,500)); for(const i of seq) await flash(i); busy = false; m.querySelector('#sbmsg').textContent = '이제 같은 순서로 눌러요!'; };
  const done = (closed) => { if(ended) return; ended = true; const rounds = round - 1; const prize = rounds >= 3 ? Math.min(200, (rounds-2)*60) : 0; S.gold += prize; S.stats.arcBest = Math.max(S.stats.arcBest, rounds); afterChange(); if(!closed){ m.remove(); } toast(`✨ ${rounds}라운드 성공 · 상금 🪙${prize}`, prize?'gold':''); };
  stars.forEach(s => s.onclick = async () => {
    if(busy) return; const i = +s.dataset.i; await flash(i, 160); input.push(i);
    if(seq[input.length-1] !== i){ sndNo(); m.querySelector('#sbmsg').textContent = '앗, 순서가 달라요!'; busy = true; setTimeout(() => done(false), 700); return; }
    if(input.length === seq.length){ sndOK(); busy = true; setTimeout(next, 600); }
  });
  next();
}

// ---------- 엔딩 ----------
// ---------- 세계수 꾸미기 (엔딩 뒤 자유 플레이) ----------
// 자리: 그림(여백 잘린 세계수) 안에서 가로·세로 비율
const TREE_SLOTS = [[.28,.47],[.52,.45],[.76,.47],[.12,.60],[.36,.59],[.62,.58],[.88,.61],[.14,.73],[.40,.72],[.64,.73],[.86,.74]];
const ORN = {
  red:{n:'빨간 공', c:'#e23b3b'}, gold:{n:'금빛 공', c:'#f5b82e'}, blue:{n:'파란 공', c:'#3b82f6'}, silver:{n:'은빛 공', c:'#cbd5e1'},
  purple:{n:'보라 공', c:'#a855f7'}, star:{n:'금별', c:'#fbbf24', star:true}, flake:{n:'눈꽃', c:'#ffffff', flake:true}
};
const ORN_COST = 50, LIGHT_COST = 300;
const LIGHTS = {warm:{n:'따뜻한 금빛', c:['#ffd36b','#ffc14d']}, rainbow:{n:'무지개', c:['#ff5d5d','#ffd36b','#6bdc7b','#6bb8ff','#d58cff']}, ice:{n:'파란 눈빛', c:['#bfe6ff','#ffffff','#8fd0ff']}};
function ornSVG(parent, x, y, r, k){
  const o = ORN[k]; if(!o) return;
  if(o.star){ const pts = Array.from({length:10}, (_,i) => { const a = -Math.PI/2 + i*Math.PI/5, rr = i % 2 ? r*.45 : r*1.1; return `${(x + rr*Math.cos(a)).toFixed(1)},${(y + rr*Math.sin(a)).toFixed(1)}`; }).join(' ');
    sv('polygon', {points:pts, fill:o.c, stroke:'#b7791f', 'stroke-width':r*.12}, parent); return; }
  if(o.flake){ for(let i = 0; i < 3; i++){ const a = i*Math.PI/3; sv('line', {x1:x - r*Math.cos(a), y1:y - r*Math.sin(a), x2:x + r*Math.cos(a), y2:y + r*Math.sin(a), stroke:'#fff', 'stroke-width':r*.28, 'stroke-linecap':'round'}, parent); } sv('circle', {cx:x, cy:y, r:r*.25, fill:'#dbeafe'}, parent); return; }
  sv('line', {x1:x, y1:y - r*1.5, x2:x, y2:y - r*.9, stroke:'#c9a24a', 'stroke-width':r*.18}, parent);
  sv('rect', {x:x - r*.32, y:y - r*1.15, width:r*.64, height:r*.35, rx:r*.08, fill:'#d4af37'}, parent);
  sv('circle', {cx:x, cy:y, r, fill:o.c, stroke:'rgba(0,0,0,.18)', 'stroke-width':r*.1}, parent);
  sv('circle', {cx:x - r*.35, cy:y - r*.35, r:r*.28, fill:'#fff', opacity:.65}, parent);
}
function drawTreeDeco(g, left, top, W, H, mir){
  const X = f => left + W*(mir ? 1 - f : f), Y = f => top + H*f, D = S.treeDeco;
  if(D.lights && LIGHTS[D.lights]){ const cols = LIGHTS[D.lights].c; let n = 0;
    [[.40,.16,.84],[.53,.08,.92],[.66,.04,.96],[.78,.02,.98]].forEach(([y, a, b2]) => {
      const x1 = X(a), x2 = X(b2), y1 = Y(y), sag = H*.035, steps = 9;
      sv('path', {d:`M${x1} ${y1} Q${(x1+x2)/2} ${y1 + sag*2} ${x2} ${y1}`, fill:'none', stroke:'#3f5a3a', 'stroke-width':1.6, opacity:.8}, g);
      for(let i = 1; i < steps; i++){ const t = i/steps, bx2 = (1-t)*(1-t)*x1 + 2*(1-t)*t*(x1+x2)/2 + t*t*x2, by = (1-t)*(1-t)*y1 + 2*(1-t)*t*(y1 + sag*2) + t*t*y1;
        const c = cols[n % cols.length];
        sv('circle', {cx:bx2, cy:by + 2, r:W*.022, fill:c, class:'tw', style:`animation-delay:-${(n*370) % 1600}ms;filter:drop-shadow(0 0 3px ${c})`}, g); n++; }
    });
  }
  (D.orn||[]).forEach((k, i) => { if(k && TREE_SLOTS[i]) ornSVG(g, X(TREE_SLOTS[i][0]), Y(TREE_SLOTS[i][1]), W*.045, k); });
}
function treeDecoPanel(){
  const D = S.treeDeco = S.treeDeco || {orn:[], lights:null}; let pick = 'red';
  const art = typeof ART_DATA !== 'undefined' && ART_DATA.worldtree;
  const m = modal(`<h2>🎄 세계수 꾸미기</h2><p style="font-size:13.5px;margin-bottom:8px">장식을 고르고 나무의 빈 자리(점선)를 눌러 달아요. 하나에 🪙${ORN_COST} · 다시 누르면 떼요.</p>
    <div class="tdeco"><div class="td-tree">${art ? `<img src="${art}" alt="">` : '<div style="font-size:200px;text-align:center">🌲</div>'}<div class="td-slots"></div></div>
      <div class="td-side"><div class="td-pal">${Object.entries(ORN).map(([k,o]) => `<button data-o="${k}" class="${k===pick?'on':''}"><svg viewBox="-12 -16 24 30" width="34" height="40"></svg><small>${o.n}</small></button>`).join('')}</div>
      <div class="lbl" style="margin:12px 0 6px;font-weight:800">✨ 반짝이 전구 ${D.lights ? '' : `<small>(처음 한 번 🪙${LIGHT_COST})</small>`}</div>
      <div class="td-lights">${Object.entries(LIGHTS).map(([k,l]) => `<button data-l="${k}" class="${D.lights===k?'on':''}"><span>${l.c.map(c => `<i style="background:${c}"></i>`).join('')}</span>${l.n}</button>`).join('')}${D.lights ? '<button data-l="off">끄기</button>' : ''}</div></div></div>`, 'wide');
  m.querySelectorAll('.td-pal button').forEach(b => { const svg = b.querySelector('svg'); ornSVG(svg, 0, 4, 8, b.dataset.o); if(b.dataset.o === 'flake') svg.style.background = '#6b8fc4'; svg.style.borderRadius = '8px';
    b.onclick = () => { pick = b.dataset.o; m.querySelectorAll('.td-pal button').forEach(x => x.classList.toggle('on', x === b)); }; });
  const slots = m.querySelector('.td-slots');
  const drawSlots = () => { slots.innerHTML = TREE_SLOTS.map(([x,y], i) => `<button class="td-s ${D.orn[i]?'has':''}" data-i="${i}" style="left:${x*100}%;top:${y*100}%">${D.orn[i] ? `<svg viewBox="-12 -16 24 30" width="30" height="36"></svg>` : ''}</button>`).join('');
    slots.querySelectorAll('.td-s').forEach(b => { const i = +b.dataset.i, svg = b.querySelector('svg'); if(svg) ornSVG(svg, 0, 4, 8, D.orn[i]);
      b.onclick = () => { if(D.orn[i]){ D.orn[i] = null; beep(300, .05); }
        else { if(S.gold < ORN_COST) return toast(`골드가 부족해요 (${ORN_COST}G)`, 'warn'); S.gold -= ORN_COST; D.orn[i] = pick; sndCoin(); }
        afterChange(); drawSlots(); }; }); };
  drawSlots();
  m.querySelectorAll('.td-lights button').forEach(b => b.onclick = () => { const k = b.dataset.l;
    if(k === 'off'){ D.lights = null; } else { if(!D.lightsBought){ if(S.gold < LIGHT_COST) return toast(`골드가 부족해요 (${LIGHT_COST}G)`, 'warn'); S.gold -= LIGHT_COST; D.lightsBought = true; sndFan(); } D.lights = k; }
    afterChange(); m.close(); treeDecoPanel(); });
}

// ---------- 꼭대기 별 연출: 나무를 비추고, 별이 나무를 빙글빙글 돌아 올라가 꼭대기에 딱! ----------
let treeShow = false, TREE_POS = null;
function treeStarShow(done){
  closeModals(); go('forest'); render();
  const T = TREE_POS; if(!T){ treeShow = false; render(); return done(); }
  const ease = t => t < .5 ? 2*t*t : 1 - Math.pow(-2*t + 2, 2)/2;
  const block = document.createElement('div'); block.id = 'starfx'; document.body.appendChild(block);
  // 1) 카메라를 세계수로
  const bx = mapBox(), z0 = S.zoom, px0 = S.panX, py0 = S.panY;
  const z1 = Math.min(ZOOM_MAX, Math.max(1.2, bx.h / (T.H*2.7)));
  const tx = T.cx - (bx.x + bx.w/2), ty = (T.bottom - T.H*.62) - (bx.y + bx.h/2);
  const toScreen = (x, y) => { const m = $('#map').getScreenCTM(); const p = new DOMPoint(x, y).matrixTransform(m); return [p.x, p.y, m.a]; };
  const t0 = performance.now();
  const cam = now2 => { const p = Math.min(1, (now2 - t0)/1100), e = ease(p);
    S.zoom = z0 + (z1 - z0)*e; S.panX = px0 + (tx - px0)*e; S.panY = py0 + (ty - py0)*e; clampPan(); applyView();
    if(p < 1) requestAnimationFrame(cam); else setTimeout(climb, 250); };
  requestAnimationFrame(cam);
  // 2) 별이 나무를 감아 올라가요
  const star = document.createElement('div'); star.className = 'sfx-star';
  star.innerHTML = typeof ART_DATA !== 'undefined' && ART_DATA.fx_tree_star ? `<img src="${ART_DATA.fx_tree_star}" alt="">` : '⭐';
  function climb(){
    block.appendChild(star);
    const D = 3400, turns = 2.6, c0 = performance.now(); let lastTrail = 0, lastNote = -1;
    const notes = [523,587,659,698,784,880,988,1047];
    const step = tnow => {
      const p = Math.min(1, (tnow - c0)/D), e = ease(p);
      const ang = 2*Math.PI*turns*e, r = T.W*.5*Math.pow(1 - e, .85);
      const wx = T.cx + r*Math.sin(ang), wy = T.bottom - T.H*(.1 + .83*e) + r*.18*Math.cos(ang);
      const [sx, sy, k] = toScreen(wx, wy), front = Math.cos(ang) > -.15, size = T.W*.2*k*(front ? 1 : .8);
      star.style.cssText = `left:${sx}px;top:${sy}px;width:${size}px;height:${size}px;opacity:${front ? 1 : .55};transform:translate(-50%,-50%) rotate(${ang*57}deg)`;
      if(tnow - lastTrail > 40){ lastTrail = tnow; const s2 = document.createElement('i'); s2.className = 'sfx-tr'; s2.style.cssText = `left:${sx}px;top:${sy}px`; block.appendChild(s2); setTimeout(() => s2.remove(), 900); }
      const ni = Math.floor(e*notes.length); if(ni !== lastNote && ni < notes.length){ lastNote = ni; beep(notes[ni], .12, 'triangle', .04); }
      if(p < 1) requestAnimationFrame(step); else land();
    };
    requestAnimationFrame(step);
  }
  // 3) 살짝 위로 솟았다가 꼭대기에 딱!
  function land(){
    const [sx, sy, k] = toScreen(T.cx, T.bottom - T.H*.93), size = T.W*.2*k;
    star.style.cssText = `left:${sx}px;top:${sy}px;width:${size}px;height:${size}px`;
    star.classList.add('land');
    setTimeout(() => {
      sndFan(); beep(1568, .3, 'sine', .07);
      $('#mapwrap').classList.add('shake'); setTimeout(() => $('#mapwrap').classList.remove('shake'), 500);
      const ring = document.createElement('i'); ring.className = 'sfx-ring'; ring.style.cssText = `left:${sx}px;top:${sy}px`; block.appendChild(ring);
      for(let i = 0; i < 16; i++){ const sp = document.createElement('i'); sp.className = 'sfx-sp'; const a = i/16*2*Math.PI, d = 70 + Math.random()*60;
        sp.style.cssText = `left:${sx}px;top:${sy}px;--dx:${Math.cos(a)*d}px;--dy:${Math.sin(a)*d}px`; block.appendChild(sp); }
      treeShow = false; render();
      setTimeout(() => star.remove(), 200);
      setTimeout(() => { block.remove(); done(); }, 2200);
    }, 520);
  }
}
function endingStar(){
  sndFan();
  const e = document.createElement('div'); e.id = 'ending'; e.style.background = 'rgba(11,16,48,.92)';
  const hasE = typeof ART_DATA !== 'undefined' && ART_DATA['story/end_star.png'];
  e.innerHTML = `${hasE ? `<img class="endimg" src="${ART_DATA['story/end_star.png']}" alt="">` : `<div class="tree">🌲<span style="position:absolute;left:50%;top:-30px;transform:translateX(-50%);font-size:60px;filter:drop-shadow(0 0 24px #fde68a)">⭐</span></div>`}<div class="big">꼭대기 별이 켜졌어요!</div><div class="txt">모은 별빛과 산소, 구름으로 만든 빛이 세계수를 밝혔어요.<br>💎 제작소에 사치품이 열렸어요.<br>이제 식량과 거름을 모아 세계수에 따스한 기운을 불어넣어 볼까요?</div><button class="mbtn" id="eok">계속하기</button>`;
  document.body.appendChild(e); e.querySelector('#eok').onclick = () => { e.remove(); render(); };
}
function endingSun(){
  sndFan(); setTimeout(sndFan, 900);
  const e = document.createElement('div'); e.id = 'ending'; e.style.background = 'linear-gradient(180deg,#0b1030,#2c2a58)';
  const AE = k => typeof ART_DATA !== 'undefined' && ART_DATA['story/'+k];
  e.innerHTML = `${AE('end_sun.png') ? `<div class="endstack"><img class="endimg" id="e1" src="${AE('end_star.png')}" alt=""><img class="endimg" id="e2" src="${AE('end_sun.png')}" alt="" style="opacity:0"><img class="endimg" id="bud" src="${AE('end_seed.png')}" alt="" style="opacity:0"></div>` : `<div class="tree">🌲<span style="position:absolute;left:50%;top:-30px;transform:translateX(-50%);font-size:60px">⭐</span><span id="bud" style="position:absolute;right:-10px;top:40px;font-size:34px;opacity:0;transition:opacity 2s">🌸</span></div>`}
    <div class="big" id="et">세계수가 따스한 기운을 되찾고...</div><div class="txt" id="ex"></div><span class="seed" id="seed" style="left:52%;top:46%;opacity:0">${AE('end_seed.png') ? '' : '🌰'}</span><button class="mbtn hidden" id="eok">나의 숲으로</button>`;
  document.body.appendChild(e);
  setTimeout(() => { e.style.background = 'linear-gradient(180deg,#3d5ea8 0%,#8aa6d8 40%,#f6c38b 80%,#ffd79a 100%)'; }, 600);
  setTimeout(() => { e.querySelector('#et').textContent = '☀️ 구름 사이로 따스한 햇살이 비쳤어요!'; const e1 = e.querySelector('#e1'), e2 = e.querySelector('#e2'); if(e2){ e2.style.opacity = 1; e1.style.opacity = 0; } }, 2200);
  setTimeout(() => { e.querySelector('#bud').style.opacity = 1; const e2 = e.querySelector('#e2'); if(e2) e2.style.opacity = 0; }, 4400);
  setTimeout(() => { const s = e.querySelector('#seed'); s.style.opacity = 1; setTimeout(() => { s.style.left = '110%'; s.style.top = '10%'; }, 100);
    e.querySelector('#ex').innerHTML = '세계수 가지에 꽃봉오리가 하나 맺혔어요.<br>눈 녹은 자리엔 새싹이 고개를 내밀고, 작은 씨앗 하나가 바람을 타고 날아갔어요.<br>꽁꽁 얼었던 숲에도… 이제 봄이 오려나 봐요.';
    e.querySelector('#eok').classList.remove('hidden'); }, 5200);
  e.querySelector('#eok').onclick = () => { e.remove(); stageChanged(); render(); };
}


// ---------- 체험용: 모든 단계 완료 상태 ----------
function applyDemo(){
  S = defState();
  Object.assign(S, {name:'별빛반 숲', introSeen:true, gold:99999, questStep:QUESTS.length, treeLit:true, ending:3, light:240, night:true, weather:'clear', weatherAt:now()+120e3});
  Object.keys(RES).forEach(k => S.res[k] = 300);
  S.quiz = {1:40,2:40,3:40,4:40};
  Object.assign(S.stats, {sells:30, harvest:60, bulk:10, fert:12, stars:24, starBest:8, nightStar:60, balloons:12, cones:30, chal:3, chalBest:9, arcade:2, arcBest:5, birdVisits:20, bearTaps:4, painted:40});
  S.stats.crafts = {constel:40, compost:60, oxygen:50, cloud:40}; S.stats.gen = {lantern:400, windmill:800};
  ['clear','snow','wind','calm'].forEach(w => S.stats.weatherSeen[w] = 1);
  S.land = LAND.length-1;
  const add = (id, x, y, rot=0) => { if(!canPlace(id, x, y, rot, null)) return; S.buildings.push({uid:S.uid++, id, x, y, rot, q:0, t:0, done:0, cones:0, conesAt:now()+30e3}); };
  // 길: 세계수 광장(나무 데크) + 네 방향 눈길
  for(let i=11;i<=17;i++) for(let j=11;j<=17;j++) if(i===11||i===17||j===11||j===17) S.paths[i+','+j] = 'p_deck';
  for(let k=3;k<=26;k++){ if(k<11||k>17){ S.paths[k+',14'] = 'p_snow'; S.paths['14,'+k] = 'p_snow'; } }
  // 가운데: 세계수와 등불
  add('worldtree',13,13); add('lamp',12,12); add('lamp',16,12); add('lamp',12,16); add('lamp',16,16);
  // 위쪽(별빛 관측): 망원경탑·별빛 등불·궁전
  add('telescope',7,7); add('lantern',10,7); add('lux_palace',6,3); add('lux_aurora',10,3);
  // 오른쪽(가공·발전): 퇴비함·포집기·구름 공방·풍차·오르골
  add('compost',19,6); add('collector',22,6); add('cloudlab',19,9); add('windmill',22,9); add('musicbox',25,7);
  // 왼쪽(농사): 온실 6칸·꽃밭·오두막
  for(let i=0;i<3;i++) for(let j=0;j<2;j++) add('greenhouse',3+i*2,18+j*2);
  S.buildings.filter(b => b.id==='greenhouse').forEach((b,k) => b.crop = {prog: k===2 ? 55 : 100, type:['spinach','cabbage','carrot','garlic','radish','berry'][k]});
  S.buildings.filter(b => b.id==='flowerbed').forEach((b,k) => b.flower = ['camellia','narcissus','pansy'][k%3]);
  add('flowerbed',4,22); add('flowerbed',6,22); add('cabin',9,19); add('snowman',10,23); add('sled',5,24);
  // 아래쪽(사치품 정원)
  add('lux_dtree',19,19); add('lux_dragon',22,19); add('lux_moai',19,23); add('lux_doc',21,23); add('lux_sled',23,23);
  add('xtree',17,20); add('gift',18,22); add('balloon',20,17);
  // 가장자리 상록수 숲
  [[1,1],[2,1],[1,2],[27,1],[28,2],[27,3],[1,27],[2,28],[1,26],[27,27],[28,26],[26,28],[1,14],[28,14],[14,1],[14,28]].forEach(([x,y]) => add('evergreen',x,y));
  S.buildings.filter(b => b.id==='evergreen').forEach((b,k) => b.cones = k%4===0 ? 2 : 0);
  S.buildings.filter(b => b.id==='telescope')[0].done = 3;
  // 업적: 대부분 받음, 3개는 받기 대기
  ACHS.forEach((a,k) => { S.achs[a.id] = k < 13 ? 'done' : 'ready'; S.achSeen[a.id] = 2; });
  ['owl','stars','spring','chain','snowmen','polaris'].forEach((id,k) => add('t_'+id, 15+2*(k%2), 18+2*Math.floor(k/2)));
  ACHS.slice(0,13).forEach(a => { if(!S.buildings.some(b => b.id === 't_'+a.id)) S.stored['t_'+a.id] = 1; });
  // 생태 숲: 균형 좋음
  S.eco.slots = ['h_grass','h_grass','h_pine','h_moss','h_rabbit','h_squirrel','h_sparrow','h_fox','h_owl','h_mush','h_worm','h_bear'];
  Object.assign(S.eco, {p:110, h:8, c:3, gifts:3, good:true, everGood:true, everBad:true, status:'good', msg:'좋음 · 생태계가 균형을 이루고 있어요'});
  save();
}

// ---------- 시작 이야기 ----------
// 장면 구성과 흐름은 '다섯 마을 수호대(424-climate-town)' 인트로를 참고했어요:
// 한 장면에 짧은 한 줄 · 타자 효과 · 화면이 천천히 다가가는 연출 · 어두운 장면 뒤 암전 · 건너뛰기/다음 장면 버튼 · 쪽수 표시
const ST = 'assets/story/';
const stImg = n => (typeof ART_DATA !== 'undefined' && ART_DATA['story/'+n]) || ST + n;
const STORY = [
  {img:'s1_dome.png', bg:'bg.jpg', text:'지난 학기, 황폐한 땅 한가운데에 시든 세계수가 있었어요.', veil:'rgba(20,15,10,.35)', dx:'0', dy:'1%'},
  {img:'s1_magnet.png', bg:'bg.jpg', text:'우리는 자석 광산에서 철을 캐어 자석을 만들고,', dx:'-1%', dy:'0'},
  {img:'s1_freezer.png', bg:'bg.jpg', text:'얼음 호수의 물을 꽁꽁 얼리고,', dx:'1%', dy:'0'},
  {img:'s1_lava.png', bg:'bg.jpg', text:'화산 지대의 화산재로 뜨거운 용암을 만들었어요.', dx:'-1%', dy:'1%'},
  {img:'s1_protist.png', bg:'bg.jpg', text:'포자 숲에서는 작은 원생생물까지 길러냈지요.', dx:'1%', dy:'-1%'},
  {img:'s1_tree.png', bg:'bg.jpg', text:'그렇게 모은 힘으로 마침내 세계수가 깨어났어요!', veil:'radial-gradient(circle,rgba(255,244,190,.35),transparent 65%)', dx:'0', dy:'-1%'},
  {img:'s1_house.png', bg:'bg.jpg', text:'숲에는 다시 초록빛 생명이 가득해졌답니다.', dx:'-1%', dy:'0'},
  {blackout:true, duration:1.2},
  {night:true, snow:true, emo:'🌲', img2:'s2_season.png', text:'그런데 그해 겨울, 매서운 한파가 몰아쳤어요.', veil:'rgba(10,14,40,.2)'},
  {night:true, snow:true, emo:'🌙', img2:'s2_longnight.png', text:'눈보라가 그치지 않고, 숲은 꽁꽁 얼어붙었어요.', veil:'rgba(5,8,25,.45)', dark:true},
  {night:true, emo:'🌲', img2:'s2_sleep.png', zz:true, text:'추위에 지친 세계수는 깊은 잠에 빠져 버렸어요. 해가 바뀌어도 겨울은 끝나지 않았지요.', veil:'rgba(5,8,25,.35)', dark:true},
  {night:true, emo:'✨', img2:'s2_gather.png', text:'별빛과 공기, 구름을 모아 세계수를 깨워 줄 수 있을까요?'},
  {night:true, emo:'⭐', img2:'end_star.png', text:'{name}의 겨울 숲 이야기, 지금 시작!', veil:'radial-gradient(circle,rgba(253,230,138,.3),transparent 60%)'}
];
// 과학의숲 1을 안 해 본 친구용: 지난 이야기 없이 바로 겨울 숲에서 시작
const STORY_NEW = [
  {night:true, snow:true, emo:'🌲', img2:'s2_sleep.png', zz:true, text:'생명이 가득하던 숲에 매서운 한파가 몰아쳐, 세계수가 깊은 잠에 빠졌어요.', veil:'rgba(5,8,25,.35)', dark:true},
  {night:true, snow:true, emo:'🌙', img2:'s2_longnight.png', text:'해가 바뀌어도 숲은 꽁꽁 언 겨울 그대로예요.', veil:'rgba(5,8,25,.45)', dark:true},
  {night:true, emo:'✨', img2:'s2_gather.png', text:'별빛과 공기, 구름을 모아 세계수를 깨워 줄 수 있을까요?'},
  {night:true, emo:'⭐', img2:'end_star.png', text:'{name}의 겨울 숲 이야기, 지금 시작!', veil:'radial-gradient(circle,rgba(253,230,138,.3),transparent 60%)'}
];
const storyFor = () => S.playedS1 === false ? STORY_NEW : STORY;
const TYPE_SPEED = 22;
function playStory(done, STORY = storyFor()){
  const el = document.createElement('div'); el.id = 'story';
  el.innerHTML = `<div class="layer"></div><div class="veil"></div><div class="snow"></div><div class="black"></div>
    <div class="cap"><span class="tx"></span></div><div class="page"></div>
    <button class="sbtn skip">🌲 숲으로 가기</button><button class="sbtn next">자막 펼치기</button>`;
  document.body.appendChild(el);
  const layer = el.querySelector('.layer'), veil = el.querySelector('.veil'), snow = el.querySelector('.snow'), black = el.querySelector('.black');
  const tx = el.querySelector('.tx'), page = el.querySelector('.page'), nextBtn = el.querySelector('.next'), cap = el.querySelector('.cap');
  for(let k=0;k<40;k++){ const f = document.createElement('span'); f.className = 'flake'; f.textContent = '❄'; f.style.left = Math.random()*100+'%'; f.style.fontSize = (8+Math.random()*14)+'px'; f.style.animationDuration = (6+Math.random()*8)+'s'; f.style.animationDelay = (-Math.random()*10)+'s'; snow.appendChild(f); }
  let i = -1, typer = null, auto = null, shown = 0, full = '', finished = false;
  const clear = () => { clearInterval(typer); clearTimeout(auto); };
  const finish = () => { if(finished) return; finished = true; clear(); el.style.transition = 'opacity .6s'; el.style.opacity = 0; setTimeout(() => { el.remove(); done && done(); }, 600); };
  const typingDone = () => shown >= full.length;
  const next = () => { if(!typingDone()){ shown = full.length; tx.textContent = full; nextBtn.textContent = '다음 장면'; scheduleAuto(); return; } show(i+1); };
  const scheduleAuto = () => { clearTimeout(auto); auto = setTimeout(() => show(i+1), Math.max(2500, 5500 - full.length/TYPE_SPEED*1000)); };
  const show = n => {
    clear(); i = n; if(i >= STORY.length) return finish();
    const sc = STORY[i];
    const total = STORY.filter(s => !s.blackout).length, idx = STORY.slice(0,i+1).filter(s => !s.blackout).length;
    if(sc.blackout){ black.style.opacity = 1; cap.style.opacity = 0; page.style.opacity = 0; auto = setTimeout(() => { show(i+1); black.style.opacity = 0; }, sc.duration*1000); return; }
    black.style.opacity = 0; cap.style.opacity = 1; page.style.opacity = 1;
    snow.style.display = sc.snow ? '' : 'none';
    veil.style.background = sc.veil || 'transparent';
    let inner;
    if(sc.night && sc.img2 && typeof ART_DATA !== 'undefined' && ART_DATA['story/'+sc.img2]){
      let stars = ''; for(let k=0;k<50;k++) stars += `<span class="tw" style="left:${Math.random()*100}%;top:${Math.random()*60}%;animation-delay:${-Math.random()*3}s;opacity:${.3+Math.random()*.7}"></span>`;
      inner = `<div class="bgimg" style="background-image:url(${stImg('bg_winter.jpg')});filter:brightness(.8)"></div><div class="sky-stars">${stars}</div><img class="obj" src="${stImg(sc.img2)}" alt="" style="${sc.dark?'filter:brightness(.72) drop-shadow(0 18px 30px rgba(0,0,0,.45))':''}">`;
    } else if(sc.night){
      let stars = ''; for(let k=0;k<70;k++) stars += `<span class="tw" style="left:${Math.random()*100}%;top:${Math.random()*70}%;animation-delay:${-Math.random()*3}s;opacity:${.3+Math.random()*.7}"></span>`;
      inner = `<div class="bgimg" style="background:linear-gradient(180deg,#0b1030,#18204a 50%,#3b3160)"></div><div class="sky-stars">${stars}</div>
        <div style="position:absolute;left:0;right:0;bottom:0;height:34%;background:linear-gradient(180deg,#cfd9ef,#e8eefb)"></div>
        <span class="emo" style="${sc.dark?'filter:brightness(.7) drop-shadow(0 18px 30px rgba(0,0,0,.45))':''}">${sc.emo}${sc.zz?'<span style="position:absolute;right:-20%;top:5%;font-size:.3em">💤</span>':''}</span>`;
    } else {
      inner = `<div class="bgimg" style="background-image:url(${stImg(sc.bg)});filter:blur(2px) brightness(.85)"></div><img class="obj" src="${stImg(sc.img)}" alt="" style="${sc.dark?'filter:brightness(.75) drop-shadow(0 18px 30px rgba(0,0,0,.45))':''}">`;
    }
    layer.classList.remove('kb'); layer.style.transition = 'none'; layer.innerHTML = inner;
    layer.style.setProperty('--dx', sc.dx || '0'); layer.style.setProperty('--dy', sc.dy || '0');
    void layer.offsetWidth; layer.style.transition = ''; layer.classList.add('kb');
    full = sc.text.replaceAll('{name}', S.name || '우리 숲'); shown = 0; tx.textContent = '';
    page.textContent = `${idx} / ${total}`; nextBtn.textContent = '자막 펼치기';
    typer = setInterval(() => { shown++; tx.textContent = full.slice(0, shown); if(typingDone()){ clearInterval(typer); nextBtn.textContent = '다음 장면'; scheduleAuto(); } }, 1000/TYPE_SPEED);
  };
  nextBtn.onclick = next; el.querySelector('.skip').onclick = finish;
  el.addEventListener('keydown', e => { if(['Enter',' ','ArrowRight'].includes(e.key)) next(); });
  cap.onclick = next;
  show(0);
}

// ---------- 시작 ----------
const stayOpen = bg => bg.addEventListener('pointerdown', e => { if(e.target === bg) e.stopImmediatePropagation(); }, true); // 바깥을 눌러도 안 닫히게
function intro(){
  const m = modal(`<h2 style="text-align:center;font-size:26px">🌲 모여봐요 과학의숲 2</h2>
    <p style="text-align:center;line-height:1.8;margin-bottom:14px;word-break:keep-all">한파에 꽁꽁 언 겨울 숲, 세계수가 깊이 잠들어 있어요.<br>별빛과 공기, 구름을 모아<br>잠든 세계수를 깨워 주세요!</p>
    <input class="q-input" id="nm" maxlength="10" placeholder="우리 숲 이름을 지어 주세요 (최대 10자)">
    <button class="mbtn" id="go" style="width:100%">🌙 시작하기</button>`);
  m.querySelector('.x').remove(); stayOpen(m);
  const begin = () => playStory(() => { S.introSeen = true; S.gold = 100; startQuest(); render(); save(); banner('❄️ 한파에 숲이 꽁꽁 얼고, 세계수가 잠들어 있어요.'); toast('📜 첫 퀘스트: 🗺️ 탐험에서 별빛 언덕으로 가 보세요'); });
  // 시작하기 → 과학의숲 1을 해 봤는지 묻고, 그에 맞는 이야기로
  m.querySelector('#go').onclick = () => {
    S.name = m.querySelector('#nm').value.trim() || '별빛 숲'; m.remove();
    const q = modal(`<h2 style="text-align:center">🌲 지난 학기에<br>「모여봐요 과학의숲」을 해 봤나요?</h2>
      <div class="row" style="gap:10px;margin-top:16px"><button class="mbtn" id="s1y" style="flex:1">🌳 네, 해 봤어요</button><button class="mbtn sub" id="s1n" style="flex:1">❄️ 아니요, 처음이에요</button></div>`);
    const x = q.querySelector('.x'); if(x) x.remove(); stayOpen(q);
    q.querySelector('#s1y').onclick = () => { S.playedS1 = true; q.remove(); begin(); };
    q.querySelector('#s1n').onclick = () => { S.playedS1 = false; q.remove(); begin(); };
  };
}

// ---------- 렌더·틱 ----------
function render(){
  renderTop();
  if(screen === 'forest'){ renderSky(); renderMap(); }
  if(screen === 'explore') renderExplore();
  if(screen === 'zone') renderZone();
  if(screen === 'eco') renderEco();
  if(screen === 'chal') $('#chal-best').textContent = `최고 기록 ${S.stats.chalBest}문제`;
  if(screen === 'arcade'){ $('#arc-best').textContent = `가진 골드 🪙${fmt(S.gold)}`; if(!$('#arc-list').children.length) renderArcadeList(); }
}
function afterChange(full=true){ checkQuest(); checkAchs(); if(full) render(); else renderTop(); save(); }

let tickN = 0;
function tick(){
  tickN++;
  const t = now(); let mapDirty = false;
  // 가공
  S.buildings.forEach(b => {
    const it = itemOf(b.id); if(!it) return;
    if(it.recipe && b.q > 0){
      if(it.recipe.night && !S.night){ b.t += 1000; return; }
      if(t >= b.t){ let n = it.recipe.n; if(b.id === 'compost' && S.eco.good) n *= 2; b.done += n; b.q--; b.t = t + it.recipe.time*1000; mapDirty = true; }
      else if(tickN % 1 === 0) mapDirty = true;
    }
    if(b.id === 'greenhouse' && b.crop && b.crop.prog < 100){ const cp = cropOf(b.crop.type); b.crop.prog = Math.min(100, b.crop.prog + 2.5*cp.speed*(S.night ? (cp.nightOK ? 2 : 1) : (cp.day||2))); if(b.crop.prog >= 100) mapDirty = true; }
    if(b.id === 'evergreen' && b.cones < 5 && t >= (b.conesAt||0)){ b.cones++; b.conesAt = t + rnd(25e3, 45e3); mapDirty = true; }
  });
  // 날씨
  if(t >= S.weatherAt){ const keys = Object.keys(WEATHER); S.weather = pick(keys); S.weatherAt = t + 120e3; S.stats.weatherSeen[S.weather] = 1; if(screen==='forest') renderSky(); if(S.introSeen) toast(`${WEATHER[S.weather].e} 날씨가 바뀌었어요: ${WEATHER[S.weather].n}${S.weather!=='calm'?' · '+WEATHER[S.weather].tip:''}`); checkAchs(); }
  // 별똥별
  if(S.shower && t < S.shower && screen === 'forest' && S.night && !shoot && !anyModal()){ spawnShoot(); shoot.dur = 3800; shoot.shower = true; }
  if(screen === 'forest' && !anyModal() && !placing && !editMode && S.introSeen && reached('q_star') && !shoot && t >= nextShootAt){ spawnShoot(); nextShootAt = t + rnd(75e3, 130e3); }
  // 생태 숲 (머무는 동안만 진행)
  if(screen === 'eco' && tickN % 2 === 0){ ecoTick(); renderEco(); checkQuest(); checkAchs(); renderTop(); }
  if(ecoEventT > 0 && --ecoEventT === 0) $('#eco-event').classList.add('hidden');
  if(screen === 'forest' && (mapDirty || has('windmill')) && !drag) renderMap();
  if(tickN % 3 === 0){ checkQuest(); renderTop(); }
  if(tickN % 5 === 0) save();
}


// ---------- 그림 자동 불러오기 ----------
// assets/items/<id>.png, assets/habitats/<id>.png 파일이 있으면 자동으로 상자·이모지 대신 그림을 써요.
const ART = {};
// ---------- 이모지 → 그림 아이콘 (기기마다 모양이 달라지거나 깨지지 않게) ----------
const EMO_ICON = {'✨':'res_starlight','⭐':'res_constel','🍂':'res_leaf','🟤':'res_compost','🫧':'res_air','💨':'res_oxygen',
  '🌫':'res_vapor','☁':'res_cloud','🌱':'crop_sprout','🏪':'ui_shop','🌌':'wx_clear','🌛':'wx_calm','🌟':'fx_tree_star','🥬':'res_veg','🌰':'res_pinecone','🥗':'res_seed_spinach','🥕':'res_seed_carrot','🫛':'res_seed_radish','🍓':'res_seed_berry','🧄':'res_seed_garlic','🪙':'ic_gold','💡':'ic_light','🌿':'ic_env',
  '🌙':'time_night','☀':'time_day','❄':'wx_snow','🌬':'wx_wind','🎵':'ob_note','⏳':'ob_ext','🌠':'ob_star',
  '🏠':'ui_forest','🐇':'ani_rabbit','🐿':'ani_squirrel','🐦':'ani_sparrow','🦊':'ani_fox','🦉':'ani_owl','🪱':'ani_worm','🐻':'ani_bear','🐸':'ani_frog','🦢':'ani_swan','🎁':'fx_gift','💤':'fx_zz','🗺':'ui_explore','🛠':'ui_build','🎒':'ui_bag','🏆':'ui_ach','✏':'ui_edit','🔍':'ui_zoom'};
let EMO_RE = null; const TOKEN_EMO = {};
function setupResTokens(){
  if(typeof ART_DATA === 'undefined') return;
  let n = 0xE100;
  Object.keys(RES).forEach(k => { const key = k.startsWith('v_') ? 'crop_' + k.slice(2) : 'res_' + k; if(!ART_DATA[key]) return;
    const t = String.fromCharCode(n++); TOKEN_EMO[t] = RES[k].e; EMO_ICON[t] = key; RES[k].e = t; });
}
const untoken = txt => typeof txt === 'string' ? txt.replace(/[\uE100-\uE1FF]/g, c => TOKEN_EMO[c] || '') : txt;
function iconize(root){
  if(typeof ART_DATA === 'undefined') return;
  if(!EMO_RE){ const keys = Object.keys(EMO_ICON).filter(k => ART_DATA[EMO_ICON[k]]); if(!keys.length) return; EMO_RE = new RegExp('(' + keys.map(k => k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|') + ')️?', 'gu'); }
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {acceptNode: n => {
    const p = n.parentNode; if(!p || p.closest && (p.closest('svg') || p.closest('textarea,input,script,style'))) return NodeFilter.FILTER_REJECT;
    EMO_RE.lastIndex = 0; return EMO_RE.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT; }});
  const list = []; while(walk.nextNode()) list.push(walk.currentNode);
  list.forEach(n => {
    const frag = document.createDocumentFragment(); let last = 0; const t = n.nodeValue; EMO_RE.lastIndex = 0; let m;
    while((m = EMO_RE.exec(t))){ if(m.index > last) frag.appendChild(document.createTextNode(t.slice(last, m.index)));
      const im = document.createElement('img'); im.className = 'emo'; im.alt = m[1]; im.src = ART_DATA[EMO_ICON[m[1]]]; frag.appendChild(im); last = m.index + m[0].length; }
    if(last < t.length) frag.appendChild(document.createTextNode(t.slice(last)));
    n.parentNode.replaceChild(frag, n);
  });
}
function startIconize(){
  iconize(document.body);
  new MutationObserver(ms => { ms.forEach(m => { if(m.type === 'characterData'){ if(m.target.parentNode) iconize(m.target.parentNode); } else m.addedNodes.forEach(n => { if(n.nodeType === 1) iconize(n); else if(n.nodeType === 3 && n.parentNode) iconize(n.parentNode); }); }); })
    .observe(document.body, {childList:true, subtree:true, characterData:true});
}
function loadArt(){
  const ids = ITEMS.map(i => ['assets/items/', i.id]).concat(ACHS.map(a => ['assets/items/', 't_'+a.id]), HABITATS.map(h => ['assets/habitats/', h.id]));
  ids.forEach(([dir, id]) => { if(typeof ART_DATA !== 'undefined' && ART_DATA[id]){ ART[id] = ART_DATA[id]; return; } const im = new Image(); im.onload = () => { ART[id] = dir + id + '.png'; clearTimeout(loadArt._t); loadArt._t = setTimeout(render, 200); }; im.src = dir + id + '.png'; });
}

// 예전 저장(작은 칸 크기)의 건물을 새 크기로 다시 놓기: 자리가 없으면 근처 빈자리, 그래도 없으면 가방으로
// 칸 크기 바뀐 예전 저장 정리 (sizeVer 5: 온실·화단·트로피 2×2). 겹치면 근처 빈자리로, 자리가 없으면 가방으로
function fixSizes(){
  if(S.sizeVer === 6) return;
  const old = S.buildings; S.buildings = []; let moved = 0;
  old.forEach(b => {
    let spot = null;
    for(let r=0; r<6 && !spot; r++) for(let dx=-r; dx<=r && !spot; dx++) for(let dy=-r; dy<=r && !spot; dy++){
      if(Math.max(Math.abs(dx),Math.abs(dy)) !== r) continue;
      if(canPlace(b.id, b.x+dx, b.y+dy, b.rot, null)) spot = [b.x+dx, b.y+dy];
    }
    if(spot){ b.x = spot[0]; b.y = spot[1]; S.buildings.push(b); }
    else if(b.id !== 'worldtree'){ S.stored[b.id] = (S.stored[b.id]||0) + 1; moved++; }
    else S.buildings.push(b);
  });
  S.sizeVer = 6; save();
  if(moved) setTimeout(() => toast(`🎒 온실·화단·트로피 자리가 넓어져서 자리가 모자란 ${moved}개는 가방에 넣어 두었어요`), 1500);
}
function init(){
  if(DEMO && !S.introSeen) applyDemo();
  fixSizes();
  setupResTokens(); loadArt(); startIconize();
  document.querySelectorAll('#rail [data-go]').forEach(b => b.onclick = () => { closeModals(); go(b.dataset.go); });
  document.querySelectorAll('#rail [data-open]').forEach(b => b.onclick = () => { closeModals(); ({build:openBuild, shop:openShop, bag:openBag, ach:openAch})[b.dataset.open](); });
  $('#btn-edit').onclick = () => { if(screen !== 'forest') go('forest'); setEdit(!editMode); };
  // 밤·낮은 자동으로 바뀌어요. 표시만 하고, 직접 바꾸기는 오르골 룰렛으로만 (누르면 안내)
  ['#tg-night','#tg-day'].forEach(id => $(id).onclick = () => nightLock() ? toast('🌙 지금은 별을 관측하는 밤이에요. 별똥별 퀘스트를 마치면 낮과 밤이 바뀌기 시작해요') : toast('🌙☀️ 밤과 낮은 시간이 지나면 저절로 바뀌어요. 바로 바꾸고 싶으면 날씨 오르골 룰렛을 돌려 보세요'));
  $('#btn-zoom').onclick = () => { if(S.zoom > 1.01){ S.zoom = 1; S.panX = S.panY = 0; applyView(); } else { const r = $('#map').getBoundingClientRect(); zoomAt(1.8, r.x + r.width/2, r.y + r.height/2); } save(); };
  $('#zone-go').onclick = () => startZoneQuiz(curZone);
  $('#chal-go').onclick = startChallenge;
  renderArcadeList();
  $('#quest').onclick = e => { const q0 = curQuest(); if(q0 && !q0.deliver && S.qReady) return completeQuest(); if(e.target.id === 'deliver') return deliverQuest(); const q = curQuest(); if(q) questPopup(q); };
  // 🧪 숨은 테스트 충전: 테스트 모드일 때 골드 숫자를 빠르게 5번 누르면 골드·자원 가득 (TEST_EASY를 끄면 사라져요)
  { let taps = [], g = $('#t-gold').closest('.st');
    g.addEventListener('click', e => { if(!TEST_EASY) return; e.stopPropagation(); const t = now(); taps = taps.filter(x => t - x < 2500); taps.push(t);
      if(taps.length >= 5){ taps = []; testTools(); } }); }
  $('#who').onclick = () => { const m = modal(`<h2>🌲 ${S.name}</h2><p style="margin-bottom:14px">모여봐요 과학의숲 2</p><button class="mbtn" id="replay">📖 시작 이야기 다시 보기</button>`); m.querySelector('#replay').onclick = () => { m.close(); playStory(); }; };
  $('#shoot').onpointerdown = e => { e.stopPropagation(); catchShoot(); };
  setupMapInput();
  addEventListener('resize', () => render());
  if(S.weatherAt === 0) S.weatherAt = now() + 60e3;
  go('forest');
  if(DEMO) banner('🧪 체험용 숲 · 모든 단계를 끝낸 상태예요 (학생 기록과 따로 저장)');
  else if(!S.introSeen) intro(); else { if(!Object.keys(S.qbase).length) startQuest(); banner(['❄️ 한파에 잠든 겨울 숲이에요.','✨ 숲에 별빛이 가득 찼어요.','🌤️ 숲에 조금씩 포근한 기운이 돌아요.','🌸 봄이 오려나 봐요. 꽃봉오리 맺힌 숲이에요.'][skyStage()]); }
  if(!S.cycT0) setPhase(S.night !== false);
  setInterval(tick, 1000); setInterval(cycleTick, 1000); setupBgm();
  requestAnimationFrame(animShoot);
  // 개발용: 주소 끝에 #dev 를 붙이면 자원이 넉넉해져요
  if(location.hash === '#dev'){ S.gold += 50000; Object.keys(RES).forEach(k => S.res[k] += 300); render(); }
}
init();
