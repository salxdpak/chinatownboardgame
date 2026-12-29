// กติกา Chinatown และการคิดรายได้ (ยังไม่เกี่ยวกับหน้าจอ)
const START_MONEY = 50000;
const MONEY_STEP = 10000;
const YEARS = 6;

// โฉนดต่อปี: [แจก, เก็บ]
const DEEDS = {
  3: [[7,5],[6,4],[6,4],[6,4],[6,4],[6,4]],
  4: [[6,4],[5,3],[5,3],[5,3],[5,3],[5,3]],
  5: [[5,3],[5,3],[5,3],[4,2],[4,2],[4,2]],
};
// ป้ายร้านต่อคนต่อปี
const SHOP_DRAW = {
  3: [7,4,4,4,4,4],
  4: [6,3,3,3,3,3],
  5: [5,3,3,2,2,2],
};
// ชนิดร้าน : ขนาดธุรกิจ (จำนวนป้ายในกอง = ขนาด + 3)
const SHOPS = {
  photo: 3, seafood: 3, teahouse: 3,
  jewellery: 4, florist: 4, tropicalfish: 4,
  dimsum: 5, takeout: 5, laundry: 5,
  restaurant: 6, factory: 6, antiques: 6,
};
const INCOMPLETE = [0, 10000, 20000, 40000, 60000, 80000]; // ตามจำนวนช่อง 0-5
const COMPLETE = { 3: 50000, 4: 80000, 5: 110000, 6: 140000 };

// ผังเดียวกับบนกระดาน
const ZONES = [
  ['.11.', '.111', '1111', '111.', '111.'],
  ['111', '111', '11.', '11.', '11.'],
  ['111.', '111.', '111.', '.111', '.111'],
  ['1111', '1111', '1111', '..11', '..11'],
  ['11.', '11.', '111', '111', '.11'],
  ['1111', '1111', '1111', '111.'],
];

function buildNeighbors() {
  const list = [];
  ZONES.forEach((rows, zone) => rows.forEach((row, r) => [...row].forEach((v, c) => {
    if (v === '1') list.push({ id: list.length + 1, zone, r, c });
  })));
  const result = {};
  for (const a of list) {
    result[a.id] = list
      .filter(b => a.zone === b.zone && Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1)
      .map(b => b.id);
  }
  return result;
}
const NEIGHBORS = buildNeighbors();

// cells = { 7: { owner: 1, shop: 'photo' }, ... }
function calcIncome(cells, player) {
  const seen = new Set();
  let total = 0;
  const mine = id => cells[id] && cells[id].owner === player && cells[id].shop;
  for (const key of Object.keys(cells)) {
    const start = Number(key);
    if (seen.has(start) || !mine(start)) continue;
    const shop = cells[start].shop;
    const stack = [start];
    seen.add(start);
    let count = 0;
    while (stack.length) {
      const id = stack.pop();
      count++;
      for (const next of NEIGHBORS[id]) {
        if (!seen.has(next) && mine(next) && cells[next].shop === shop) {
          seen.add(next);
          stack.push(next);
        }
      }
    }
    const size = SHOPS[shop];
    total += Math.floor(count / size) * (COMPLETE[size]) + INCOMPLETE[count % size];
  }
  return total;
}

if (typeof module !== 'undefined') {
  module.exports = { START_MONEY, MONEY_STEP, YEARS, DEEDS, SHOP_DRAW, SHOPS, NEIGHBORS, calcIncome };
}