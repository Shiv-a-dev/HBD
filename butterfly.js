/**
 * butterfly.js — Scientifically-accurate butterfly flight simulation
 *
 * Based on research into the cupping-and-clapping mechanism:
 *  1. Butterflies do NOT fly like birds or other insects (bees, flies).
 *  2. Their wings are concave/cup-shaped. During the UPSTROKE they clap
 *     together, trapping a pocket of air that is then expelled rearward
 *     as jet-like propulsion (thrust forward).
 *  3. During the DOWNSTROKE the broad wings push against the air below,
 *     providing weight support (lift) to defy gravity.
 *  4. When neither clapping nor downstroking, gravity wins and they DROP.
 *  5. The combination creates the characteristic "drop-and-bounce" or
 *     erratic fluttering pattern — never a smooth hover.
 *  6. The wing tips trace a figure-8 (infinity symbol) through each cycle.
 *  7. Their large wings serve as rudders for unpredictable direction changes
 *     — an evolved anti-predator strategy.
 *  8. Wing flexibility increases propulsion power by ~28%.
 */

const world = document.getElementById("butterfly-world");

const BUTTERFLY_COUNT = 2;
const EDGE_PADDING = 1200;
const butterflies = [];

/* Interaction tracking */
let mouseX = -1000;
let mouseY = -1000;
let isInteracting = false;

window.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
    isInteracting = true;
});

window.addEventListener('touchmove', (e) => {
    if (e.touches.length > 0) {
        mouseX = e.touches[0].clientX;
        mouseY = e.touches[0].clientY;
        isInteracting = true;
    }
}, { passive: true });

window.addEventListener('touchstart', (e) => {
    if (e.touches.length > 0) {
        mouseX = e.touches[0].clientX;
        mouseY = e.touches[0].clientY;
        isInteracting = true;
    }
}, { passive: true });

window.addEventListener('mouseleave', () => isInteracting = false);
window.addEventListener('touchend', () => isInteracting = false);
window.addEventListener('touchcancel', () => isInteracting = false);

/* Physics constants (tuned for visual appeal at screen-scale) */
const GRAVITY = 0.06;           // constant downward pull per ms
const CLAP_THRUST = 2.8;        // forward jet propulsion from cupping
const DOWNSTROKE_LIFT = 3.4;    // upward push from downstroke
const FLEX_BONUS = 1.28;        // 28% boost from wing flexibility
const DRAG_COEFFICIENT = 0.012; // air resistance on the slender body

let viewportWidth = window.innerWidth;
let viewportHeight = window.innerHeight;
let lastFrameTime = performance.now();

/* ── Utility helpers ────────────────────────────────────── */

function random(min, max) {
    return Math.random() * (max - min) + min;
}

function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}

function lerp(a, b, t) {
    return a + (b - a) * t;
}

function choose(items) {
    return items[Math.floor(random(0, items.length))];
}

function smootherStep(t) {
    return t * t * t * (t * (t * 6 - 15) + 10);
}

function cubicBezier(p0, p1, p2, p3, t) {
    const inv = 1 - t;
    const inv2 = inv * inv;
    const t2 = t * t;
    return {
        x: inv2 * inv * p0.x + 3 * inv2 * t * p1.x + 3 * inv * t2 * p2.x + t2 * t * p3.x,
        y: inv2 * inv * p0.y + 3 * inv2 * t * p1.y + 3 * inv * t2 * p2.y + t2 * t * p3.y
    };
}

/* ── Route generation ───────────────────────────────────── */

function makeContinuousRoute(startPoint, oldControlB = null) {
    const paddingX = viewportWidth * 0.15;
    const paddingY = viewportHeight * 0.15;

    // If no start point is provided, spawn safely inside the screen
    if (!startPoint || typeof startPoint !== "object") {
        startPoint = {
            x: random(paddingX, viewportWidth - paddingX),
            y: random(paddingY, viewportHeight - paddingY)
        };
    }

    // Target a new random point STRICTLY inside the screen so they NEVER fly out of view!
    const end = {
        x: random(paddingX, viewportWidth - paddingX),
        y: random(paddingY, viewportHeight - paddingY)
    };

    let controlA;
    if (oldControlB) {
        // C1 Continuous tangent! Guarantees the butterfly never takes a sharp/jagged turn.
        const tangentX = startPoint.x - oldControlB.x;
        const tangentY = startPoint.y - oldControlB.y;
        controlA = {
            x: startPoint.x + tangentX * 0.8,
            y: startPoint.y + tangentY * 0.8
        };
    } else {
        const centerPull = random(0.2, 0.8);
        const lift = random(-viewportHeight * 0.35, viewportHeight * 0.25);
        controlA = {
            x: clamp(lerp(startPoint.x, end.x, centerPull) + random(-300, 300), paddingX, viewportWidth - paddingX),
            y: clamp(lerp(startPoint.y, end.y, centerPull) + lift + random(-300, 300), paddingY, viewportHeight - paddingY)
        };
    }

    const centerPull2 = random(0.2, 0.8);
    const controlB = {
        x: clamp(lerp(startPoint.x, end.x, 1 - centerPull2) + random(-300, 300), paddingX, viewportWidth - paddingX),
        y: clamp(lerp(startPoint.y, end.y, 1 - centerPull2) + random(-300, 300), paddingY, viewportHeight - paddingY)
    };

    return { start: startPoint, controlA, controlB, end };
}

/* ── Butterfly class ────────────────────────────────────── */

class Butterfly {
    constructor(index) {
        this.element = document.createElement("div");
        this.element.className = "butterfly";

        this.image = document.createElement("img");
        this.image.src = "assets/realistic_butterfly.png";
        this.image.alt = "";

        this.element.appendChild(this.image);
        world.appendChild(this.element);
        this.element.style.transition = "opacity 280ms ease";

        /* Unique per-butterfly randomisation seeds */
        this.phase = random(0, Math.PI * 2);
        this.gustPhase = random(0, Math.PI * 2);
        this.figurePhase = random(0, Math.PI * 2);
        this.currentAngle = 0;
        this.sparkleTimer = random(0, 18);
        this.isRespawning = false;
        this.respawnTimer = null;

        this.resize(index);
        this.element.style.visibility = "hidden";
        this.isRespawning = false;
        // Start immediately without vanishing
        this.reset();
        this.element.style.visibility = "visible";
        this.isHidden = false;
    }

    resize(index = 0) {
        const viewportScale = clamp(viewportWidth / 1100, 0.72, 1.18);
        const sizeRoll = Math.random();
        let baseSize;

        if (index === 0) {
            // Guarantee one butterfly is consistently bigger
            baseSize = random(150, 185);
            this.depth = random(1.2, 1.4);
        } else if (sizeRoll > 0.65) {
            // 35% chance of medium butterflies
            baseSize = random(100, 130);
            this.depth = random(0.85, 1.1);
        } else {
            // 65% chance of small background butterflies
            baseSize = random(70, 100);
            this.depth = random(0.55, 0.8);
        }

        this.size = baseSize * viewportScale;
        this.element.style.width = `${this.size}px`;
        this.element.style.height = `${this.size}px`;
        this.element.style.opacity = "1";
        
        // Depth Effect: Blur butterflies that are out of focus
        // Focal point is at depth 1.0. Butterflies far away (< 1) or very close (> 1.2) get blurred.
        let blurPx = 0;
        if (this.depth < 0.8) blurPx = (0.8 - this.depth) * 6;
        else if (this.depth > 1.3) blurPx = (this.depth - 1.3) * 4;
        this.element.style.filter = blurPx > 0.2 ? `blur(${blurPx.toFixed(1)}px)` : "none";

        // Depth Effect: Z-Index Sorting
        // Small/far butterflies fly behind grass (z-index 10-25)
        // Large/close butterflies fly in front of grass (z-index 35-50)
        this.element.style.zIndex = this.depth < 1.0 ? `${Math.floor(random(10, 25))}` : `${Math.floor(random(35, 50))}`;
    }

    reset(startPoint = null, progress = 0) {
        if (this.respawnTimer) {
            clearTimeout(this.respawnTimer);
            this.respawnTimer = null;
        }

        this.route = makeContinuousRoute(startPoint);
        this.progress = progress;
        this.duration = random(3000, 8000) / this.depth; // Much faster movement
        this.isRespawning = false;
        this.isFadingOut = false;

        /* ── Scientific flight state ──────────────────── */

        // Velocities — separate axes for independent physics
        this.vx = 0;
        this.vy = 0;

        // Wing-beat cycle: a continuous oscillator
        this.wingCycle = random(0, Math.PI * 2);
        // Fast, but not extreme flapping speed
        this.wingFrequency = random(0.040, 0.065);

        // Figure-8 parameters (the infinity symbol traced by wing tips)
        this.figureWidth = random(22, 58);
        this.figureHeight = random(14, 42);

        // Erratic direction-change parameters (anti-predator jinking)
        this.nextJink = performance.now() + random(400, 1800);
        this.jinkAngle = 0;
        this.jinkDecay = 0;

        // Wind/meander
        this.windStrength = random(8, 28);
        this.meanderStrength = random(14, 40);

        // "String pull" — like being tugged on a thread
        this.stringPullX = 0;
        this.stringPullY = 0;

        // Direction butterfly is heading
        this.directionFlip = this.route.end.x < this.route.start.x ? -1 : 1;

        // Prepare to become visible, but wait until the first update()
        // sets the transform to prevent a 1-frame flash at old position.
        this.element.style.transition = "none";
        this.isHidden = true;
    }

    /**
     * Simulate the cupping-and-clapping wing cycle.
     *
     * The wing oscillates through a full cycle:
     *   Phase 0→π   : DOWNSTROKE → wings push air down → generates LIFT
     *   Phase π→2π  : UPSTROKE   → wings clap together → jet THRUST forward
     *
     * Between beats, gravity continuously pulls the butterfly down,
     * creating the characteristic "drop and bounce" pattern.
     */
    computeWingForces(delta, isGliding) {
        // Advance the wing oscillator depending on if we are actively flapping or gliding
        // When gliding, they don't stop completely, but flap at ~30% speed
        const actualFrequency = isGliding ? this.wingFrequency * 0.3 : this.wingFrequency;
        this.wingCycle += actualFrequency * delta;
        if (this.wingCycle > Math.PI * 2) {
            this.wingCycle -= Math.PI * 2;
        }

        const cycle = this.wingCycle;
        const isDownstroke = cycle < Math.PI;
        const isUpstroke = !isDownstroke;

        // Smooth envelope so forces aren't just on/off
        let liftForce = 0;
        let thrustForce = 0;

        if (isDownstroke) {
            // Downstroke: peak lift at cycle = π/2
            const envelope = Math.sin(cycle);  // 0→1→0 over 0→π
            liftForce = DOWNSTROKE_LIFT * envelope * this.depth;
        }

        if (isUpstroke) {
            // Upstroke: cupping-and-clapping propulsion, peaks at 3π/2
            const upPhase = cycle - Math.PI;
            const envelope = Math.sin(upPhase);  // 0→1→0 over π→2π
            thrustForce = CLAP_THRUST * envelope * FLEX_BONUS * this.depth;
        }

        return { liftForce, thrustForce, isDownstroke, isUpstroke, cycle };
    }

    /**
     * Erratic anti-predator jinking:
     * Butterflies evolved unpredictable movement to confuse predators.
     * We simulate this with sudden random direction changes.
     */
    maybeJink(time) {
        if (time > this.nextJink) {
            // Sudden change — like being tugged on a string
            this.jinkAngle = random(-60, 60) * (Math.PI / 180);
            this.jinkDecay = 1.0;
            this.stringPullX = random(-35, 35);
            this.stringPullY = random(-25, 25);
            this.nextJink = time + random(300, 1600);
        }

        // Decay the jink smoothly
        this.jinkDecay *= 0.96;
        this.stringPullX *= 0.94;
        this.stringPullY *= 0.94;
    }

    update(delta, time) {
        if (this.isRespawning) return;

        /* ── 0. Flap & Glide Mechanic (Eagle style) ── */
        // Sinewave that governs when the butterfly actively flaps vs when it coasts/glides
        const burstPhase = Math.sin(time * 0.0012 + this.phase);
        // Make gliding happen less often (only when sin > 0.6)
        const isGliding = burstPhase > 0.6;

        // Flight speed INCREASES when gliding (like a diving eagle)
        const speedModifier = isGliding ? 2.5 : 1.0;

        /* ── 1. Advance along the general route ──────── */
        if (this.progress >= 1) {
            // Endlessly chain routes! Using the previous controlB guarantees perfectly smooth, continuous curves!
            this.route = makeContinuousRoute(this.route.end, this.route.controlB);
            this.progress = 0;
            this.duration = random(3000, 8000) / this.depth; // Much faster movement
            this.progress += (delta / this.duration) * speedModifier;
        } else {
            this.progress += (delta / this.duration) * speedModifier;
        }

        const safeProgress = Math.min(this.progress, 0.999);
        const eased = smootherStep(safeProgress);
        const pathPoint = cubicBezier(
            this.route.start, this.route.controlA,
            this.route.controlB, this.route.end, eased
        );
        const nextPoint = cubicBezier(
            this.route.start, this.route.controlA,
            this.route.controlB, this.route.end,
            clamp(eased + 0.012, 0, 1)
        );

        // General heading vector along the route
        const routeDx = nextPoint.x - pathPoint.x;
        const routeDy = nextPoint.y - pathPoint.y;
        const routeAngle = Math.atan2(routeDy, routeDx);

        /* ── 2. Compute wing forces (the core science) ── */
        const wing = this.computeWingForces(delta, isGliding);

        // Apply GRAVITY (constant downward pull — butterfly is not aerodynamic)
        this.vy += GRAVITY * delta * 0.06;

        // Apply LIFT from downstroke (opposes gravity)
        this.vy -= wing.liftForce * delta * 0.04;

        // Apply THRUST from upstroke clap (pushes along heading direction)
        const thrustX = Math.cos(routeAngle + this.jinkAngle * this.jinkDecay);
        const thrustY = Math.sin(routeAngle + this.jinkAngle * this.jinkDecay);
        this.vx += thrustX * wing.thrustForce * delta * 0.025;
        this.vy += thrustY * wing.thrustForce * delta * 0.015;

        // Air drag on the slender non-aerodynamic body
        this.vx *= (1 - DRAG_COEFFICIENT * delta * 0.1);
        this.vy *= (1 - DRAG_COEFFICIENT * delta * 0.08);

        // Clamp velocities to avoid runaway
        this.vx = clamp(this.vx, -4, 4);
        this.vy = clamp(this.vy, -3.5, 3.5);

        /* ── 3. Anti-predator erratic jinking ────────── */
        this.maybeJink(time);

        /* ── 4. Ambient perturbations ────────────────── */
        // Restored realistic meandering and wind drift for authentic butterfly flight
        const meander = Math.sin(time * 0.0016 + this.phase) * this.meanderStrength * 0.8;
        const gust = Math.sin(time * 0.00045 + this.gustPhase) * this.windStrength * 0.6;
        const smallWobble = Math.sin(time * 0.004 + this.phase * 1.7) * 3.5;

        // Figure-8 traced by wingtips (infinity symbol pattern)
        const fig8Phase = time * 0.005 + this.figurePhase;
        const figureEightX = Math.sin(fig8Phase) * this.figureWidth * 0.7;
        const figureEightY = Math.sin(fig8Phase * 2) * this.figureHeight * 0.7;

        /* ── 4.5 Cursor / Touch interaction ─────────── */
        if (isInteracting) {
            const currentX = pathPoint.x + meander * 0.8 + this.stringPullX * 1.2;
            const currentY = pathPoint.y + smallWobble + this.stringPullY * 1.2;
            const dxCursor = currentX - mouseX;
            const dyCursor = currentY - mouseY;
            const distSq = dxCursor * dxCursor + dyCursor * dyCursor;
            const interactRadius = 300; 
            
            if (distSq < interactRadius * interactRadius) {
                const dist = Math.sqrt(distSq) || 1;
                const force = (interactRadius - dist) / interactRadius;
                
                // Repulsive force away from cursor
                this.stringPullX += (dxCursor / dist) * force * (delta * 0.6);
                this.stringPullY += (dyCursor / dist) * force * (delta * 0.6);
                
                // Speed up movement away
                this.vx += (dxCursor / dist) * force * (delta * 0.05);
                this.vy += (dyCursor / dist) * force * (delta * 0.05);
                
                // Panic jink
                if (Math.random() < 0.15) {
                    this.jinkAngle = (Math.random() - 0.5) * Math.PI;
                    this.jinkDecay = 1.0;
                }
            }
        }

        /* ── 5. Compose final position ───────────────── */
        // Global wind effect (slowly sways the entire swarm back and forth like a gentle breeze)
        const globalWindX = Math.sin(time * 0.00045) * 200;
        const globalWindY = Math.cos(time * 0.00055) * 100;

        // Combine the smooth Bezier core with organic meandering, random jinks, and global wind
        const x = pathPoint.x + meander * 0.8 + this.stringPullX * 1.2 + globalWindX;
        const y = pathPoint.y + smallWobble + this.stringPullY * 1.2 + globalWindY;

        /* ── 5b. Bounds check: vanish when far outside viewport ── */
        const margin = this.size + EDGE_PADDING * 2;
        if (x < -margin || x > viewportWidth + margin ||
            y < -margin || y > viewportHeight + margin) {
            this.vanishAndRespawn();
            return;
        }

        /* ── 6. Heading / rotation ───────────────────── */
        const dx = routeDx + this.vx * 0.5 + gust * 0.02;
        const dy = routeDy + this.vy * 0.8;
        const targetAngle = Math.atan2(dy, dx) * 180 / Math.PI;
        let angleDiff = targetAngle - this.currentAngle;
        while (angleDiff > 180) angleDiff -= 360;
        while (angleDiff < -180) angleDiff += 360;
        this.currentAngle += angleDiff * 0.065;

        /* ── 7. Visual wing animation (cupping & clapping) ── */

        // Wing scale oscillation: wings spread wide on downstroke, cup tight on upstroke
        // High intensity flapping visual, dialed back slightly from extreme
        const beatIntensity = wing.isDownstroke
            ? 1 + Math.sin(wing.cycle) * 0.18          // spread out = bigger
            : 1 - Math.sin(wing.cycle - Math.PI) * 0.16; // cup inward = smaller

        // Vertical squash during active flapping (body compresses with effort)
        const bodySquash = wing.isDownstroke
            ? 1 - Math.sin(wing.cycle) * 0.10
            : 1 + Math.sin(wing.cycle - Math.PI) * 0.06;

        // Bank angle: tilt into turns like a rudder
        const bank = clamp(
            angleDiff * 0.3
            + Math.sin(time * 0.002 + this.phase) * 6
            + this.jinkAngle * this.jinkDecay * 15,
            -38, 38
        );

        this.element.style.transform = `
            translate3d(${x}px, ${y}px, 0)
            rotate(${this.currentAngle + 90}deg)
            skewX(${bank}deg)
            scale(${beatIntensity * this.depth}, ${bodySquash * this.depth})
        `;

        /* ── 8. Sparkle trail ────────────────────────── */
        this.sparkleTimer += delta;
        if (this.sparkleTimer > 150) {
            createSparkle(x + this.size * 0.5, y + this.size * 0.5);
            this.sparkleTimer = 0;
        }

        // Always ensure visibility and 100% opacity
        if (this.isHidden) {
            this.element.style.visibility = "visible";
            this.isHidden = false;
            this.element.style.opacity = "1";
        }
    }

    vanishAndRespawn(overrideDelay = null) {
        if (this.isRespawning) return;

        this.isRespawning = true;
        this.element.style.visibility = "hidden";

        // Pick a fresh random side to re-enter from (always off-screen)
        const newSide = Math.floor(random(0, 4));
        const respawnDelay = overrideDelay !== null ? overrideDelay : random(500, 2000);

        this.respawnTimer = setTimeout(() => {
            this.reset(newSide, 0);
        }, respawnDelay);
    }
}

/* ── Sparkle particles ──────────────────────────────────── */

function createSparkle(x, y) {
    const sparkle = document.createElement("div");
    sparkle.className = "sparkle";
    sparkle.style.left = `${x}px`;
    sparkle.style.top = `${y}px`;
    world.appendChild(sparkle);

    setTimeout(() => {
        sparkle.remove();
    }, 900);
}

/* ── Animation loop ─────────────────────────────────────── */

function animate(time) {
    const delta = Math.min(48, time - lastFrameTime);
    lastFrameTime = time;

    butterflies.forEach((butterfly) => butterfly.update(delta, time));
    requestAnimationFrame(animate);
}

function setupButterflies() {
    if (!world) return;

    for (let index = 0; index < BUTTERFLY_COUNT; index++) {
        butterflies.push(new Butterfly(index));
    }

    requestAnimationFrame(animate);
}

window.addEventListener("resize", () => {
    viewportWidth = window.innerWidth;
    viewportHeight = window.innerHeight;
    // We intentionally DO NOT reset the butterflies here.
    // Resetting them on resize causes them to vanish/glitch constantly on mobile devices
    // because scrolling up/down shows/hides the URL bar, triggering a resize event!
    // The physics engine will naturally guide them out of bounds and respawn them using the new dimensions.
});

setupButterflies();
