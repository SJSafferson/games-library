const GRID = 20;
const CELL = 20;
const CANVAS_SIZE = GRID * CELL;
const SPEEDS = { easy: 150, medium: 100, hard: 60 };

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_SIZE;
canvas.height = CANVAS_SIZE;

let snake, dir, nextDir, food, score, highScore, gameLoop, state;

const scoreEl = document.getElementById('score');
const highEl = document.getElementById('high-score');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayMsg = document.getElementById('overlay-msg');
const startBtn = document.getElementById('start-btn');
const difficultyBtns = document.querySelectorAll('.diff-btn');

let difficulty = 'medium';
highScore = parseInt(localStorage.getItem('snake-high') || '0');
highEl.textContent = highScore;

difficultyBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    difficultyBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    difficulty = btn.dataset.diff;
  });
});

function init() {
  const mid = Math.floor(GRID / 2);
  snake = [
    { x: mid, y: mid },
    { x: mid - 1, y: mid },
    { x: mid - 2, y: mid },
  ];
  dir = { x: 1, y: 0 };
  nextDir = { x: 1, y: 0 };
  score = 0;
  scoreEl.textContent = 0;
  spawnFood();
  state = 'running';
  overlay.classList.add('hidden');
  clearInterval(gameLoop);
  gameLoop = setInterval(tick, SPEEDS[difficulty]);
}

function spawnFood() {
  let pos;
  do {
    pos = { x: Math.floor(Math.random() * GRID), y: Math.floor(Math.random() * GRID) };
  } while (snake.some(s => s.x === pos.x && s.y === pos.y));
  food = pos;
}

function tick() {
  dir = nextDir;
  const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

  // Wall collision
  if (head.x < 0 || head.x >= GRID || head.y < 0 || head.y >= GRID) {
    return endGame();
  }
  // Self collision
  if (snake.some(s => s.x === head.x && s.y === head.y)) {
    return endGame();
  }

  snake.unshift(head);

  if (head.x === food.x && head.y === food.y) {
    score++;
    scoreEl.textContent = score;
    if (score > highScore) {
      highScore = score;
      highEl.textContent = highScore;
      localStorage.setItem('snake-high', highScore);
    }
    spawnFood();
  } else {
    snake.pop();
  }

  draw();
}

function draw() {
  ctx.fillStyle = '#0f0f13';
  ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

  // Grid dots
  ctx.fillStyle = '#1e1e2a';
  for (let x = 0; x < GRID; x++) {
    for (let y = 0; y < GRID; y++) {
      ctx.fillRect(x * CELL + CELL / 2 - 1, y * CELL + CELL / 2 - 1, 2, 2);
    }
  }

  // Food
  const fx = food.x * CELL + CELL / 2;
  const fy = food.y * CELL + CELL / 2;
  const r = CELL / 2 - 2;
  ctx.beginPath();
  ctx.arc(fx, fy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#f5605a';
  ctx.fill();

  // Snake
  snake.forEach((seg, i) => {
    const x = seg.x * CELL + 1;
    const y = seg.y * CELL + 1;
    const size = CELL - 2;
    const alpha = i === 0 ? 1 : 1 - (i / snake.length) * 0.5;
    ctx.fillStyle = `rgba(124, 106, 245, ${alpha})`;
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, i === 0 ? 5 : 3);
    ctx.fill();
  });
}

function endGame() {
  clearInterval(gameLoop);
  state = 'over';
  overlayTitle.textContent = 'Game Over';
  overlayMsg.textContent = `Score: ${score}`;
  startBtn.textContent = 'Play Again';
  overlay.classList.remove('hidden');
}

startBtn.addEventListener('click', init);

document.addEventListener('keydown', e => {
  const map = {
    ArrowUp:    { x: 0, y: -1 },
    ArrowDown:  { x: 0, y: 1 },
    ArrowLeft:  { x: -1, y: 0 },
    ArrowRight: { x: 1, y: 0 },
    w: { x: 0, y: -1 },
    s: { x: 0, y: 1 },
    a: { x: -1, y: 0 },
    d: { x: 1, y: 0 },
  };
  const newDir = map[e.key];
  if (!newDir) return;
  // Prevent reversing
  if (newDir.x === -dir.x && newDir.y === -dir.y) return;
  e.preventDefault();
  nextDir = newDir;
});

// Touch / swipe support
let touchStart = null;
canvas.addEventListener('touchstart', e => {
  touchStart = e.touches[0];
}, { passive: true });
canvas.addEventListener('touchend', e => {
  if (!touchStart) return;
  const dx = e.changedTouches[0].clientX - touchStart.clientX;
  const dy = e.changedTouches[0].clientY - touchStart.clientY;
  if (Math.abs(dx) > Math.abs(dy)) {
    nextDir = dx > 0 ? { x: 1, y: 0 } : { x: -1, y: 0 };
  } else {
    nextDir = dy > 0 ? { x: 0, y: 1 } : { x: 0, y: -1 };
  }
  touchStart = null;
}, { passive: true });

// Initial draw
draw();
