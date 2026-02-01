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

const AI_STATES = {
    WANDER: 'wander',
    FORAGE: 'forage',
    HUNT: 'hunt',
    FLEE: 'flee',
    DISTRACTED: 'distracted',
    AMBUSH: 'ambush',
    SCAVENGE: 'scavenge'
};

// Player tracking for AI learning
let playerAnalytics = {
    aggression: 0, // 0-1 (proximity to others)
    boostUsage: 0, // 0-1
    avgSpeed: SNAIL_BASE_SPEED,
    lastUpdate: 0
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
        bodyPoints: bodyPoints,
        targetLength: initialLength,
        targetAngle: 0,
        currentAngle: 0,
        wobblePhase: Math.random() * Math.PI * 2,
        alive: true,
        personality: personality,
        boostEnergy: 100,
        isBoosting: false,

        // Advanced AI Properties
        state: AI_STATES.WANDER,
        stateTimer: 0,
        attentionSpan: 60 + Math.random() * 240, // Frames
        mood: Math.random(), // 0-1 irrationality factor
        targetSnail: null,
        targetFood: null,
        intelligence: Math.random(),

        decisionTimer: 0,
        wanderAngle: Math.random() * Math.PI * 2,
        color: null,
        frameCounter: 0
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
let lastTime = 0;
let mouseX = window.innerWidth / 2;
let mouseY = window.innerHeight / 2;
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

function setCanvasSize() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    ctx.scale(dpr, dpr);

    // Update VIEW_SIZE dynamically if needed for viewport-relative logic
    // but we'll use window.innerWidth/Height directly for clarity
}

function checkAllImagesLoaded() {
    loadedImages++;
    if (loadedImages >= imagesToLoad) {
        imagesLoaded = true;
        console.log('✅ All images loaded successfully!');
    }
}

function init() {
    canvas = document.getElementById('game-canvas');
    if (!canvas) {
        console.error('Canvas not found!');
        return;
    }

    ctx = canvas.getContext('2d');
    setCanvasSize();
    window.addEventListener('resize', setCanvasSize);

    // Start the continuous render loop
    requestAnimationFrame(mainLoop);

    // Load images with proper handlers
    headImage = document.getElementById('snail-sprite');
    logoImage = document.getElementById('logo');

    // Setup image loading handlers
    if (headImage) {
        if (headImage.complete && headImage.naturalWidth > 0) {
            checkAllImagesLoaded();
        } else {
            headImage.onload = checkAllImagesLoaded;
            headImage.onerror = checkAllImagesLoaded;
        }
    } else {
        checkAllImagesLoaded();
    }

    if (logoImage) {
        if (logoImage.complete && logoImage.naturalWidth > 0) {
            checkAllImagesLoaded();
        } else {
            logoImage.onload = checkAllImagesLoaded;
            logoImage.onerror = checkAllImagesLoaded;
        }
    } else {
        checkAllImagesLoaded();
    }

    // Mouse tracking
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);

    // Keyboard
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);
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
function mainLoop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    const deltaTime = (timestamp - lastTime) / (1000 / 60); // Normalized to 60fps
    lastTime = timestamp;

    if (gameStarted) {
        update(deltaTime);
    }
    render();
    requestAnimationFrame(mainLoop);
}

function update(dt) {
    updatePlayerSnail(dt);
    updateAISnails(dt);
    updateBoostSystem(dt);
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
    gameStarted = true;
    score = 0;
    updateScore();

    // Hide game over overlay
    const overlay = document.getElementById('game-over-overlay');
    if (overlay) {
        overlay.classList.remove('show');
        setTimeout(() => overlay.classList.add('hidden'), 500);
    }

    // Create player
    const startX = WORLD_SIZE / 2;
    const startY = WORLD_SIZE / 2;
    playerSnail = createSnail(startX, startY, 15, null);
    playerSnail.color = { r: 100, g: 200, b: 100 };

    // Create AI
    initializeAISnails();

    // Generate food
    foods = generateFoods();

    // Reset boost
    boostEnergy = MAX_BOOST_ENERGY;
    isBoosting = false;
    updateBoostMeter();

    const boostMeter = document.getElementById('boost-meter');
    if (boostMeter) boostMeter.style.display = 'block';

    lastTime = 0;
    // requestAnimationFrame(mainLoop) is already running from init
}

function updatePlayerSnail(dt) {
    if (!playerSnail.alive) return;

    const head = getHead(playerSnail);

    // Mouse target angle
    const worldMouseX = mouseX + cameraX;
    const worldMouseY = mouseY + cameraY;

    const dx = worldMouseX - head.x;
    const dy = worldMouseY - head.y;
    const targetAngle = Math.atan2(dy, dx);

    // Smooth rotation: Lerp current angle toward target angle
    let angleDiff = angleDifference(playerSnail.currentAngle, targetAngle);

    // Adjust turn speed by deltaTime for consistency
    const turnSpeed = SNAIL_ROTATION_SPEED * dt;
    playerSnail.currentAngle += angleDiff * turnSpeed;

    const speed = (isBoosting && boostEnergy > 0 ?
        SNAIL_BASE_SPEED * BOOST_SPEED_MULTIPLIER : SNAIL_BASE_SPEED) * dt;

    const newX = head.x + Math.cos(playerSnail.currentAngle) * speed;
    const newY = head.y + Math.sin(playerSnail.currentAngle) * speed;

    moveSnailTo(playerSnail, newX, newY);

    playerSnail.wobblePhase += 0.12;

    // --- Player Analytics Tracking ---
    const now = Date.now();
    if (now - playerAnalytics.lastUpdate > 100) { // Every 100ms
        let nearbySnails = 0;
        for (let ai of aiSnails) {
            if (ai.alive && distance(head.x, head.y, ai.bodyPoints[0].x, ai.bodyPoints[0].y) < 500) {
                nearbySnails++;
            }
        }
        // Smoothly update aggression based on proximity to others
        const currentAggression = nearbySnails / 5;
        playerAnalytics.aggression = playerAnalytics.aggression * 0.95 + currentAggression * 0.05;

        // Boost tracking
        playerAnalytics.boostUsage = playerAnalytics.boostUsage * 0.99 + (isBoosting ? 0.01 : 0);
        playerAnalytics.avgSpeed = speed;
        playerAnalytics.lastUpdate = now;
    }
    // ---------------------------------

    // Border collision
    const margin = BORDER_WIDTH + HEAD_SIZE / 2;
    if (head.x < margin || head.x > WORLD_SIZE - margin ||
        head.y < margin || head.y > WORLD_SIZE - margin) {
        gameOver();
    }

    // Self collision removed as per request
}

let aiUpdateCounter = 0;
function updateAISnails(dt) {
    aiUpdateCounter++;
    // Respawn AI if too few are alive
    const aliveCount = aiSnails.filter(ai => ai.alive).length;
    if (aliveCount < 3) {
        const respawnCount = Math.min(2, 8 - aiSnails.length);
        for (let i = 0; i < respawnCount; i++) {
            const angle = Math.random() * Math.PI * 2;
            const radius = 800 + Math.random() * 500;
            const x = WORLD_SIZE / 2 + Math.cos(angle) * radius;
            const y = WORLD_SIZE / 2 + Math.sin(angle) * radius;
            const length = 10 + Math.floor(Math.random() * 20);
            const personalities = Object.values(AI_PERSONALITIES);
            const personality = personalities[Math.floor(Math.random() * personalities.length)];
            const ai = createSnail(x, y, length, personality);
            if (personality === AI_PERSONALITIES.ELITE) ai.intelligence = 0.9 + Math.random() * 0.1;
            else if (personality === AI_PERSONALITIES.DUMB) ai.intelligence = 0.1 + Math.random() * 0.2;
            else ai.intelligence = 0.4 + Math.random() * 0.4;
            ai.color = {
                r: 100 + Math.floor(Math.random() * 155),
                g: 100 + Math.floor(Math.random() * 155),
                b: 100 + Math.floor(Math.random() * 155)
            };
            aiSnails.push(ai);
        }
    }

    // Every 10 frames: Detect coordinated attacks
    const targetCounts = new Map();
    if (aiUpdateCounter % 10 === 0) {
        for (let ai of aiSnails) {
            if (!ai.alive || ai.state !== AI_STATES.HUNT || !ai.targetSnail) continue;
            const key = ai.targetSnail === playerSnail ? 'player' : ai.targetSnail;
            targetCounts.set(key, (targetCounts.get(key) || 0) + 1);
        }
    }

    for (let ai of aiSnails) {
        if (!ai.alive) continue;

        const head = getHead(ai);
        ai.stateTimer -= dt;

        // ==================== THREAT ASSESSMENT ====================
        let maxThreat = 0;
        let biggestThreat = null;
        let nearbyAllies = 0;

        for (let other of [playerSnail, ...aiSnails]) {
            if (other === ai || !other.alive) continue;

            const oh = other.bodyPoints[0];
            const dx = head.x - oh.x;
            const dy = head.y - oh.y;
            const distSq = dx * dx + dy * dy;

            if (distSq < 600 * 600) {
                const dist = Math.sqrt(distSq);
                const sizeRatio = getLength(other) / getLength(ai);

                // Calculate approach vector (is other moving toward me?)
                const otherVel = {
                    x: Math.cos(other.currentAngle),
                    y: Math.sin(other.currentAngle)
                };
                const dotProduct = -dx * otherVel.x - dy * otherVel.y; // dx, dy are head - oh
                const approachFactor = Math.max(0, dotProduct); // Positive if approaching

                // Threat score: size * approach * proximity
                const proximityFactor = 1 / (dist * dist + 1);
                const threatScore = sizeRatio * approachFactor * proximityFactor * 10000;

                if (threatScore > maxThreat && sizeRatio > 1.3) {
                    maxThreat = threatScore;
                    biggestThreat = other;
                }

                // Count allies (similar size, not threatening)
                if (other !== playerSnail && Math.abs(sizeRatio - 1) < 0.3) {
                    nearbyAllies++;
                }
            }
        }

        // ==================== STATE TRANSITIONS ====================
        if (ai.stateTimer <= 0) {
            const chance = Math.random();

            // FLEE if significantly threatened
            if (maxThreat > 5 && biggestThreat) {
                ai.state = AI_STATES.FLEE;
                ai.targetSnail = biggestThreat;
                ai.stateTimer = 120 + Math.random() * 180;
            }
            // AMBUSH (Elite AI only)
            else if (ai.intelligence > 0.8 && chance < 0.15) {
                ai.state = AI_STATES.AMBUSH;
                ai.stateTimer = 180 + Math.random() * 240;
                // Find food cluster to camp
                let bestFood = null;
                let maxNearby = 0;
                for (let food of foods) {
                    let nearby = foods.filter(f => distance(food.x, food.y, f.x, f.y) < 300).length;
                    if (nearby > maxNearby) {
                        maxNearby = nearby;
                        bestFood = food;
                    }
                }
                ai.targetFood = bestFood;
            }
            // HUNT if confident or have allies
            else if (chance < 0.5 + (nearbyAllies * 0.1)) {
                ai.state = AI_STATES.HUNT;
                ai.stateTimer = 120 + Math.random() * 300;

                // Smart target selection: prefer vulnerable targets
                let bestTarget = null;
                let bestScore = -Infinity;

                const potentialTargets = [playerSnail, ...aiSnails.filter(s => s !== ai && s.alive)];
                for (let target of potentialTargets) {
                    const d = distance(head.x, head.y, target.bodyPoints[0].x, target.bodyPoints[0].y);
                    if (d > 1000) continue;

                    const sizeAdvantage = getLength(ai) / getLength(target);
                    const proximityScore = 1000 / (d + 1);

                    // Prefer: close, smaller, player (bonus)
                    const targetScore = proximityScore * sizeAdvantage * (target === playerSnail ? 1.5 : 1);

                    if (targetScore > bestScore) {
                        bestScore = targetScore;
                        bestTarget = target;
                    }
                }
                ai.targetSnail = bestTarget;
            }
            // FORAGE
            else if (chance < 0.7) {
                ai.state = AI_STATES.FORAGE;
                ai.stateTimer = 180 + Math.random() * 200;

                let bestFood = null;
                let minDist = 600;
                for (let food of foods) {
                    const d = distance(head.x, head.y, food.x, food.y);
                    if (d < minDist) {
                        minDist = d;
                        bestFood = food;
                    }
                }
                ai.targetFood = bestFood;
            }
            // DISTRACTED
            else if (chance < 0.75) {
                ai.state = AI_STATES.DISTRACTED;
                ai.stateTimer = 30 + Math.random() * 60;
            }
            // WANDER
            else {
                ai.state = AI_STATES.WANDER;
                ai.stateTimer = 60 + Math.random() * 120;
                ai.wanderAngle = Math.random() * Math.PI * 2;
            }
        }

        // ==================== EXECUTE STATE BEHAVIOR ====================
        let targetAngle = ai.currentAngle;
        let shouldBoost = false;

        switch (ai.state) {
            case AI_STATES.WANDER:
                targetAngle = ai.wanderAngle;
                if (Math.random() < 0.01) ai.wanderAngle += (Math.random() - 0.5) * 0.5;
                break;

            case AI_STATES.FORAGE:
                if (ai.targetFood) {
                    targetAngle = Math.atan2(ai.targetFood.y - head.y, ai.targetFood.x - head.x);
                } else {
                    ai.stateTimer = 0;
                }
                break;

            case AI_STATES.FLEE:
                if (ai.targetSnail && ai.targetSnail.alive) {
                    const th = ai.targetSnail.bodyPoints[0];
                    const dist = distance(head.x, head.y, th.x, th.y);

                    const fleeAngle = Math.atan2(head.y - th.y, head.x - th.x);

                    // Add evasive serpentine movement
                    const serpentine = Math.sin(Date.now() / 200) * 0.4;
                    targetAngle = fleeAngle + serpentine;

                    // Boost if threat is close and we have energy
                    if (dist < 400 && ai.boostEnergy > 30) {
                        shouldBoost = true;
                    }

                    // Stop fleeing if safe
                    if (dist > 800) {
                        ai.stateTimer = 0;
                    }
                } else {
                    ai.stateTimer = 0;
                }
                break;

            case AI_STATES.HUNT:
                if (ai.targetSnail && ai.targetSnail.alive) {
                    const th = ai.targetSnail.bodyPoints[0];
                    const dist = distance(head.x, head.y, th.x, th.y);

                    if (dist > 1200) {
                        ai.stateTimer = 0; // Give up
                    } else {
                        const mySize = getLength(ai);
                        const targetSize = getLength(ai.targetSnail);

                        // ========== ADVANCED TACTICS ==========

                        // 1. INTERCEPTION - Predict where target will be
                        const targetVelX = Math.cos(ai.targetSnail.currentAngle) * SNAIL_BASE_SPEED;
                        const targetVelY = Math.sin(ai.targetSnail.currentAngle) * SNAIL_BASE_SPEED;

                        // Solve interception: estimate time to intercept
                        const relVelX = targetVelX;
                        const relVelY = targetVelY;
                        const relSpeed = Math.sqrt(relVelX * relVelX + relVelY * relVelY);
                        const timeToIntercept = relSpeed > 0 ? dist / (SNAIL_BASE_SPEED + relSpeed) : 0;

                        const predX = th.x + targetVelX * timeToIntercept * 3;
                        const predY = th.y + targetVelY * timeToIntercept * 3;

                        // 2. FLANKING - Attack from perpendicular angle
                        const directAngle = Math.atan2(th.y - head.y, th.x - head.x);
                        const targetMovementAngle = ai.targetSnail.currentAngle;

                        // Calculate perpendicular flanking positions
                        const flankLeft = targetMovementAngle + Math.PI / 2;
                        const flankRight = targetMovementAngle - Math.PI / 2;

                        // Choose flank side closer to current position
                        const angleToLeft = Math.abs(angleDifference(ai.currentAngle, flankLeft));
                        const angleToRight = Math.abs(angleDifference(ai.currentAngle, flankRight));
                        const flankAngle = angleToLeft < angleToRight ? flankLeft : flankRight;

                        // 3. ENCIRCLEMENT - Try to wrap around if body is long enough
                        const canEncircle = mySize > 50 && dist < 200;

                        // 4. COORDINATED ATTACK - Adjust angle if allies are attacking
                        const attackerCount = targetCounts.get(ai.targetSnail === playerSnail ? 'player' : ai.targetSnail) || 1;
                        const coordinationOffset = attackerCount > 1 ? (Math.PI * 2 / attackerCount) * (aiSnails.indexOf(ai) % attackerCount) : 0;

                        // Blend tactics based on intelligence and situation
                        let tacticalAngle;

                        if (canEncircle && ai.intelligence > 0.7) {
                            // Encircle: move perpendicular to create trap
                            tacticalAngle = flankAngle;
                        } else if (ai.intelligence > 0.6 && dist > 300) {
                            // Intercept: cut them off
                            tacticalAngle = Math.atan2(predY - head.y, predX - head.x);
                        } else if (ai.intelligence > 0.5 && dist > 200) {
                            // Flank: attack from side
                            const flankWeight = 0.7;
                            tacticalAngle = directAngle * (1 - flankWeight) + flankAngle * flankWeight;
                        } else {
                            // Direct chase
                            tacticalAngle = directAngle;
                        }

                        // Apply coordination offset
                        tacticalAngle += coordinationOffset;

                        targetAngle = tacticalAngle;

                        // Boost when close and target is vulnerable
                        if (dist < 350 && mySize > targetSize * 0.9 && ai.boostEnergy > 40) {
                            shouldBoost = true;
                        }
                    }
                } else {
                    ai.stateTimer = 0;
                }
                break;

            case AI_STATES.DISTRACTED:
                targetAngle = ai.currentAngle + Math.sin(Date.now() / 100) * 0.5;
                break;

            case AI_STATES.AMBUSH:
                if (ai.targetFood) {
                    const dist = distance(head.x, head.y, ai.targetFood.x, ai.targetFood.y);
                    if (dist > 100) {
                        // Move to ambush position
                        targetAngle = Math.atan2(ai.targetFood.y - head.y, ai.targetFood.x - head.x);
                    } else {
                        // Wait and watch for prey
                        const nearestSnail = [playerSnail, ...aiSnails]
                            .filter(s => s !== ai && s.alive)
                            .reduce((nearest, s) => {
                                const d = distance(head.x, head.y, s.bodyPoints[0].x, s.bodyPoints[0].y);
                                return !nearest || d < nearest.dist ? { snail: s, dist: d } : nearest;
                            }, null);

                        if (nearestSnail && nearestSnail.dist < 400) {
                            // Ambush!
                            ai.state = AI_STATES.HUNT;
                            ai.targetSnail = nearestSnail.snail;
                            ai.stateTimer = 200;
                        } else {
                            // Slow circle
                            targetAngle += 0.02;
                        }
                    }
                } else {
                    ai.stateTimer = 0;
                }
                break;

            case AI_STATES.SCAVENGE:
                if (ai.targetFood) {
                    const distSq = (head.x - ai.targetFood.x) ** 2 + (head.y - ai.targetFood.y) ** 2;
                    targetAngle = Math.atan2(ai.targetFood.y - head.y, ai.targetFood.x - head.x);

                    // Rush to the food!
                    if (ai.boostEnergy > 20) {
                        shouldBoost = true;
                    }

                    // Once reached, switch back to foraging or wondering
                    if (distSq < 50 * 50) {
                        ai.stateTimer = 0;
                    }
                } else {
                    ai.stateTimer = 0;
                }
                break;
        }

        // Speed calculation for this frame
        const currentSpeed = (shouldBoost && ai.boostEnergy > 20 ?
            SNAIL_BASE_SPEED * BOOST_SPEED_MULTIPLIER : SNAIL_BASE_SPEED);

        // ==================== PROACTIVE COLLISION AVOIDANCE ====================
        // Look ahead to see if we're about to hit another snail's body
        const lookAheadDist = 100 + (currentSpeed * 15); // Further ahead when faster
        const probeX = head.x + Math.cos(ai.currentAngle) * lookAheadDist;
        const probeY = head.y + Math.sin(ai.currentAngle) * lookAheadDist;

        // Scan for obstacles near the probe point
        let obstacleDetected = false;
        let avoidanceForce = 0;

        for (let other of [playerSnail, ...aiSnails]) {
            if (!other.alive || (other === ai)) continue;

            // Optimization: Only check points if heads are reasonably close
            const oh = other.bodyPoints[0];
            const distSq = (head.x - oh.x) ** 2 + (head.y - oh.y) ** 2;
            const maxRange = 150 + other.bodyPoints.length * SEGMENT_SPACING;
            if (distSq > maxRange * maxRange) continue;

            const collisionThresholdSq = (BODY_THICKNESS * 1.5) ** 2; // Slightly wider than actual hit box for safety

            for (let k = 0; k < other.bodyPoints.length; k++) {
                const p = other.bodyPoints[k];
                const dx = probeX - p.x;
                const dy = probeY - p.y;
                const dSq = dx * dx + dy * dy;

                if (dSq < collisionThresholdSq) {
                    obstacleDetected = true;
                    // Calculate lateral avoidance angle (steer perpendicular to the obstacle point)
                    const angleToObstacle = Math.atan2(p.y - head.y, p.x - head.x);
                    const diff = angleDifference(ai.currentAngle, angleToObstacle);
                    // Steer AWAY from the obstacle
                    avoidanceForce = diff > 0 ? -1.5 : 1.5;
                    break;
                }
            }
            if (obstacleDetected) break;
        }

        if (obstacleDetected) {
            targetAngle = ai.currentAngle + avoidanceForce;
            // Boost to steer faster if in danger!
            if (ai.boostEnergy > 30) shouldBoost = true;
        }

        // ==================== APPLY MOVEMENT ====================
        let angleDiff = angleDifference(ai.currentAngle, targetAngle);

        // Intelligence affects turning speed
        const turnSpeed = SNAIL_ROTATION_SPEED * (0.5 + ai.intelligence * 0.7) * dt;
        ai.currentAngle += angleDiff * turnSpeed;

        const moveSpeed = currentSpeed * dt;

        const newX = head.x + Math.cos(ai.currentAngle) * moveSpeed;
        const newY = head.y + Math.sin(ai.currentAngle) * moveSpeed;

        moveSnailTo(ai, newX, newY);
        ai.wobblePhase += 0.1 * dt;

        if (shouldBoost) {
            ai.boostEnergy -= BOOST_DRAIN_RATE * 0.5 * dt;
        } else if (ai.boostEnergy < 100) {
            ai.boostEnergy += BOOST_RECHARGE_RATE * dt;
        }

        // Border avoidance (smooth turn, NO DEATH)
        const margin = BORDER_WIDTH + 150;
        const hardMargin = BORDER_WIDTH + 50;

        // Soft avoidance
        if (head.x < margin) {
            const turnStrength = 1 - (head.x - hardMargin) / (margin - hardMargin);
            ai.currentAngle = ai.currentAngle * (1 - turnStrength) + 0 * turnStrength;
        }
        if (head.x > WORLD_SIZE - margin) {
            const turnStrength = 1 - (WORLD_SIZE - head.x - hardMargin) / (margin - hardMargin);
            ai.currentAngle = ai.currentAngle * (1 - turnStrength) + Math.PI * turnStrength;
        }
        if (head.y < margin) {
            const turnStrength = 1 - (head.y - hardMargin) / (margin - hardMargin);
            ai.currentAngle = ai.currentAngle * (1 - turnStrength) + (Math.PI / 2) * turnStrength;
        }
        if (head.y > WORLD_SIZE - margin) {
            const turnStrength = 1 - (WORLD_SIZE - head.y - hardMargin) / (margin - hardMargin);
            ai.currentAngle = ai.currentAngle * (1 - turnStrength) + (-Math.PI / 2) * turnStrength;
        }

        // Hard bounce if they somehow get too close
        if (head.x < hardMargin) head.x = hardMargin;
        if (head.x > WORLD_SIZE - hardMargin) head.x = WORLD_SIZE - hardMargin;
        if (head.y < hardMargin) head.y = hardMargin;
        if (head.y > WORLD_SIZE - hardMargin) head.y = WORLD_SIZE - hardMargin;

        ai.frameCounter++; // Increment AI's frame counter
    }
}

// Helper function for angle difference
function angleDifference(a1, a2) {
    let diff = a2 - a1;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
}

function updateBoostSystem(dt) {
    if (isBoosting && boostEnergy > 0) {
        boostEnergy -= BOOST_DRAIN_RATE * dt; // Assuming BOOST_DRAIN_RATE is the correct constant
        if (boostEnergy <= 0) {
            boostEnergy = 0;
            isBoosting = false;
        }

        if (Math.random() < 0.06 * dt) { // Scale chance by dt
            shrinkSnail(playerSnail, 1);
        }
    } else {
        isBoosting = false;
        if (boostEnergy < MAX_BOOST_ENERGY) {
            boostEnergy += BOOST_RECHARGE_RATE * dt;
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
        const pickupRangeSq = (HEAD_SIZE / 2 + FOOD_RADIUS) ** 2;

        for (let i = foods.length - 1; i >= 0; i--) {
            const food = foods[i];
            const dx = aiHead.x - food.x;
            const dy = aiHead.y - food.y;
            const distSq = dx * dx + dy * dy;

            if (distSq < pickupRangeSq) {
                foods.splice(i, 1);
                growSnail(ai, 3);
                foods.push(generateFood());
            }
        }
    }

    // Collision detection: Snail dies if its head hits another snail's body or head
    const allSnails = [playerSnail, ...aiSnails];

    for (let i = 0; i < allSnails.length; i++) {
        const s1 = allSnails[i];
        if (!s1.alive) continue;
        const h1 = getHead(s1);

        for (let j = 0; j < allSnails.length; j++) {
            const s2 = allSnails[j];
            if (!s2.alive || s1 === s2) continue; // Don't check against self

            // Optimized broad-phase: distance between heads first
            const h2 = getHead(s2);
            const dxH = h1.x - h2.x;
            const dyH = h1.y - h2.y;
            const distHeadsSq = dxH * dxH + dyH * dyH;

            // Maximum possible collision distance: head size + full length of s2
            const maxRange = 100 + s2.bodyPoints.length * SEGMENT_SPACING;
            if (distHeadsSq > maxRange * maxRange) continue;

            const collisionThresholdSq = (BODY_THICKNESS * 0.8) ** 2;

            // Check if s1 head hits any point of s2 (including its head)
            for (let k = 0; k < s2.bodyPoints.length; k++) {
                const p2 = s2.bodyPoints[k];
                const dx = h1.x - p2.x;
                const dy = h1.y - p2.y;
                const distSq = dx * dx + dy * dy;

                if (distSq < collisionThresholdSq) {
                    if (s1 === playerSnail) {
                        gameOver();
                    } else {
                        s1.alive = false;
                        dropDeathTrail(s1); // Drop food trail on death
                    }
                    break; // s1 died, move to next snail
                }
            }
        }
    }
}

function updateCamera() {
    const playerHead = getHead(playerSnail);
    const targetCameraX = playerHead.x - window.innerWidth / 2;
    const targetCameraY = playerHead.y - window.innerHeight / 2;

    // Fixed interpolation rate for camera (still looks good without dt, 
    // but we can use dt to make it consistent if needed. 
    // For camera, slightly faster smoothing feels better on high-hz)
    cameraX += (targetCameraX - cameraX) * 0.15;
    cameraY += (targetCameraY - cameraY) * 0.15;

    cameraX = Math.max(0, Math.min(cameraX, WORLD_SIZE - window.innerWidth));
    cameraY = Math.max(0, Math.min(cameraY, WORLD_SIZE - window.innerHeight));
}

// ==================== RENDERING ====================
function draw() {
    // Fill background
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);

    // Subtle Grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    const gridSize = 100;
    const startX = -(cameraX % gridSize);
    const startY = -(cameraY % gridSize);

    ctx.beginPath();
    for (let x = startX; x < window.innerWidth; x += gridSize) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, window.innerHeight);
    }
    for (let y = startY; y < window.innerHeight; y += gridSize) {
        ctx.moveTo(0, y);
        ctx.lineTo(window.innerWidth, y);
    }
    ctx.stroke();

    // Border
    ctx.strokeStyle = '#30305a';
    ctx.lineWidth = BORDER_WIDTH;
    ctx.strokeRect(
        -cameraX,
        -cameraY,
        WORLD_SIZE,
        WORLD_SIZE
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

    if (screenX < -100 || screenX > window.innerWidth + 100 ||
        screenY < -100 || screenY > window.innerHeight + 100) {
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

    // ==================== HEAD SPRITE REMOVED ====================
    // Snail is now represented only by its thick body.
}

function drawFood(food) {
    const screenX = food.x - cameraX;
    const screenY = food.y - cameraY;

    if (screenX < -20 || screenX > window.innerWidth + 20 ||
        screenY < -20 || screenY > window.innerHeight + 20) return;

    // Update worm animation
    food.phase += food.speed;
    food.wigglePhase += 0.05;
    food.angle += Math.sin(food.wigglePhase) * 0.02;

    // Contraction factor (0.7 to 1.3)
    const contraction = 1 + Math.sin(food.phase) * 0.3;
    const currentLength = food.length * contraction;

    ctx.save();
    ctx.translate(screenX, screenY);
    ctx.rotate(food.angle);

    // Draw worm as segmented creature
    const segments = 5;
    const segmentSpacing = currentLength / segments;

    for (let i = 0; i < segments; i++) {
        const t = i / (segments - 1);
        const x = (t - 0.5) * currentLength;

        // Size varies along body (thicker in middle)
        const sizeFactor = 1 - Math.abs(t - 0.5) * 0.6;
        const radius = FOOD_RADIUS * sizeFactor * contraction;

        // Color gradient (slightly darker at tail)
        const brightness = 200 + t * 55;
        const color = `rgb(${brightness}, ${brightness - 20}, ${brightness - 40})`;

        ctx.beginPath();
        ctx.arc(x, 0, radius, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
    }

    // Subtle glow
    ctx.shadowBlur = 6;
    ctx.shadowColor = 'rgba(255, 220, 180, 0.4)';
    ctx.beginPath();
    ctx.arc(0, 0, FOOD_RADIUS * 1.2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 240, 200, 0.3)';
    ctx.fill();

    ctx.restore();
}

function drawStartScreen() {
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);

    ctx.fillStyle = '#fff';
    ctx.font = '32px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Press SPACE to start', window.innerWidth / 2, window.innerHeight / 2);
    ctx.font = '18px "Inter", sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.fillText('Move mouse to guide | Hold Shift to boost', window.innerWidth / 2, window.innerHeight / 2 + 40);

    if (logoImage && logoImage.complete) {
        ctx.drawImage(logoImage, window.innerWidth / 2 - 100, window.innerHeight / 2 - 250, 200, 200);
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
        const length = 10 + Math.floor(Math.random() * 25);
        const personalities = Object.values(AI_PERSONALITIES);
        const personality = personalities[Math.floor(Math.random() * personalities.length)];

        const ai = createSnail(x, y, length, personality);

        // Assign intelligence based on personality
        if (personality === AI_PERSONALITIES.ELITE) ai.intelligence = 0.9 + Math.random() * 0.1;
        else if (personality === AI_PERSONALITIES.DUMB) ai.intelligence = 0.1 + Math.random() * 0.2;
        else ai.intelligence = 0.4 + Math.random() * 0.4;

        // Random color for each AI
        ai.color = {
            r: 100 + Math.floor(Math.random() * 155),
            g: 100 + Math.floor(Math.random() * 155),
            b: 100 + Math.floor(Math.random() * 155)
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
        y: BORDER_WIDTH + 50 + Math.random() * (WORLD_SIZE - 100 - BORDER_WIDTH * 2),
        // Worm animation properties
        phase: Math.random() * Math.PI * 2,
        wigglePhase: Math.random() * Math.PI * 2,
        length: 8 + Math.random() * 7, // 8-15 pixels
        angle: Math.random() * Math.PI * 2,
        speed: 0.02 + Math.random() * 0.03
    };
}

function dropDeathTrail(snail) {
    // Drop food at body positions when snail dies
    const bodyLength = snail.bodyPoints.length;
    const dropInterval = 3; // Drop food every 3rd segment
    const deathCenter = snail.bodyPoints[0];

    for (let i = 0; i < bodyLength; i += dropInterval) {
        const point = snail.bodyPoints[i];
        foods.push({
            x: point.x,
            y: point.y,
            phase: Math.random() * Math.PI * 2,
            wigglePhase: Math.random() * Math.PI * 2,
            length: 8 + Math.random() * 7,
            angle: Math.random() * Math.PI * 2,
            speed: 0.02 + Math.random() * 0.03
        });
    }

    // Notify nearby AI to SCAVENGE
    for (let ai of aiSnails) {
        if (!ai.alive || ai === snail) continue;
        const aiHead = getHead(ai);
        const distSq = (aiHead.x - deathCenter.x) ** 2 + (aiHead.y - deathCenter.y) ** 2;

        // If within 800 units, trigger scavenging instinct
        if (distSq < 800 * 800) {
            // Only scavenge if not already fleeing for life
            if (ai.state !== AI_STATES.FLEE) {
                ai.state = AI_STATES.SCAVENGE;
                ai.targetFood = { x: deathCenter.x, y: deathCenter.y };
                ai.stateTimer = 180 + Math.random() * 120; // Scavenge for 3-5 seconds
            }
        }
    }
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
    dropDeathTrail(playerSnail);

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

    // Hide boost meter
    const boostMeter = document.getElementById('boost-meter');
    if (boostMeter) boostMeter.style.display = 'none';

    // Show smooth game over overlay
    const overlay = document.getElementById('game-over-overlay');
    const finalScoreEl = document.getElementById('final-score');
    const bestScoreEl = document.getElementById('best-score');
    const retryBtn = document.getElementById('retry-btn');

    if (overlay && finalScoreEl && bestScoreEl) {
        finalScoreEl.textContent = score;
        bestScoreEl.textContent = highScore;

        overlay.classList.remove('hidden');
        // Trigger reflow for animation
        void overlay.offsetWidth;
        overlay.classList.add('show');
    }

    // Setup retry button
    if (retryBtn) {
        retryBtn.onclick = () => {
            overlay.classList.remove('show');
            setTimeout(() => {
                startGame();
            }, 500);
        };
    }
}

// ==================== START ====================
window.addEventListener('load', init);

console.log('🐌 Thick Body Snail Game Loaded!');
console.log('Body Thickness:', BODY_THICKNESS, 'px');
console.log('Head Size:', HEAD_SIZE, 'px');