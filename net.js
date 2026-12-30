// ===== ห้องออนไลน์ (Firebase Realtime Database) เครื่องเจ้าของห้องต้องเปิดค้างไว้ตลอดเกม =====
// ข้อมูลอยู่ที่ chinatown_rooms/{รหัส} แยกจากเกมอื่นในโปรเจกต์
(() => {
  firebase.initializeApp({
    apiKey: 'AIzaSyC7J87bZb8gTry-IChOEX8hUAahEErR0lg',
    authDomain: 'gbgboardgame.firebaseapp.com',
    databaseURL: 'https://gbgboardgame-default-rtdb.asia-southeast1.firebasedatabase.app',
    projectId: 'gbgboardgame',
    storageBucket: 'gbgboardgame.firebasestorage.app',
    messagingSenderId: '392057391859',
    appId: '1:392057391859:web:2e541199c3d52e52080586',
  });
  const roomRef = code => firebase.database().ref('chinatown_rooms/' + code);
  const clean = text => String(text).replace(/[<>&"']/g, '').slice(0, 12);
  const box = document.createElement('div');
  box.id = 'lobby';
  box.innerHTML = `
    <div class="card" id="pageHome"><h2>Chinatown</h2>
      <input id="lName" maxlength="12" placeholder="ชื่อของคุณ">
      <button id="lHost">สร้างห้องใหม่</button>
      <div class="or">หรือ</div>
      <div class="row"><input id="lCode" maxlength="4" inputmode="numeric" placeholder="รหัสห้อง"><button id="lJoin">เข้าห้อง</button></div>
      <p id="lInfo"></p></div>
    <div class="card" id="pageRoom" hidden>
      <small>รหัสห้อง</small><div id="lCodeShow"></div>
      <button id="lCopy" class="plain">คัดลอกรหัส</button>
      <ol id="lList"></ol><p id="lWait"></p>
      <button id="lStart" hidden>เริ่มเกม</button>
      <button id="lLeave" class="leave">ออกจากห้อง</button></div>`;
  document.getElementById('game').appendChild(box);
  const $ = id => document.getElementById(id);
  const info = text => $('lInfo').textContent = text;
  const myName = () => $('lName').value.replace(/[<>&"']/g, '').trim().slice(0, 12);
  const lock = on => ['lHost', 'lJoin'].forEach(id => $(id).disabled = on);
  const list = names => $('lList').innerHTML = [0, 1, 2, 3, 4]
    .map(i => names[i] ? `<li class="in">${names[i]}${i === 0 ? ' <em>เจ้าของห้อง</em>' : ''}</li>` : '<li>ว่าง</li>').join('');
  const toast = text => {
    const el = document.createElement('div');
    el.className = 'net-note'; el.textContent = text;
    document.getElementById('game').appendChild(el);
    setTimeout(() => el.remove(), 5000);
  };
  const noDebug = () => { document.getElementById('debug')?.remove(); };

  // ไปหน้าห้อง
  function showRoom(code, wait) {
    $('pageHome').hidden = true; $('pageRoom').hidden = false;
    $('lCodeShow').textContent = code;
    $('lWait').textContent = wait;
    $('lCopy').onclick = () => navigator.clipboard?.writeText(code).then(() => $('lCopy').textContent = 'คัดลอกแล้ว ✓');
  }
  // ปุ่มออก: ทำงานได้ทั้งในหน้าห้องและระหว่างเกม จบด้วยโหลดหน้าแรกใหม่
  let leaving = false;
  function setLeave(action) {
    let btn = $('leaveBtn');
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'leaveBtn'; btn.textContent = 'ออกจากห้อง';
      $('top').prepend(btn);
    }
    const go = async () => {
      leaving = true;
      try { await action(); } finally { location.reload(); }
    };
    $('lLeave').onclick = go;
    btn.onclick = () => { if (confirm('ออกจากเกมนี้ใช่ไหม')) go(); };
  }
  function closed() { // เจ้าของห้องปิดห้อง
    if (leaving) return;
    leaving = true;
    toast('เจ้าของห้องปิดห้องแล้ว กำลังกลับหน้าแรก');
    setTimeout(() => location.reload(), 2500);
  }

  const problem = e => {
    info(String(e.message || e).toLowerCase().includes('permission') ? 'Firebase ไม่อนุญาต: ตรวจ Rules ของ chinatown_rooms' : 'เชื่อมต่อไม่ได้ ลองใหม่');
    lock(false);
  };
  // แจ้งสถานะออนไลน์ของที่นั่ง และตั้งใหม่ทุกครั้งที่เน็ตกลับมา
  function presence(ref) {
    firebase.database().ref('.info/connected').on('value', snap => {
      if (snap.val() !== true) return;
      ref.onDisconnect().set(false).then(() => ref.set(true));
    });
  }
  const seatList = players => Object.keys(players || {}).sort().map(k => ({ key: k, ...players[k] }));

  $('lHost').onclick = async () => {
    const name = myName();
    if (!name) return info('ใส่ชื่อก่อน');
    lock(true); info('กำลังสร้างห้อง…');
    try {
      let code, room;
      for (let tries = 0; tries < 8 && !room; tries++) {
        code = String(Math.floor(1000 + Math.random() * 9000));
        const meta = (await roomRef(code).child('meta').once('value')).val();
        if (!meta || Date.now() - meta.created > 12 * 3600e3) room = roomRef(code); // ว่าง หรือเก่าเกิน 12 ชม.
      }
      if (!room) throw new Error('no free code');
      await room.set({ meta: { created: Date.now(), started: false }, players: { s0: { name, online: true } } });
      presence(room.child('players/s0/online'));
      showRoom(code, 'ต้องมี 3–5 คนจึงเริ่มได้');
      setLeave(async () => {
        await room.child('players/s0/online').onDisconnect().cancel();
        await room.child('meta/hostOnline').onDisconnect().cancel();
        await room.remove();
      });
      presence(room.child('meta/hostOnline'));
      let seats = [], started = false;
      const online = {};
      room.child('players').on('value', snap => {
        if (leaving) return;
        seats = seatList(snap.val());
        if (!started) {
          // คนที่ออกระหว่างรอ ให้คืนที่นั่ง
          seats.filter(x => x.online === false && x.key !== 's0').forEach(x => room.child('players/' + x.key).remove());
          list(seats.map(x => clean(x.name)));
          $('lStart').hidden = seats.length < 3;
        } else {
          seats.forEach(x => { if (online[x.key] && x.online === false) toast(`${clean(x.name)} หลุดจากห้อง (เข้าใหม่ด้วยรหัสและชื่อเดิม)`); });
        }
        seats.forEach(x => online[x.key] = x.online);
      });
      $('lStart').onclick = async () => {
        started = true; $('lStart').disabled = true;
        const order = seats.slice(0, 5); // ที่นั่งในเกมเรียงตามลำดับเข้าห้อง
        await room.child('meta').update({ started: true, order: order.map(x => x.key).join(',') });
        noDebug(); box.remove();
        room.child('cmds').on('child_added', snap => {
          const { from, c } = snap.val();
          const seat = order.findIndex(x => x.key === from);
          snap.ref.remove();
          if (seat > 0) Chinatown.command(seat, JSON.parse(c));
        });
        Chinatown.host(order.map(x => clean(x.name)), data => room.child('state').set(data));
        toast(`รหัสห้อง ${code}`);
      };
    } catch (e) { problem(e); }
  };

  $('lJoin').onclick = async () => {
    const code = $('lCode').value.trim(), name = myName();
    if (!name || !/^\d{4}$/.test(code)) return info('ใส่ชื่อและรหัสห้อง 4 ตัว');
    lock(true); info('กำลังเข้าห้อง…');
    try {
      const room = roomRef(code);
      const meta = (await room.child('meta').once('value')).val();
      if (!meta) { lock(false); return info('ไม่พบห้องนี้'); }
      let key = null, why = '';
      const result = await room.child('players').transaction(players => {
        if (!players) return players; // ยังไม่ได้ข้อมูลจากเซิร์ฟเวอร์ ให้ลองอีกรอบ
        const seats = seatList(players), same = seats.find(x => x.name === name);
        key = null; why = '';
        if (meta.started) {
          if (same && same.online === false) { key = same.key; players[key].online = true; }
          else why = 'เกมเริ่มแล้ว';
        } else if (same) why = 'ชื่อซ้ำ';
        else {
          key = [1, 2, 3, 4].map(n => 's' + n).find(k => !players[k]) || null;
          if (key) players[key] = { name, online: true }; else why = 'ห้องเต็ม';
        }
        return key ? players : undefined;
      });
      if (!result.committed || !key) { lock(false); return info(why || 'เข้าห้องไม่ได้'); }
      presence(room.child(`players/${key}/online`));
      showRoom(code, 'รอเจ้าของห้องเริ่มเกม');
      setLeave(async () => {
        const seatRef = room.child('players/' + key);
        await seatRef.child('online').onDisconnect().cancel();
        // ก่อนเริ่มเกมคืนที่นั่ง ระหว่างเกมเก็บไว้ให้กลับเข้ามาได้
        if (seat < 0) await seatRef.remove(); else await seatRef.child('online').set(false);
      });
      let seat = -1;
      room.child('players').on('value', snap => { if (seat < 0) list(seatList(snap.val()).map(x => clean(x.name))); });
      room.child('meta').on('value', snap => {
        const m = snap.val();
        if (!m?.created) return closed();
        if (m.hostOnline === false && seat >= 0) toast('เจ้าของห้องหลุด รอสักครู่');
        if (!m.started || seat >= 0) return;
        seat = m.order.split(',').indexOf(key);
        if (seat < 0) return info('เกมเริ่มโดยไม่มีคุณ ลองสร้างห้องใหม่');
        noDebug(); box.remove();
        Chinatown.join(seat, c => room.child('cmds').push({ from: key, c: JSON.stringify(c) }));
        room.child('state').on('value', s => s.val() && Chinatown.apply(s.val()));
      });
    } catch (e) { problem(e); }
  };
})();
