// ==================== THICK BODY SNAIL GAME ====================
// Slither.io movement with thick organic body trail

// ==================== CONFIGURATION ====================
const WORLD_SIZE = 4000;
const VIEW_SIZE = 400;
const BORDER_WIDTH = 20;

// Snail movement
const SNAIL_BASE_SPEED = 2.5;
const SNAIL_ROTATION_SPEED = 0.08;

// Body appearance
const HEAD_SIZE = 40;           // Size of the head sprite
const BODY_THICKNESS = 25;      // How thick the body trail is
const SEGMENT_SPACING = 8;      // Distance between trail points (smaller = smoother)
const BODY_SMOOTHNESS = 0.7;    // How smooth the body curves (0-1, higher = smoother)

// Game settings
const FOOD_COUNT = 300;
const AI_SNAIL_COUNT = 30;
const FOOD_RADIUS = 10;
const INITIAL_BODY_LENGTH = 15;  // Number of body trail points

// AI Personalities
const AI_PERSONALITIES = {
    DUMB: 'dumb',
    CAUTIOUS: 'cautious',
    BALANCED: 'balanced',
    AGGRESSIVE: 'aggressive',
    ELITE: 'elite'
};

// ==================== BODY STRUCTURE ====================
function createSnail(x, y, initialLength, personality = null) {
    const bodyPoints = [];

    // Create initial body trail
    for (let i = 0; i < initialLength; i++) {
        bodyPoints.push({
            x: x - i * SEGMENT_SPACING,
            y: y
        });
    }

    return {
        bodyPoints: bodyPoints,      // Array of {x, y} trail points
        targetLength: initialLength, // Added targetLength property
        targetAngle: 0,
        currentAngle: 0,
        wobblePhase: Math.random() * Math.PI * 2,
        alive: true,
        personality: personality,
        boostEnergy: 100,
        isBoosting: false,
        decisionTimer: 0,
        wanderAngle: Math.random() * Math.PI * 2,
        color: null  // Will be set for each snail
    };
}

function getHead(snail) {
    return snail.bodyPoints[0];
}

function getLength(snail) {
    return snail.targetLength; // Return targetLength instead of current length
}

function getSize(snail) {
    return Math.sqrt(snail.targetLength / INITIAL_BODY_LENGTH);
}

// ==================== MOVEMENT (Slither.io Style) ====================
function moveSnailTo(snail, newX, newY) {
    // Unshift new head position
    snail.bodyPoints.unshift({ x: newX, y: newY });

    // Remove tail point to maintain length
    while (snail.bodyPoints.length > snail.targetLength) {
        snail.bodyPoints.pop();
    }

    // Smooth the body curve
    smoothBodyCurve(snail);
}

function smoothBodyCurve(snail) {
    // Apply smoothing to make the body curve naturally
    for (let i = 1; i < snail.bodyPoints.length - 1; i++) {
        const prev = snail.bodyPoints[i - 1];
        const curr = snail.bodyPoints[i];
        const next = snail.bodyPoints[i + 1];

        // Average position for smooth curve
        curr.x = curr.x * (1 - BODY_SMOOTHNESS) +
            ((prev.x + next.x) / 2) * BODY_SMOOTHNESS;
        curr.y = curr.y * (1 - BODY_SMOOTHNESS) +
            ((prev.y + next.y) / 2) * BODY_SMOOTHNESS;
    }
}

function growSnail(snail, amount = 3) {
    snail.targetLength += amount;
}

function shrinkSnail(snail, amount = 2) {
    snail.targetLength = Math.max(5, snail.targetLength - amount);
}

// ==================== GAME STATE ====================
let canvas, ctx;
let gameStarted = false;
let gameInterval = null;
let mouseX = VIEW_SIZE / 2;
let mouseY = VIEW_SIZE / 2;
let score = 0;
let highScore = 0;

let playerSnail = null;
let aiSnails = [];
let foods = [];

let cameraX = 0;
let cameraY = 0;

let isBoosting = false;
let boostEnergy = 100;
const MAX_BOOST_ENERGY = 100;
const BOOST_DRAIN_RATE = 2.0;
const BOOST_RECHARGE_RATE = 0.3;
const BOOST_SPEED_MULTIPLIER = 1.8;

let headImage = null;
let logoImage = null;

// ==================== INITIALIZATION ====================
let imagesLoaded = false;
let imagesToLoad = 2;
let loadedImages = 0;

function checkAllImagesLoaded() {
    loadedImages++;
    if (loadedImages >= imagesToLoad) {
        imagesLoaded = true;
        console.log('✅ All images loaded successfully!');
        drawStartScreen();
    }
}

function init() {
    canvas = document.getElementById('game-canvas');
    if (!canvas) {
        console.error('Canvas not found!');
        return;
    }

    ctx = canvas.getContext('2d');
    canvas.width = VIEW_SIZE;
    canvas.height = VIEW_SIZE;

    // Start the continuous render loop
    requestAnimationFrame(mainLoop);

    // Load images with proper handlers
    headImage = document.getElementById('snail-sprite');
    logoImage = document.getElementById('logo');

    // Setup image loading handlers
    if (headImage) {
        if (headImage.complete && headImage.naturalWidth > 0) {
            console.log('✅ Snail sprite already loaded');
            checkAllImagesLoaded();
        } else {
            headImage.onload = function () {
                console.log('✅ Snail sprite loaded');
                checkAllImagesLoaded();
            };
            headImage.onerror = function () {
                console.error('❌ Failed to load snail sprite');
                checkAllImagesLoaded();
            };
        }
    } else {
        console.error('❌ Snail sprite element not found');
        checkAllImagesLoaded();
    }

    if (logoImage) {
        if (logoImage.complete && logoImage.naturalWidth > 0) {
            console.log('✅ Logo already loaded');
            checkAllImagesLoaded();
        } else {
            logoImage.onload = function () {
                console.log('✅ Logo loaded');
                checkAllImagesLoaded();
            };
            logoImage.onerror = function () {
                console.error('❌ Failed to load logo');
                checkAllImagesLoaded();
            };
        }
    } else {
        console.error('❌ Logo element not found');
        checkAllImagesLoaded();
    }

    // Mouse tracking
    canvas.addEventListener('mousemove', handleMouseMove);
    canvas.addEventListener('mousedown', handleMouseDown);
    canvas.addEventListener('mouseup', handleMouseUp);

    // Keyboard
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);

    // Show loading message
    ctx.fillStyle = '#c4cfa3';
    ctx.fillRect(0, 0, VIEW_SIZE, VIEW_SIZE);
    ctx.fillStyle = '#333';
    ctx.font = '20px "VT323", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Loading...', VIEW_SIZE / 2, VIEW_SIZE / 2);
}

// ==================== INPUT ====================
function handleMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
}

function handleMouseDown(event) {
    if (gameStarted && event.button === 0 && boostEnergy > 10) {
        isBoosting = true;
    }
}

function handleMouseUp(event) {
    if (event.button === 0) {
        isBoosting = false;
    }
}

function handleKeyDown(event) {
    if (!gameStarted && event.code === 'Space') {
        event.preventDefault(); // Prevent page scroll
        startGame();
    } else if (event.code === 'Space') {
        event.preventDefault(); // Always prevent spacebar page scroll
    } else if (gameStarted && event.key === 'Shift' && boostEnergy > 10) {
        isBoosting = true;
    }
}

function handleKeyUp(event) {
    if (event.code === 'Space') {
        event.preventDefault(); // Prevent page scroll on release
    } else if (event.key === 'Shift') {
        isBoosting = false;
    }
}

// ==================== GAME LOGIC ====================
function mainLoop() {
    if (gameStarted) {
        update();
    }
    render();
    requestAnimationFrame(mainLoop);
}

function update() {
    updatePlayerSnail();
    updateAISnails();
    updateBoostSystem();
    checkCollisions();
    updateCamera();
}

function render() {
    if (!gameStarted) {
        drawStartScreen();
    } else {
        draw();
    }
}

function startGame() {
    // Don't start if images haven't loaded yet
    if (!imagesLoaded) {
        console.log('⏳ Waiting for images to load...');
        return;
    }

    console.log('🎮 Starting game...');

    gameStarted = true;

    playerSnail = createSnail(WORLD_SIZE / 2, WORLD_SIZE / 2, INITIAL_BODY_LENGTH);
    playerSnail.color = { r: 100, g: 150, b: 255 };  // Blue for player

    initializeAISnails();
    foods = generateFoods();

    isBoosting = false;
    boostEnergy = 100;
    score = 0;
    updateScore();

    const boostMeter = document.getElementById('boost-meter');
    if (boostMeter) boostMeter.style.display = 'block';

    console.log('✅ Game started successfully!');
}

function updatePlayerSnail() {
    if (!playerSnail.alive) return;

    const head = getHead(playerSnail);

    // Mouse target angle
    const worldMouseX = mouseX + cameraX;
    const worldMouseY = mouseY + cameraY;

    const dx = worldMouseX - head.x;
    const dy = worldMouseY - head.y;
    const targetAngle = Math.atan2(dy, dx);

    // Smooth rotation
    let angleDiff = targetAngle - playerSnail.currentAngle;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

    playerSnail.currentAngle += angleDiff * SNAIL_ROTATION_SPEED;

    // Speed
    let speed = SNAIL_BASE_SPEED;
    if (isBoosting && boostEnergy > 0) {
        speed *= BOOST_SPEED_MULTIPLIER;
    }

    // New position
    const newX = head.x + Math.cos(playerSnail.currentAngle) * speed;
    const newY = head.y + Math.sin(playerSnail.currentAngle) * speed;

    moveSnailTo(playerSnail, newX, newY);

    playerSnail.wobblePhase += 0.12;

    // Border collision
    const margin = BORDER_WIDTH + HEAD_SIZE / 2;
    if (head.x < margin || head.x > WORLD_SIZE - margin ||
        head.y < margin || head.y > WORLD_SIZE - margin) {
        gameOver();
    }

    // Self collision (increased buffer to avoid neck collision)
    for (let i = 15; i < playerSnail.bodyPoints.length; i++) {
        const point = playerSnail.bodyPoints[i];
        const dist = distance(head.x, head.y, point.x, point.y);
        if (dist < BODY_THICKNESS * 0.8) {
            gameOver();
        }
    }
}

function updateAISnails() {
    for (let ai of aiSnails) {
        if (!ai.alive) continue;

        const head = getHead(ai);

        if (!ai.decisionTimer) ai.decisionTimer = 0;
        ai.decisionTimer++;

        if (ai.decisionTimer % 20 === 0) {
            let nearestFood = null;
            let nearestDist = Infinity;

            for (let food of foods) {
                const dist = distance(head.x, head.y, food.x, food.y);
                if (dist < nearestDist && dist < 600) {
                    nearestDist = dist;
                    nearestFood = food;
                }
            }

            if (nearestFood) {
                ai.targetAngle = Math.atan2(nearestFood.y - head.y, nearestFood.x - head.x);
            } else {
                ai.targetAngle = ai.wanderAngle + (Math.random() - 0.5) * 0.3;
            }
        }

        let angleDiff = ai.targetAngle - ai.currentAngle;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

        ai.currentAngle += angleDiff * SNAIL_ROTATION_SPEED * 0.7;

        const speed = SNAIL_BASE_SPEED * 0.8;
        const newX = head.x + Math.cos(ai.currentAngle) * speed;
        const newY = head.y + Math.sin(ai.currentAngle) * speed;

        moveSnailTo(ai, newX, newY);

        ai.wobblePhase += 0.1;

        // Border bounce
        const margin = BORDER_WIDTH + HEAD_SIZE / 2;
        if (head.x < margin) { head.x = margin; ai.currentAngle = 0; }
        if (head.x > WORLD_SIZE - margin) { head.x = WORLD_SIZE - margin; ai.currentAngle = Math.PI; }
        if (head.y < margin) { head.y = margin; ai.currentAngle = Math.PI / 2; }
        if (head.y > WORLD_SIZE - margin) { head.y = WORLD_SIZE - margin; ai.currentAngle = -Math.PI / 2; }
    }
}

function updateBoostSystem() {
    if (isBoosting && boostEnergy > 0) {
        boostEnergy -= BOOST_DRAIN_RATE;
        if (boostEnergy < 0) boostEnergy = 0;

        if (Math.random() < 0.06) {
            shrinkSnail(playerSnail, 1);
        }
    } else {
        isBoosting = false;
        if (boostEnergy < MAX_BOOST_ENERGY) {
            boostEnergy += BOOST_RECHARGE_RATE;
            if (boostEnergy > MAX_BOOST_ENERGY) boostEnergy = MAX_BOOST_ENERGY;
        }
    }

    updateBoostMeter();
}

function checkCollisions() {
    if (!playerSnail.alive) return;

    const playerHead = getHead(playerSnail);

    // Food
    for (let i = foods.length - 1; i >= 0; i--) {
        const food = foods[i];
        const dist = distance(playerHead.x, playerHead.y, food.x, food.y);

        if (dist < HEAD_SIZE / 2 + FOOD_RADIUS) {
            foods.splice(i, 1);
            growSnail(playerSnail, 3);
            score++;
            updateScore();
            foods.push(generateFood());
        }
    }

    // AI food
    for (let ai of aiSnails) {
        if (!ai.alive) continue;
        const aiHead = getHead(ai);

        for (let i = foods.length - 1; i >= 0; i--) {
            const food = foods[i];
            const dist = distance(aiHead.x, aiHead.y, food.x, food.y);

            if (dist < HEAD_SIZE / 2 + FOOD_RADIUS) {
                foods.splice(i, 1);
                growSnail(ai, 3);
                foods.push(generateFood());
            }
        }
    }

    // Head collisions
    for (let ai of aiSnails) {
        if (!ai.alive) continue;

        const aiHead = getHead(ai);
        const dist = distance(playerHead.x, playerHead.y, aiHead.x, aiHead.y);

        if (dist < HEAD_SIZE) {
            const playerSize = getLength(playerSnail);
            const aiSize = getLength(ai);

            if (playerSize > aiSize * 1.2) {
                ai.alive = false;
                growSnail(playerSnail, Math.floor(aiSize * 0.2));
                score += aiSize;
                updateScore();
            } else if (aiSize > playerSize * 1.2) {
                gameOver();
            }
        }
    }

    // Body collisions
    for (let ai of aiSnails) {
        if (!ai.alive) continue;

        for (let i = 5; i < ai.bodyPoints.length; i++) {
            const point = ai.bodyPoints[i];
            const dist = distance(playerHead.x, playerHead.y, point.x, point.y);

            if (dist < BODY_THICKNESS * 0.8) {
                gameOver();
            }
        }
    }
}

function updateCamera() {
    const playerHead = getHead(playerSnail);
    const targetCameraX = playerHead.x - VIEW_SIZE / 2;
    const targetCameraY = playerHead.y - VIEW_SIZE / 2;

    cameraX += (targetCameraX - cameraX) * 0.1;
    cameraY += (targetCameraY - cameraY) * 0.1;

    cameraX = Math.max(0, Math.min(cameraX, WORLD_SIZE - VIEW_SIZE));
    cameraY = Math.max(0, Math.min(cameraY, WORLD_SIZE - VIEW_SIZE));
}

// ==================== RENDERING ====================
function draw() {
    ctx.fillStyle = '#c4cfa3';
    ctx.fillRect(0, 0, VIEW_SIZE, VIEW_SIZE);

    // Border
    ctx.strokeStyle = '#595f43';
    ctx.lineWidth = BORDER_WIDTH * 2;
    ctx.strokeRect(
        -cameraX - BORDER_WIDTH,
        -cameraY - BORDER_WIDTH,
        WORLD_SIZE + BORDER_WIDTH * 2,
        WORLD_SIZE + BORDER_WIDTH * 2
    );

    // Food
    for (let food of foods) {
        drawFood(food);
    }

    // AI snails
    for (let ai of aiSnails) {
        if (ai.alive) drawThickBodySnail(ai, false);
    }

    // Player
    if (playerSnail.alive) drawThickBodySnail(playerSnail, true);
}

function drawThickBodySnail(snail, isPlayer) {
    const points = snail.bodyPoints;

    // Only draw if head is on screen (performance)
    const head = points[0];
    const screenX = head.x - cameraX;
    const screenY = head.y - cameraY;

    if (screenX < -100 || screenX > VIEW_SIZE + 100 ||
        screenY < -100 || screenY > VIEW_SIZE + 100) {
        return;
    }

    // ==================== DRAW THICK BODY ====================
    ctx.save();

    // Create path for body
    ctx.beginPath();

    // Draw body as thick line
    for (let i = 0; i < points.length; i++) {
        const point = points[i];
        const sx = point.x - cameraX;
        const sy = point.y - cameraY;

        if (i === 0) {
            ctx.moveTo(sx, sy);
        } else {
            ctx.lineTo(sx, sy);
        }
    }

    // Body styling
    ctx.lineWidth = BODY_THICKNESS;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Body color with gradient effect
    const color = snail.color || { r: 150, g: 150, b: 150 };

    // Outer glow/shadow
    ctx.strokeStyle = `rgba(0, 0, 0, 0.2)`;
    ctx.lineWidth = BODY_THICKNESS + 4;
    ctx.stroke();

    // Main body
    const gradient = ctx.createLinearGradient(
        screenX - 50, screenY - 50,
        screenX + 50, screenY + 50
    );
    gradient.addColorStop(0, `rgba(${color.r + 30}, ${color.g + 30}, ${color.b + 30}, 0.95)`);
    gradient.addColorStop(0.5, `rgba(${color.r}, ${color.g}, ${color.b}, 0.9)`);
    gradient.addColorStop(1, `rgba(${color.r - 20}, ${color.g - 20}, ${color.b - 20}, 0.85)`);

    ctx.strokeStyle = gradient;
    ctx.lineWidth = BODY_THICKNESS;
    ctx.stroke();

    // Body highlight
    ctx.strokeStyle = `rgba(255, 255, 255, 0.15)`;
    ctx.lineWidth = BODY_THICKNESS * 0.4;
    ctx.stroke();

    ctx.restore();

    // ==================== DRAW HEAD SPRITE ====================
    ctx.save();
    ctx.translate(screenX, screenY);
    ctx.rotate(snail.currentAngle);

    // Wobble
    const wobble = Math.sin(snail.wobblePhase) * 0.04;
    const scaleX = 1 + wobble;
    const scaleY = 1 - wobble;
    ctx.scale(scaleX, scaleY);

    if (headImage && headImage.complete) {
        // Draw head sprite
        const size = HEAD_SIZE;
        ctx.drawImage(headImage, -size / 2, -size / 2, size, size);
    } else {
        // Fallback circle head
        ctx.fillStyle = isPlayer ? '#6a89cc' : '#95a5a6';
        ctx.beginPath();
        ctx.arc(0, 0, HEAD_SIZE / 2, 0, Math.PI * 2);
        ctx.fill();

        // Eyes
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.beginPath();
        ctx.arc(HEAD_SIZE * 0.2, -HEAD_SIZE * 0.2, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(HEAD_SIZE * 0.2, HEAD_SIZE * 0.2, 3, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore();

    // Boost glow
    if ((isPlayer && isBoosting) || (!isPlayer && snail.isBoosting)) {
        ctx.save();
        ctx.translate(screenX, screenY);
        ctx.shadowBlur = 30;
        ctx.shadowColor = 'rgba(255, 200, 100, 0.9)';
        ctx.strokeStyle = 'rgba(255, 220, 120, 0.6)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, HEAD_SIZE / 2 + 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }
}

function drawFood(food) {
    const screenX = food.x - cameraX;
    const screenY = food.y - cameraY;

    if (screenX < -20 || screenX > VIEW_SIZE + 20 ||
        screenY < -20 || screenY > VIEW_SIZE + 20) return;

    ctx.save();
    ctx.translate(screenX, screenY);

    if (!food.phase) food.phase = Math.random() * Math.PI * 2;
    food.phase += 0.05;

    const pulse = Math.sin(food.phase) * 0.15 + 1;
    ctx.scale(pulse, pulse);

    ctx.fillStyle = '#dedede';
    ctx.strokeStyle = '#999';
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.arc(0, 0, FOOD_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
}

function drawStartScreen() {
    ctx.fillStyle = '#c4cfa3';
    ctx.fillRect(0, 0, VIEW_SIZE, VIEW_SIZE);

    ctx.fillStyle = '#333';
    ctx.font = '24px "VT323", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Press spacebar to start', VIEW_SIZE / 2, VIEW_SIZE / 2);
    ctx.font = '18px "VT323", monospace';
    ctx.fillText('Thick Body Snail Edition', VIEW_SIZE / 2, VIEW_SIZE / 2 + 30);

    if (logoImage && logoImage.complete) {
        ctx.drawImage(logoImage, VIEW_SIZE / 2 - 100, VIEW_SIZE / 2 - 150, 200, 200);
    }
}

// ==================== UTILITIES ====================
function initializeAISnails() {
    aiSnails = [];

    for (let i = 0; i < AI_SNAIL_COUNT; i++) {
        const angle = (i / AI_SNAIL_COUNT) * Math.PI * 2;
        const radius = 800 + Math.random() * 400;
        const centerX = WORLD_SIZE / 2;
        const centerY = WORLD_SIZE / 2;

        const x = centerX + Math.cos(angle) * radius;
        const y = centerY + Math.sin(angle) * radius;
        const length = 10 + Math.floor(Math.random() * 10);

        const ai = createSnail(x, y, length, AI_PERSONALITIES.BALANCED);

        // Random color for each AI
        ai.color = {
            r: 100 + Math.floor(Math.random() * 100),
            g: 100 + Math.floor(Math.random() * 100),
            b: 100 + Math.floor(Math.random() * 100)
        };

        aiSnails.push(ai);
    }
}

function generateFoods() {
    const foods = [];
    for (let i = 0; i < FOOD_COUNT; i++) {
        foods.push(generateFood());
    }
    return foods;
}

function generateFood() {
    return {
        x: BORDER_WIDTH + 50 + Math.random() * (WORLD_SIZE - 100 - BORDER_WIDTH * 2),
        y: BORDER_WIDTH + 50 + Math.random() * (WORLD_SIZE - 100 - BORDER_WIDTH * 2)
    };
}

function distance(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    return Math.sqrt(dx * dx + dy * dy);
}

function updateScore() {
    const scoreEl = document.getElementById('score');
    if (scoreEl) scoreEl.textContent = score.toString().padStart(3, '0');
}

function updateBoostMeter() {
    const boostFill = document.getElementById('boost-fill');
    const boostStatus = document.getElementById('boost-status');

    if (!boostFill || !boostStatus) return;

    boostFill.style.width = boostEnergy + '%';

    if (boostEnergy > 60) {
        boostFill.style.background = 'linear-gradient(90deg, #4ecdc4, #44a8a0)';
    } else if (boostEnergy > 30) {
        boostFill.style.background = 'linear-gradient(90deg, #f39c12, #e67e22)';
    } else {
        boostFill.style.background = 'linear-gradient(90deg, #e74c3c, #c0392b)';
    }

    if (isBoosting && boostEnergy > 0) {
        boostStatus.textContent = 'BOOSTING!';
        boostStatus.style.color = '#4ecdc4';
    } else if (boostEnergy < 10) {
        boostStatus.textContent = 'RECHARGING...';
        boostStatus.style.color = '#e74c3c';
    } else {
        boostStatus.textContent = 'READY';
        boostStatus.style.color = '#abb78a';
    }
}

function gameOver() {
    playerSnail.alive = false;

    if (score > highScore) {
        highScore = score;
        const highScoreEl = document.getElementById('highScore');
        if (highScoreEl) {
            highScoreEl.textContent = highScore.toString().padStart(3, '0');
            highScoreEl.style.display = 'block';
        }
    }

    clearInterval(gameInterval);
    gameStarted = false;

    // Draw the Game Over overlay during the main render loop instead of a one-off
    // But for simplicity in this transition, we'll keep the one-off draw for now 
    // or just let render() handle the state if we add a 'gameOver' state.
    // For now, setting gameStarted to false will cause render() to show the start screen.
    // Let's add a quick state check to render() if we wanted to show Game Over properly.

    const boostMeter = document.getElementById('boost-meter');
    if (boostMeter) boostMeter.style.display = 'none';

    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 0, VIEW_SIZE, VIEW_SIZE);

    ctx.fillStyle = '#fff';
    ctx.font = '32px "VT323", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Game Over!', VIEW_SIZE / 2, VIEW_SIZE / 2 - 30);
    ctx.font = '20px "VT323", monospace';
    ctx.fillText('Score: ' + score + ' (Length: ' + getLength(playerSnail) + ')', VIEW_SIZE / 2, VIEW_SIZE / 2 + 10);
    ctx.fillText('Press spacebar to restart', VIEW_SIZE / 2, VIEW_SIZE / 2 + 50);
}

// ==================== START ====================
window.addEventListener('load', init);

console.log('🐌 Thick Body Snail Game Loaded!');
console.log('Body Thickness:', BODY_THICKNESS, 'px');
console.log('Head Size:', HEAD_SIZE, 'px');