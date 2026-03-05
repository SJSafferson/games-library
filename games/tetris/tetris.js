const COLS = 10;
const ROWS = 20;
const CELL = 28;
const COLORS = [
  null,
  '#00c8ff', // I - cyan
  '#f5d000', // O - yellow
  '#b000f5', // T - purple
  '#00d060', // S - green
  '#f52020', // Z - red
  '#0050f5', // J - blue
  '#f5a000', // L - orange
];

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                   // T
  [[0,4,4],[4,4,0],[0,0,0]],                   // S
  [[5,5,0],[0,5,5],[0,0,0]],                   // Z
  [[6,0,0],[6,6,6],[0,0,0]],                   // J
  [[0,0,7],[7,7,7],[0,0,0]],                   // L
];

const SCORES = [0, 100, 300, 500, 800];
const LEVEL_SPEEDS = [800, 700, 600, 500, 400, 300, 220, 160, 110, 70];

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');

canvas.width = COLS * CELL;
canvas.height = ROWS * CELL;
nextCanvas.width = 4 * CELL;
nextCanvas.height = 4 * CELL;

const scoreEl = document.getElementById('score');
const highEl = document.getElementById('high-score');
const levelEl = document.getElementById('level');
const linesEl = document.getElementById('lines');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayMsg = document.getElementById('overlay-msg');
const startBtn = document.getElementById('start-btn');

let board, piece, nextPiece, score, highScore, level, lines, gameLoop, state, dropTimer, lastTime;
highScore = parseInt(localStorage.getItem('tetris-high') || '0');
highEl.textContent = highScore;

function randomPiece() {
  const id = Math.floor(Math.random() * 7) + 1;
  const shape = PIECES[id].map(r => [...r]);
  return { id, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

function init() {
  board = Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
  score = 0;
  level = 1;
  lines = 0;
  scoreEl.textContent = 0;
  levelEl.textContent = 1;
  linesEl.textContent = 0;
  piece = randomPiece();
  nextPiece = randomPiece();
  state = 'running';
  overlay.classList.add('hidden');
  lastTime = null;
  dropTimer = 0;
  cancelAnimationFrame(gameLoop);
  gameLoop = requestAnimationFrame(loop);
}

function loop(timestamp) {
  if (state !== 'running') return;
  if (!lastTime) lastTime = timestamp;
  const delta = timestamp - lastTime;
  lastTime = timestamp;
  dropTimer += delta;
  const speed = LEVEL_SPEEDS[Math.min(level - 1, LEVEL_SPEEDS.length - 1)];
  if (dropTimer >= speed) {
    dropTimer = 0;
    moveDown();
  }
  draw();
  gameLoop = requestAnimationFrame(loop);
}

function valid(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const x = ox + c, y = oy + r;
      if (x < 0 || x >= COLS || y >= ROWS) return false;
      if (y >= 0 && board[y][x]) return false;
    }
  }
  return true;
}

function rotate(shape) {
  const R = shape.length, C = shape[0].length;
  return Array.from({ length: C }, (_, r) =>
    Array.from({ length: R }, (_, c) => shape[R - 1 - c][r])
  );
}

function lock() {
  piece.shape.forEach((row, r) => {
    row.forEach((val, c) => {
      if (val && piece.y + r >= 0) board[piece.y + r][piece.x + c] = val;
    });
  });
  clearLines();
  piece = nextPiece;
  nextPiece = randomPiece();
  drawNext();
  if (!valid(piece.shape, piece.x, piece.y)) endGame();
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(c => c !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  if (!cleared) return;
  lines += cleared;
  score += SCORES[cleared] * level;
  level = Math.floor(lines / 10) + 1;
  scoreEl.textContent = score;
  levelEl.textContent = level;
  linesEl.textContent = lines;
  if (score > highScore) {
    highScore = score;
    highEl.textContent = highScore;
    localStorage.setItem('tetris-high', highScore);
  }
}

function moveDown() {
  if (valid(piece.shape, piece.x, piece.y + 1)) {
    piece.y++;
  } else {
    lock();
  }
}

function ghostY() {
  let y = piece.y;
  while (valid(piece.shape, piece.x, y + 1)) y++;
  return y;
}

function draw() {
  ctx.fillStyle = '#0f0f13';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Grid
  ctx.strokeStyle = '#1a1a24';
  ctx.lineWidth = 0.5;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      ctx.strokeRect(c * CELL, r * CELL, CELL, CELL);
    }
  }

  // Board
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (board[r][c]) drawCell(ctx, c, r, COLORS[board[r][c]], 1);
    }
  }

  // Ghost
  const gy = ghostY();
  if (gy !== piece.y) {
    piece.shape.forEach((row, r) => {
      row.forEach((val, c) => {
        if (val) drawCell(ctx, piece.x + c, gy + r, COLORS[piece.id], 0.2);
      });
    });
  }

  // Active piece
  piece.shape.forEach((row, r) => {
    row.forEach((val, c) => {
      if (val) drawCell(ctx, piece.x + c, piece.y + r, COLORS[piece.id], 1);
    });
  });
}

function drawCell(context, x, y, color, alpha) {
  const px = x * CELL + 1, py = y * CELL + 1, size = CELL - 2;
  context.globalAlpha = alpha;
  context.fillStyle = color;
  context.beginPath();
  context.roundRect(px, py, size, size, 3);
  context.fill();
  // Shine highlight
  if (alpha === 1) {
    context.fillStyle = 'rgba(255,255,255,0.15)';
    context.beginPath();
    context.roundRect(px + 2, py + 2, size - 4, Math.floor(size / 3), [2, 2, 0, 0]);
    context.fill();
  }
  context.globalAlpha = 1;
}

function drawNext() {
  nextCtx.fillStyle = '#0f0f13';
  nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
  const shape = nextPiece.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  shape.forEach((row, r) => {
    row.forEach((val, c) => {
      if (val) drawCell(nextCtx, offX + c, offY + r, COLORS[nextPiece.id], 1);
    });
  });
}

function endGame() {
  cancelAnimationFrame(gameLoop);
  state = 'over';
  overlayTitle.textContent = 'Game Over';
  overlayMsg.textContent = `Score: ${score}`;
  startBtn.textContent = 'Play Again';
  overlay.classList.remove('hidden');
}

startBtn.addEventListener('click', init);

// Keyboard
document.addEventListener('keydown', e => {
  if (state !== 'running') return;
  switch (e.key) {
    case 'ArrowLeft':
      if (valid(piece.shape, piece.x - 1, piece.y)) piece.x--;
      break;
    case 'ArrowRight':
      if (valid(piece.shape, piece.x + 1, piece.y)) piece.x++;
      break;
    case 'ArrowDown':
      moveDown();
      dropTimer = 0;
      break;
    case 'ArrowUp':
    case 'x': {
      const r = rotate(piece.shape);
      // Wall kick: try offsets 0, -1, +1, -2, +2
      for (const kick of [0, -1, 1, -2, 2]) {
        if (valid(r, piece.x + kick, piece.y)) {
          piece.shape = r;
          piece.x += kick;
          break;
        }
      }
      break;
    }
    case ' ':
      while (valid(piece.shape, piece.x, piece.y + 1)) piece.y++;
      lock();
      dropTimer = 0;
      break;
    case 'z': {
      const rl = rotate(rotate(rotate(piece.shape)));
      for (const kick of [0, -1, 1, -2, 2]) {
        if (valid(rl, piece.x + kick, piece.y)) {
          piece.shape = rl;
          piece.x += kick;
          break;
        }
      }
      break;
    }
    default: return;
  }
  e.preventDefault();
});

// Touch swipe
let tx = null, ty = null;
canvas.addEventListener('touchstart', e => {
  tx = e.touches[0].clientX;
  ty = e.touches[0].clientY;
}, { passive: true });
canvas.addEventListener('touchend', e => {
  if (tx === null || state !== 'running') return;
  const dx = e.changedTouches[0].clientX - tx;
  const dy = e.changedTouches[0].clientY - ty;
  const absDx = Math.abs(dx), absDy = Math.abs(dy);
  if (absDx < 10 && absDy < 10) {
    // Tap = rotate
    const r = rotate(piece.shape);
    for (const kick of [0, -1, 1]) {
      if (valid(r, piece.x + kick, piece.y)) { piece.shape = r; piece.x += kick; break; }
    }
  } else if (absDx > absDy) {
    if (dx > 0 && valid(piece.shape, piece.x + 1, piece.y)) piece.x++;
    else if (dx < 0 && valid(piece.shape, piece.x - 1, piece.y)) piece.x--;
  } else {
    if (dy > 0) { moveDown(); dropTimer = 0; }
  }
  tx = null; ty = null;
}, { passive: true });

// Initial draw of next piece area
drawNext();
