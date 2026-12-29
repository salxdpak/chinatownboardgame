// รถวิ่งบนถนน และนกบินเหนือแผนที่ (พิกัดอ้างอิงภาพ 1920 x 1080)
// ลำดับชั้น: แผนที่ < รถ < Mask.png (ตึก/ต้นไม้) < ช่องกริด < นก < เมนู
(() => {
const game = document.getElementById('game'), board = document.getElementById('board');
const layer = (tag, id, src) => {
  const el = document.createElement(tag);
  el.id = id; el.className = 'scenery';
  if (src) { el.src = src; el.alt = ''; } else { el.width = 1920; el.height = 1080; }
  return el;
};
const carLayer = layer('canvas', 'carLayer'), skyLayer = layer('canvas', 'skyLayer');
game.insertBefore(layer('img', 'mapLayer', 'assets/boardmap.png'), board);
game.insertBefore(carLayer, board);
game.insertBefore(layer('img', 'maskLayer', 'assets/Mask.png'), board);
game.insertBefore(skyLayer, board.nextSibling);
board.querySelector('svg > image')?.remove(); // แผนที่ย้ายมาอยู่ชั้นล่างสุดแล้ว

const carCtx = carLayer.getContext('2d'), skyCtx = skyLayer.getContext('2d');
if (!carCtx || !skyCtx) return;
let ctx = carCtx;

// เส้นกลางถนน [x, y, แขนโค้ง x, แขนโค้ง y]
const ROADS=[[[1910,579,0,0],[1505,538,-86,-69],[1215,488,0,0],[1079,492,0,0],[519,479,0,0],[409,500,0,0],[123,495,0,0],[6,479,-35,-19]],
[[1432,6,0,0],[1457,198,0,0],[1480,383,0,0],[1473,471,-11,24],[1473,630,8,61],[1454,891,-57,68],[1329,1031,0,0],[1293,1077,-8,10]],
[[0,18,0,0],[249,120,0,0],[760,120,0,0],[1397,126,0,0],[1914,129,0,0]],
[[308,1076,0,0],[423,930,8,-95],[517,857,0,0],[578,881,0,0],[749,879,0,0],[763,784,0,0],[757,546,0,0],[766,0,0,0]],
[[13,570,0,0],[310,642,0,0],[415,697,3,50],[418,825,0,0],[626,886,129,-5],[749,870,0,0],[863,843,35,3],[990,847,0,0],[1074,793,34,-35],[1162,634,-3,-86],[1165,519,11,-45],[1420,508,51,34],[1631,575,96,8],[1896,578,20,0]]];

// จุดบนเส้นโค้ง
function curve(r){
  const pts=[[r[0][0],r[0][1]]];
  for(let i=1;i<r.length;i++){
    const[x1,y1,ax,ay]=r[i-1],[x2,y2,bx,by]=r[i];
    for(let k=1;k<=24;k++){const t=k/24,u=1-t,a=u*u*u,b=3*u*u*t,c=3*u*t*t,d=t*t*t;
      pts.push([a*x1+b*(x1+ax)+c*(x2-bx)+d*x2,a*y1+b*(y1+ay)+c*(y2-by)+d*y2])}
  }
  return pts;
}
function build(r){
  const pts=curve(r);
  // ปลายเส้นที่ชิดขอบจอ ต่อออกไปนอกจอ รถจะได้ไม่โผล่กลางภาพ
  const ext=([x,y])=>[x<40?-80:x>1880?2000:x,y<40?-80:y>1040?1160:y];
  pts.unshift(ext(pts[0]));pts.push(ext(pts[pts.length-1]));
  const len=[0];
  for(let i=1;i<pts.length;i++)len[i]=len[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
  return{pts,len,total:len[len.length-1]};
}
// วิ่งได้ทั้งสองทิศ
const routes = ROADS.flatMap(r => [build(r), build([...r].reverse().map(([x, y, hx, hy]) => [x, y, -hx, -hy]))]);

// ตำแหน่งบนเส้นทาง เยื้องเลนซ้ายแบบไทย
function at(r,s){
  let i=1;while(i<r.len.length-1&&r.len[i]<s)i++;
  const a=r.pts[i-1],b=r.pts[i],l=r.len[i]-r.len[i-1]||1,t=(s-r.len[i-1])/l;
  const dx=(b[0]-a[0])/l,dy=(b[1]-a[1])/l;
  return{x:a[0]+(b[0]-a[0])*t+dy*13,y:a[1]+(b[1]-a[1])*t-dx*13,dx,dy};
}

const KINDS=[
 {t:'car',l:44,w:23,c:'#e5484d'},{t:'car',l:44,w:23,c:'#3b82f6'},{t:'car',l:44,w:23,c:'#f8fafc'},
 {t:'taxi',l:46,w:23,c:'#f472b6'},{t:'taxi',l:46,w:23,c:'#facc15'},
 {t:'tuk',l:34,w:22,c:'#16a34a'},{t:'song',l:50,w:25,c:'#dc2626'},{t:'bike',l:24,w:9,c:'#f97316'},
];
let cars = [];
const want = 14;
const rnd=a=>a[Math.random()*a.length|0];
function spawn(anywhere){
  if(!routes.length)return;
  const route=rnd(routes),s=anywhere?Math.random()*route.total:0,p=at(route,s);
  if(cars.some(c=>Math.hypot(c.p.x-p.x,c.p.y-p.y)<80))return;
  cars.push({...rnd(KINDS),route,s,p,v:0,max:65+Math.random()*45,wait:0,ghost:0});
}

function update(dt){
  for(let i=0;i<30&&cars.length<want;i++)spawn(false);
  for(const c of cars){
    const ax=c.p.x+c.p.dx*(c.l/2+28),ay=c.p.y+c.p.dy*(c.l/2+28);
    const blocked=c.ghost<=0&&cars.some(o=>o!==c&&Math.hypot(o.p.x-ax,o.p.y-ay)<30&&o.p.dx*c.p.dx+o.p.dy*c.p.dy>-.5);
    c.v+=((blocked?0:c.max)-c.v)*Math.min(1,dt*(blocked?8:2));
    c.wait=blocked?c.wait+dt:0;c.ghost-=dt;
    if(c.wait>2.5)c.ghost=1.5; // กันรถติดค้างที่แยก
    c.s+=c.v*dt;c.p=at(c.route,c.s);
  }
  cars=cars.filter(c=>c.s<c.route.total);
}

function box(x,y,w,h,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
function draw(c){
  const{l,w}=c,x=-l/2,y=-w/2;
  ctx.save();ctx.translate(c.p.x+3,c.p.y+5);ctx.rotate(Math.atan2(c.p.dy,c.p.dx));
  box(x,y,l,w,8,'#0004');ctx.restore();
  ctx.save();ctx.translate(c.p.x,c.p.y);ctx.rotate(Math.atan2(c.p.dy,c.p.dx));
  for(const wx of[x+5,l/2-13]){box(wx,y-2,9,4,2,'#222');box(wx,-y-2,9,4,2,'#222')}
  box(x,y,l,w,c.t==='bike'?4:7,c.c);
  if(c.t==='car'||c.t==='taxi'){
    box(x+10,y+3,l-20,w-6,5,'#334155');box(x+15,y+4,l-32,w-8,3,c.c);
    if(c.t==='taxi')box(-4,-6,7,12,2,'#fff');
  }else if(c.t==='tuk'){box(x+3,y+2,l-13,w-4,5,'#2563eb');box(l/2-9,y+4,4,w-8,2,'#bae6fd')}
  else if(c.t==='song'){box(x+3,y+3,l-20,w-6,3,'#e2e8f0');box(x+5,-2,l-24,4,1,'#94a3b8');box(l/2-14,y+3,6,w-6,2,'#334155')}
  else{box(-5,-6,10,12,5,'#1f2937');box(-3,-4,8,8,4,'#fde047')}
  box(l/2-3,y+3,3,4,1,'#fef9c3');box(l/2-3,-y-7,3,4,1,'#fef9c3');
  ctx.restore();
}

let flock=[],nextFlock=2,wing=0;
function newFlock(){
  const d=Math.random()<.5?1:-1,x=d>0?-60:1980,y=150+Math.random()*600,vy=-25+Math.random()*50;
  for(let i=0;i<3+(Math.random()*4|0);i++){const n=Math.ceil(i/2),side=i%2?1:-1;
    flock.push({x:x-d*n*30,y:y+side*n*20,vx:d*130,vy,ph:Math.random()*6})}
}
function sky(dt){
  wing+=dt;nextFlock-=dt;
  if(nextFlock<0){newFlock();nextFlock=7+Math.random()*9}
  ctx.lineCap='round';
  for(const b of flock){
    b.x+=b.vx*dt;b.y+=b.vy*dt;
    const f=Math.sin(wing*11+b.ph)*7;
    ctx.strokeStyle='#3b2f2f';ctx.lineWidth=3;ctx.beginPath();
    ctx.moveTo(b.x-11,b.y-f);ctx.quadraticCurveTo(b.x-4,b.y-5,b.x,b.y);
    ctx.quadraticCurveTo(b.x+4,b.y-5,b.x+11,b.y-f);ctx.stroke();
  }
  flock=flock.filter(b=>b.x>-250&&b.x<2170);

}

let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  update(dt);
  ctx = carCtx; ctx.clearRect(0, 0, 1920, 1080);
  cars.sort((a, b) => a.p.y - b.p.y).forEach(draw);
  ctx = skyCtx; ctx.clearRect(0, 0, 1920, 1080);
  sky(dt);
  requestAnimationFrame(frame);
}
for (let i = 0; i < 80 && cars.length < want; i++) spawn(true);
requestAnimationFrame(frame);
})();