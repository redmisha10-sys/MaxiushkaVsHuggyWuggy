// --- TYPEWRITER VARIABLES ---
let fullText = "* The Green Feminist Huggy-Wuggy blocks the path.";
let displayedText = "";
let textIndex = 0;
let textTimer = 0;
const TEXT_SPEED = 3;
let isTextFinished = false;

// --- STATS & VARIABLES ---
let turns = 0;
let menuCooldown = 0;
const healthBarWidth = 90;
const healthBarHeight = 25;
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
let projectiles = [];
let attackTimer = 0;
let buttonChoice = 0;
const boxX = 70;
const boxY = 300;
const boxWidth = 1000;
const boxHeight = 150;

// --- INPUT STATE ---
const keys = {};
let confirmQueued = false;   // true for one update after Z / tap

// --- FONTS (make sure they are ready for the canvas) ---
if (document.fonts && document.fonts.load) {
    document.fonts.load("20px Determination").catch(() => {});
    document.fonts.load("30px Hachicro").catch(() => {});
}

// --- AUDIO ---
// Put a file named "bgm.mp3" in the same folder as your HTML file.
const bgm = new Audio('bgm.mp3');
bgm.loop = true;
bgm.volume = 0.4;
let audioStarted = false;

// Mobile browsers (especially iOS) only allow audio after a completed tap.
function startMusic() {
    if (audioStarted) return;
    const p = bgm.play();
    if (p && p.then) {
        p.then(() => { audioStarted = true; })
         .catch(() => { /* blocked: will retry on the next tap */ });
    } else {
        audioStarted = true;
    }
}
['pointerup', 'touchend', 'click', 'keydown'].forEach(evt =>
    window.addEventListener(evt, startMusic)
);

// --- CLAW VARIABLES ---
let clawAngle = 0;
let clawRadius = 45;
let clawX = 0;
let clawY = 0;
let clawSpeedX = 0;
let clawSpeedY = 0;
let playerAttackTimer = 0;
let hitTimer = 0;
let lastDamage = 0;
let maxiushkaSpeedX = 0;
let maxiushkaSpeedY = 0;

// --- IMAGES ---
const soulGreenOrange = new Image(); soulGreenOrange.src = "greenorangesoul.png";
const attackText = new Image(); attackText.src = "attacktext.png";
const ghwImage = new Image(); ghwImage.src = "ghw.png";
const protectiveClawImg = new Image(); protectiveClawImg.src = "protectiveclawimg.png";

const fightImgOrange = new Image(); fightImgOrange.src = "fightimgorange.png";
const actImgOrange = new Image(); actImgOrange.src = "actimgorange.png";
const itemImgOrange = new Image(); itemImgOrange.src = "itemimgorange.png";
const mercyImgOrange = new Image(); mercyImgOrange.src = "mercyimgorange.png";

const fightImgYellow = new Image(); fightImgYellow.src = "fightimgyellow.png";
const actImgYellow = new Image(); actImgYellow.src = "actimgyellow.png";
const itemImgYellow = new Image(); itemImgYellow.src = "itemimgyellow.png";
const mercyImgYellow = new Image(); mercyImgYellow.src = "mercyimgyellow.png";

const buttonWidth = 90;
const buttonHeight = 45;

const buttons = [
    { name: "fight", x: canvas.width * 0.2, imgO: fightImgOrange, imgY: fightImgYellow },
    { name: "act", x: canvas.width * 0.4, imgO: actImgOrange, imgY: actImgYellow },
    { name: "item", x: canvas.width * 0.6, imgO: itemImgOrange, imgY: itemImgYellow },
    { name: "mercy", x: canvas.width * 0.8, imgO: mercyImgOrange, imgY: mercyImgYellow }
];

const State = {
    MENU: 'MENU',
    ACT_MENU: 'ACT_MENU',
    PLAYER_ATTACK: 'PLAYER_ATTACK',
    ENEMY_ATTACK: 'ENEMY_ATTACK',
    GAME_OVER: 'GAME_OVER',
    VICTORY: 'VICTORY'
};

let actOptions = ["Check", "Heal", "Taunt"];
let actChoice = 0;
let currentState = State.MENU;

const maxiushka = {
    hp: 20000000, maxHp: 20000000, x: 520, y: 375,
    soulHeight: 20, soulWidth: 20, speed: 2.5,
    determination: 228, bravery: 1488, kindness: 1488, potuzhnist: 20000000,
    feedInventory: 6000
};

const ghw = {
    hp: 20000, maxHp: 20000,
    x: 550, y: 50, Height: 100, Width: 60, determination: 1488
};

// --- HELPER FUNCTION: TEXT WRAPPING ---
function wrapText(context, text, x, y, maxWidth, lineHeight) {
    let paragraphs = text.split('\n');
    let currentY = y;

    for (let p = 0; p < paragraphs.length; p++) {
        let words = paragraphs[p].split(' ');
        let line = '';

        for (let n = 0; n < words.length; n++) {
            let testLine = line + words[n] + ' ';
            let testWidth = context.measureText(testLine).width;

            if (testWidth > maxWidth && n > 0) {
                context.fillText(line, x, currentY);
                line = words[n] + ' ';
                currentY += lineHeight;
            } else {
                line = testLine;
            }
        }
        context.fillText(line, x, currentY);
        currentY += lineHeight;
    }
}

// --- KEYBOARD (desktop) ---
window.addEventListener('keydown', (e) => {
    keys[e.key] = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if ((e.key === 'z' || e.key === 'Z' || e.key === 'Enter') && !e.repeat) confirmQueued = true;
});
window.addEventListener('keyup', (e) => { keys[e.key] = false; });

// --- JOYSTICK & Z BUTTON (mobile, pointer events) ---
const joystickZone = document.getElementById('joystick-zone');
const joystickBase = document.getElementById('joystick-base');
const joystickKnob = document.getElementById('joystick-knob');
const zButton = document.getElementById('z');

let joystickActive = false;
let joystickPointerId = null;
let joystickDx = 0;
let joystickDy = 0;
const JOY_MAX = 45;

function applyJoystick(clientX, clientY) {
    const rect = joystickBase.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const distance = Math.hypot(dx, dy);

    if (distance > JOY_MAX) {
        dx = (dx / distance) * JOY_MAX;
        dy = (dy / distance) * JOY_MAX;
    }

    joystickKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    joystickDx = dx / JOY_MAX;
    joystickDy = dy / JOY_MAX;
}

function resetJoystick() {
    joystickActive = false;
    joystickPointerId = null;
    joystickDx = 0;
    joystickDy = 0;
    joystickKnob.style.transform = 'translate(-50%, -50%)';
}

joystickZone.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (joystickPointerId !== null) return;
    joystickPointerId = e.pointerId;
    joystickZone.setPointerCapture(e.pointerId);
    joystickActive = true;
    applyJoystick(e.clientX, e.clientY);
});
joystickZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joystickPointerId) return;
    e.preventDefault();
    applyJoystick(e.clientX, e.clientY);
});
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(evt =>
    joystickZone.addEventListener(evt, (e) => {
        if (e.pointerId !== joystickPointerId) return;
        resetJoystick();
    })
);

zButton.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    zButton.setPointerCapture(e.pointerId);
    confirmQueued = true;
});
zButton.addEventListener('contextmenu', (e) => e.preventDefault());

// Stop the stick getting stuck if the page loses focus
window.addEventListener('blur', resetJoystick);
document.addEventListener('visibilitychange', () => {
    if (document.hidden) { resetJoystick(); bgm.pause(); }
    else if (audioStarted) { bgm.play().catch(() => {}); }
});

// --- TAP CONTROLS ON THE CANVAS ---
canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const gx = (e.clientX - rect.left) * (canvas.width / rect.width);
    const gy = (e.clientY - rect.top) * (canvas.height / rect.height);
    handleCanvasTap(gx, gy);
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

function handleCanvasTap(gx, gy) {
    if (currentState === State.MENU) {
        if (gy > canvas.height - 70) {
            for (let i = 0; i < buttons.length; i++) {
                if (Math.abs(gx - buttons[i].x) <= buttonWidth / 2 + 15) {
                    if (buttonChoice === i) confirmQueued = true;
                    else buttonChoice = i;
                    return;
                }
            }
        } else if (!isTextFinished) {
            confirmQueued = true; // tap the text to skip the typewriter
        }
    }
    else if (currentState === State.ACT_MENU) {
        for (let i = 0; i < actOptions.length; i++) {
            const top = 225 + i * 40;
            if (gx > 150 && gx < 600 && gy > top && gy < top + 40) {
                if (actChoice === i) confirmQueued = true;
                else actChoice = i;
                return;
            }
        }
    }
    else if (currentState === State.GAME_OVER || currentState === State.VICTORY) {
        confirmQueued = true;
    }
}

// --- GAME LOOP (fixed 60 updates/sec, so 120Hz phones aren't 2x faster) ---
const STEP = 1000 / 60;
let lastTime = 0;
let accumulator = 0;

function gameLoop(time) {
    if (!lastTime) lastTime = time;
    accumulator += Math.min(time - lastTime, 250); // cap so tab-switch doesn't cause a huge jump
    lastTime = time;

    while (accumulator >= STEP) {
        update();
        accumulator -= STEP;
    }
    draw();
    requestAnimationFrame(gameLoop);
}

function resetTypewriter() {
    textIndex = 0;
    textTimer = 0;
    displayedText = "";
    isTextFinished = false;
}

function updateMenuText() {
    if (ghw.hp > ghw.maxHp * 0.5) {
        if (turns === 0) fullText = "* The Green Feminist Huggy-Wuggy blocks the path.";
        else if (turns % 2 === 0) fullText = "* She prepares her cringe system for some new insults on you.";
        else if (turns % 3 === 0) { fullText = "* She tells you Floppa II is her husband. Your BRAVERY increased."; maxiushka.bravery += 20; }
        else if (turns % 5 === 0) fullText = "* Michael the Just sent you to destroy this cringe-crusader. Don't disappoint him!";
        else if (turns % 7 === 0) fullText = "* The people are astonished at this battle.";
        else fullText = "* She insults everybody around. She argues Minecraft is for gays.";
    } else {
        if (turns % 2 === 0) fullText = "* The Green Feminist Huggy-Wuggy gets increasingly more overloaded.";
        else if (turns % 3 === 0) { fullText = "* You are partially absorbing her soul."; maxiushka.determination++; ghw.determination -= 1; }
        else if (turns % 5 === 0) fullText = "* Finish her!";
        else fullText = "* All of Memeworld turned against her! Her cringe system shuts down.";
    }
}

function update() {
    // --- CHECK FOR GAME OVER / VICTORY ---
    if (maxiushka.hp <= 0 && currentState !== State.GAME_OVER) {
        currentState = State.GAME_OVER;
        fullText = "RIP Maxiushka\n\nShe lacked the DETERMINATION to continue.\n\nThe world of Memeworld is doomed.";
        resetTypewriter();
        projectiles = [];
    }
    if (ghw.hp <= 0 && currentState !== State.VICTORY && currentState !== State.GAME_OVER) {
        currentState = State.VICTORY;
        fullText = "You have fully absorbed the soul of this creature!\n\nShe's gonna be your eternal servant. You have gained lots of DETERMINATION and are now a goddess possessing 4 SAVE points.";
        resetTypewriter();
        projectiles = [];
    }

    // 1. TYPEWRITER LOGIC
    if (!isTextFinished) {
        textTimer++;
        if (textTimer >= TEXT_SPEED) {
            textTimer = 0;
            textIndex++;
            if (textIndex >= fullText.length) {
                textIndex = fullText.length;
                isTextFinished = true;
            }
            displayedText = fullText.substring(0, textIndex);
        }
    }

    // 2. STATE MACHINE
    if (currentState === State.GAME_OVER || currentState === State.VICTORY) {
        if (confirmQueued && isTextFinished) location.reload(); // restart
    }
    else if (currentState === State.ACT_MENU) {
        if (menuCooldown > 0) menuCooldown--;

        if (menuCooldown === 0) {
            if ((keys['ArrowDown'] || (joystickActive && joystickDy > 0.5)) && actChoice < actOptions.length - 1) {
                actChoice++; menuCooldown = 12;
            }
            else if ((keys['ArrowUp'] || (joystickActive && joystickDy < -0.5)) && actChoice > 0) {
                actChoice--; menuCooldown = 12;
            }
        }

        if (confirmQueued) {
            if (actChoice === 0) {
                fullText = "* GREEN FEMINIST HUGGY-WUGGY - ATK " + ghw.determination + " DEF " + maxiushka.kindness + "\n* An evil creature who insults everybody around and brings only distraction from normal Memeworld development, but it is full of DETERMINATION. Show no mercy, but be careful.";
            }
            else if (actChoice === 1) {
                let healAmount = maxiushka.kindness * 7;
                fullText = "* Your KINDNESS is high enough to even heal yourself! You restored " + healAmount + " HP!";
                maxiushka.hp += healAmount;
                if (maxiushka.hp > maxiushka.maxHp) maxiushka.hp = maxiushka.maxHp;
            }
            else if (actChoice === 2) {
                fullText = "* You call her a cringe-crusader. She is furious.";
                ghw.determination += 60;
            }

            resetTypewriter();
            currentState = State.MENU;
            buttonChoice = 3;
            menuCooldown = 10;
        }
    }
    else if (currentState === State.MENU) {
        if (menuCooldown > 0) menuCooldown--;

        if (menuCooldown === 0) {
            if ((keys['ArrowRight'] || (joystickActive && joystickDx > 0.5)) && buttonChoice < 3) {
                buttonChoice++; menuCooldown = 12;
            }
            else if ((keys['ArrowLeft'] || (joystickActive && joystickDx < -0.5)) && buttonChoice > 0) {
                buttonChoice--; menuCooldown = 12;
            }
        }

        if (confirmQueued) {
            if (!isTextFinished) {
                textIndex = fullText.length;
                displayedText = fullText;
                isTextFinished = true;
            } else {
                if (buttonChoice === 3) {
                    startAttack();
                }
                else if (buttonChoice === 1) {
                    menuCooldown = 10;
                    currentState = State.ACT_MENU;
                    actChoice = Math.floor(Math.random() * 3);
                    isTextFinished = true;
                }
                else if (buttonChoice === 0) {
                    currentState = State.PLAYER_ATTACK;
                    playerAttackTimer = 120;
                    hitTimer = 0;
                    const CLAW_SPEED = 15;
                    clawSpeedX = Math.cos(clawAngle) * CLAW_SPEED;
                    clawSpeedY = Math.sin(clawAngle) * CLAW_SPEED;
                }
                else if (buttonChoice === 2 && maxiushka.feedInventory > 0) {
                    fullText = "* You ate whiskas. You recovered 5,000,000 HP!";
                    maxiushka.hp += 5000000;
                    if (maxiushka.hp > maxiushka.maxHp) maxiushka.hp = maxiushka.maxHp;
                    maxiushka.feedInventory -= 1;
                    fullText += " You have " + maxiushka.feedInventory + " packs of feed left.";
                    maxiushka.potuzhnist += 50;
                    maxiushka.determination += 50;

                    textIndex = 0;
                    isTextFinished = false;
                    menuCooldown = 10;
                }
            }
        }
    }
    else if (currentState === State.PLAYER_ATTACK) {
        playerAttackTimer--;
        clawX += clawSpeedX;
        clawY += clawSpeedY;

        if (clawX < ghw.x + (ghw.Width / 2) && clawX + 30 > ghw.x - (ghw.Width / 2) &&
            clawY < ghw.y + ghw.Height && clawY + 30 > ghw.y) {

            if (hitTimer === 0) {
                lastDamage = Math.floor((maxiushka.determination + maxiushka.bravery + maxiushka.potuzhnist - maxiushka.kindness) / 10000);
                ghw.hp -= lastDamage;
                hitTimer = 80;
                clawSpeedX = 0;
                clawSpeedY = 0;
            }
        }

        if (hitTimer > 0) hitTimer--;

        if (playerAttackTimer <= 0 || (hitTimer <= 0 && clawSpeedX === 0 && clawSpeedY === 0 && playerAttackTimer < 100)) {
            currentState = State.ENEMY_ATTACK;
            startAttack();
            turns++;
            updateMenuText();
            resetTypewriter();
            projectiles = [];
        }
    }
    else if (currentState === State.ENEMY_ATTACK) {
        attackTimer++;

        if (attackTimer > 800) {
            currentState = State.MENU;
            resetTypewriter();
        }

        if (attackTimer % 20 === 0) {
            projectiles.push({
                x: Math.random() * canvas.width, y: ghw.y,
                speedY: Math.random() * 3 + 2, speedX: (Math.random() - 0.5) * 2,
                height: Math.random() * 50 + 6, width: Math.random() * 100 + 12
            });
        }

        // --- MOVEMENT (keyboard + joystick combined) ---
        const currentSpeed = maxiushka.speed * 2.5;
        let ix = 0, iy = 0;

        if (keys['ArrowRight']) ix = 1;
        else if (keys['ArrowLeft']) ix = -1;
        if (keys['ArrowDown']) iy = 1;
        else if (keys['ArrowUp']) iy = -1;

        if (joystickActive) {
            if (Math.abs(joystickDx) > 0.1) ix = joystickDx;
            if (Math.abs(joystickDy) > 0.1) iy = joystickDy;
        }

        if (ix !== 0) maxiushkaSpeedX = ix * currentSpeed;
        else {
            maxiushkaSpeedX *= 0.95; // orange-soul momentum
            if (Math.abs(maxiushkaSpeedX) < 0.1) maxiushkaSpeedX = 0;
        }
        if (iy !== 0) maxiushkaSpeedY = iy * currentSpeed;
        else {
            maxiushkaSpeedY *= 0.95;
            if (Math.abs(maxiushkaSpeedY) < 0.1) maxiushkaSpeedY = 0;
        }

        maxiushka.x += maxiushkaSpeedX;
        maxiushka.y += maxiushkaSpeedY;

        if (maxiushka.x + maxiushka.soulWidth > boxX + boxWidth) { maxiushka.x = boxX + boxWidth - maxiushka.soulWidth; maxiushkaSpeedX = 0; }
        if (maxiushka.x < boxX) { maxiushka.x = boxX; maxiushkaSpeedX = 0; }
        if (maxiushka.y + maxiushka.soulHeight > boxY + boxHeight) { maxiushka.y = boxY + boxHeight - maxiushka.soulHeight; maxiushkaSpeedY = 0; }
        if (maxiushka.y < boxY) { maxiushka.y = boxY; maxiushkaSpeedY = 0; }

        // Claw destroys projectiles
        for (let i = projectiles.length - 1; i >= 0; i--) {
            let p = projectiles[i];
            let dist = Math.hypot(clawX - (p.x + p.width / 2), clawY - (p.y + p.height / 2));
            if (dist < 35) { projectiles.splice(i, 1); }
        }

        for (let i = projectiles.length - 1; i >= 0; i--) {
            let p = projectiles[i];
            p.x += p.speedX; p.y += p.speedY;

            if (attackTimer % 20 === 0) {
                if (Math.random() > 0.5) p.speedX += Math.random() * 2 - 1;
                else p.speedY += Math.random() * 2 - 1;
            }

            if (p.x < maxiushka.x + maxiushka.soulWidth && p.x + p.width > maxiushka.x &&
                p.y < maxiushka.y + maxiushka.soulHeight && p.y + p.height > maxiushka.y) {
                maxiushka.hp -= 400000;
                projectiles.splice(i, 1);
                continue;
            }

            if (p.y > canvas.height || p.x < -100 || p.x > canvas.width + 100) projectiles.splice(i, 1);
        }
    }

    // --- CLAW ORBITING LOGIC ---
    if (currentState === State.MENU || currentState === State.ENEMY_ATTACK) {
        clawAngle += 0.08;
        clawX = maxiushka.x + (maxiushka.soulWidth / 2) + Math.cos(clawAngle) * clawRadius;
        clawY = maxiushka.y + (maxiushka.soulHeight / 2) + Math.sin(clawAngle) * clawRadius;
    }

    // Input events are consumed once per update
    confirmQueued = false;
}

function draw() {
    ctx.fillStyle = 'black';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // --- GAME OVER / VICTORY ---
    if (currentState === State.GAME_OVER || currentState === State.VICTORY) {
        ctx.fillStyle = currentState === State.GAME_OVER ? 'red' : 'yellow';
        ctx.font = '30px Hachicro, monospace';
        ctx.textAlign = 'left';
        wrapText(ctx, displayedText, 100, 200, 900, 40);

        if (isTextFinished) {
            ctx.fillStyle = 'white';
            ctx.font = '20px Determination, monospace';
            ctx.fillText("[ Press Z or tap to play again ]", 100, canvas.height - 40);
        }
        return;
    }

    // Draw Enemy
    if (ghwImage.complete && ghwImage.naturalWidth > 0) {
        ctx.drawImage(ghwImage, ghw.x - (ghw.Width / 2), ghw.y, ghw.Width, ghw.Height);
    } else {
        ctx.fillStyle = 'green';
        ctx.fillRect(ghw.x - (ghw.Width / 2), ghw.y, ghw.Width, ghw.Height);
    }

    // Draw Box
    ctx.strokeStyle = 'white'; ctx.lineWidth = 4;
    ctx.strokeRect(boxX, boxY, boxWidth, boxHeight);

    // Draw UI Buttons
    if (currentState === State.MENU) {
        for (let i = 0; i < buttons.length; i++) {
            let b = buttons[i];
            if (b.imgO.complete) ctx.drawImage(b.imgO, b.x - (buttonWidth / 2), canvas.height - 50, buttonWidth, buttonHeight);
            if (buttonChoice === i) {
                if (b.imgY.complete) ctx.drawImage(b.imgY, b.x - (buttonWidth / 2), canvas.height - 50, buttonWidth, buttonHeight);
                if (soulGreenOrange.complete) ctx.drawImage(soulGreenOrange, b.x - 41, canvas.height - 40, maxiushka.soulWidth, maxiushka.soulHeight);
            }
        }
    }

    // Draw Soul
    if (soulGreenOrange.complete && soulGreenOrange.naturalWidth > 0) {
        ctx.drawImage(soulGreenOrange, maxiushka.x, maxiushka.y, maxiushka.soulWidth, maxiushka.soulHeight);
    } else {
        ctx.fillStyle = 'red';
        ctx.fillRect(maxiushka.x, maxiushka.y, maxiushka.soulWidth, maxiushka.soulHeight);
    }

    // Draw Claw
    if (protectiveClawImg.complete && protectiveClawImg.naturalWidth > 0) {
        ctx.save();
        ctx.translate(clawX, clawY);
        if (currentState === State.MENU || currentState === State.ENEMY_ATTACK) ctx.rotate(clawAngle + Math.PI / 2);
        ctx.drawImage(protectiveClawImg, -15, -15, 30, 30);
        ctx.restore();
    } else {
        ctx.fillStyle = 'green'; ctx.beginPath(); ctx.arc(clawX, clawY, 10, 0, Math.PI * 2); ctx.fill();
    }

    // Draw ACT Menu
    if (currentState === State.ACT_MENU) {
        ctx.fillStyle = 'white';
        ctx.font = '24px Determination, monospace';
        ctx.textAlign = 'left';

        for (let i = 0; i < actOptions.length; i++) {
            ctx.fillText(actOptions[i], 200, 250 + (i * 40));
        }

        if (soulGreenOrange.complete) {
            ctx.drawImage(soulGreenOrange, 160, 230 + (actChoice * 40), maxiushka.soulWidth, maxiushka.soulHeight);
        }
    }

    // Draw Damage Number
    if (currentState === State.PLAYER_ATTACK && hitTimer > 0) {
        ctx.fillStyle = "red";
        ctx.font = "30px Hachicro, monospace";
        ctx.textAlign = 'center';
        ctx.fillText(lastDamage, ghw.x, ghw.y - 20);
    }

    // Draw Projectiles
    for (let i = 0; i < projectiles.length; i++) {
        let p = projectiles[i];
        if (attackText.complete && attackText.naturalWidth > 0) {
            ctx.drawImage(attackText, p.x, p.y, p.width, p.height);
        } else {
            ctx.fillStyle = 'white';
            ctx.fillRect(p.x, p.y, p.width, p.height);
        }
    }

    // Draw UI Text
    if (currentState === State.MENU || currentState === State.ENEMY_ATTACK) {
        ctx.fillStyle = 'white';
        ctx.font = '20px Determination, monospace';
        ctx.textAlign = 'left';
        wrapText(ctx, displayedText, 100, 150, 600, 30);
        ctx.fillText("MAXIUSHKA", 20, canvas.height - 50);
    }

    // Draw HP Bar
    ctx.fillStyle = 'white'; ctx.font = '20px Determination, monospace'; ctx.textAlign = 'left';
    ctx.fillText("HP: " + Math.ceil(maxiushka.hp) + " / " + maxiushka.maxHp, boxX + 6, boxY + boxHeight + 40);
    ctx.fillStyle = "red"; ctx.fillRect(boxX + 50, boxY + boxHeight + 60, healthBarWidth, healthBarHeight);
    ctx.fillStyle = "yellow";
    let hpPercent = Math.max(0, Math.min(1, maxiushka.hp / maxiushka.maxHp));
    ctx.fillRect(boxX + 50, boxY + boxHeight + 60, healthBarWidth * hpPercent, healthBarHeight);
}

function startAttack() {
    attackTimer = 0;
    currentState = State.ENEMY_ATTACK;
    maxiushka.x = boxX + (boxWidth / 2) - (maxiushka.soulWidth / 2);
    maxiushka.y = boxY + (boxHeight / 2) - (maxiushka.soulHeight / 2);
    maxiushkaSpeedX = 0;
    maxiushkaSpeedY = 0;
}

requestAnimationFrame(gameLoop);