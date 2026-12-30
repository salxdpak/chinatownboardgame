// ===== ระบบเกม: 6 ปี มุมมองผู้เล่นคนเดียว (สลับคนในเมนู D) =====
(() => {
  const COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#a855f7', '#f59e0b'];
  const FILES = {
    photo: '3 Photo', seafood: '3 Sea food', teahouse: '3 Tea house',
    florist: '4 Florist', jewellery: '4 Jewellery', tropicalfish: '4 Tropical fish',
    dimsum: '5 Dim sum', laundry: '5 Laundry', takeout: '5 Take out',
    antiques: '6 Antiques', factory: '6 Factory', restaurant: '6 Resturant', // สะกดตามชื่อไฟล์
  };
  const tileSrc = k => encodeURI(`assets/Shop tile/${FILES[k]}.png`);
  const $ = s => document.querySelector(s);
  const cardsBox = $('#cards'), playersBox = $('#players'), board = $('#board');
  let S = null; // สถานะเกม
  let me = 0;   // ผู้เล่นที่กำลังดู
  let local = null, silent = false, onRender = null; // โหมดออนไลน์

  const shuffle = a => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  // เรียงป้าย: ขนาดธุรกิจน้อยไปมาก แล้วแยกตามชนิด
  const PHASES = { deeds: 'เลือกโฉนด', draw: 'รับป้ายร้าน', trade: 'แลกเปลี่ยน', place: 'วางร้าน', income: 'รับรายได้', end: 'จบเกม' };
  const DROP_STEP = 320; // ช่วงห่างระหว่างวงแต่ละช่อง (ms)
  const AVATARS = ['red', 'blue', 'green', 'purple', 'orange'];
  const bySize = (a, b) => SHOPS[a] - SHOPS[b] || a.localeCompare(b);
  const money = n => n.toLocaleString('en-US');

  function start(count) {
    S = {
      year: 0, turn: 0, phase: '', cells: {},
      deck: Array.from({ length: 85 }, (_, i) => i + 1),
      bag: shuffle(Object.entries(SHOPS).flatMap(([k, size]) => Array(size + 3).fill(k))),
      players: Array.from({ length: count }, (_, i) => ({ name: `ผู้เล่น ${i + 1}`, money: START_MONEY, tiles: [] })),
    };
    S.dropAt = {}; S.swap = {}; S.deals = [];
    newYear();
    S.dealAt = Date.now() + 1700; // แจกการ์ดตอนฉากเปิด
    render();
    showCurtain('เริ่มเกม', 1);
    const game = S;
    setTimeout(() => { if (S === game) { curtain.hidden = true; banner('เลือกโฉนด', 'small'); } }, 2200);
  }

  function newYear() {
    const [draw] = DEEDS[S.players.length][S.year];
    shuffle(S.deck);
    S.players.forEach(p => { p.offer = S.deck.splice(0, draw).sort((a, b) => a - b); p.picked = new Set(); p.ready = false; });
    S.phase = 'deeds'; S.dealAt = Date.now(); S.busy = false; S.blocks = [];
    render();
  }
  const keepCount = () => DEEDS[S.players.length][S.year][1];
  function togglePick(id) {
    const p = S.players[me];
    if (p.ready || S.busy || !p.offer.includes(id)) return;
    if (p.picked.has(id)) p.picked.delete(id); else if (p.picked.size < keepCount()) p.picked.add(id);
    render();
  }
  // ทุกคนต้องกดพร้อม จึงไปขั้นต่อไป
  function ready(i) {
    if (S.phase === 'deeds') if (i === me) [...S.players[i].picked].sort((a, b) => a - b).forEach((id, k) => S.dropAt[id] = Date.now() + k * DROP_STEP);
    S.players[i].ready = true;
    if (!S.players.every(p => p.ready)) return render();
    S.players.forEach(p => p.ready = false);
    S.phase === 'deeds' ? dealShops() : payIncome();
  }
  // การ์ดที่ไม่เลือกบินออก แล้วจึงยืนยัน
  function confirmDeeds() {
    if (S.busy) return;
    S.busy = true;
    const game = S, i = me;
    cardsBox.querySelectorAll('.deed:not(.on)').forEach(el => { el.style.animationDelay = '0ms'; el.classList.add('out'); });
    cardsBox.querySelectorAll('.deed.on').forEach(el => el.classList.remove('on'));
    $('#next').disabled = true;
    setTimeout(() => { if (S === game) { S.busy = false; ready(i); } }, 320);
  }
  function unready(i) {
    if (S.phase !== 'place') return;
    S.players[i].ready = false;
    render();
  }
  function dealShops() {
    let next = Math.max(Date.now(), ...Object.values(S.dropAt).map(t => t + DROP_STEP));
    S.players.flatMap(p => [...p.picked]).filter(id => !(id in S.dropAt)).sort((a, b) => a - b)
      .forEach(id => { S.dropAt[id] = next; next += DROP_STEP; });
    const dropSeconds = Math.ceil((next - Date.now()) / 1000);
    const n = S.players.length;
    S.players.forEach((p, i) => {
      p.offer.forEach(id => p.picked.has(id) ? S.cells[id] = { owner: i + 1, shop: null } : S.deck.push(id));
      p.drawn = S.bag.splice(0, SHOP_DRAW[n][S.year]);
      p.tiles.push(...p.drawn);
    });
    S.phase = 'draw'; S.arrived = false;
    render();
    const current = S;
    setTimeout(() => { if (S === current && S.phase === 'draw') { S.arrived = true; render(); } }, 1800);
    showIncoming(S.players[local ?? me].drawn);
    let left = Math.max(3, dropSeconds + 1); // รอให้วงลงครบก่อนเปลี่ยนช่วง
    const tick = () => {
      if (--left > 0) { const el = $('#count'); if (el) el.textContent = left; return setTimeout(tick, 1000); }
      S.phase = 'trade'; S.offers = []; S.draft = null; S.log = '';
      S.players.forEach(p => p.ready = false);
      render();
      banner('เข้าสู่ช่วงแลกเปลี่ยน');
    };
    setTimeout(tick, 1000);
  }
  // ===== ช่วงแลกเปลี่ยน: ส่งข้อเสนอหาผู้เล่นทีละคน =====
  const emptySide = () => ({ cells: [], tiles: [], money: 0 });
  function hasAll(i, side) {
    const p = S.players[i], left = [...p.tiles];
    return side.money <= p.money && side.cells.every(id => S.cells[id]?.owner === i + 1) &&
      side.tiles.every(k => left.includes(k) && left.splice(left.indexOf(k), 1));
  }
  const valid = o => hasAll(o.from, o.give) && hasAll(o.to, o.get);
  function move(from, to, side) {
    side.cells.forEach(id => { S.swap[id] = { old: from + 1, at: Date.now() }; S.cells[id].owner = to + 1; }); // ป้ายบนช่องติดไปด้วย
    side.tiles.forEach(k => { S.players[from].tiles.splice(S.players[from].tiles.indexOf(k), 1); S.players[to].tiles.push(k); });
    S.players[from].money -= side.money; S.players[to].money += side.money;
  }
  // ตัวเลขเงินลอยขึ้นบนการ์ดผู้เล่น (อยู่นอกกล่องรายชื่อ จึงไม่เล่นซ้ำตอนวาดใหม่)
  function floatMoney(i, amount) {
    const card = playersBox.querySelector(`[data-p="${i}"]`);
    if (!amount || !card) return;
    const el = document.createElement('div');
    el.className = `money-float ${amount > 0 ? 'plus' : 'minus'}`;
    el.textContent = `${amount > 0 ? '+' : '−'}${money(Math.abs(amount))}`;
    el.style.top = 68 + card.offsetTop + 14 + 'px';
    $('#game').appendChild(el);
    setTimeout(() => el.remove(), 2200);
  }
  function accept(o) {
    if (!valid(o)) return;
    move(o.from, o.to, o.give); move(o.to, o.from, o.get);
    S.deals.unshift({ ...o, year: S.year + 1, at: Date.now() });
    S.log = `${S.players[o.to].name} รับข้อเสนอของ ${S.players[o.from].name}`;
    S.offers = S.offers.filter(x => x !== o && valid(x)); // ข้อเสนอที่ใช้ของซึ่งย้ายไปแล้วจะถูกลบ
    S.draft = null;
    render();
    floatMoney(o.from, o.get.money - o.give.money);
    floatMoney(o.to, o.give.money - o.get.money);
  }
  // เปิดข้อเสนอเดิมขึ้นมาแก้ (ถ้าเป็นของคนอื่น = ต่อรองกลับ)
  function editOffer(o) {
    const mine = o.from === me, to = mine ? o.to : o.from;
    if (S.players[me].ready || S.players[to].ready) return;
    const load = (side, i) => {
      const used = new Set();
      return { cells: [...side.cells], money: side.money, tiles: side.tiles.map(k => {
        const n = S.players[i].tiles.findIndex((t, j) => t === k && !used.has(j));
        used.add(n); return n;
      }) };
    };
    S.draft = { from: me, to, edit: o, give: load(mine ? o.give : o.get, me), get: load(mine ? o.get : o.give, to) };
    render();
  }
  function toggleDone(i) {
    const p = S.players[i];
    p.ready = !p.ready;
    if (p.ready) { S.offers = S.offers.filter(o => o.from !== i && o.to !== i); if (i === me) S.draft = null; }
    if (S.players.every(q => q.ready)) {
      S.phase = 'place'; S.draft = null;
      S.players.forEach(q => { q.ready = false; q.placed = new Set(); q.selected = null; });
      banner('ช่วงวางป้ายร้าน');
    }
    render();
  }
  const flip = (list, v) => list.includes(v) ? list.splice(list.indexOf(v), 1) : list.push(v);
  const miniDeed = id => `<i class="deed mini"><span>${id}</span></i>`;
  const describe = side => [
    side.cells.map(miniDeed).join(''),
    [...side.tiles].sort(bySize).map(k => `<img src="${tileSrc(k)}" title="${k}">`).join(''),
    side.money ? '$' + money(side.money) : '',
  ].filter(Boolean).join(' + ') || 'ไม่มี';

  // แผงสร้างข้อเสนอ (แทนรายชื่อผู้เล่น กระดานยังคลิกได้)
  const builder = document.createElement('div');
  builder.id = 'builder';
  const history = document.createElement('div');
  history.id = 'history'; history.hidden = true;
  $('#game').append(builder, history);
  const yearBox = document.createElement('div');
  yearBox.id = 'year';
  $('#game').appendChild(yearBox);
  function drawBuilder() {
    const d = S.draft;
    const column = (key, i, label) => {
      const side = d[key], p = S.players[i];
      return `<div class="side" style="border-color:${COLORS[i]}"><b>${label}</b>
        <div class="chips">${ownedBy(i).map(id => `<button data-side="${key}" data-cell="${id}" class="deed mini ${side.cells.includes(id) ? 'on' : ''}"><span>${id}</span></button>`).join('') || 'ไม่มีโฉนด'}</div>
        <div class="chips">${p.tiles.map((k, n) => `<button data-side="${key}" data-tile="${n}" class="${side.tiles.includes(n) ? 'on' : ''}" title="${k}"><img src="${tileSrc(k)}" alt="${k}"></button>`).join('')}</div>
        <div class="chips"><button data-side="${key}" data-money="-1">−</button> $${money(side.money)} <button data-side="${key}" data-money="1">+</button></div></div>`;
    };
    builder.innerHTML = `<h3>ข้อเสนอถึง ${S.players[d.to].name}</h3>${column('give', me, 'คุณให้')}${column('get', d.to, 'คุณขอ')}
      <div class="chips"><button id="send" ${isBlocked(d.to, me) ? 'disabled' : ''}>${isBlocked(d.to, me) ? '🚫 ถูกบล็อก' : d.edit ? 'ส่งข้อเสนอที่แก้' : 'ส่งข้อเสนอ'}</button><button id="cancel">ยกเลิก</button></div>`;
    builder.querySelectorAll('[data-side]').forEach(el => el.onclick = () => {
      const side = d[el.dataset.side], owner = S.players[el.dataset.side === 'give' ? me : d.to];
      if (el.dataset.cell) flip(side.cells, Number(el.dataset.cell));
      else if (el.dataset.tile) flip(side.tiles, Number(el.dataset.tile));
      else side.money = Math.min(owner.money, Math.max(0, side.money + Number(el.dataset.money) * MONEY_STEP));
      render();
    });
    $('#cancel').onclick = () => { S.draft = null; render(); };
    $('#send').onclick = () => {
      const side = (key, i) => ({ cells: [...d[key].cells].sort((a, b) => a - b), tiles: d[key].tiles.map(n => S.players[i].tiles[n]), money: d[key].money });
      const offer = { from: me, to: d.to, give: side('give', me), get: side('get', d.to) };
      const items = x => x.cells.length + x.tiles.length + x.money;
      if (!items(offer.give) && !items(offer.get)) return;
      S.draft = null;
      submitOffer(offer, d.edit?.id);
    };
  }
  const announce = document.createElement('div');
  announce.id = 'announce'; announce.hidden = true;
  $('#game').appendChild(announce);
  const who = i => `<b style="color:${COLORS[i]}">${S.players[i].name}</b>`;
  const dealText = o => `${who(o.from)} ให้ ${describe(o.give)} ⇄ ${who(o.to)} ให้ ${describe(o.get)}`;
  function drawDeals() {
    const last = S?.deals[0], age = last ? Date.now() - last.at : Infinity;
    announce.hidden = age >= 6000;
    if (!announce.hidden) announce.innerHTML = `<div style="animation-delay:-${age}ms">📢 ดีลสำเร็จ: ${dealText(last)}</div>`;
    history.hidden = false;
    history.innerHTML = `<b>ดีลที่เกิดขึ้น</b>` + (S.deals.map(o => `<div>ปี ${o.year} · ${dealText(o)}</div>`).join('') || '<div>ยังไม่มีดีล</div>');
  }

  const seenRejects = new Set(), seenDeals = new Set();
  function drawRejects() {
    (S?.rejects || []).filter(r => r.from === me && !seenRejects.has(r.id) && Date.now() - r.at < 8000).forEach(r => {
      seenRejects.add(r.id);
      const el = document.createElement('div');
      el.className = 'rejected';
      el.innerHTML = `❌ <b style="color:${COLORS[r.to]}">${S.players[r.to].name}</b> ปฏิเสธดีล: คุณให้ ${describe(r.give)} ⇄ ขอ ${describe(r.get)}`;
      $('#game').appendChild(el);
      setTimeout(() => el.remove(), 4000);
    });
  }
  const toasts = document.createElement('div');
  toasts.id = 'toasts'; toasts.hidden = true;
  $('#game').appendChild(toasts);
  const giver = (i, side) => `<div class="giver"><img class="face" src="assets/avatar/avatar_${AVATARS[i]}.png" alt=""><b style="color:${COLORS[i]}">${S.players[i].name}</b><span>ให้</span>${describe(side)}</div>`;
  function drawToasts() {
    const list = !S || S.phase !== 'trade' ? '' : S.offers.map((o, n) => {
      if (o.from !== me && o.to !== me) return '';
      const mine = o.from === me, other = mine ? o.to : o.from;
      return `<div class="toast ${mine ? 'sent' : ''}" style="border-color:${COLORS[other]}"><b style="color:${COLORS[other]}">${mine ? 'รอ ' + S.players[other].name + ' ตอบ' : 'ข้อเสนอจาก ' + S.players[other].name}</b>
        ${giver(other, mine ? o.get : o.give)}${giver(me, mine ? o.give : o.get)}
        <div>${mine ? `<button data-edit="${n}">แก้ไข</button> <button data-drop="${n}">ถอน</button>` : `<button data-accept="${n}">รับ</button> <button data-edit="${n}">แก้ไข</button> <button data-drop="${n}">ปฏิเสธ</button>`}</div></div>`;
    }).join('');
    toasts.hidden = !list;
    const mine = (S?.offers || []).filter(o => o.from === me || o.to === me);
    const incoming = mine.filter(o => o.to === me).length;
    toasts.innerHTML = `<div class="count">ดีลของคุณ <b>${mine.length}</b><span>รอคุณตอบ ${incoming}</span></div><div class="list">${list}</div>`;
    const box = toasts.querySelector('.list'), items = [...box.querySelectorAll('.toast')];
    // ทุกดีลสูงเท่ากัน และกล่องสูงพอดีหนึ่งดีล
    const height = Math.max(0, ...items.map(el => el.offsetHeight));
    if (height) { items.forEach(el => el.style.height = height + 'px'); box.style.height = height + 'px'; }
    if (S && items.length) {
      S.toastAt = Math.min(S.toastAt || 0, items.length - 1);
      box.scrollTop = items[S.toastAt].offsetTop;
    }
    // หมุนล้อเมาส์หนึ่งครั้ง = เลื่อนหนึ่งดีล
    let locked = false;
    box.onwheel = e => {
      e.preventDefault();
      if (locked || !e.deltaY) return;
      const next = Math.max(0, Math.min(items.length - 1, S.toastAt + Math.sign(e.deltaY)));
      if (next === S.toastAt) return;
      S.toastAt = next; locked = true;
      box.scrollTo({ top: items[next].offsetTop, behavior: 'smooth' });
      setTimeout(() => locked = false, 300);
    };
    // ลากแถบเลื่อนหรือปัดนิ้ว: จำตำแหน่งดีลที่ใกล้ที่สุด
    box.onscroll = () => {
      if (locked) return;
      items.forEach((el, i) => { if (Math.abs(el.offsetTop - box.scrollTop) < el.offsetHeight / 2) S.toastAt = i; });
    };
    const fresh = mine.filter(o => o.to === me && !seenDeals.has(o.id));
    fresh.forEach(o => seenDeals.add(o.id));
    if (fresh.length) {
      toasts.classList.remove('shake');
      void toasts.offsetWidth; // เริ่มแอนิเมชันใหม่
      toasts.classList.add('shake');
      setTimeout(() => toasts.classList.remove('shake'), 800);
    }
    toasts.querySelectorAll('[data-edit]').forEach(el => el.onclick = () => editOffer(S.offers[el.dataset.edit]));
    toasts.querySelectorAll('[data-accept]').forEach(el => el.onclick = () => accept(S.offers[el.dataset.accept]));
    toasts.querySelectorAll('[data-drop]').forEach(el => el.onclick = () => dropOffer(S.offers[el.dataset.drop].id));
  }

  function payIncome() {
    S.players.forEach((p, i) => { p.income = calcIncome(S.cells, i + 1); p.money += p.income; });
    S.phase = S.year === YEARS - 1 ? 'end' : 'income';
    S.left = 5; S.showFinale = false;
    render();
    S.players.forEach((p, i) => floatMoney(i, p.income));
    const game = S;
    if (S.phase === 'end') return setTimeout(() => { if (S === game) { S.showFinale = true; render(); } }, 1800);
    const tick = () => {
      if (S !== game) return;
      if (--S.left > 0) { const el = $('#count'); if (el) el.textContent = S.left; return setTimeout(tick, 1000); }
      yearTransition();
    };
    setTimeout(tick, 1000);
  }

  // ฉากเปลี่ยนปี: ปิดจอ -> เปลี่ยนปีข้างหลัง -> เปิดจอ
  const curtain = document.createElement('div');
  curtain.id = 'curtain'; curtain.hidden = true;
  $('#game').appendChild(curtain);
  function showCurtain(text, year) {
    curtain.innerHTML = `<div><small>${text}</small><b>เข้าสู่ปีที่ ${year}</b></div>`;
    curtain.hidden = false;
  }
  // ป้ายคั่นช่วง (เบากว่าฉากเปลี่ยนปี)
  function banner(text, size = '') {
    const el = document.createElement('div');
    el.className = `banner ${size}`;
    el.innerHTML = `<span>${text}</span>`;
    $('#game').appendChild(el);
    setTimeout(() => el.remove(), 1700);
  }
  // การ์ดป้ายร้านที่เพิ่งได้: โชว์สั้น ๆ แล้วบินลงช่องทรัพย์สิน
  function showIncoming(tiles) {
    const el = document.createElement('div');
    el.id = 'incoming';
    el.innerHTML = tiles.map((k, i) => `<img class="got" style="animation-delay:${i * 0.08}s" src="${tileSrc(k)}" alt="${k}">`).join('');
    $('#game').appendChild(el);
    setTimeout(() => el.remove(), 2200);
  }
  // ช่องทรัพย์สิน: โฉนด | ป้ายร้าน
  function assets(p) {
    const ids = [...new Set([...ownedBy(me), ...(S.phase === 'deeds' ? p.picked : [])])].sort((a, b) => a - b);
    const held = [...p.tiles]; // ของที่มีอยู่ก่อนรับรอบนี้
    if (S.phase === 'draw') p.drawn.forEach(k => held.splice(held.indexOf(k), 1));
    const tiles = S.phase === 'draw' && !S.arrived ? held : p.tiles;
    const motion = k => S.phase !== 'draw' || !S.arrived || !p.drawn.includes(k) ? '' : held.includes(k) ? 'bump' : 'new';
    const deeds = ids.map(id => `<i class="deed ${S.draft?.give.cells.includes(id) ? 'on' : ''}" data-give="${id}"><span>${id}</span></i>`).join('');
    const shops = [...new Set(tiles)].map(k => stackCard(k, count(tiles, k), '', motion(k))).join('');
    return `<section class="group deeds ${ids.length > 7 ? 'dense' : ''}"><small>โฉนด ${ids.length}</small><div>${deeds}</div></section>` +
      `<section class="group shops ${new Set(tiles).size > 5 ? 'dense' : ''}"><small>ป้ายร้าน ${tiles.length}</small><div>${shops}</div></section>`;
  }
  const hint = document.createElement('div');
  hint.id = 'hint'; hint.hidden = true;
  $('#game').appendChild(hint);
  function hintText() {
    const p = S.players[me];
    if (S.phase === 'deeds') return p.ready ? 'รอผู้เล่นคนอื่นเลือกโฉนด' : `เลือกโฉนดที่จะเก็บ ${keepCount()} ใบ (คลิกการ์ดหรือช่องบนแผนที่) แล้วกดยืนยัน`;
    if (S.phase === 'draw') return 'รับป้ายร้านประจำปี';
    if (S.phase === 'trade') return p.ready ? 'คุณจบการแลกแล้ว รอผู้เล่นคนอื่น' : S.draft ? 'เลือกของที่จะให้และของที่จะขอ แล้วกดส่งข้อเสนอ' : 'คลิกผู้เล่นทางขวาเพื่อส่งข้อเสนอ แลกครบแล้วกดจบการแลก';
    if (S.phase === 'place') return p.ready ? 'รอผู้เล่นคนอื่นวางป้ายร้าน' : 'ลากป้ายร้านไปวางบนโฉนดของคุณ ร้านชนิดเดียวกันติดกันได้เงินมากขึ้น';
    if (S.phase === 'income') return 'รับรายได้จากร้านทั้งหมดของคุณ';
    return 'จบเกม ผู้ที่มีเงินมากที่สุดเป็นผู้ชนะ';
  }
  function yearTransition() {
    const game = S;
    modal.classList.add('leave');
    showCurtain(S.year + 2 === YEARS ? 'ปีสุดท้าย' : 'ขึ้นปีใหม่', S.year + 2);
    setTimeout(() => {
      if (S !== game) return;
      S.year++;
      modal.classList.remove('leave');
      newYear();
      S.dealAt = Date.now() + 800; // แจกการ์ดตอนฉากเปิดแล้ว
      render();
      setTimeout(() => { curtain.hidden = true; banner('เลือกโฉนด', 'small'); }, 800);
    }, 1400);
  }
  const finale = document.createElement('div');
  finale.id = 'finale'; finale.hidden = true;
  $('#game').appendChild(finale);
  function drawFinale() {
    if (!S || S.phase !== 'end' || !S.showFinale) { finale.hidden = true; return; }
    if (!finale.hidden && finale.dataset.me === String(me)) return;
    finale.dataset.me = me; finale.hidden = false;
    const ranked = S.players.map((p, i) => ({ p, i })).sort((a, b) => b.p.money - a.p.money);
    const best = ranked[0].p.money;
    finale.innerHTML = `<h1>สรุปผลหลังจบปีที่ ${YEARS}</h1><div class="standings">` + ranked.map(({ p, i }, n) => {
      const rank = 1 + ranked.filter(x => x.p.money > p.money).length;
      return `<div class="rank ${p.money === best ? 'winner' : ''}" style="--c:${COLORS[i]};animation-delay:${0.4 + (ranked.length - 1 - n) * 0.3}s">
        <b class="place">${p.money === best ? '👑' : rank}</b>
        <img src="assets/avatar/avatar_${AVATARS[i]}.png" alt="">
        <span class="who">${p.name}${i === me ? ' <em class="badge">คุณ</em>' : ''}</span>
        <small>ปีสุดท้าย +$${money(p.income)} · โฉนด ${ownedBy(i).length}</small>
        <b class="total">$${money(p.money)}</b></div>`;
    }).join('') + '</div><button id="again">เล่นใหม่</button>';
    $('#again').onclick = () => { if (local !== null) return location.reload(); S = null; render(); };
  }
  const modal = document.createElement('div');
  modal.id = 'modal'; modal.hidden = true;
  $('#game').appendChild(modal);
  function drawModal() {
    modal.hidden = !S || S.phase !== 'income';
    if (modal.hidden) return;
    const end = S.phase === 'end';
    const best = Math.max(...S.players.map(q => q.money));
    modal.innerHTML = `<h2>${end ? 'จบเกม ผู้ชนะ: ' + S.players.filter(q => q.money === best).map(q => q.name).join(', ') : 'รายได้ปีที่ ' + (S.year + 1)}</h2>` +
      S.players.map((q, i) => `<div class="row" style="animation-delay:${0.25 + i * 0.12}s"><b style="color:${COLORS[i]}">${q.name}</b><span>+$${money(q.income)}</span><span>รวม $${money(q.money)}</span></div>`).join('') +
      (end ? '<button id="again">เล่นใหม่</button>' : `<p>ปีถัดไปใน <b id="count">${S.left}</b></p>`);
    if (end) $('#again').onclick = () => { S = null; render(); };
  }

  function unplace(id) {
    const p = S.players[me], cell = S.cells[id];
    if (S.phase !== 'place' || p.ready || !p.placed.has(id)) return;
    p.tiles.push(cell.shop); cell.shop = null; p.placed.delete(id);
    render();
  }
  const isBlocked = (by, who) => !!S.blocks?.includes(by + '>' + who); // by บล็อก who
  function toggleBlock(i) {
    if (S.phase !== 'trade' || i === me || !S.players[i]) return;
    const key = me + '>' + i;
    if (S.blocks.includes(key)) S.blocks = S.blocks.filter(k => k !== key);
    else { S.blocks.push(key); S.offers = S.offers.filter(o => !(o.from === i && o.to === me)); }
    render();
  }
  function submitOffer(offer, editId) {
    if (isBlocked(offer.to, offer.from)) return render();
    offer.id = Date.now() + Math.random();
    S.offers = S.offers.filter(o => o.id !== editId); // แทนที่ข้อเสนอเดิม
    S.offers.push(offer);
    render();
  }
  function dropOffer(id) {
    const rejected = S.offers.find(o => o.id === id && o.to === me);
    if (rejected) S.rejects = [...(S.rejects || []).filter(r => Date.now() - r.at < 8000), { ...rejected, at: Date.now() }];
    S.offers = S.offers.filter(o => o.id !== id || (o.from !== me && o.to !== me));
    render();
  }
  function place(id, shop) {
    const p = S.players[me], cell = S.cells[id];
    if (S.phase !== 'place' || p.ready || !cell || cell.owner !== me + 1 || cell.shop || !p.tiles.includes(shop)) return;
    cell.shop = shop; p.placed.add(id);
    p.tiles.splice(p.tiles.indexOf(shop), 1);
    p.selected = p.tiles.includes(p.selected) ? p.selected : null;
    render();
  }

  board.addEventListener('click', e => {
    const g = e.target.closest('g[data-id]');
    const debugOpen = $('#debug') && !$('#debug').hidden;
    if (!g || debugOpen || !S) return;
    const id = Number(g.dataset.id), p = S.players[me];
    if (S.phase === 'deeds') return togglePick(id);
    if (S.phase === 'trade') {
      const d = S.draft, owner = S.cells[id]?.owner - 1;
      if (!d || (owner !== me && owner !== d.to)) return;
      flip(d[owner === me ? 'give' : 'get'].cells, id);
      return render();
    }
    if (S.phase !== 'place' || p.ready) return;
    if (p.placed.has(id)) { // คลิกซ้ำ: เอาป้ายที่เพิ่งวางคืนมือ
      return unplace(id);
    }
    place(id, p.selected);
  });

  // ลากป้ายเป็นการ์ดลอยตามเมาส์ (ถ้าไม่ขยับ = คลิกเลือก)
  function startDrag(e, shop) {
    e.preventDefault();
    const ghost = document.createElement('img');
    ghost.className = 'ghost'; ghost.src = tileSrc(shop);
    let moved = false, lastX = e.clientX, target = 0, angle = 0, speed = 0;
    const sway = () => {
      if (!ghost.isConnected) return;
      speed = (speed + (target - angle) * 0.12) * 0.82;
      angle += speed;
      target *= 0.85;
      ghost.style.transform = `translate(-50%, -20%) rotate(${angle}deg) scale(1.1)`;
      window.requestAnimationFrame?.(sway);
    };
    const move = ev => {
      if (!moved && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 6) return;
      if (!moved) { moved = true; document.body.appendChild(ghost); window.requestAnimationFrame?.(sway); }
      // ลากไปทางขวา ส่วนล่างของการ์ดจะตามมาช้ากว่า (เอียงตามแรงเหวี่ยง)
      target = Math.max(-35, Math.min(35, (ev.clientX - lastX) * 2.2));
      lastX = ev.clientX;
      ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px';
    };
    const end = ev => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', end);
      removeEventListener('pointercancel', end);
      ghost.remove();
      if (ev.type === 'pointercancel') return;
      if (!moved) { const q = S.players[me]; q.selected = q.selected === shop ? null : shop; return render(); }
      const g = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('#board g[data-id]');
      if (g) place(Number(g.dataset.id), shop);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
  }

  const cellG = id => board.querySelector(`g[data-id="${id}"]`);
  const pos = id => ['x', 'y'].map(a => Number(cellG(id).querySelector('rect').getAttribute(a)));

  // ทำให้แผนที่มืด ยกเว้นช่อง lit และใส่แสงรอบช่อง glow (lit = null คือไม่ต้องมืด)
  function spotlight(lit, glow = [], color = '#fff', breathe = false) {
    board.querySelectorAll('.fx').forEach(el => el.remove());
    if (!lit) return;
    const square = (id, attr) => { const [x, y] = pos(id); return `<rect x="${x}" y="${y}" width="44" height="44" ${attr}/>`; };
    const holes = lit.map(id => square(id, 'fill="#000"')).join('');
    const rings = glow.map(g => {
      const [id, c] = Array.isArray(g) ? g : [g, color];
      return square(id, `rx="5" fill="none" stroke="${c}" stroke-width="4" style="color:${c}"`);
    }).join('');
    board.querySelector('svg').insertAdjacentHTML('beforeend',
      `<g class="fx" pointer-events="none"><mask id="hole"><rect width="1280" height="720" fill="#fff"/>${holes}</mask><rect width="1280" height="720" fill="#000" opacity=".65" mask="url(#hole)"/>` +
      `<g class="glow ${breathe ? 'breathe' : ''}" style="color:${color};animation-delay:-${Date.now() % 1600}ms">${rings}</g></g>`);
  }
  function phaseLight() {
    if (!S) return spotlight(null);
    const p = S.players[me];
    if (S.phase === 'deeds' && !p.ready) return spotlight([...p.offer, ...ownedBy(me)], p.offer, COLORS[me], true);
    if (S.phase === 'place' && !p.ready && (p.tiles.length || p.placed.size)) {
      const mine = ownedBy(me);
      return spotlight(mine, p.tiles.length ? mine.filter(id => !S.cells[id].shop) : [], COLORS[me], true);
    }
    if (S.phase === 'trade' && S.draft) {
      const d = S.draft, picked = [...d.give.cells, ...d.get.cells];
      const glow = [me, d.to].flatMap(i => ownedBy(i).map(id => [id, picked.includes(id) ? '#fff' : COLORS[i]]));
      return spotlight([...ownedBy(me), ...ownedBy(d.to)], glow);
    }
    spotlight(null);
  }
  const ownedBy = i => Object.keys(S.cells).filter(id => S.cells[id].owner === i + 1).map(Number);

  const ring = (x, y) => `<circle cx="${x + 22}" cy="${y + 22}" r="21" fill="none" stroke="#fff" stroke-width="1.8"/>`;
  function drawBoard() {
    board.querySelectorAll('.tile, .own').forEach(el => el.remove());
    board.querySelectorAll('g[data-id]').forEach(g => {
      const id = Number(g.dataset.id), text = g.querySelector('text');
      const plate = g.querySelector('.num');
      text.removeAttribute('display');
      plate.removeAttribute('display');
      if (!S) return;
      let cell = S.cells[id];
      let pending = false;
      if (S.phase === 'deeds' && S.players[me].picked.has(id)) { cell = { owner: me + 1 }; pending = !S.players[me].ready; }
      if (!cell) return;
      const [x, y] = pos(id);
      if (cell.shop) {
        text.setAttribute('display', 'none');
        plate.setAttribute('display', 'none');
        text.insertAdjacentHTML('beforebegin', `<image class="tile" href="${tileSrc(cell.shop)}" x="${x + 7}" y="${y + 7}" width="30" height="30" pointer-events="none"/>`);
      }
      const dot = !pending && cell.owner === me + 1 ? `<circle cx="${x + 8}" cy="${y + 8}" r="5.5" fill="${COLORS[me]}" stroke="#fff" stroke-width="2"/>` : '';
      const swap = S.swap[id], since = swap ? Date.now() - swap.at : Infinity;
      const age = Date.now() - (S.dropAt[id] || 0);
      const drop = since < 1100 ? `class="drop" style="animation-delay:${400 - since}ms"`
        : !pending && age < 700 ? `class="drop" style="animation-delay:${-age}ms"` : '';
      if (since < 400) {
        const oldDot = swap.old === me + 1 ? `<circle cx="${x + 8}" cy="${y + 8}" r="5.5" fill="${COLORS[me]}" stroke="#fff" stroke-width="2"/>` : '';
        g.insertAdjacentHTML('beforeend', `<g class="own" pointer-events="none"><g class="lift" style="animation-delay:-${since}ms"><circle cx="${x + 22}" cy="${y + 22}" r="18" fill="none" stroke="${COLORS[swap.old - 1]}" stroke-width="4.5"/>${ring(x, y)}${oldDot}</g></g>`);
      }
      g.insertAdjacentHTML('beforeend', `<g class="own" pointer-events="none"><g ${drop}><circle cx="${x + 22}" cy="${y + 22}" r="18" fill="none" stroke="${COLORS[cell.owner - 1]}" stroke-width="4.5" ${pending ? 'stroke-dasharray="7 5"' : ''}/>${pending ? '' : ring(x, y)}${dot}</g></g>`);
    });
  }

  // ป้ายร้านในมือ: มีหลายใบ = ซ้อนกัน พร้อมจำนวนมุมขวาบน
  const stackCard = (k, n, attrs, cls = '') =>
    `<${attrs ? 'button' : 'div'} class="shoptile ${cls}" title="${k}" ${attrs}>` +
    (n > 2 ? `<img class="under u2" src="${tileSrc(k)}" alt="" draggable="false">` : '') +
    (n > 1 ? `<img class="under u1" src="${tileSrc(k)}" alt="" draggable="false">` : '') +
    `<img class="top" src="${tileSrc(k)}" alt="${k}" draggable="false">${n > 1 ? `<span>×${n}</span>` : ''}</${attrs ? 'button' : 'div'}>`;
  const count = (list, k) => list.filter(t => t === k).length;
  const button = (label, id, off) => `<button id="${id}" ${off ? 'disabled' : ''}>${label}</button>`;

  function render() {
    if (silent) return;
    onRender?.();
    S?.players.forEach(q => { q.tiles.sort(bySize); q.drawn?.sort(bySize); });
    drawBoard();
    drawModal();
    drawFinale();
    yearBox.hidden = !S;
    hint.hidden = !S;
    if (S) hint.innerHTML = `<span>${hintText()}</span>`;
    if (S) yearBox.innerHTML = `<span>ปีที่ ${S.year + 1} / ${YEARS}</span><span class="phase">${PHASES[S.phase]}</span>`;
    $('#game').classList.toggle('trading', !!(S && S.phase === 'trade' && S.draft && S.draft.from === me));
    if (!S) history.hidden = true;
    drawToasts();
    drawRejects();
    if (!S) {
      spotlight(null);
      playersBox.innerHTML = cardsBox.innerHTML = ''; // ยังไม่เริ่มเกม: หน้าห้องออนไลน์บังอยู่
      return;
    }
    playersBox.innerHTML = S.players.map((q, i) =>
      `<div class="player ${i === me ? 'active' : ''} ${S.phase === 'trade' && isBlocked(me, i) ? 'iblock' : ''} ${S.phase === 'trade' && isBlocked(i, me) ? 'blockedme' : ''} ${S.phase === 'trade' && q.ready ? 'done' : ''}" data-p="${i}" style="--c:${COLORS[i]}">` +
      (S.phase === 'trade' && i !== me ? `<button class="block ${isBlocked(me, i) ? 'on' : ''}" data-block="${i}" title="${isBlocked(me, i) ? 'ปลดบล็อก' : 'บล็อกข้อเสนอจากคนนี้'}">🚫</button>` : '') +
      `<i class="avatar" style="background-image:url(assets/avatar/avatar_${AVATARS[i]}.png)"></i><div class="info">` +
      `<b>${q.name}${i === me ? ' <em class="badge">คุณ</em>' : ''}${q.ready ? ' ✓' : ''}</b>` +
      `<div class="stats"><span class="cash" title="เงิน"><img src="assets/moneyicon.png" alt="เงิน">$${money(q.money)}</span><span title="โฉนด">🏠 ${ownedBy(i).length}</span><span title="ป้ายในมือ">🏪 ${q.tiles.length}</span></div></div></div>`).join('');
    playersBox.querySelectorAll('[data-p]').forEach(el => {
      el.onmouseenter = () => { const i = Number(el.dataset.p), ids = ownedBy(i); spotlight(ids, ids, COLORS[i]); };
      el.onmouseleave = phaseLight;
    });

    const p = S.players[me];
    playersBox.querySelectorAll('[data-block]').forEach(el => el.onclick = e => { e.stopPropagation(); toggleBlock(Number(el.dataset.block)); });
    if (S.phase === 'trade') {
      playersBox.querySelectorAll('[data-p]').forEach(el => el.onclick = () => {
        const to = Number(el.dataset.p);
        if (to === me || p.ready || S.players[to].ready) return;
        S.draft = { from: me, to, give: emptySide(), get: emptySide() };
        render();
      });
      if (S.draft && S.draft.from !== me) S.draft = null;
      if (S.draft) drawBuilder();
    }
    let title = '', body = '', action = null, label = '', off = false;
    if (S.phase === 'deeds') {
      title = p.ready ? 'รอผู้เล่นคนอื่น (กด D เพื่อสลับ)' : `เลือกโฉนด ${p.picked.size}/${keepCount()} ใบ (คลิกการ์ดหรือช่อง)`;
      const age = Date.now() - S.dealAt;
      body = p.offer.filter(id => !p.ready || p.picked.has(id)).map((id, i) =>
        `<button class="deed ${!p.ready && p.picked.has(id) ? 'on' : ''} ${age < 1500 ? 'deal' : ''}" style="animation-delay:${i * 100 - age}ms" data-deed="${id}"><span>${id}</span></button>`).join('');
      if (p.ready) body = assets(p);
      label = 'ยืนยัน'; action = confirmDeeds; off = p.ready || p.picked.size !== keepCount();
    } else if (S.phase === 'draw') {
      title = 'ได้รับป้ายร้าน! เริ่มวางใน <b id="count">…</b>';
      body = assets(p);
    } else if (S.phase === 'trade') {
      title = p.ready ? 'คุณจบการแลกแล้ว รอคนอื่น (กด D เพื่อสลับ)' : (S.draft ? 'เลือกของในแผงขวา หรือคลิกช่องบนกระดาน' : 'คลิกชื่อผู้เล่นทางขวาเพื่อส่งข้อเสนอ') + (S.log ? ` · ${S.log}` : '');
      body = assets(p);
      label = p.ready ? '✓ จบแล้ว<small>กดเพื่อกลับมาแลก</small>' : 'จบการแลก'; action = () => toggleDone(me);
    } else if (S.phase === 'place') {
      title = p.ready ? 'รอผู้เล่นคนอื่น (กด D เพื่อสลับ)' : 'ลากหรือคลิกป้ายไปวางในช่องของคุณ (คลิกซ้ำเพื่อเอาคืน)';
      body = [...new Set(p.tiles)].map(k => stackCard(k, count(p.tiles, k), `data-shop="${k}"`, k === p.selected ? 'on' : '')).join('');
      label = p.ready ? '✓ วางเสร็จแล้ว<small>กดเพื่อยกเลิก</small>' : 'วางเสร็จแล้ว'; action = () => p.ready ? unready(me) : ready(me);
    } else {
      title = S.phase === 'end' ? 'จบเกม' : 'สรุปรายได้';
    }
    cardsBox.innerHTML = `<div class="me" style="border-color:${COLORS[me]}"><img src="assets/moneyicon.png" alt="เงิน"><span>$${money(p.money)}</span></div><div class="main"><div class="bar"><span>${title}</span></div><div class="hand">${body}</div></div>${label ? button(label, 'next', off) : '<span class="slot"></span>'}`;
    if (label) { $('#next').onclick = action; $('#next').classList.toggle('done', (S.phase === 'trade' || S.phase === 'place') && p.ready); }
    cardsBox.querySelectorAll('[data-deed]').forEach(el => el.onclick = () => togglePick(Number(el.dataset.deed)));
    cardsBox.querySelectorAll('[data-shop]').forEach(el => el.onpointerdown = e => startDrag(e, el.dataset.shop));
    drawDeals();
    cardsBox.querySelectorAll('[data-give]').forEach(el => el.onclick = () => { if (S.draft) { flip(S.draft.give.cells, Number(el.dataset.give)); render(); } });
    phaseLight();
  }

  // ส่วนเพิ่มในเมนู D: สลับผู้เล่น และให้คนอื่นเล่นอัตโนมัติ
  function setupGuide() {
    const open = document.createElement('button');
    open.id = 'guideBtn'; open.textContent = '📖 วิธีเล่น';
    $('#top').prepend(open);
    const guide = document.createElement('div');
    guide.id = 'guide'; guide.hidden = true;
    const rows = [1, 2, 3, 4, 5, 6].map(n => `<tr><th>${n}</th><td>${INCOMPLETE[n] ? money(INCOMPLETE[n]) : '–'}</td><td>${COMPLETE[n] ? money(COMPLETE[n]) : '–'}</td></tr>`).join('');
    guide.innerHTML = `<div class="sheet"><button id="guideClose">✕</button><h2>วิธีเล่นแบบย่อ</h2>
      <p>สร้างธุรกิจใน Chinatown ให้ได้เงินมากที่สุดภายใน ${YEARS} ปี เริ่มคนละ $${money(START_MONEY)}</p>
      <div class="cols"><section><h3>ในหนึ่งปี</h3><ol>
        <li>รับโฉนด แล้วเลือกเก็บตามจำนวน</li><li>รับป้ายร้าน</li>
        <li>แลกเปลี่ยนโฉนด ป้ายร้าน และเงิน</li><li>วางป้ายร้านบนช่องของตัวเอง</li><li>รับรายได้จากร้านทั้งหมด</li></ol>
        <h3>Complete / Incomplete</h3>
        <p>ร้านชนิดเดียวกันของคุณที่ติดกัน (บน ล่าง ซ้าย ขวา ไม่นับทแยง) จะรวมเป็นธุรกิจเดียว เลขบนป้ายคือขนาดเต็ม</p>
        <p><b>Complete</b> = ติดกันครบตามเลข ได้เงินมากกว่า<br><b>Incomplete</b> = ยังไม่ครบ แต่ก็ได้เงิน</p>
        <p>ถ้าติดกันเกินขนาด จะคิดชุดที่ครบ แล้วส่วนเกินคิดเป็นอีกธุรกิจ เช่น Photo (3) ติดกัน 5 ช่อง = 50,000 + 20,000</p></section>
      <section><h3>รายได้ต่อปี</h3><table><tr><th>ช่องติดกัน</th><th>Incomplete</th><th>Complete</th></tr>${rows}</table>
        <p><b>ตัวอย่าง:</b> Photo (3) ติดกัน 2 ช่อง ได้ 20,000 ครบ 3 ช่อง ได้ 50,000<br>Restaurant (6) ติดกัน 3 ช่อง ยังไม่ครบ ได้ 40,000</p></section></div></div>`;
    $('#game').appendChild(guide);
    open.onclick = () => guide.hidden = false;
    guide.onclick = e => { if (e.target === guide || e.target.id === 'guideClose') guide.hidden = true; };
    $('#debug')?.append($('#exportBtn'), $('#menuBtn'));
  }
  function setupDebug() {
    const panel = $('#debug');
    if (!panel) return;
    panel.insertAdjacentHTML('afterbegin', `<div><h3>มุมมองผู้เล่น</h3><select id="gMe">${COLORS.map((_, i) => `<option value="${i}">ผู้เล่น ${i + 1}</option>`).join('')}</select><button id="gAuto">ให้คนอื่นเล่นอัตโนมัติ</button></div>`);
    $('#gMe').onchange = e => {
      me = Math.min(Number(e.target.value), S ? S.players.length - 1 : 0);
      e.target.value = me; render();
    };
    $('#gAuto').onclick = () => {
      if (!S || (!['deeds', 'trade', 'place'].includes(S.phase))) return;
      const phase = S.phase, mine = me;
      S.players.forEach((q, i) => {
        if (i === mine || q.ready || S.phase !== phase) return;
        if (phase === 'trade') return toggleDone(i);
        if (phase === 'deeds') q.picked = new Set(shuffle([...q.offer]).slice(0, keepCount()));
        else shuffle(ownedBy(i)).forEach(id => { if (!S.cells[id].shop && q.tiles.length) S.cells[id].shop = q.tiles.pop(); });
        ready(i);
      });
    };
  }
  setupDebug();
  setupGuide();
  $('#game').addEventListener('mouseover', e => {
    const card = e.target.closest('.deed');
    if (!card || !S || card.contains(e.relatedTarget)) return;
    const id = Number(card.textContent);
    if (cellG(id)) spotlight([id], [[id, '#fff']], '#fff', true);
  });
  $('#game').addEventListener('mouseout', e => {
    const card = e.target.closest('.deed');
    if (card && S && !card.contains(e.relatedTarget)) phaseLight();
  });

  // ===== ออนไลน์: เครื่องเจ้าของห้องคำนวณ เครื่องอื่นส่งคำสั่งและวาดตาม =====
  const pack = () => JSON.stringify({ now: Date.now(), S }, (k, v) =>
    k === 'draft' || k === 'busy' || k === 'toastAt' ? undefined : v instanceof Set ? { set: [...v] } : v);

  window.Chinatown = {
    host(names, send) {
      local = me = 0;
      start(names.length);
      S.players.forEach((p, i) => p.name = names[i]);
      onRender = () => S && queueMicrotask(() => send(pack()));
      render();
    },
    resend: () => pack(),
    // เจ้าของห้องรับคำสั่งจากผู้เล่นคนที่ seat
    command(seat, c) {
      if (!S) return;
      const mine = me, draft = S.draft, p = S.players[seat];
      me = seat; silent = true;
      try {
        if (c.t === 'ready' && S.phase === 'deeds' && !p.ready) {
          const picked = new Set(c.picked.filter(id => p.offer.includes(id)));
          if (picked.size === keepCount()) { p.picked = picked; ready(seat); }
        } else if (c.t === 'ready' && S.phase === 'place' && !p.ready) ready(seat);
        else if (c.t === 'unready') unready(seat);
        else if (c.t === 'done' && S.phase === 'trade') toggleDone(seat);
        else if (c.t === 'offer' && S.phase === 'trade') {
          const o = { ...c.offer, from: seat };
          if (S.players[o.to] && o.to !== seat && !p.ready && !S.players[o.to].ready && o.give.money >= 0 && o.get.money >= 0 && valid(o)) submitOffer(o, c.editId);
        } else if (c.t === 'accept' && S.phase === 'trade') {
          const o = S.offers.find(x => x.id === c.id);
          if (o && o.to === seat) accept(o);
        } else if (c.t === 'drop') dropOffer(c.id);
        else if (c.t === 'block') toggleBlock(c.target);
        else if (c.t === 'place') place(c.id, c.shop);
        else if (c.t === 'unplace') unplace(c.id);
      } finally {
        me = mine; silent = false;
        if (S.phase === 'trade') S.draft = draft;
        render();
      }
    },
    // เครื่องผู้เล่นอื่น
    join(seat, send) {
      local = me = seat;
      ready = () => send({ t: 'ready', picked: [...S.players[me].picked] });
      toggleDone = () => send({ t: 'done' });
      unready = () => send({ t: 'unready' });
      accept = o => send({ t: 'accept', id: o.id });
      dropOffer = id => send({ t: 'drop', id });
      submitOffer = (offer, editId) => { send({ t: 'offer', offer, editId }); render(); };
      place = (id, shop) => { const p = S.players[me]; if (shop && !p.ready && S.cells[id]?.owner === me + 1 && !S.cells[id].shop) send({ t: 'place', id, shop }); };
      unplace = id => send({ t: 'unplace', id });
      toggleBlock = target => send({ t: 'block', target });
    },
    apply(text) {
      const data = JSON.parse(text, (k, v) => v && v.set ? new Set(v.set) : v), next = data.S;
      const lag = Date.now() - data.now; // ปรับเวลาให้ตรงกับนาฬิกาเครื่องนี้
      next.dealAt += lag;
      for (const id in next.dropAt) next.dropAt[id] += lag;
      Object.values(next.swap).forEach(x => x.at += lag);
      next.deals.forEach(x => x.at += lag);
      next.rejects?.forEach(x => x.at += lag);
      const prev = S && { year: S.year, phase: S.phase, money: S.players.map(p => p.money) };
      if (S) { // เก็บสิ่งที่กำลังเลือกค้างไว้ในเครื่องนี้
        const old = S.players[me], now = next.players[me];
        if (next.phase === 'deeds' && S.year === next.year && !now.ready) now.picked = old.picked;
        if (next.phase === 'place') now.selected = now.tiles.includes(old.selected) ? old.selected : null;
        if (next.phase !== 'trade') S.draft = null;
      }
      S = Object.assign(S || { draft: null }, next);
      render();
      if (!prev || prev.year !== S.year) {
        showCurtain(prev ? 'ขึ้นปีใหม่' : 'เริ่มเกม', S.year + 1);
        setTimeout(() => { curtain.hidden = true; banner('เลือกโฉนด', 'small'); }, 2200);
      }
      if (!prev) return;
      if (prev.phase !== S.phase) {
        if (S.phase === 'draw') showIncoming(S.players[me].drawn);
        if (S.phase === 'trade') banner('เข้าสู่ช่วงแลกเปลี่ยน');
        if (S.phase === 'place') banner('ช่วงวางป้ายร้าน');
      }
      S.players.forEach((p, i) => floatMoney(i, p.money - prev.money[i]));
    },
  };
  render();
})();
