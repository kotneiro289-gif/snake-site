const pageTitle = document.title;

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const scoreElement = document.getElementById('score');
const bestElement = document.getElementById('bestScore');
const speedElement = document.getElementById('speed');
const overlay = document.getElementById('overlay');
const overlayIcon = document.getElementById('overlayIcon');
const overlayTitle = document.getElementById('overlayTitle');
const overlayText = document.getElementById('overlayText');
const startButton = document.getElementById('startButton');
const pauseButton = document.getElementById('pauseButton');
const restartButton = document.getElementById('restartButton');

const COLS = 24;
const ROWS = 20;
const CELL = canvas.width / COLS;

const COLORS = {
  background: '#141e25',
  grid: 'rgba(155, 190, 180, 0.055)',
  snake: '#8be5b1',
  snakeHead: '#b2ffd0',
  food: '#ff777e',
  foodGlow: 'rgba(255, 119, 126, 0.2)'
};

let snake = [];
let previousSnake = [];
let food = { x: 15, y: 10 };
let direction = { x: 1, y: 0 };
let nextDirection = { x: 1, y: 0 };

let score = 0;
let best = loadBest();
let state = 'ready';
let lastTime = 0;
let accumulator = 0;
let foodTime = 0;
let animationId = null;

bestElement.textContent = best;

function loadBest() {
  try {
    return Number(localStorage.getItem('snakeBest')) || 0;
  } catch {
    return 0;
  }
}

function saveBest() {
  try {
    localStorage.setItem('snakeBest', String(best));
  } catch {
    // Игра продолжает работать без сохранения рекорда.
  }
}

function resetGame() {
  snake = [
    { x: 7, y: 10 },
    { x: 6, y: 10 },
    { x: 5, y: 10 },
    { x: 4, y: 10 }
  ];

  previousSnake = snake.map(segment => ({ ...segment }));
  direction = { x: 1, y: 0 };
  nextDirection = { x: 1, y: 0 };
  score = 0;
  accumulator = 0;
  foodTime = 0;

  scoreElement.textContent = '0';
  speedElement.textContent = '1.0x';
  document.title = `0 🍎 | ${pageTitle}`;

  placeFood();
  draw();
}

function placeFood() {
  const empty = [];

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!snake.some(segment => segment.x === x && segment.y === y)) {
        empty.push({ x, y });
      }
    }
  }

  if (empty.length === 0) {
    winGame();
    return;
  }

  food = empty[Math.floor(Math.random() * empty.length)];
}

function playEatSound() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) return;

    if (!playEatSound.audioContext) {
      playEatSound.audioContext = new AudioContextClass();
    }

    const audioContext = playEatSound.audioContext;

    if (audioContext.state === 'suspended') {
      audioContext.resume();
    }

    const now = audioContext.currentTime;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(660, now);
    oscillator.frequency.exponentialRampToValueAtTime(990, now + 0.09);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.16, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start(now);
    oscillator.stop(now + 0.17);
  } catch {
    // Игра продолжает работать, даже если звук недоступен.
  }
}

function getSpeed() {
  return Math.min(1 + Math.floor(score / 5) * 0.2, 2.5);
}

function getStepTime() {
  return 155 / getSpeed();
}

function setDirection(x, y) {
  if (state !== 'playing') return;

  if (x === -direction.x && y === -direction.y) return;

  nextDirection = { x, y };
}

function moveSnake() {
  direction = { ...nextDirection };

  const head = snake[0];
  const newHead = {
    x: head.x + direction.x,
    y: head.y + direction.y
  };

  if (
    newHead.x < 0 ||
    newHead.x >= COLS ||
    newHead.y < 0 ||
    newHead.y >= ROWS
  ) {
    endGame();
    return;
  }

  const eating = newHead.x === food.x && newHead.y === food.y;
  const body = eating ? snake : snake.slice(0, -1);

  if (body.some(segment =>
    segment.x === newHead.x && segment.y === newHead.y
  )) {
    endGame();
    return;
  }

  previousSnake = snake.map(segment => ({ ...segment }));

  snake.unshift(newHead);

  if (eating) {
    playEatSound();
    score += 1;
    scoreElement.textContent = score;
    document.title = `${score} 🍎 | ${pageTitle}`;

    if (score > best) {
      best = score;
      bestElement.textContent = best;
      saveBest();
    }

    speedElement.textContent = getSpeed().toFixed(1) + 'x';
    placeFood();
  } else {
    snake.pop();
  }
}

function drawBackground() {
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;

  for (let x = 0; x <= COLS; x++) {
    ctx.beginPath();
    ctx.moveTo(x * CELL, 0);
    ctx.lineTo(x * CELL, canvas.height);
    ctx.stroke();
  }

  for (let y = 0; y <= ROWS; y++) {
    ctx.beginPath();
    ctx.moveTo(0, y * CELL);
    ctx.lineTo(canvas.width, y * CELL);
    ctx.stroke();
  }
}

function drawFood(time) {
  const pulse = 1 + Math.sin(time / 180) * 0.1;
  const centerX = (food.x + 0.5) * CELL;
  const centerY = (food.y + 0.5) * CELL;
  const radius = CELL * 0.31 * pulse;

  ctx.fillStyle = COLORS.foodGlow;
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius * 2.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = COLORS.food;
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#9b6653';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(centerX, centerY - radius + 2);
  ctx.lineTo(centerX + 3, centerY - radius - 5);
  ctx.stroke();
}

function getInterpolatedSnake(progress) {
  return snake.map((segment, index) => {
    const previous = previousSnake[index];

    if (!previous) return segment;

    return {
      x: previous.x + (segment.x - previous.x) * progress,
      y: previous.y + (segment.y - previous.y) * progress
    };
  });
}

function drawSnake(progress) {
  const segments = getInterpolatedSnake(progress);

  segments.forEach((segment, index) => {
    const padding = index === 0 ? 2.5 : 3.5;
    const x = segment.x * CELL + padding;
    const y = segment.y * CELL + padding;
    const size = CELL - padding * 2;

    ctx.fillStyle = index === 0 ? COLORS.snakeHead : COLORS.snake;
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, index === 0 ? 8 : 6);
    ctx.fill();

    if (index === 0) {
      drawEyes(x, y, size);
    }
  });
}

function drawEyes(x, y, size) {
  const eyeSize = 3.5;
  const centerX = x + size / 2;
  const centerY = y + size / 2;

  ctx.fillStyle = '#18392b';

  if (direction.x !== 0) {
    const eyeX = centerX + direction.x * 4;
    ctx.beginPath();
    ctx.arc(eyeX, centerY - 4, eyeSize / 2, 0, Math.PI * 2);
    ctx.arc(eyeX, centerY + 4, eyeSize / 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const eyeY = centerY + direction.y * 4;
    ctx.beginPath();
    ctx.arc(centerX - 4, eyeY, eyeSize / 2, 0, Math.PI * 2);
    ctx.arc(centerX + 4, eyeY, eyeSize / 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function draw(time = 0) {
  drawBackground();

  if (state !== 'ready') {
    drawFood(time);
  }

  const progress = state === 'playing'
    ? Math.min(accumulator / getStepTime(), 1)
    : 1;

  drawSnake(progress);
}

function gameLoop(time) {
  if (state !== 'playing') {
    animationId = null;
    return;
  }

  if (!lastTime) lastTime = time;

  const delta = Math.min(time - lastTime, 100);
  lastTime = time;
  accumulator += delta;

  while (accumulator >= getStepTime() && state === 'playing') {
    accumulator -= getStepTime();
    moveSnake();
  }

  draw(time);

  if (state === 'playing') {
    animationId = requestAnimationFrame(gameLoop);
  }
}

function startGame() {
  if (state === 'playing') return;

  if (state === 'ready' || state === 'over') {
    resetGame();
  }

  state = 'playing';
  overlay.classList.add('hidden');
  pauseButton.disabled = false;
  pauseButton.innerHTML = '<span>Ⅱ</span> Пауза';

  lastTime = 0;
  accumulator = 0;

  if (animationId !== null) {
    cancelAnimationFrame(animationId);
  }

  animationId = requestAnimationFrame(gameLoop);
}

function pauseGame() {
  if (state === 'playing') {
    state = 'paused';

    if (animationId !== null) {
      cancelAnimationFrame(animationId);
      animationId = null;
    }

    showOverlay(
      'Ⅱ',
      'Пауза',
      'Не спеши. Продолжай, когда будешь готов.',
      'Продолжить игру'
    );

    pauseButton.innerHTML = '<span>▶</span> Продолжить';
    pauseButton.disabled = false;
    draw();
  } else if (state === 'paused') {
    startGame();
  }
}

function showOverlay(icon, title, message, buttonText) {
  overlayIcon.textContent = icon;
  overlayTitle.textContent = title;
  overlayText.textContent = message;
  startButton.innerHTML = buttonText + ' <span>→</span>';
  overlay.classList.remove('hidden');
}

function endGame() {
  state = 'over';
  pauseButton.disabled = true;

  showOverlay(
    '💥',
    'Игра окончена!',
    'Твой результат: ' + score + '. Попробуй побить свой рекорд!',
    'Играть снова'
  );

  draw();
}

function winGame() {
  state = 'over';
  pauseButton.disabled = true;

  showOverlay(
    '🏆',
    'Победа!',
    'Ты заполнил всё поле! Невероятный результат!',
    'Играть снова'
  );

  draw();
}

function restartGame() {
  if (animationId !== null) {
    cancelAnimationFrame(animationId);
    animationId = null;
  }

  state = 'ready';
  pauseButton.disabled = true;
  resetGame();

  showOverlay(
    '🐍',
    'Готов играть?',
    'Собирай яблоки и не врезайся в стены!',
    'Начать игру'
  );
}

startButton.addEventListener('click', startGame);
restartButton.addEventListener('click', restartGame);
pauseButton.addEventListener('click', pauseGame);

document.addEventListener('keydown', event => {
  const keys = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    w: [0, -1],
    W: [0, -1],
    s: [0, 1],
    S: [0, 1],
    a: [-1, 0],
    A: [-1, 0],
    d: [1, 0],
    D: [1, 0]
  };

  if (keys[event.key]) {
    event.preventDefault();
    setDirection(...keys[event.key]);
  }

  if (event.code === 'Space') {
    event.preventDefault();

    if (state === 'playing' || state === 'paused') {
      pauseGame();
    } else {
      startGame();
    }
  }
});

document.querySelectorAll('[data-direction]').forEach(button => {
  button.addEventListener('pointerdown', event => {
    event.preventDefault();

    const directions = {
      up: [0, -1],
      down: [0, 1],
      left: [-1, 0],
      right: [1, 0]
    };

    setDirection(...directions[button.dataset.direction]);
  });
});

let touchStart = null;

canvas.addEventListener('touchstart', event => {
  const touch = event.touches[0];
  touchStart = { x: touch.clientX, y: touch.clientY };
}, { passive: true });

canvas.addEventListener('touchend', event => {
  if (!touchStart) return;

  const touch = event.changedTouches[0];
  const dx = touch.clientX - touchStart.x;
  const dy = touch.clientY - touchStart.y;

  if (Math.max(Math.abs(dx), Math.abs(dy)) > 20) {
    if (Math.abs(dx) > Math.abs(dy)) {
      setDirection(Math.sign(dx), 0);
    } else {
      setDirection(0, Math.sign(dy));
    }
  }

  touchStart = null;
}, { passive: true });

resetGame();
