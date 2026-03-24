const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const W = canvas.width = 800;
const H = canvas.height = 650;

// ─── Responsive canvas sizing ─────────────────────────────────────────────────

const isTouch = () => window.matchMedia('(pointer: coarse)').matches;

function resizeCanvas() {
  const controlsH = isTouch() ? (document.getElementById('touchControls').offsetHeight || 100) : 0;
  const maxW = window.innerWidth;
  const maxH = window.innerHeight - controlsH;
  const scale = Math.min(maxW / W, maxH / H, 1);
  canvas.style.width  = (W * scale) + 'px';
  canvas.style.height = (H * scale) + 'px';
}
window.addEventListener('resize', resizeCanvas);
// Re-run after layout so touch controls height is known
window.addEventListener('load', resizeCanvas);
resizeCanvas();

// ─── Input ───────────────────────────────────────────────────────────────────

const keys = {};
document.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (['Space', 'Enter'].includes(e.code)) e.preventDefault();
  if (['Space', 'Enter'].includes(e.code)) {
    if (gameState === 'menu' || gameState === 'gameOver') startGame();
    else if (gameState === 'levelComplete') nextLevel();
  }
});
document.addEventListener('keyup', e => { keys[e.code] = false; });

// ─── Touch Controls ───────────────────────────────────────────────────────────

function bindTouchBtn(id, keyCode) {
  const btn = document.getElementById(id);
  if (!btn) return;
  const press = e => {
    e.preventDefault();
    keys[keyCode] = true;
    btn.classList.add('pressed');
  };
  const release = e => {
    e.preventDefault();
    keys[keyCode] = false;
    btn.classList.remove('pressed');
  };
  btn.addEventListener('touchstart',  press,   { passive: false });
  btn.addEventListener('touchend',    release, { passive: false });
  btn.addEventListener('touchcancel', release, { passive: false });
}

bindTouchBtn('btnLeft',  'ArrowLeft');
bindTouchBtn('btnRight', 'ArrowRight');
bindTouchBtn('btnShoot', 'Space');

// Tap anywhere (not on control buttons) to start / advance screen
document.addEventListener('touchstart', e => {
  const inControls = e.target.closest('#touchControls');
  if (inControls) return;
  if (gameState === 'menu' || gameState === 'gameOver') startGame();
  else if (gameState === 'levelComplete') nextLevel();
}, { passive: true });

// ─── Stars ───────────────────────────────────────────────────────────────────

const stars = Array.from({ length: 120 }, () => ({
  x: Math.random() * W,
  y: Math.random() * H,
  r: Math.random() * 1.5 + 0.3,
  speed: Math.random() * 0.4 + 0.1,
  phase: Math.random() * Math.PI * 2,
}));

// ─── Player ──────────────────────────────────────────────────────────────────

class Player {
  constructor() {
    this.w = 44;
    this.h = 36;
    this.x = W / 2;
    this.y = H - 65;
    this.speed = 5;
    this.shootCooldown = 0;
    this.shootDelay = 16;
    this.invincible = 0;
  }

  update() {
    if (keys['ArrowLeft'] || keys['KeyA']) this.x = Math.max(this.w / 2, this.x - this.speed);
    if (keys['ArrowRight'] || keys['KeyD']) this.x = Math.min(W - this.w / 2, this.x + this.speed);

    if (this.shootCooldown > 0) this.shootCooldown--;
    if ((keys['Space'] || keys['ArrowUp'] || keys['KeyW']) && this.shootCooldown === 0) {
      bullets.push(new Bullet(this.x, this.y - this.h / 2, 0, -11, 'player'));
      this.shootCooldown = this.shootDelay;
    }
    if (this.invincible > 0) this.invincible--;
  }

  draw() {
    if (this.invincible > 0 && Math.floor(this.invincible / 5) % 2 === 0) return;
    ctx.save();
    ctx.translate(this.x, this.y);

    // Engine glow
    const glow = ctx.createRadialGradient(0, 18, 0, 0, 18, 22);
    glow.addColorStop(0, 'rgba(0, 120, 255, 0.9)');
    glow.addColorStop(1, 'rgba(0, 80, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 18, 22, 0, Math.PI * 2);
    ctx.fill();

    // Wings
    ctx.fillStyle = '#0088cc';
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(22, 18);
    ctx.lineTo(14, 6);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(-22, 18);
    ctx.lineTo(-14, 6);
    ctx.closePath();
    ctx.fill();

    // Body
    ctx.fillStyle = '#00ccff';
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(10, 10);
    ctx.lineTo(0, 14);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();

    // Highlight stripe
    ctx.fillStyle = '#88eeff';
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(5, 6);
    ctx.lineTo(0, 10);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();

    // Cockpit
    ctx.fillStyle = '#ffaa00';
    ctx.shadowColor = '#ffaa00';
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.arc(0, -4, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.restore();
  }

  hit() {
    if (this.invincible > 0) return false;
    this.invincible = 120;
    return true;
  }
}

// ─── Alien ───────────────────────────────────────────────────────────────────

class Alien {
  constructor(row, col, x, y) {
    this.row = row;
    this.col = col;
    this.x = x;
    this.y = y;
    this.type = row === 0 ? 2 : row === 1 ? 1 : 0;
    this.w = 34;
    this.h = 30;
    this.alive = true;
  }

  draw(t) {
    if (!this.alive) return;
    const bob = Math.sin(t * 0.04 + this.col * 0.5) * 2;
    ctx.save();
    ctx.translate(this.x, this.y + bob);

    const palette = [
      { body: '#ff4455', detail: '#ff8899', eye: '#ffee00' },
      { body: '#9944ff', detail: '#cc88ff', eye: '#00ffdd' },
      { body: '#33dd77', detail: '#88ffbb', eye: '#ff4444' },
    ];
    const c = palette[this.type];

    // Soft glow
    const radial = ctx.createRadialGradient(0, 0, 0, 0, 0, 22);
    radial.addColorStop(0, c.body + '55');
    radial.addColorStop(1, c.body + '00');
    ctx.fillStyle = radial;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();

    if (this.type === 0) {
      // Bug – bottom rows
      ctx.fillStyle = c.body;
      ctx.beginPath();
      ctx.ellipse(0, 2, 13, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      // Antennae
      ctx.strokeStyle = c.detail;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6, -6); ctx.lineTo(-10, -15);
      ctx.moveTo(6, -6);  ctx.lineTo(10, -15);
      ctx.stroke();
      // Legs
      ctx.strokeStyle = c.body;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-13, 2);  ctx.lineTo(-20, 8);
      ctx.moveTo(-11, 6);  ctx.lineTo(-16, 14);
      ctx.moveTo(13, 2);   ctx.lineTo(20, 8);
      ctx.moveTo(11, 6);   ctx.lineTo(16, 14);
      ctx.stroke();
      // Eyes
      ctx.fillStyle = c.eye;
      ctx.beginPath();
      ctx.arc(-5, 0, 3, 0, Math.PI * 2);
      ctx.arc(5, 0, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.arc(-5, 0, 1.5, 0, Math.PI * 2);
      ctx.arc(5, 0, 1.5, 0, Math.PI * 2);
      ctx.fill();

    } else if (this.type === 1) {
      // Crab – middle rows
      ctx.fillStyle = c.body;
      ctx.beginPath();
      ctx.ellipse(0, 2, 15, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      // Claws
      ctx.fillStyle = c.detail;
      ctx.beginPath();
      ctx.ellipse(-19, 4, 6, 4, -0.3, 0, Math.PI * 2);
      ctx.ellipse(19, 4, 6, 4, 0.3, 0, Math.PI * 2);
      ctx.fill();
      // Eyes
      ctx.fillStyle = c.eye;
      ctx.beginPath();
      ctx.arc(-6, -2, 4, 0, Math.PI * 2);
      ctx.arc(6, -2, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.arc(-6, -2, 2, 0, Math.PI * 2);
      ctx.arc(6, -2, 2, 0, Math.PI * 2);
      ctx.fill();
      // Mouth
      ctx.strokeStyle = c.detail;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 4, 5, 0.1, Math.PI - 0.1);
      ctx.stroke();

    } else {
      // UFO – top row
      ctx.fillStyle = c.body;
      ctx.beginPath();
      ctx.ellipse(0, 5, 16, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      // Dome
      ctx.fillStyle = c.detail;
      ctx.beginPath();
      ctx.ellipse(0, 1, 10, 9, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      // Running lights
      ctx.fillStyle = c.eye;
      for (let i = -2; i <= 2; i++) {
        const pulse = Math.sin(t * 0.1 + i) > 0;
        ctx.globalAlpha = pulse ? 1 : 0.3;
        ctx.beginPath();
        ctx.arc(i * 6, 7, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }
}

// ─── Bullet ──────────────────────────────────────────────────────────────────

class Bullet {
  constructor(x, y, vx, vy, owner) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.owner = owner;
    this.w = 5;
    this.h = 16;
    this.alive = true;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    if (this.y < -30 || this.y > H + 30) this.alive = false;
  }

  draw() {
    if (!this.alive) return;
    ctx.save();
    ctx.shadowBlur = 10;
    if (this.owner === 'player') {
      ctx.shadowColor = '#ffff00';
      const g = ctx.createLinearGradient(0, this.y - 8, 0, this.y + 8);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.4, '#ffff44');
      g.addColorStop(1, '#ff8800');
      ctx.fillStyle = g;
      ctx.fillRect(this.x - 2, this.y - 8, 4, 16);
    } else {
      ctx.shadowColor = '#ff2200';
      ctx.fillStyle = '#ff4422';
      ctx.beginPath();
      ctx.ellipse(this.x, this.y, 3, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffaaaa';
      ctx.beginPath();
      ctx.arc(this.x, this.y - 3, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

// ─── Particle ────────────────────────────────────────────────────────────────

class Particle {
  constructor(x, y, color) {
    this.x = x;
    this.y = y;
    this.vx = (Math.random() - 0.5) * 7;
    this.vy = (Math.random() - 0.5) * 7;
    this.life = 1;
    this.decay = Math.random() * 0.025 + 0.018;
    this.size = Math.random() * 4 + 1;
    this.color = color;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.vx *= 0.94;
    this.vy *= 0.94;
    this.life -= this.decay;
  }

  draw() {
    ctx.globalAlpha = Math.max(0, this.life);
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size * this.life, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

// ─── Game State ──────────────────────────────────────────────────────────────

let gameState = 'menu';
let score = 0;
let highScore = 0;
let lives = 3;
let level = 1;
let time = 0;

let player, aliens, bullets, particles;
let alienDir, alienSpeed, alienDropped;
let alienShootTimer, alienShootInterval;

function getLevelConfig(lvl) {
  return {
    rows:          Math.min(2 + Math.floor(lvl * 0.8), 6),
    cols:          Math.min(7 + Math.floor(lvl * 0.5), 12),
    speed:         0.7 + lvl * 0.25,
    shootInterval: Math.max(50 - lvl * 4, 12),
  };
}

function createAliens(lvl) {
  const cfg = getLevelConfig(lvl);
  const list = [];
  const totalW = cfg.cols * 52;
  const startX = (W - totalW) / 2 + 26;
  const startY = 70;
  for (let r = 0; r < cfg.rows; r++) {
    for (let c = 0; c < cfg.cols; c++) {
      list.push(new Alien(r, c, startX + c * 52, startY + r * 52));
    }
  }
  return list;
}

function initLevel() {
  const cfg = getLevelConfig(level);
  player = new Player();
  aliens = createAliens(level);
  bullets = [];
  particles = [];
  alienDir = 1;
  alienSpeed = cfg.speed;
  alienShootTimer = 0;
  alienShootInterval = cfg.shootInterval;
  alienDropped = 0;
}

function startGame() {
  score = 0;
  lives = 3;
  level = 1;
  initLevel();
  gameState = 'playing';
}

function nextLevel() {
  level++;
  initLevel();
  gameState = 'playing';
}

function spawnExplosion(x, y, color) {
  for (let i = 0; i < 18; i++) particles.push(new Particle(x, y, color));
}

function overlaps(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax - aw / 2 < bx + bw / 2 &&
         ax + aw / 2 > bx - bw / 2 &&
         ay - ah / 2 < by + bh / 2 &&
         ay + ah / 2 > by - bh / 2;
}

// ─── Update ──────────────────────────────────────────────────────────────────

function update() {
  time++;

  for (const s of stars) {
    s.y += s.speed;
    if (s.y > H) s.y = 0;
  }

  if (gameState !== 'playing') return;

  player.update();

  const alive = aliens.filter(a => a.alive);

  if (alive.length === 0) {
    spawnExplosion(W / 2, H / 2, '#ffff00');
    gameState = 'levelComplete';
    return;
  }

  // Alien movement: speed increases as fewer remain
  const ratio = 1 - alive.length / aliens.length;
  const effectiveSpeed = alienSpeed * (1 + ratio * 1.8);

  for (const a of alive) a.x += alienDir * effectiveSpeed;

  // Wall check (after move)
  const minX = Math.min(...alive.map(a => a.x - a.w / 2));
  const maxX = Math.max(...alive.map(a => a.x + a.w / 2));

  if (maxX > W - 8 || minX < 8) {
    alienDir *= -1;
    for (const a of alive) {
      a.y += 22;
      a.x += alienDir * effectiveSpeed * 2; // nudge back in bounds
    }
    alienDropped += 22;
  }

  // Alien shooting
  alienShootTimer++;
  if (alienShootTimer >= alienShootInterval) {
    alienShootTimer = 0;
    // Pick a random bottom-most alien per column
    const byCol = {};
    for (const a of alive) {
      if (!byCol[a.col] || a.row > byCol[a.col].row) byCol[a.col] = a;
    }
    const shooters = Object.values(byCol);
    const count = Math.min(1 + Math.floor(level / 3), 3);
    for (let i = 0; i < count; i++) {
      const shooter = shooters[Math.floor(Math.random() * shooters.length)];
      bullets.push(new Bullet(shooter.x, shooter.y + shooter.h / 2, 0, 4.5 + level * 0.4, 'alien'));
    }
  }

  // Update bullets
  for (const b of bullets) b.update();
  bullets = bullets.filter(b => b.alive);

  // Update particles
  for (const p of particles) p.update();
  particles = particles.filter(p => p.life > 0);

  // Aliens reach player row → game over
  for (const a of alive) {
    if (a.y + a.h / 2 >= player.y - player.h / 2 - 10) {
      gameState = 'gameOver';
      if (score > highScore) highScore = score;
      spawnExplosion(player.x, player.y, '#00ccff');
      return;
    }
  }

  // Player bullets hit aliens
  const alienPoints = [10, 20, 30];
  for (const b of bullets) {
    if (!b.alive || b.owner !== 'player') continue;
    for (const a of aliens) {
      if (!a.alive) continue;
      if (overlaps(b.x, b.y, b.w, b.h, a.x, a.y, a.w, a.h)) {
        b.alive = false;
        a.alive = false;
        const colors = ['#ff4455', '#9944ff', '#33dd77'];
        spawnExplosion(a.x, a.y, colors[a.type]);
        score += alienPoints[a.type] * level;
        break;
      }
    }
  }

  // Alien bullets hit player
  for (const b of bullets) {
    if (!b.alive || b.owner !== 'alien') continue;
    if (overlaps(b.x, b.y, b.w, b.h, player.x, player.y, player.w * 0.7, player.h * 0.7)) {
      if (player.hit()) {
        b.alive = false;
        lives--;
        spawnExplosion(player.x, player.y, '#00ccff');
        if (lives <= 0) {
          gameState = 'gameOver';
          if (score > highScore) highScore = score;
        }
      }
    }
  }
}

// ─── Draw ────────────────────────────────────────────────────────────────────

function drawStars() {
  for (const s of stars) {
    const alpha = 0.35 + Math.sin(time * 0.02 + s.phase) * 0.25;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHUD() {
  ctx.font = 'bold 17px "Courier New"';
  ctx.fillStyle = '#ccddff';
  ctx.textAlign = 'left';
  ctx.fillText(`SCORE: ${score}`, 18, 28);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#aabbff';
  ctx.fillText(`LEVEL  ${level}`, W / 2, 28);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#ccddff';
  ctx.fillText(`BEST: ${highScore}`, W - 18, 28);

  // Lives as mini ships
  ctx.fillStyle = '#ccddff';
  ctx.font = '14px "Courier New"';
  ctx.textAlign = 'left';
  ctx.fillText('LIVES:', 18, 50);
  for (let i = 0; i < lives; i++) {
    ctx.save();
    ctx.translate(80 + i * 26, 43);
    ctx.fillStyle = '#00ccff';
    ctx.beginPath();
    ctx.moveTo(0, -8); ctx.lineTo(8, 6); ctx.lineTo(0, 2); ctx.lineTo(-8, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Separator line
  ctx.strokeStyle = '#1a2050';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 60); ctx.lineTo(W, 60);
  ctx.stroke();

  // Ground line
  ctx.strokeStyle = '#1a2050';
  ctx.beginPath();
  ctx.moveTo(0, H - 40); ctx.lineTo(W, H - 40);
  ctx.stroke();
}

function drawOverlay(title, titleColor, glowColor, lines, cta) {
  ctx.fillStyle = 'rgba(2, 4, 18, 0.82)';
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = 28;
  ctx.fillStyle = titleColor;
  ctx.font = 'bold 52px "Courier New"';
  ctx.textAlign = 'center';
  ctx.fillText(title, W / 2, H / 2 - 80);
  ctx.restore();

  ctx.fillStyle = '#ccddff';
  ctx.font = '21px "Courier New"';
  ctx.textAlign = 'center';
  lines.forEach((line, i) => ctx.fillText(line, W / 2, H / 2 - 10 + i * 36));

  const pulse = 0.6 + Math.sin(time * 0.06) * 0.4;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px "Courier New"';
  ctx.fillText(cta, W / 2, H / 2 + 130);
  ctx.globalAlpha = 1;
}

function drawMenu() {
  ctx.fillStyle = 'rgba(2, 4, 18, 0.6)';
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.shadowColor = '#00ccff';
  ctx.shadowBlur = 30;
  ctx.fillStyle = '#00ddff';
  ctx.font = 'bold 62px "Courier New"';
  ctx.textAlign = 'center';
  ctx.fillText('ALIEN', W / 2, H / 2 - 90);
  ctx.shadowColor = '#ff3344';
  ctx.shadowBlur = 25;
  ctx.fillStyle = '#ff4455';
  ctx.fillText('INVASION', W / 2, H / 2 - 20);
  ctx.restore();

  ctx.fillStyle = '#8899cc';
  ctx.font = '16px "Courier New"';
  ctx.textAlign = 'center';
  if (isTouch()) {
    ctx.fillText('Left/Right arrows to move  •  FIRE to shoot', W / 2, H / 2 + 55);
  } else {
    ctx.fillText('← → / A D   Move        SPACE / W / ↑   Shoot', W / 2, H / 2 + 55);
  }

  ctx.fillStyle = '#556688';
  ctx.font = '14px "Courier New"';
  ctx.fillText('Bug ×10pt   Crab ×20pt   UFO ×30pt   (per level)', W / 2, H / 2 + 88);

  const pulse = 0.6 + Math.sin(time * 0.06) * 0.4;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px "Courier New"';
  ctx.fillText(isTouch() ? 'TAP TO START' : 'PRESS SPACE TO START', W / 2, H / 2 + 140);
  ctx.globalAlpha = 1;
}

function draw() {
  ctx.fillStyle = '#030510';
  ctx.fillRect(0, 0, W, H);
  drawStars();

  if (gameState === 'menu') { drawMenu(); return; }

  for (const p of particles) p.draw();
  for (const a of aliens) a.draw(time);
  for (const b of bullets) b.draw();
  if (player) player.draw();

  drawHUD();

  if (gameState === 'gameOver') {
    drawOverlay(
      'GAME OVER', '#ff4455', '#ff0022',
      [`SCORE: ${score}`, `BEST:  ${highScore}`, `LEVEL: ${level}`],
      isTouch() ? 'TAP TO RETRY' : 'PRESS SPACE TO RETRY'
    );
  }
  if (gameState === 'levelComplete') {
    drawOverlay(
      'CLEARED!', '#33ff88', '#00ff55',
      [`SCORE: ${score}`, `NEXT → LEVEL ${level + 1}`],
      isTouch() ? 'TAP TO CONTINUE' : 'PRESS SPACE TO CONTINUE'
    );
  }
}

// ─── Loop ────────────────────────────────────────────────────────────────────

function gameLoop() {
  update();
  draw();
  requestAnimationFrame(gameLoop);
}

gameLoop();
