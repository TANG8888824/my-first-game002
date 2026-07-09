// MINI SUPER MARIO RUNNER: HURDLE DASH

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const GAME_W = canvas.width;
const GAME_H = canvas.height;
const GROUND_Y = 240;

const scoreVal = document.getElementById('scoreVal');
const timeVal = document.getElementById('timeVal');
const livesVal = document.getElementById('livesVal');
const startScreen = document.getElementById('startScreen');
const startBtn = document.getElementById('startBtn');
const gameOverScreen = document.getElementById('gameOverScreen');
const gameOverTitle = document.getElementById('gameOverTitle');
const gameOverReason = document.getElementById('gameOverReason');
const finalScoreEl = document.getElementById('finalScore');

const playerImg = new Image();
playerImg.src = 'assets/player.png';

let gameState = 'start';
let score = 0;
let lives = 3;
let timeLeft = 60;
let gameSpeed = 6;
let frame = 0;
let invulnerable = false;

let timerIntervalId = null;
let obstacleTimeoutId = null;
let cloudTimeoutId = null;

const player = { x: 90, y: GROUND_Y - 70, width: 46, height: 70, vy: 0, grounded: true };
const GRAVITY = 0.7;
const JUMP_POWER = -13.5;

let obstacles = [];
let clouds = [];

// 1) สุ่มเวลาอุปสรรค - ใช้ setTimeout วนซ้ำด้วยดีเลย์สุ่มทุกครั้ง
function randomBetween(min, max) { return Math.random() * (max - min) + min; }

function spawnObstacle() {
  const types = ['hurdleTall', 'hurdleShort', 'hurdleDouble'];
  const type = types[Math.floor(Math.random() * types.length)];
  let obstacle;
  if (type === 'hurdleTall') {
    const h = randomBetween(46, 58);
    obstacle = { x: GAME_W + 20, y: GROUND_Y - h, width: 30, height: h, type };
  } else if (type === 'hurdleShort') {
    const h = randomBetween(28, 38);
    obstacle = { x: GAME_W + 20, y: GROUND_Y - h, width: 30, height: h, type };
  } else {
    const h = randomBetween(38, 48);
    obstacle = { x: GAME_W + 20, y: GROUND_Y - h, width: 58, height: h, type };
  }
  obstacles.push(obstacle);
}

function scheduleNextObstacle() {
  const delay = randomBetween(700, 2200);
  obstacleTimeoutId = setTimeout(() => {
    if (gameState === 'playing') { spawnObstacle(); scheduleNextObstacle(); }
  }, delay);
}

function spawnCloud() {
  clouds.push({ x: GAME_W + 40, y: randomBetween(20, 100), size: randomBetween(20, 40), speed: randomBetween(1, 2.5) });
}

function scheduleNextCloud() {
  const delay = randomBetween(1500, 4000);
  cloudTimeoutId = setTimeout(() => {
    if (gameState === 'playing') { spawnCloud(); scheduleNextCloud(); }
  }, delay);
}

// 2) จับเวลา 60 วินาที
function startGameTimer() {
  timeLeft = 60;
  timeVal.textContent = timeLeft;
  timerIntervalId = setInterval(() => {
    if (gameState !== 'playing') return;
    timeLeft--;
    timeVal.textContent = timeLeft;
    if (timeLeft <= 0) endGame('time');
  }, 1000);
}

// 3) ระบบ 3 ชีวิต
function loseLife() {
  if (invulnerable || gameState !== 'playing') return;
  lives--;
  updateLivesDisplay();
  playHitSound();
  flashPlayer();
  if (lives <= 0) {
    endGame('lives');
  } else {
    invulnerable = true;
    setTimeout(() => { invulnerable = false; }, 900);
  }
}

function updateLivesDisplay() { livesVal.textContent = '❤️'.repeat(Math.max(lives, 0)) || '💀'; }
function flashPlayer() { canvas.classList.add('hit'); setTimeout(() => canvas.classList.remove('hit'), 150); }

// 4) เสียงประกอบ (สังเคราะห์ด้วย Web Audio API)
let audioCtx = null;
let bgMusicTimeoutId = null;
let bgMusicOn = false;

function getAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}

function playTone(freq, duration, type = 'square', volume = 0.15) {
  const ctxA = getAudioCtx();
  const osc = ctxA.createOscillator();
  const gain = ctxA.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.value = volume;
  osc.connect(gain);
  gain.connect(ctxA.destination);
  osc.start();
  gain.gain.exponentialRampToValueAtTime(0.0001, ctxA.currentTime + duration);
  osc.stop(ctxA.currentTime + duration);
}

function playJumpSound() { playTone(520, 0.15, 'square', 0.18); setTimeout(() => playTone(760, 0.1, 'square', 0.12), 60); }
function playHitSound() { playTone(160, 0.25, 'sawtooth', 0.22); }
function playGameOverSound() {
  playTone(300, 0.2, 'triangle', 0.2);
  setTimeout(() => playTone(220, 0.2, 'triangle', 0.2), 180);
  setTimeout(() => playTone(140, 0.35, 'triangle', 0.2), 360);
}

const BG_MELODY = [392, 392, 523, 392, 587, 523];
let bgStep = 0;

function startBackgroundMusic() { bgMusicOn = true; bgStep = 0; playBgStep(); }
function playBgStep() {
  if (!bgMusicOn || gameState !== 'playing') return;
  playTone(BG_MELODY[bgStep % BG_MELODY.length], 0.18, 'triangle', 0.06);
  bgStep++;
  bgMusicTimeoutId = setTimeout(playBgStep, 220);
}
function stopBackgroundMusic() { bgMusicOn = false; clearTimeout(bgMusicTimeoutId); }

function jump() {
  if (gameState === 'start') { startGame(); return; }
  if (gameState === 'playing' && player.grounded) {
    player.vy = JUMP_POWER;
    player.grounded = false;
    playJumpSound();
  }
}

document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); jump(); }
});
canvas.addEventListener('touchstart', (e) => { e.preventDefault(); jump(); });
canvas.addEventListener('mousedown', jump);
startBtn.addEventListener('click', startGame);

function rectsOverlap(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function checkCollisions() {
  for (let i = obstacles.length - 1; i >= 0; i--) {
    if (rectsOverlap(player, obstacles[i])) { obstacles.splice(i, 1); loseLife(); }
  }
}

function update() {
  frame++;
  player.vy += GRAVITY;
  player.y += player.vy;
  if (player.y >= GROUND_Y - player.height) {
    player.y = GROUND_Y - player.height;
    player.vy = 0;
    player.grounded = true;
  }

  for (let i = obstacles.length - 1; i >= 0; i--) {
    obstacles[i].x -= gameSpeed;
    if (obstacles[i].x + obstacles[i].width < 0) {
      obstacles.splice(i, 1);
      score += 10;
      scoreVal.textContent = score;
    }
  }

  for (let i = clouds.length - 1; i >= 0; i--) {
    clouds[i].x -= clouds[i].speed;
    if (clouds[i].x < -50) clouds.splice(i, 1);
  }

  if (frame % 300 === 0) gameSpeed += 0.4;
  if (frame % 10 === 0) { score += 1; scoreVal.textContent = score; }

  checkCollisions();
}

function drawBackground() {
  ctx.clearRect(0, 0, GAME_W, GAME_H);
  clouds.forEach(drawCloud);

  ctx.fillStyle = '#b5482f';
  ctx.fillRect(0, GROUND_Y, GAME_W, GAME_H - GROUND_Y);
  ctx.fillStyle = '#8f3720';
  ctx.fillRect(0, GROUND_Y, GAME_W, 4);

  ctx.fillStyle = '#ffffff';
  const dashOffset = frame * gameSpeed % 50;
  for (let x = -dashOffset; x < GAME_W; x += 50) ctx.fillRect(x, GROUND_Y + 22, 26, 5);
}

function drawCloud(c) {
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(c.x, c.y, c.size * 0.5, 0, Math.PI * 2);
  ctx.arc(c.x + c.size * 0.5, c.y + 4, c.size * 0.4, 0, Math.PI * 2);
  ctx.arc(c.x - c.size * 0.4, c.y + 6, c.size * 0.35, 0, Math.PI * 2);
  ctx.fill();
}

function drawHurdleUnit(x, y, width, height) {
  ctx.fillStyle = '#2b2b2b';
  ctx.fillRect(x + 2, y + height * 0.3, 4, GROUND_Y - (y + height * 0.3));
  ctx.fillRect(x + width - 6, y + height * 0.3, 4, GROUND_Y - (y + height * 0.3));

  const barH = Math.max(8, height * 0.22);
  ctx.fillStyle = '#e03131';
  ctx.fillRect(x, y, width, barH);
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < width; i += 10) ctx.fillRect(x + i, y, 5, barH);

  ctx.fillStyle = '#495057';
  ctx.fillRect(x, y + height * 0.55, width, 4);
}

function drawObstacle(ob) {
  if (ob.type === 'hurdleDouble') {
    drawHurdleUnit(ob.x, ob.y, ob.width * 0.42, ob.height);
    drawHurdleUnit(ob.x + ob.width * 0.58, ob.y, ob.width * 0.42, ob.height);
  } else {
    drawHurdleUnit(ob.x, ob.y, ob.width, ob.height);
  }
}

// วาดตัวละครจากรูปจริงของผู้เล่น เอียงตัวเล็กน้อยตอนกระโดด
function drawPlayer() {
  const { x, y, width, height } = player;
  ctx.save();
  if (invulnerable && frame % 10 < 5) ctx.globalAlpha = 0.4;

  const cx = x + width / 2;
  const cy = y + height / 2;
  const tilt = player.grounded ? 0 : -0.12;

  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  if (playerImg.complete && playerImg.naturalWidth > 0) {
    ctx.drawImage(playerImg, -width / 2, -height / 2, width, height);
  } else {
    ctx.fillStyle = '#e03131';
    ctx.fillRect(-width / 2, -height / 2, width, height);
  }
  ctx.restore();
}

function draw() {
  drawBackground();
  obstacles.forEach(drawObstacle);
  drawPlayer();
}

function gameLoop() {
  if (gameState !== 'playing') return;
  update();
  draw();
  requestAnimationFrame(gameLoop);
}

function resetState() {
  score = 0;
  lives = 3;
  timeLeft = 60;
  gameSpeed = 6;
  frame = 0;
  invulnerable = false;
  obstacles = [];
  clouds = [];
  player.y = GROUND_Y - player.height;
  player.vy = 0;
  player.grounded = true;

  scoreVal.textContent = score;
  timeVal.textContent = timeLeft;
  updateLivesDisplay();
}

function startGame() {
  if (gameState === 'playing') return;
  resetState();
  gameState = 'playing';
  startScreen.classList.add('hidden');
  gameOverScreen.classList.add('hidden');

  scheduleNextObstacle();
  scheduleNextCloud();
  startGameTimer();
  startBackgroundMusic();
  requestAnimationFrame(gameLoop);
}

function endGame(reason) {
  gameState = 'gameover';
  clearInterval(timerIntervalId);
  clearTimeout(obstacleTimeoutId);
  clearTimeout(cloudTimeoutId);
  stopBackgroundMusic();
  playGameOverSound();

  gameOverTitle.textContent = reason === 'lives' ? 'หมดชีวิตแล้ว!' : 'หมดเวลา!';
  gameOverReason.textContent = reason === 'lives' ? 'คุณชนรั้วครบ 3 ครั้งแล้ว' : 'คุณวิ่งครบ 60 วินาทีแล้ว เก่งมาก!';
  finalScoreEl.textContent = score;
  gameOverScreen.classList.remove('hidden');
}

updateLivesDisplay();