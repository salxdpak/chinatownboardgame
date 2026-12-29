const game = document.getElementById('game');
  const fsBtn = document.getElementById('fsBtn');

  // ย่อ/ขยายทั้งจอให้พอดีกับหน้าต่าง
  function fit() {
    const s = Math.min(innerWidth / 1280, innerHeight / 720);
    game.style.transform = `translate(-50%, -50%) scale(${s})`;
  }
  addEventListener('resize', fit);
  fit();

  fsBtn.addEventListener('click', () => {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => fsBtn.textContent = 'เปิดเต็มจอไม่ได้');
    } else {
      fsBtn.textContent = 'เครื่องนี้ไม่รองรับ';
    }
  });
  document.addEventListener('fullscreenchange', () => {
    fsBtn.textContent = document.fullscreenElement ? 'ออกจากเต็มจอ' : 'เต็มจอ';
  });
  // ===== กระดาน 85 ช่อง (พิกัดบนพื้นที่ 960 x 540) =====
  const CELL = 44;
  const districts = [ // 1 = มีช่อง, . = ว่าง
    { x: 140,  y: 64,  rows: ['.11.', '.111', '1111', '111.', '111.'] },
    { x: 356, y: 64,  rows: ['111', '111', '11.', '11.', '11.'] },
    { x: 536, y: 64,  rows: ['111.', '111.', '111.', '.111', '.111'] },
    { x: 744, y: 64,  rows: ['1111', '1111', '1111', '..11', '..11'] },
    { x: 348, y: 320, rows: ['11.', '11.', '111', '111', '.11'] },
    { x: 536, y: 320, rows: ['1111', '1111', '1111', '111.'] },
  ];

  const MAP_SRC = 'assets/boardmap.png';
  let n = 0, cells = '';
  for (const d of districts) {
    d.rows.forEach((row, r) => [...row].forEach((v, c) => {
      if (v !== '1') return;
      const x = d.x + c * CELL, y = d.y + r * CELL;
      n++;
      cells += `<g data-id="${n}"><rect x="${x}" y="${y}" width="${CELL}" height="${CELL}" fill="transparent" stroke="#111" stroke-width="1"/>`
             + `<rect class="num" x="${x + CELL / 2 - 12}" y="${y + CELL / 2 - 9}" width="24" height="18" rx="9" style="fill:#fff8e7;fill-opacity:.92;stroke:none"/>`
             + `<text x="${x + CELL / 2}" y="${y + CELL / 2}" dy=".35em" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" font-weight="bold" fill="#7a1f1f">${n}</text></g>`;
    }));
  }
  document.getElementById('board').innerHTML =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720"><image href="${MAP_SRC}" width="1280" height="720" preserveAspectRatio="xMidYMid slice"/>${cells}</svg>`;

  // ช่องที่ติดกันใช้ข้อมูลชุดเดียวกับ rules.js
  const neighbors = NEIGHBORS;

  const board = document.getElementById('board');
  const cardsBox = document.getElementById('cards');
  const cellEl = id => board.querySelector(`g[data-id="${id}"]`);
  const clearHighlight = () => {
    board.querySelectorAll('.hover, .near').forEach(el => el.classList.remove('hover', 'near'));
  };
  board.addEventListener('mouseover', e => {
    clearHighlight();
    const g = e.target.closest('g[data-id]');
    if (!g) return;
    const id = Number(g.dataset.id);
    g.classList.add('hover');
    neighbors[id].forEach(k => cellEl(k).classList.add('near'));
  });
  board.addEventListener('mouseleave', clearHighlight);

  // ===== Export กระดานเป็น PNG 1920 x 1080 =====
  function download(canvas, name) {
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = name;
    a.click();
  }
  function newCanvas(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas;
  }

  // กริดอย่างเดียว เต็มจอ 1920 x 1080 พื้นหลังโปร่งใส
  document.getElementById('exportBtn').addEventListener('click', () => {
    let grid = '', id = 0;
    for (const d of districts) {
      d.rows.forEach((row, r) => [...row].forEach((v, c) => {
        if (v !== '1') return;
        const x = d.x + c * CELL, y = d.y + r * CELL;
        grid += `<rect x="${x}" y="${y}" width="${CELL}" height="${CELL}" fill="#fff" stroke="#111" stroke-width="1"/>`
              + `<text x="${x + CELL / 2}" y="${y + CELL / 2 + 5}" text-anchor="middle" font-family="Arial" font-size="13" font-weight="bold" fill="#111">${++id}</text>`;
      }));
    }
    const img = new Image();
    img.onload = () => {
      const canvas = newCanvas(1920, 1080);
      canvas.getContext('2d').drawImage(img, 0, 0);
      download(canvas, 'grid.png');
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1280 720">${grid}</svg>`);
  });

  // แบบร่างแผงเมนูล่าง ขนาดจริง 1280 x 144 ส่งออกที่ 2 เท่า
  document.getElementById('menuBtn').addEventListener('click', () => {
    const canvas = newCanvas(2560, 288);
    const ctx = canvas.getContext('2d');
    ctx.scale(2, 2);
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px sans-serif';
    const box = (x, y, w, h, color, label) => {
      ctx.fillStyle = color + '33';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      ctx.fillStyle = '#111';
      ctx.fillText(label, x + w / 2, y + h / 2 + 5);
    };
    box(0, 0, 1280, 144, '#f59e0b', '');
    box(8, 8, 152, 128, '#a855f7', 'ชื่อ / เงิน 152 x 128');
    box(172, 4, 924, 24, '#3b82f6', 'ข้อความบอกขั้นตอน 924 x 24');
    box(172, 32, 924, 108, '#22c55e', 'การ์ดโฉนด / ป้ายร้าน 924 x 108');
    box(1108, 40, 160, 64, '#ef4444', 'ปุ่มหลัก 160 x 64');
    download(canvas, 'menu-template.png');
  });