// ----------------------------------------------------
// Matter.js Setup & Variables
// ----------------------------------------------------
const Engine = Matter.Engine,
    Render = Matter.Render,
    Runner = Matter.Runner,
    Composite = Matter.Composite,
    Composites = Matter.Composites,
    Constraint = Matter.Constraint,
    MouseConstraint = Matter.MouseConstraint,
    Mouse = Matter.Mouse,
    Body = Matter.Body,
    Bodies = Matter.Bodies,
    Vector = Matter.Vector;

const canvas = document.getElementById('puppet-canvas');
const ctx = canvas.getContext('2d');

let width = window.innerWidth;
let height = window.innerHeight;
canvas.width = width;
canvas.height = height;

// Create engine
const engine = Engine.create();
const world = engine.world;

// ----------------------------------------------------
// Rig Dimensions & Helpers
// ----------------------------------------------------
const group = Body.nextGroup(true); // Ensures ragdoll parts don't collide with each other

const torsoWidth = 60;
const torsoHeight = 110;
const headRadius = 45;

const armL1 = 90; // Upper arm length
const armL2 = 80; // Lower arm length
const armRadius = 16;

const legL1 = 110; // Upper leg length
const legL2 = 100; // Lower leg length
const legRadius = 18;

// Helper to create a limb bone
function createBone(x, y, length, radius) {
    return Bodies.capsule(x, y, radius * 2, length, {
        collisionFilter: { group: group },
        friction: 0.8,
        restitution: 0.1,
        render: { visible: false } // We'll custom render it
    });
}
// Note: Matter.js lacks a native capsule, so we use a chamfered rectangle
function createBoneBody(x, y, width, length) {
    return Bodies.rectangle(x, y, width, length, {
        collisionFilter: { group: group },
        chamfer: { radius: width / 2 },
        friction: 0.8,
        frictionAir: 0.01,
        restitution: 0.1,
        render: { visible: false }
    });
}

// Helper to pin two bodies together
function pin(bodyA, bodyB, offsetA, offsetB, stiffness = 0.9) {
    return Constraint.create({
        bodyA: bodyA,
        pointA: offsetA,
        bodyB: bodyB,
        pointB: offsetB,
        stiffness: stiffness,
        render: { visible: false }
    });
}

// ----------------------------------------------------
// Build the Ragdoll Hierarchy
// ----------------------------------------------------
const cx = width / 2;
const cy = height / 3;

// Torso
const torso = createBoneBody(cx, cy, torsoWidth, torsoHeight);

// Head
const head = Bodies.circle(cx, cy - torsoHeight / 2 - headRadius, headRadius, {
    collisionFilter: { group: group },
    frictionAir: 0.05,
    render: { visible: false }
});

// Neck
const neckJoint = pin(
    torso, head,
    { x: 0, y: -torsoHeight / 2 },
    { x: 0, y: headRadius }
);

// --- Left Arm ---
const lUpperArm = createBoneBody(cx - torsoWidth / 2 - armRadius, cy - torsoHeight / 2 + armRadius, armRadius * 2, armL1);
const lLowerArm = createBoneBody(cx - torsoWidth / 2 - armRadius, cy - torsoHeight / 2 + armRadius + armL1, armRadius * 2, armL2);

const lShoulder = pin(
    torso, lUpperArm,
    { x: -torsoWidth / 2, y: -torsoHeight / 2 + armRadius },
    { x: 0, y: -armL1 / 2 + armRadius }
);
const lElbow = pin(
    lUpperArm, lLowerArm,
    { x: 0, y: armL1 / 2 - armRadius },
    { x: 0, y: -armL2 / 2 + armRadius }
);

// --- Right Arm ---
const rUpperArm = createBoneBody(cx + torsoWidth / 2 + armRadius, cy - torsoHeight / 2 + armRadius, armRadius * 2, armL1);
const rLowerArm = createBoneBody(cx + torsoWidth / 2 + armRadius, cy - torsoHeight / 2 + armRadius + armL1, armRadius * 2, armL2);

const rShoulder = pin(
    torso, rUpperArm,
    { x: torsoWidth / 2, y: -torsoHeight / 2 + armRadius },
    { x: 0, y: -armL1 / 2 + armRadius }
);
const rElbow = pin(
    rUpperArm, rLowerArm,
    { x: 0, y: armL1 / 2 - armRadius },
    { x: 0, y: -armL2 / 2 + armRadius }
);

// --- Left Leg ---
const lUpperLeg = createBoneBody(cx - torsoWidth / 2 + legRadius, cy + torsoHeight / 2 + legRadius, legRadius * 2, legL1);
const lLowerLeg = createBoneBody(cx - torsoWidth / 2 + legRadius, cy + torsoHeight / 2 + legRadius + legL1, legRadius * 2, legL2);

const lHip = pin(
    torso, lUpperLeg,
    { x: -torsoWidth / 2 + legRadius, y: torsoHeight / 2 },
    { x: 0, y: -legL1 / 2 + legRadius }
);
const lKnee = pin(
    lUpperLeg, lLowerLeg,
    { x: 0, y: legL1 / 2 - legRadius },
    { x: 0, y: -legL2 / 2 + legRadius }
);

// --- Right Leg ---
const rUpperLeg = createBoneBody(cx + torsoWidth / 2 - legRadius, cy + torsoHeight / 2 + legRadius, legRadius * 2, legL1);
const rLowerLeg = createBoneBody(cx + torsoWidth / 2 - legRadius, cy + torsoHeight / 2 + legRadius + legL1, legRadius * 2, legL2);

const rHip = pin(
    torso, rUpperLeg,
    { x: torsoWidth / 2 - legRadius, y: torsoHeight / 2 },
    { x: 0, y: -legL1 / 2 + legRadius }
);
const rKnee = pin(
    rUpperLeg, rLowerLeg,
    { x: 0, y: legL1 / 2 - legRadius },
    { x: 0, y: -legL2 / 2 + legRadius }
);

const ragdoll = Composite.create({
    bodies: [
        torso, head,
        lUpperArm, lLowerArm, rUpperArm, rLowerArm,
        lUpperLeg, lLowerLeg, rUpperLeg, rLowerLeg
    ],
    constraints: [
        neckJoint,
        lShoulder, lElbow,
        rShoulder, rElbow,
        lHip, lKnee,
        rHip, rKnee
    ]
});

// Ground to catch the collapsing ragdoll
const ground = Bodies.rectangle(width / 2, height + 25, width * 2, 50, {
    isStatic: true,
    friction: 0.9
});
const wallLeft = Bodies.rectangle(-25, height / 2, 50, height * 2, { isStatic: true });
const wallRight = Bodies.rectangle(width + 25, height / 2, 50, height * 2, { isStatic: true });

Composite.add(world, [ragdoll, ground, wallLeft, wallRight]);

// ----------------------------------------------------
// Mouse Interaction
// ----------------------------------------------------
const mouse = Mouse.create(canvas);
const mouseConstraint = MouseConstraint.create(engine, {
    mouse: mouse,
    constraint: {
        stiffness: 0.2, // Elasticity of the drag
        render: { visible: false }
    }
});

// Keep track of hover state for cursor changes
let hoveredBody = null;
Matter.Events.on(mouseConstraint, 'mousemove', function (event) {
    const found = Matter.Query.point(Composite.allBodies(engine.world), event.mouse.position);
    if (found.length > 0 && !found[0].isStatic) {
        hoveredBody = found[0];
        canvas.style.cursor = 'grab';
    } else {
        hoveredBody = null;
        canvas.style.cursor = 'default';
    }
});

Matter.Events.on(mouseConstraint, 'startdrag', function () {
    canvas.style.cursor = 'grabbing';
});
Matter.Events.on(mouseConstraint, 'enddrag', function () {
    canvas.style.cursor = hoveredBody ? 'grab' : 'default';
});

Composite.add(world, mouseConstraint);

// ----------------------------------------------------
// Custom Flash-Style Renderer
// ----------------------------------------------------
function drawBoneSegment(ctx, body, width, thickness1, thickness2) {
    const pos = body.position;
    const angle = body.angle;
    const length = body.bounds.max.y - body.bounds.min.y; // rough approx, we know the original sizes
    // Actually, bounding box changes. We know the constraints hold the joints.

    // Better way: get the top and bottom edge based on rotation and length
    const h = (body.bounds.max.y - body.bounds.min.y) / 2;
    // Wait, body has exact vertices we could use, or we can just draw down the center axis.
    // Let's draw down the center axis of the body using its precise bounds.

    // The length of a capsule is approx the distance between the top and bottom circles
    // We can just use the body's transform.
    ctx.translate(pos.x, pos.y);
    ctx.rotate(angle);

    // The body's visual center is 0,0 now
    // Reconstruct the start and end points for drawing
    // We know the width used in createBoneBody was `width`, and length was `length`.
    const l = (body.area / width) - width; // approx original length
    const halfL = l / 2;

    // Draw Flash-style bone
    ctx.beginPath();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    let grad = ctx.createLinearGradient(0, -halfL, 0, halfL);
    grad.addColorStop(0, '#94a3b8');
    grad.addColorStop(1, '#64748b');

    ctx.strokeStyle = grad;
    // Taper the thickness if needed by drawing a polygon, 
    // but for simplicity with lines, we use a constant thickness for this segment
    ctx.lineWidth = width;

    // Shadow
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;

    ctx.moveTo(0, -halfL);
    ctx.lineTo(0, halfL);
    ctx.stroke();

    // Reset shadow
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    // Inner Highlight
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = Math.max(2, width - 8);
    ctx.moveTo(0, -halfL + 2);
    ctx.lineTo(0, halfL - 2);
    ctx.stroke();

    // Draw joint highlights at the ends
    ctx.fillStyle = '#cbd5e1';
    ctx.globalCompositeOperation = 'overlay';
    ctx.beginPath();
    ctx.arc(0, -halfL, width / 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, halfL, Math.max(2, width / 3 - 2), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    ctx.rotate(-angle);
    ctx.translate(-pos.x, -pos.y);
}

function drawHead(ctx, body) {
    ctx.beginPath();
    ctx.arc(body.position.x, body.position.y, headRadius, 0, Math.PI * 2);
    ctx.fillStyle = '#cbd5e1';

    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 6;
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#475569';
    ctx.stroke();

    // Draw a small visor/eyes based on rotation so we can see the head tilt
    ctx.translate(body.position.x, body.position.y);
    ctx.rotate(body.angle);
    ctx.beginPath();
    ctx.roundRect(-20, -10, 40, 16, 8);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    ctx.rotate(-body.angle);
    ctx.translate(-body.position.x, -body.position.y);
}

function drawFloor(ctx) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fillRect(0, height - 50, width, 50);
    ctx.beginPath();
    ctx.moveTo(0, height - 50);
    ctx.lineTo(width, height - 50);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 2;
    ctx.stroke();
}

// Start Runner
Runner.run(Runner.create(), engine);

// Render Loop
function animate() {
    ctx.clearRect(0, 0, width, height);

    drawFloor(ctx);

    // Draw all limbs
    drawBoneSegment(ctx, torso, torsoWidth);

    drawBoneSegment(ctx, lUpperLeg, legRadius * 2);
    drawBoneSegment(ctx, lLowerLeg, legRadius * 1.6);
    drawBoneSegment(ctx, rUpperLeg, legRadius * 2);
    drawBoneSegment(ctx, rLowerLeg, legRadius * 1.6);

    drawBoneSegment(ctx, lUpperArm, armRadius * 2);
    drawBoneSegment(ctx, lLowerArm, armRadius * 1.6);
    drawBoneSegment(ctx, rUpperArm, armRadius * 2);
    drawBoneSegment(ctx, rLowerArm, armRadius * 1.6);

    // Draw head last so it's on top
    drawHead(ctx, head);

    // Draw interaction connection if dragging
    if (mouseConstraint.body) {
        ctx.beginPath();
        ctx.moveTo(mouseConstraint.body.position.x, mouseConstraint.body.position.y);
        ctx.lineTo(mouseConstraint.mouse.position.x, mouseConstraint.mouse.position.y);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.beginPath();
        ctx.arc(mouseConstraint.mouse.position.x, mouseConstraint.mouse.position.y, 8, 0, Math.PI * 2);
        ctx.fillStyle = '#fde047';
        ctx.fill();
        ctx.shadowColor = '#fde047';
        ctx.shadowBlur = 10;
        ctx.fill();
        ctx.shadowBlur = 0;
    }

    requestAnimationFrame(animate);
}

animate();

// Resizing
window.addEventListener('resize', function () {
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width;
    canvas.height = height;

    Matter.Body.setPosition(ground, { x: width / 2, y: height + 25 });
    Matter.Body.setPosition(wallRight, { x: width + 25, y: height / 2 });
});
