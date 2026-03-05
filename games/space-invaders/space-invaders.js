const W = 480, H = 560;
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

// ── UI elements ──────────────────────────────────────────────────────────────
const scoreEl    = document.getElementById('score');
const highEl     = document.getElementById('high-score');
const livesEl    = document.getElementById('lives');
const waveEl     = document.getElementById('wave');
const overlay    = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayMsg   = document.getElementById('overlay-msg');
const startBtn   = document.getElementById('start-btn');

let highScore = parseInt(localStorage.getItem('si-high') || '0');
highEl.textContent = highScore;

// ── Game state ────────────────────────────────────────────────────────────────
let player, bullets, invaders, bombs, particles;
let score, lives, wave, state, raf;
let invaderDir, invaderSpeed, invaderDropQueued;
let shootCooldown, invaderShootTimer, invaderShootInterval;
let ufo, ufoTimer, ufoInterval;
let keys = {};

// ── Invader shapes (3 rows × type) ───────────────────────────────────────────
// Each alien drawn procedurally based on type (0=top,1=mid,2=bot)
const ALIEN_W = 32, ALIEN_H = 24;
const COLS = 11, ROWS = 5;
const ROW_TYPES = [0, 1, 1, 2, 2]; // type per row

function drawAlien(cx, cy, type, frame, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);

  const c = ['#f5a0ff', '#a0e8ff', '#a0ffc0'][type];
  ctx.fillStyle = c;

  if (type === 0) {
    // Squid-like
    const f = frame === 0;
    ctx.fillRect(-4, -10, 8, 8);
    ctx.fillRect(-8, -4, 16, 8);
    ctx.fillRect(-12, 2, 4, 6); ctx.fillRect(8, 2, 4, 6);
    if (f) { ctx.fillRect(-8, 8, 4, 4); ctx.fillRect(4, 8, 4, 4); }
    else   { ctx.fillRect(-12, 8, 4, 4); ctx.fillRect(8, 8, 4, 4); }
    ctx.fillRect(-4, -2, 4, 4); ctx.fillRect(0, -2, 4, 4); // eyes
  } else if (type === 1) {
    // Crab-like
    const f = frame === 0;
    ctx.fillRect(-10, -8, 20, 6);
    ctx.fillRect(-12, -2, 24, 8);
    ctx.fillRect(-8, 6, 6, 4); ctx.fillRect(2, 6, 6, 4);
    if (f) { ctx.fillRect(-14, -4, 4, 4); ctx.fillRect(10, -4, 4, 4); }
    else   { ctx.fillRect(-14, 0, 4, 4);  ctx.fillRect(10, 0, 4, 4); }
    ctx.fillRect(-6, -6, 4, 4); ctx.fillRect(2, -6, 4, 4);
  } else {
    // Octopus-like
    const f = frame === 0;
    ctx.fillRect(-8, -10, 16, 8);
    ctx.fillRect(-12, -4, 24, 8);
    ctx.fillRect(-12, 4, 6, 6); ctx.fillRect(6, 4, 6, 6);
    if (f) { ctx.fillRect(-8, 10, 4, 4);  ctx.fillRect(0, 10, 4, 4); ctx.fillRect(4, 10, 4, 4); }
    else   { ctx.fillRect(-12, 10, 4, 4); ctx.fillRect(4, 10, 4, 4); ctx.fillRect(8, 10, 4, 4); }
    ctx.fillStyle = '#0f0f13';
    ctx.fillRect(-6, -8, 4, 4); ctx.fillRect(2, -8, 4, 4);
  }

  ctx.restore();
}

function drawUFO(cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#ff4466';
  ctx.beginPath();
  ctx.ellipse(0, 2, 20, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff88aa';
  ctx.beginPath();
  ctx.ellipse(0, -2, 10, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlayer(cx, cy) {
  ctx.fillStyle = '#7c6af5';
  // Body
  ctx.fillRect(cx - 12, cy - 6, 24, 12);
  // Cannon
  ctx.fillRect(cx - 3, cy - 14, 6, 10);
  // Legs
  ctx.fillRect(cx - 16, cy + 2, 6, 6);
  ctx.fillRect(cx + 10, cy + 2, 6, 6);
}

// ── Init ──────────────────────────────────────────────────────────────────────
function init(newGame = true) {
  if (newGame) {
    score = 0;
    lives = 3;
    wave = 1;
    scoreEl.textContent = 0;
    livesEl.textContent = 3;
    waveEl.textContent = 1;
  }

  player = { x: W / 2, y: H - 40, w: 32, h: 20, frame: 0 };
  bullets = [];
  bombs = [];
  particles = [];
  shootCooldown = 0;
  invaderDir = 1;
  invaderSpeed = 0.4 + wave * 0.15;
  invaderDropQueued = false;
  invaderShootTimer = 0;
  invaderShootInterval = Math.max(40, 120 - wave * 10);
  ufo = null;
  ufoTimer = 0;
  ufoInterval = 600 + Math.random() * 400;

  invaders = [];
  const startX = 40, startY = 80, gapX = 40, gapY = 40;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      invaders.push({
        x: startX + c * gapX,
        y: startY + r * gapY,
        type: ROW_TYPES[r],
        alive: true,
        frame: 0,
      });
    }
  }

  state = 'running';
  overlay.classList.add('hidden');
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(loop);
}

// ── Main loop ─────────────────────────────────────────────────────────────────
let lastTime = null, frameTimer = 0;
const FRAME_MS = 1000 / 60;

function loop(ts) {
  if (state !== 'running') return;
  raf = requestAnimationFrame(loop);
  if (!lastTime) lastTime = ts;
  frameTimer += ts - lastTime;
  lastTime = ts;
  if (frameTimer < FRAME_MS) return;
  frameTimer -= FRAME_MS;
  update();
  draw();
}

// ── Update ────────────────────────────────────────────────────────────────────
let animTick = 0;
function update() {
  animTick++;

  // Player movement
  if (keys['ArrowLeft'] || keys['a'])  player.x = Math.max(20, player.x - 4);
  if (keys['ArrowRight'] || keys['d']) player.x = Math.min(W - 20, player.x + 4);

  // Player shoot
  if (shootCooldown > 0) shootCooldown--;
  if ((keys[' '] || keys['ArrowUp']) && shootCooldown === 0) {
    bullets.push({ x: player.x, y: player.y - 14, w: 3, h: 10 });
    shootCooldown = 18;
  }

  // Move bullets
  bullets = bullets.filter(b => {
    b.y -= 8;
    return b.y > -10;
  });

  // Move invaders
  const alive = invaders.filter(i => i.alive);
  if (alive.length === 0) { nextWave(); return; }

  const leftmost  = Math.min(...alive.map(i => i.x));
  const rightmost = Math.max(...alive.map(i => i.x));

  if (rightmost >= W - 24 && invaderDir > 0) { invaderDir = -1; invaderDropQueued = true; }
  else if (leftmost <= 24 && invaderDir < 0) { invaderDir =  1; invaderDropQueued = true; }

  const speed = invaderSpeed * (1 + (COLS * ROWS - alive.length) * 0.02);
  invaders.forEach(inv => {
    if (!inv.alive) return;
    inv.x += invaderDir * speed;
    if (invaderDropQueued) inv.y += 16;
    if (animTick % 30 === 0) inv.frame ^= 1;
  });
  if (invaderDropQueued) invaderDropQueued = false;

  // Invaders reach bottom → game over
  if (alive.some(i => i.y >= player.y - 20)) { endGame(false); return; }

  // Invader shoot
  invaderShootTimer++;
  if (invaderShootTimer >= invaderShootInterval) {
    invaderShootTimer = 0;
    const shooters = [];
    for (let c = 0; c < COLS; c++) {
      const col = invaders.filter(i => i.alive && Math.round((i.x - 60) / 48) === c);
      if (col.length) shooters.push(col[col.length - 1]);
    }
    if (shooters.length) {
      const s = shooters[Math.floor(Math.random() * shooters.length)];
      bombs.push({ x: s.x, y: s.y + 14, w: 3, h: 10 });
    }
  }

  // Move bombs
  bombs = bombs.filter(b => {
    b.y += 5;
    return b.y < H + 10;
  });

  // UFO
  ufoTimer++;
  if (!ufo && ufoTimer >= ufoInterval) {
    ufo = { x: -30, y: 36, dir: 1 };
    ufoTimer = 0;
    ufoInterval = 500 + Math.random() * 400;
  }
  if (ufo) {
    ufo.x += 2.5 * ufo.dir;
    if (ufo.x > W + 30 || ufo.x < -30) ufo = null;
  }

  // Bullet vs invader
  bullets.forEach((b, bi) => {
    invaders.forEach(inv => {
      if (!inv.alive) return;
      if (Math.abs(b.x - inv.x) < 16 && Math.abs(b.y - inv.y) < 12) {
        inv.alive = false;
        bullets.splice(bi, 1);
        const pts = [30, 20, 10][inv.type];
        addScore(pts);
        spawnParticles(inv.x, inv.y, ALIEN_COLORS[inv.type]);
      }
    });
    // Bullet vs UFO
    if (ufo && Math.abs(b.x - ufo.x) < 20 && Math.abs(b.y - ufo.y) < 10) {
      ufo = null;
      bullets.splice(bi, 1);
      addScore(100);
      spawnParticles(ufo ? ufo.x : b.x, 36, '#ff4466');
    }
  });

  // Bomb vs player
  bombs.forEach((b, bi) => {
    if (Math.abs(b.x - player.x) < 18 && Math.abs(b.y - player.y) < 14) {
      bombs.splice(bi, 1);
      spawnParticles(player.x, player.y, '#7c6af5');
      lives--;
      livesEl.textContent = lives;
      if (lives <= 0) { endGame(false); return; }
      player.x = W / 2;
    }
  });

  // Particles
  particles = particles.filter(p => {
    p.x += p.vx;
    p.y += p.vy;
    p.life--;
    return p.life > 0;
  });
}

const ALIEN_COLORS = ['#f5a0ff', '#a0e8ff', '#a0ffc0'];

function addScore(pts) {
  score += pts;
  scoreEl.textContent = score;
  if (score > highScore) {
    highScore = score;
    highEl.textContent = highScore;
    localStorage.setItem('si-high', highScore);
  }
}

function spawnParticles(x, y, color) {
  for (let i = 0; i < 10; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1 + Math.random() * 3;
    particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 25 + Math.random() * 15, color });
  }
}

function nextWave() {
  wave++;
  waveEl.textContent = wave;
  init(false);
}

function endGame() {
  cancelAnimationFrame(raf);
  state = 'over';
  overlayTitle.textContent = 'Game Over';
  overlayMsg.textContent = `Score: ${score}`;
  startBtn.textContent = 'Play Again';
  overlay.classList.remove('hidden');
}

// ── Draw ──────────────────────────────────────────────────────────────────────
function draw() {
  ctx.fillStyle = '#0f0f13';
  ctx.fillRect(0, 0, W, H);

  // Stars
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  // Static star field seeded by wave to be consistent per frame
  const starSeed = wave * 137;
  for (let i = 0; i < 60; i++) {
    const sx = ((starSeed * (i + 1) * 2654435761) >>> 0) % W;
    const sy = ((starSeed * (i + 1) * 2246822519) >>> 0) % H;
    ctx.fillRect(sx, sy, 1, 1);
  }

  // Invaders
  invaders.forEach(inv => {
    if (inv.alive) drawAlien(inv.x, inv.y, inv.type, inv.frame);
  });

  // UFO
  if (ufo) drawUFO(ufo.x, ufo.y);

  // Player
  drawPlayer(player.x, player.y);

  // Bullets
  ctx.fillStyle = '#7c6af5';
  bullets.forEach(b => {
    ctx.beginPath();
    ctx.roundRect(b.x - 1.5, b.y, b.w, b.h, 2);
    ctx.fill();
  });

  // Bombs
  ctx.fillStyle = '#f5a050';
  bombs.forEach(b => {
    ctx.beginPath();
    ctx.roundRect(b.x - 1.5, b.y, b.w, b.h, 2);
    ctx.fill();
  });

  // Particles
  particles.forEach(p => {
    ctx.globalAlpha = p.life / 40;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
  });
  ctx.globalAlpha = 1;

  // Ground line
  ctx.strokeStyle = '#2e2e42';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, H - 20);
  ctx.lineTo(W, H - 20);
  ctx.stroke();
}

// ── Input ─────────────────────────────────────────────────────────────────────
document.addEventListener('keydown', e => { keys[e.key] = true; });
document.addEventListener('keyup',   e => { keys[e.key] = false; });

// Mobile buttons
document.getElementById('btn-left').addEventListener('pointerdown',  () => { keys['ArrowLeft'] = true; });
document.getElementById('btn-left').addEventListener('pointerup',    () => { keys['ArrowLeft'] = false; });
document.getElementById('btn-right').addEventListener('pointerdown', () => { keys['ArrowRight'] = true; });
document.getElementById('btn-right').addEventListener('pointerup',   () => { keys['ArrowRight'] = false; });
document.getElementById('btn-fire').addEventListener('pointerdown',  () => { keys[' '] = true; });
document.getElementById('btn-fire').addEventListener('pointerup',    () => { keys[' '] = false; });

startBtn.addEventListener('click', () => init(true));

// Initial static draw
draw();
