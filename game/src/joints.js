// FLUX FORGE :: joints :: authored source.
// Constraint solver, including guarded impulses on static anchors.

function anchorBody(x, y) {
  return { x, y, vx: 0, vy: 0, angle: 0, av: 0, invM: 0, invI: 0, static: true, anchor: true };
}

function worldPoint(body, local) {
  if (!local) return { x: body.x, y: body.y };
  const c = Math.cos(body.angle || 0);
  const s = Math.sin(body.angle || 0);
  return { x: body.x + local.x * c - local.y * s, y: body.y + local.x * s + local.y * c };
}

function pointVelocity(body, px, py) {
  if (body.static || body.anchor || typeof body.pointVelocity !== 'function') {
    return { vx: 0, vy: 0 };
  }
  return body.pointVelocity(px, py);
}

function applyIfPossible(body, fx, fy, px, py) {
  if (!body || typeof body.applyForce !== 'function') return;
  body.applyForce(fx, fy, px, py);
}

export class JointWorld {
  constructor() {
    this.joints = [];
  }

  clear() {
    this.joints.length = 0;
  }

  addRope(a, b, localA, localB, length, options) {
    const opts = options || {};
    const joint = {
      type: opts.rigid ? 'rod' : 'rope', a, b,
      la: localA || { x: 0, y: 0 }, lb: localB || { x: 0, y: 0 },
      length: length || 40, stiffness: opts.stiffness === undefined ? 0.85 : opts.stiffness,
      color: opts.color || '#d8b98a', width: opts.width || 3
    };
    this.joints.push(joint);
    return joint;
  }

  addSpring(a, b, localA, localB, rest, options) {
    const opts = options || {};
    const joint = {
      type: 'spring', a, b,
      la: localA || { x: 0, y: 0 }, lb: localB || { x: 0, y: 0 },
      length: rest || 60, stiffness: opts.stiffness === undefined ? 55 : opts.stiffness,
      damping: opts.damping === undefined ? 6 : opts.damping,
      color: opts.color || '#43e8ff', width: opts.width || 2
    };
    this.joints.push(joint);
    return joint;
  }

  addHinge(a, b, localA, localB, options) {
    const opts = options || {};
    const joint = {
      type: 'hinge', a, b,
      la: localA || { x: 0, y: 0 }, lb: localB || { x: 0, y: 0 },
      length: 0, stiffness: 1, color: opts.color || '#ffd36a',
      width: opts.width || 3, limit: opts.limit || Math.PI
    };
    this.joints.push(joint);
    return joint;
  }

  addAnchor(x, y) {
    return anchorBody(x, y);
  }

  step(dt, physics) {
    for (let i = 0; i < this.joints.length; i++) {
      const joint = this.joints[i];
      if (joint.type === 'spring') this.solveSpring(joint, dt);
      else this.solveDistance(joint, dt);
    }
    for (let i = this.joints.length - 1; i >= 0; i--) {
      const joint = this.joints[i];
      if (joint.broken) this.joints.splice(i, 1);
    }
  }

  solveDistance(joint, dt) {
    const a = joint.a;
    const b = joint.b;
    const pa = worldPoint(a, joint.la);
    const pb = worldPoint(b, joint.lb);
    let dx = pb.x - pa.x;
    let dy = pb.y - pa.y;
    let distance = Math.hypot(dx, dy);
    if (distance < 0.0001) {
      dx = 0;
      dy = 1;
      distance = 0.0001;
    }
    const nx = dx / distance;
    const ny = dy / distance;
    const isRope = joint.type === 'rope';
    if (isRope && distance <= joint.length) return;
    const error = distance - joint.length;
    const invA = a.invM || 0;
    const invB = b.invM || 0;
    const total = invA + invB;
    if (total <= 0) return;
    const correction = error / total * joint.stiffness;
    if (!a.static && !a.anchor) {
      a.x += nx * correction * invA;
      a.y += ny * correction * invA;
    }
    if (!b.static && !b.anchor) {
      b.x -= nx * correction * invB;
      b.y -= ny * correction * invB;
    }
    const va = pointVelocity(a, pa.x, pa.y);
    const vb = pointVelocity(b, pb.x, pb.y);
    const separating = (vb.vx - va.vx) * nx + (vb.vy - va.vy) * ny;
    if (separating > 0) {
      const impulse = separating / total * Math.min(1, joint.stiffness * 1.4);
      if (typeof a.applyImpulse === 'function') a.applyImpulse(nx * impulse * invA, ny * impulse * invA, pa.x, pa.y);
      if (typeof b.applyImpulse === 'function') b.applyImpulse(-nx * impulse * invB, -ny * impulse * invB, pb.x, pb.y);
    }
    if (error > joint.length * 3.4 && !a.static && !b.static) joint.broken = true;
  }

  solveSpring(joint, dt) {
    const a = joint.a;
    const b = joint.b;
    const pa = worldPoint(a, joint.la);
    const pb = worldPoint(b, joint.lb);
    const dx = pb.x - pa.x;
    const dy = pb.y - pa.y;
    const distance = Math.hypot(dx, dy) || 0.0001;
    const nx = dx / distance;
    const ny = dy / distance;
    const va = pointVelocity(a, pa.x, pa.y);
    const vb = pointVelocity(b, pb.x, pb.y);
    const relative = (vb.vx - va.vx) * nx + (vb.vy - va.vy) * ny;
    const magnitude = (distance - joint.length) * joint.stiffness + relative * joint.damping;
    const fx = nx * magnitude;
    const fy = ny * magnitude;
    applyIfPossible(a, fx * (a.mass || 1), fy * (a.mass || 1), pa.x, pa.y);
    applyIfPossible(b, -fx * (b.mass || 1), -fy * (b.mass || 1), pb.x, pb.y);
  }

  snapshot(physics) {
    const indexOf = new Map();
    for (let i = 0; i < physics.bodies.length; i++) indexOf.set(physics.bodies[i], i);
    return this.joints.map((joint) => ({
      type: joint.type,
      a: joint.a.anchor ? { anchor: [joint.a.x, joint.a.y] } : indexOf.get(joint.a),
      b: joint.b.anchor ? { anchor: [joint.b.x, joint.b.y] } : indexOf.get(joint.b),
      la: joint.la, lb: joint.lb, length: joint.length,
      stiffness: joint.stiffness, damping: joint.damping,
      color: joint.color, width: joint.width
    }));
  }

  restore(data, physics) {
    this.joints.length = 0;
    for (let i = 0; i < data.length; i++) {
      const d = data[i];
      const a = typeof d.a === 'number' ? physics.bodies[d.a] : this.addAnchor(d.a.anchor[0], d.a.anchor[1]);
      const b = typeof d.b === 'number' ? physics.bodies[d.b] : this.addAnchor(d.b.anchor[0], d.b.anchor[1]);
      if (!a || !b) continue;
      const options = { stiffness: d.stiffness, damping: d.damping, color: d.color, width: d.width };
      if (d.type === 'rope') this.addRope(a, b, d.la, d.lb, d.length, options);
      else if (d.type === 'rod') this.addRope(a, b, d.la, d.lb, d.length, Object.assign({ rigid: true }, options));
      else if (d.type === 'spring') this.addSpring(a, b, d.la, d.lb, d.length, options);
      else this.addHinge(a, b, d.la, d.lb, options);
    }
  }
}

export { worldPoint };
