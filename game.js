"use strict";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const stageEl = document.getElementById("stage");
const heartsEl = document.getElementById("hearts");
const timeEl = document.getElementById("timeLeft");
const magicRing = document.getElementById("magicRing");
const magicText = document.getElementById("magicText");
const magicButton = document.getElementById("magicButton");
const startPanel = document.getElementById("startPanel");
const startButton = document.getElementById("startButton");
const startCopy = document.getElementById("startCopy");

const params = new URLSearchParams(window.location.search);
const stageDuration = params.has("fast") ? 1 : 60;

const world = {
  width: 720,
  height: 1280,
  dpr: 1,
  time: 0,
  stageTime: 0,
  stage: 1,
  running: false,
  ended: false,
  duration: stageDuration,
  score: 0,
  magic: 0,
  shake: 0,
  spawn: 0,
  prizeSpawn: 0,
  shotTimer: 0,
  lanes: [],
  bullets: [],
  clouds: [],
  hazards: [],
  prizes: [],
  particles: [],
  pointerDown: false,
};

const player = {
  x: 360,
  y: 1000,
  targetX: 360,
  targetY: 1000,
  r: 28,
  lives: 3,
  invincible: 0,
};

function resize() {
  world.dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * world.dpr);
  canvas.height = Math.floor(window.innerHeight * world.dpr);
  ctx.setTransform(world.dpr, 0, 0, world.dpr, 0, 0);
  world.width = window.innerWidth;
  world.height = window.innerHeight;
  if (!world.running) {
    player.x = world.width * 0.5;
    player.y = world.height * 0.78;
    player.targetX = player.x;
    player.targetY = player.y;
  }
  setupSky();
}

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function setupSky() {
  world.lanes = Array.from({ length: 18 }, (_, i) => ({
    x: rand(0, world.width),
    y: (i / 18) * world.height,
    size: rand(1.5, 4.5),
    speed: rand(28, 74),
    color: Math.random() > 0.55 ? "#fff8ee" : "#ffd56d",
  }));
  world.clouds = Array.from({ length: 12 }, (_, i) => ({
    x: rand(-80, world.width + 80),
    y: (i / 12) * world.height,
    s: rand(0.45, 1.15),
    speed: rand(20, 58),
    tint: Math.random() > 0.55 ? "#ffffff" : "#ffeef7",
  }));
}

function startGame() {
  world.running = true;
  world.ended = false;
  world.time = 0;
  world.stageTime = 0;
  world.stage = 1;
  world.score = 0;
  world.magic = 15;
  beginStage(true);
}

function beginStage(resetPlayer) {
  world.running = true;
  world.ended = false;
  world.stageTime = 0;
  world.shake = 0;
  world.spawn = Math.max(0.3, 0.7 - world.stage * 0.05);
  world.prizeSpawn = 0.35;
  world.shotTimer = 0;
  world.bullets = [];
  world.hazards = [];
  world.prizes = [];
  world.particles = [];
  if (resetPlayer) player.lives = 3;
  else player.lives = Math.min(3, player.lives + 1);
  player.invincible = 1.25;
  player.x = world.width * 0.5;
  player.y = world.height * 0.78;
  player.targetX = player.x;
  player.targetY = player.y;
  startPanel.classList.add("hidden");
  startButton.textContent = "Retry";
  startCopy.textContent = "妖精を指でふわっと動かして、星を集めながら黒雲をきらきらに変えよう。";
  updateHud();
}

function completeStage() {
  world.running = false;
  world.ended = true;
  const nextStage = world.stage + 1;
  startButton.textContent = `Stage ${nextStage}`;
  startCopy.textContent = `Stage ${world.stage} clear! スコア ${world.score}。次は黒雲がもっと速く、トゲも増えます。`;
  startPanel.classList.remove("hidden");
}

function finishGame() {
  world.running = false;
  world.ended = true;
  const stars = Math.max(1, Math.min(6, Math.floor(world.score / 240)));
  startButton.textContent = "Retry";
  startCopy.textContent = `Stage ${world.stage} まで到達。スコア ${world.score}。おとぎの空に星が ${stars} 個咲きました。`;
  startPanel.classList.remove("hidden");
}

function updateHud() {
  scoreEl.textContent = String(world.score);
  stageEl.textContent = String(world.stage);
  heartsEl.textContent = "♡ ".repeat(player.lives).trim();
  timeEl.textContent = String(Math.max(0, Math.ceil(world.duration - world.stageTime)));
  const magic = Math.floor(world.magic);
  magicText.textContent = String(magic);
  magicRing.style.setProperty("--magic", magic);
  magicButton.classList.toggle("ready", world.magic >= 100);
}

function shoot() {
  world.bullets.push({ x: player.x, y: player.y - 38, vx: 0, vy: -620, r: 8, wobble: rand(0, Math.PI * 2) });
  world.bullets.push({ x: player.x - 17, y: player.y - 22, vx: -28, vy: -550, r: 6, wobble: rand(0, Math.PI * 2) });
  world.bullets.push({ x: player.x + 17, y: player.y - 22, vx: 28, vy: -550, r: 6, wobble: rand(0, Math.PI * 2) });
}

function castMagic() {
  if (!world.running || world.magic < 100) return;
  world.magic = 0;
  world.shake = 0.25;
  for (const hazard of world.hazards) {
    sparkleBurst(hazard.x, hazard.y, hazard.type === "moon" ? "#e9d8ff" : "#ffd56d", 22);
    spawnPrize(hazard.x, hazard.y, "star");
    world.score += hazard.type === "vine" ? 20 : 35;
  }
  world.hazards = [];
  updateHud();
}

function spawnHazard() {
  const stagePressure = Math.min(0.24, (world.stage - 1) * 0.055);
  const roll = Math.random();
  const type = roll > 0.86 - stagePressure ? "vine" : roll > 0.72 - stagePressure * 0.5 ? "moon" : "cloud";
  const r = type === "vine" ? rand(24, 34) : type === "moon" ? rand(24, 32) : rand(28, 43);
  const speedBonus = (world.stage - 1) * 34 + world.stageTime * 1.2;
  world.hazards.push({
    type,
    x: rand(52, world.width - 52),
    y: -70,
    baseX: rand(52, world.width - 52),
    r,
    vy: rand(120, 185) + speedBonus,
    drift: rand(18, 54) + (world.stage - 1) * 4,
    wave: rand(1.1, 2.4) + (world.stage - 1) * 0.08,
    phase: rand(0, Math.PI * 2),
    hp: type === "vine" ? 2 + Math.floor((world.stage - 1) / 3) : world.stage >= 4 && type === "cloud" && Math.random() > 0.72 ? 2 : 1,
  });
}

function spawnPrize(x = rand(42, world.width - 42), y = -50, kind = null) {
  const chosen = kind || (Math.random() > 0.82 ? "heart" : Math.random() > 0.55 ? "drop" : "star");
  world.prizes.push({
    kind: chosen,
    x,
    y,
    r: chosen === "heart" ? 14 : 12,
    vy: chosen === "heart" ? 120 : 145,
    spin: rand(0, Math.PI * 2),
    wave: rand(0.8, 1.7),
    phase: rand(0, Math.PI * 2),
  });
}

function sparkleBurst(x, y, color, amount = 10) {
  for (let i = 0; i < amount; i += 1) {
    world.particles.push({
      x,
      y,
      vx: rand(-160, 160),
      vy: rand(-170, 120),
      life: rand(0.35, 0.85),
      maxLife: 0.85,
      color,
      r: rand(2, 6),
    });
  }
}

function damagePlayer() {
  if (player.invincible > 0) return;
  player.lives -= 1;
  player.invincible = 1.25;
  world.shake = 0.22;
  sparkleBurst(player.x, player.y, "#ff76a8", 20);
  if (player.lives <= 0) finishGame();
}

function update(dt) {
  if (world.running) {
    world.time += dt;
    world.stageTime += dt;
  }

  for (const star of world.lanes) {
    star.y += star.speed * dt;
    if (star.y > world.height + 12) {
      star.y = -12;
      star.x = rand(0, world.width);
      star.size = rand(1.5, 4.5);
    }
  }

  for (const cloud of world.clouds) {
    cloud.y += cloud.speed * dt;
    cloud.x += Math.sin(world.time * 0.6 + cloud.y * 0.01) * 7 * dt;
    if (cloud.y > world.height + 90) {
      cloud.y = -90;
      cloud.x = rand(-80, world.width + 80);
    }
  }

  if (!world.running) return;

  if (world.stageTime >= world.duration) {
    completeStage();
    return;
  }

  player.invincible = Math.max(0, player.invincible - dt);
  world.shake = Math.max(0, world.shake - dt);
  world.magic = clamp(world.magic + dt * 1.8, 0, 100);

  player.x += (player.targetX - player.x) * Math.min(1, dt * 11);
  player.y += (player.targetY - player.y) * Math.min(1, dt * 11);
  player.x = clamp(player.x, 38, world.width - 38);
  player.y = clamp(player.y, world.height * 0.44, world.height - 82);

  world.shotTimer -= dt;
  if (world.shotTimer <= 0) {
    shoot();
    world.shotTimer = 0.24;
  }

  world.spawn -= dt;
  if (world.spawn <= 0) {
    spawnHazard();
    const stageInterval = 0.88 - (world.stage - 1) * 0.095 - world.stageTime * 0.004;
    world.spawn = Math.max(0.2, stageInterval);
    if (world.stage >= 3 && Math.random() < Math.min(0.12, (world.stage - 2) * 0.03)) {
      setTimeout(() => {
        if (world.running) spawnHazard();
      }, 130);
    }
  }

  world.prizeSpawn -= dt;
  if (world.prizeSpawn <= 0) {
    spawnPrize();
    world.prizeSpawn = rand(0.62, 1.2 + Math.min(0.55, world.stage * 0.07));
  }

  for (const bullet of world.bullets) {
    bullet.x += bullet.vx * dt + Math.sin(world.time * 9 + bullet.wobble) * 8 * dt;
    bullet.y += bullet.vy * dt;
  }
  world.bullets = world.bullets.filter((b) => b.y > -50);

  for (const hazard of world.hazards) {
    hazard.y += hazard.vy * dt;
    hazard.x = hazard.baseX + Math.sin(world.time * hazard.wave + hazard.phase) * hazard.drift;
  }
  world.hazards = world.hazards.filter((h) => h.y < world.height + 90);

  for (const prize of world.prizes) {
    prize.y += prize.vy * dt;
    prize.x += Math.sin(world.time * prize.wave + prize.phase) * 18 * dt;
    prize.spin += dt * 4.5;
  }
  world.prizes = world.prizes.filter((p) => p.y < world.height + 60);

  for (const particle of world.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 110 * dt;
    particle.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);

  for (const bullet of world.bullets) {
    for (const hazard of world.hazards) {
      if (dist(bullet, hazard) < bullet.r + hazard.r * 0.72) {
        bullet.dead = true;
        hazard.hp -= 1;
        sparkleBurst(bullet.x, bullet.y, "#fff1a6", 6);
        if (hazard.hp <= 0) {
          hazard.dead = true;
          world.score += hazard.type === "vine" ? 35 : hazard.type === "moon" ? 45 : 25;
          world.magic = clamp(world.magic + 7, 0, 100);
          sparkleBurst(hazard.x, hazard.y, hazard.type === "cloud" ? "#ffb3d0" : "#9de7d7", 16);
          if (Math.random() > 0.25) spawnPrize(hazard.x, hazard.y, "star");
        }
      }
    }
  }

  world.bullets = world.bullets.filter((b) => !b.dead);
  world.hazards = world.hazards.filter((h) => !h.dead);

  for (const hazard of world.hazards) {
    if (dist(player, hazard) < player.r + hazard.r * 0.62) {
      hazard.dead = true;
      damagePlayer();
    }
  }
  world.hazards = world.hazards.filter((h) => !h.dead);

  for (const prize of world.prizes) {
    if (dist(player, prize) < player.r + prize.r + 8) {
      prize.dead = true;
      if (prize.kind === "heart") player.lives = Math.min(3, player.lives + 1);
      if (prize.kind === "drop") world.magic = clamp(world.magic + 18, 0, 100);
      world.score += prize.kind === "star" ? 12 : 18;
      sparkleBurst(prize.x, prize.y, prize.kind === "drop" ? "#a58bff" : "#ffd56d", 9);
    }
  }
  world.prizes = world.prizes.filter((p) => !p.dead);
  updateHud();
}

function drawBackground() {
  const grd = ctx.createLinearGradient(0, 0, 0, world.height);
  grd.addColorStop(0, "#c9ebff");
  grd.addColorStop(0.46, "#ffe1ef");
  grd.addColorStop(1, "#fff8ee");
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, world.width, world.height);

  for (const star of world.lanes) {
    ctx.fillStyle = star.color;
    ctx.globalAlpha = 0.66;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const cloud of world.clouds) drawSoftCloud(cloud.x, cloud.y, cloud.s, cloud.tint);

  const scroll = (world.time * 46) % 460;
  for (let y = -520; y < world.height + 120; y += 460) {
    drawCastle(world.width * 0.5 - 175, y + scroll - 140);
  }

  drawFlowerRibbon((world.time * 80) % 120);
}

function drawSoftCloud(x, y, s, tint) {
  ctx.save();
  ctx.fillStyle = tint;
  ctx.globalAlpha = 0.52;
  ctx.beginPath();
  ctx.arc(x, y, 30 * s, 0, Math.PI * 2);
  ctx.arc(x + 30 * s, y + 4 * s, 40 * s, 0, Math.PI * 2);
  ctx.arc(x + 70 * s, y, 27 * s, 0, Math.PI * 2);
  ctx.arc(x + 43 * s, y - 20 * s, 29 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCastle(x, y) {
  ctx.save();
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = "#b99ae5";
  ctx.fillRect(x + 90, y + 70, 190, 160);
  ctx.fillRect(x + 130, y + 20, 42, 210);
  ctx.fillRect(x + 218, y + 8, 48, 222);
  ctx.fillStyle = "#f789b6";
  triangle(x + 151, y - 32, x + 112, y + 24, x + 190, y + 24);
  triangle(x + 242, y - 48, x + 200, y + 14, x + 284, y + 14);
  ctx.fillStyle = "#fff8ee";
  for (let i = 0; i < 4; i += 1) ctx.fillRect(x + 112 + i * 38, y + 108, 17, 28);
  ctx.restore();
}

function drawFlowerRibbon(scroll) {
  ctx.save();
  ctx.globalAlpha = 0.78;
  for (let y = -80; y < world.height + 120; y += 120) {
    drawTinyFlower(24, y + scroll, "#ff76a8");
    drawTinyFlower(world.width - 24, y + scroll + 48, "#ffd56d");
  }
  ctx.restore();
}

function drawTinyFlower(x, y, color) {
  ctx.strokeStyle = "#5ebc9e";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y + 16);
  ctx.lineTo(x, y + 2);
  ctx.stroke();
  ctx.fillStyle = color;
  for (let i = 0; i < 5; i += 1) {
    const a = (Math.PI * 2 * i) / 5;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * 6, y + Math.sin(a) * 6, 4, 7, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#fff8ee";
  ctx.beginPath();
  ctx.arc(x, y, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

function triangle(x1, y1, x2, y2, x3, y3) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.closePath();
  ctx.fill();
}

function drawPlayer() {
  ctx.save();
  ctx.translate(player.x, player.y);
  if (player.invincible > 0 && Math.floor(performance.now() / 80) % 2 === 0) ctx.globalAlpha = 0.48;

  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.beginPath();
  ctx.ellipse(-18, -16, 25, 15, -0.75, 0, Math.PI * 2);
  ctx.ellipse(18, -16, 25, 15, 0.75, 0, Math.PI * 2);
  ctx.ellipse(-16, 18, 24, 14, 0.75, 0, Math.PI * 2);
  ctx.ellipse(16, 18, 24, 14, -0.75, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,118,168,0.42)";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = "#ff9ac1";
  ctx.beginPath();
  ctx.ellipse(0, 0, 22, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff8ee";
  ctx.beginPath();
  ctx.arc(0, -18, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#6d4ba3";
  ctx.beginPath();
  ctx.arc(5, -21, 2.8, 0, Math.PI * 2);
  ctx.arc(-5, -21, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#c93f76";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -14, 6, 0.25, Math.PI - 0.25);
  ctx.stroke();

  ctx.fillStyle = "#ff76a8";
  ctx.beginPath();
  ctx.moveTo(-13, -32);
  ctx.lineTo(-34, -43);
  ctx.lineTo(-25, -19);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(13, -32);
  ctx.lineTo(34, -43);
  ctx.lineTo(25, -19);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#ffd56d";
  star(0, -48, 9, 4, 5);
  ctx.restore();
}

function drawBullet(bullet) {
  ctx.save();
  ctx.translate(bullet.x, bullet.y);
  ctx.rotate(world.time * 8);
  ctx.fillStyle = "#ffd56d";
  star(0, 0, bullet.r + 4, bullet.r * 0.45, 5);
  ctx.restore();
}

function drawHazard(hazard) {
  ctx.save();
  ctx.translate(hazard.x, hazard.y);
  if (hazard.type === "cloud") {
    ctx.fillStyle = "#756283";
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.arc(-18, 5, hazard.r * 0.58, 0, Math.PI * 2);
    ctx.arc(3, -5, hazard.r * 0.74, 0, Math.PI * 2);
    ctx.arc(28, 6, hazard.r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "#ffd56d";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-4, hazard.r * 0.48);
    ctx.lineTo(-15, hazard.r * 0.95);
    ctx.lineTo(2, hazard.r * 0.84);
    ctx.lineTo(-8, hazard.r * 1.28);
    ctx.stroke();
  } else if (hazard.type === "vine") {
    ctx.strokeStyle = "#6d4ba3";
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = 0; i < 5; i += 1) {
      const y = -hazard.r + i * (hazard.r * 0.55);
      const x = Math.sin(i * 1.4 + world.time * 3) * 12;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = "#9de7d7";
    star(0, 0, hazard.r * 0.7, hazard.r * 0.32, 5);
  } else {
    ctx.fillStyle = "#8c78a6";
    ctx.beginPath();
    ctx.arc(0, 0, hazard.r, 0, Math.PI * 2);
    ctx.arc(10, -6, hazard.r * 0.9, 0, Math.PI * 2);
    ctx.fill("evenodd");
    ctx.fillStyle = "#ffd56d";
    star(-12, -5, 5, 2, 5);
  }
  ctx.restore();
}

function drawPrize(prize) {
  ctx.save();
  ctx.translate(prize.x, prize.y);
  ctx.rotate(prize.spin);
  if (prize.kind === "heart") {
    ctx.fillStyle = "#ff76a8";
    drawHeart(0, 0, 12);
  } else if (prize.kind === "drop") {
    ctx.fillStyle = "#a58bff";
    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.bezierCurveTo(18, 2, 9, 19, 0, 19);
    ctx.bezierCurveTo(-9, 19, -18, 2, 0, -17);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.beginPath();
    ctx.arc(-4, 3, 4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = "#ffd56d";
    star(0, 0, 16, 7, 5);
    ctx.fillStyle = "#fff8ee";
    star(0, 0, 7, 3, 5);
  }
  ctx.restore();
}

function drawParticles() {
  for (const p of world.particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHeart(x, y, size) {
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.55);
  ctx.bezierCurveTo(x - size * 1.7, y - size * 0.45, x - size * 0.65, y - size * 1.28, x, y - size * 0.5);
  ctx.bezierCurveTo(x + size * 0.65, y - size * 1.28, x + size * 1.7, y - size * 0.45, x, y + size * 0.55);
  ctx.fill();
}

function star(x, y, outer, inner, points) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI * i) / points - Math.PI / 2;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function render() {
  ctx.save();
  if (world.shake > 0) ctx.translate(rand(-4, 4) * world.shake * 5, rand(-4, 4) * world.shake * 5);
  drawBackground();
  for (const prize of world.prizes) drawPrize(prize);
  for (const bullet of world.bullets) drawBullet(bullet);
  for (const hazard of world.hazards) drawHazard(hazard);
  drawPlayer();
  drawParticles();
  ctx.restore();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}

function pointerPosition(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

canvas.addEventListener("pointerdown", (event) => {
  if (!world.running) return;
  world.pointerDown = true;
  const p = pointerPosition(event);
  player.targetX = p.x;
  player.targetY = p.y - 34;
  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener("pointermove", (event) => {
  if (!world.pointerDown || !world.running) return;
  const p = pointerPosition(event);
  player.targetX = p.x;
  player.targetY = p.y - 34;
});

canvas.addEventListener("pointerup", () => {
  world.pointerDown = false;
});

canvas.addEventListener("pointercancel", () => {
  world.pointerDown = false;
});

window.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    if (!world.running) advanceFromPanel();
  }
  if (event.key === "Shift") castMagic();
  const step = 32;
  if (event.key === "ArrowLeft") player.targetX -= step;
  if (event.key === "ArrowRight") player.targetX += step;
  if (event.key === "ArrowUp") player.targetY -= step;
  if (event.key === "ArrowDown") player.targetY += step;
});

function advanceFromPanel() {
  if (world.ended && player.lives > 0 && world.stageTime >= world.duration) {
    world.stage += 1;
    beginStage(false);
    return;
  }
  startGame();
}

startButton.addEventListener("click", advanceFromPanel);
magicButton.addEventListener("click", castMagic);
window.addEventListener("resize", resize);

resize();
updateHud();
requestAnimationFrame(frame);
