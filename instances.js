import {BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute, InstancedMesh, Matrix4, Object3D} from 'three';

// Decode off the main thread before GPU upload so new textures never hitch or
// flash black frames. Avoids pulling Three's TextureLoader/ImageLoader/Loader.
export function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const fail = () => reject(Error('Image failed: ' + url));
    const finish = () => resolve(img);
    img.onerror = fail;
    img.src = url;
    if (img.decode) img.decode().then(finish, () => {
      if (img.complete && img.naturalWidth) finish();
      else fail();
    });
    else img.onload = finish;
  });
}

// Compact procedural geometries to avoid pulling PolyhedronGeometry,
// CircleGeometry, RingGeometry, Shape/Path and ExtrudeGeometry into three-core.
export function icosahedronGeo() {
  const t = (1 + Math.sqrt(5)) / 2, inv = 1 / Math.hypot(1, t);
  const v = [
    -1,t,0, 1,t,0, -1,-t,0, 1,-t,0,
    0,-1,t, 0,1,t, 0,-1,-t, 0,1,-t,
    t,0,-1, t,0,1, -t,0,-1, -t,0,1
  ];
  const f = [
    0,11,5, 0,5,1, 0,1,7, 0,7,10, 0,10,11,
    1,5,9, 5,11,4, 11,10,2, 10,7,6, 7,1,8,
    3,9,4, 3,4,2, 3,2,6, 3,6,8, 3,8,9,
    4,9,5, 2,4,11, 6,2,10, 8,6,7, 9,8,1
  ];
  const pos = new Float32Array(f.length * 3);
  for (let i = 0; i < f.length; i++) {
    const k = f[i] * 3;
    pos[i*3] = v[k] * inv; pos[i*3+1] = v[k+1] * inv; pos[i*3+2] = v[k+2] * inv;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export function ringGeo(inner, outer, segs) {
  const pos = [];
  const step = Math.PI * 2 / segs;
  for (let i = 0; i < segs; i++) {
    const a0 = i * step, a1 = (i + 1) * step;
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    if (inner <= 0) {
      pos.push(0, 0, 0, outer*c0, outer*s0, 0, outer*c1, outer*s1, 0);
    } else {
      pos.push(
        inner*c0, inner*s0, 0, outer*c0, outer*s0, 0, outer*c1, outer*s1, 0,
        inner*c0, inner*s0, 0, outer*c1, outer*s1, 0, inner*c1, inner*s1, 0
      );
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export function windowWallGeo(width, height, depth, cy, radius, segs = 36) {
  const hw = width / 2, hh = height / 2, hd = depth / 2, tau = Math.PI * 2;
  const angles = [];
  for (let i = 0; i < segs; i++) angles.push(i * tau / segs);
  for (const [cx, py] of [[hw, hh], [-hw, hh], [-hw, -hh], [hw, -hh]]) {
    let a = Math.atan2(py - cy, cx);
    if (a < 0) a += tau;
    angles.push(a);
  }
  angles.sort((a, b) => a - b);
  const ring = [];
  let prevA = -1, firstA = -1;
  for (const a of angles) {
    if (ring.length && (a - prevA < 1e-4 || tau - a + firstA < 1e-4)) continue;
    if (!ring.length) firstA = a;
    prevA = a;
    const dx = Math.cos(a), dy = Math.sin(a);
    const tx = dx > 1e-6 ? hw / dx : dx < -1e-6 ? -hw / dx : Infinity;
    const ty = dy > 1e-6 ? (hh - cy) / dy : dy < -1e-6 ? (-hh - cy) / dy : Infinity;
    const t = Math.min(tx, ty);
    ring.push({ix: radius*dx, iy: cy+radius*dy, ox: t*dx, oy: cy+t*dy, dx, dy});
  }
  const pos = [], norm = [];
  const push = (x, y, z, nx, ny, nz) => { pos.push(x, y, z); norm.push(nx, ny, nz); };
  const quad = (ax, ay, az, bx, by, bz, cx, cy2, cz, dx, dy, dz, nx, ny, nz) => {
    push(ax,ay,az,nx,ny,nz); push(bx,by,bz,nx,ny,nz); push(cx,cy2,cz,nx,ny,nz);
    push(ax,ay,az,nx,ny,nz); push(cx,cy2,cz,nx,ny,nz); push(dx,dy,dz,nx,ny,nz);
  };
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    // Front (+z) and back (-z) wall faces
    quad(a.ix,a.iy,hd, a.ox,a.oy,hd, b.ox,b.oy,hd, b.ix,b.iy,hd, 0,0,1);
    quad(a.ix,a.iy,-hd, b.ix,b.iy,-hd, b.ox,b.oy,-hd, a.ox,a.oy,-hd, 0,0,-1);
    // Smooth inward-facing circular reveal
    push(a.ix,a.iy,hd,-a.dx,-a.dy,0); push(b.ix,b.iy,hd,-b.dx,-b.dy,0); push(b.ix,b.iy,-hd,-b.dx,-b.dy,0);
    push(a.ix,a.iy,hd,-a.dx,-a.dy,0); push(b.ix,b.iy,-hd,-b.dx,-b.dy,0); push(a.ix,a.iy,-hd,-a.dx,-a.dy,0);
    // Outer rectangle edge
    const ex = b.ox - a.ox, ey = b.oy - a.oy, el = Math.hypot(ex, ey) || 1;
    quad(a.ox,a.oy,hd, a.ox,a.oy,-hd, b.ox,b.oy,-hd, b.ox,b.oy,hd, ey/el, -ex/el, 0);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(norm, 3));
  return g;
}

// 2D centripetal Catmull-Rom spline matching THREE.CatmullRomCurve3 on XZ,
// allowing Curve and CatmullRomCurve3 to be tree-shaken out of three-core.
export function makeSpline2D(pts, divisions = 200) {
  const l = pts.length;
  function sample(t, deriv, out) {
    const p = (l - 1) * t;
    let i = Math.floor(p), w = p - i;
    if (w === 0 && i === l - 1) { i = l - 2; w = 1; }
    else if (i < 0) { i = 0; w = 0; }
    else if (i > l - 2) { i = l - 2; w = 1; }
    const p1 = pts[i], p2 = pts[i + 1];
    const x0 = i > 0 ? pts[i - 1][0] : 2 * p1[0] - p2[0];
    const z0 = i > 0 ? pts[i - 1][1] : 2 * p1[1] - p2[1];
    const x3 = i + 2 < l ? pts[i + 2][0] : 2 * p2[0] - p1[0];
    const z3 = i + 2 < l ? pts[i + 2][1] : 2 * p2[1] - p1[1];
    let dt0 = Math.pow((p1[0] - x0) ** 2 + (p1[1] - z0) ** 2, .25);
    let dt1 = Math.pow((p2[0] - p1[0]) ** 2 + (p2[1] - p1[1]) ** 2, .25);
    let dt2 = Math.pow((x3 - p2[0]) ** 2 + (z3 - p2[1]) ** 2, .25);
    if (dt1 < 1e-4) dt1 = 1;
    if (dt0 < 1e-4) dt0 = dt1;
    if (dt2 < 1e-4) dt2 = dt1;
    const inv0 = 1 / dt0, inv1 = 1 / dt1, inv2 = 1 / dt2;
    const inv01 = 1 / (dt0 + dt1), inv12 = 1 / (dt1 + dt2);
    const tx1 = ((p1[0] - x0) * inv0 - (p2[0] - x0) * inv01 + (p2[0] - p1[0]) * inv1) * dt1;
    const tx2 = ((p2[0] - p1[0]) * inv1 - (x3 - p1[0]) * inv12 + (x3 - p2[0]) * inv2) * dt1;
    const tz1 = ((p1[1] - z0) * inv0 - (p2[1] - z0) * inv01 + (p2[1] - p1[1]) * inv1) * dt1;
    const tz2 = ((p2[1] - p1[1]) * inv1 - (z3 - p1[1]) * inv12 + (z3 - p2[1]) * inv2) * dt1;
    const cx2 = -3 * p1[0] + 3 * p2[0] - 2 * tx1 - tx2, cx3 = 2 * p1[0] - 2 * p2[0] + tx1 + tx2;
    const cz2 = -3 * p1[1] + 3 * p2[1] - 2 * tz1 - tz2, cz3 = 2 * p1[1] - 2 * p2[1] + tz1 + tz2;
    if (deriv) {
      const dx = tx1 + w * (2 * cx2 + 3 * w * cx3);
      const dz = tz1 + w * (2 * cz2 + 3 * w * cz3);
      const len = Math.hypot(dx, dz) || 1;
      out.x = dx / len; out.z = dz / len;
    } else {
      out.x = p1[0] + w * (tx1 + w * (cx2 + w * cx3));
      out.z = p1[1] + w * (tz1 + w * (cz2 + w * cz3));
    }
    return out;
  }
  const lengths = new Float32Array(divisions + 1);
  const tmp = {x: 0, z: 0};
  let px = pts[0][0], pz = pts[0][1], sum = 0;
  for (let k = 1; k <= divisions; k++) {
    sample(k / divisions, false, tmp);
    sum += Math.hypot(tmp.x - px, tmp.z - pz);
    lengths[k] = sum;
    px = tmp.x; pz = tmp.z;
  }
  function uToT(u) {
    const target = Math.max(0, Math.min(1, u)) * sum;
    let lo = 0, hi = divisions;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const diff = lengths[mid] - target;
      if (diff < 0) lo = mid + 1;
      else if (diff > 0) hi = mid - 1;
      else { hi = mid; break; }
    }
    let i = hi;
    if (i < 0) i = 0;
    if (lengths[i] === target) return i / divisions;
    if (i >= divisions) return 1;
    const segLen = lengths[i + 1] - lengths[i];
    return (i + (segLen > 0 ? (target - lengths[i]) / segLen : 0)) / divisions;
  }
  return {
    getLength: () => sum,
    getPointAt: (u, out = {x: 0, z: 0}) => sample(uToT(u), false, out),
    getTangentAt: (u, out = {x: 0, z: 0}) => sample(uToT(u), true, out)
  };
}

// Visitors and wildlife share the same drawing operations. Each group owns
// its buffers so updating one group never invalidates the other.
export function makeInstances(scene, defaultMaterial) {
  const pools = [];
  const origin = new Object3D(), piece = new Object3D();
  const world = new Matrix4(), color = new Color();
  const colors = new Map();

  function writeColor(m, i, tint) {
    let rgb = colors.get(tint);
    if (!rgb) {
      color.setHex(tint);
      rgb = [color.r, color.g, color.b];
      if (colors.size < 512) colors.set(tint, rgb);
    }
    const c = m.instanceColor.array, k = i * 3;
    c[k] = rgb[0]; c[k+1] = rgb[1]; c[k+2] = rgb[2];
  }

  function pool(name, geometry, capacity, material=defaultMaterial) {
    const m = new InstancedMesh(geometry, material, capacity);
    m.name = name;
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(DynamicDrawUsage);
    // Allocate and mark the colour buffer before the first render.
    m.setColorAt(0, color);
    m.instanceColor.setUsage(DynamicDrawUsage);
    m.count = 0;
    scene.add(m);
    pools.push(m);
    return m;
  }

  function pose(x,y,z,heading,scale=1,pitch=0,roll=0) {
    origin.position.set(x,y,z);
    origin.scale.setScalar(scale);
    origin.rotation.set(pitch,heading,roll,'YXZ');
    origin.updateMatrix();
  }

  function push(m,tint) {
    piece.updateMatrix();
    world.multiplyMatrices(origin.matrix,piece.matrix);
    const i = m.count++;
    m.instanceMatrix.array.set(world.elements, i * 16);
    writeColor(m, i, tint);
  }

  function part(m,x,y,z,w,h,d,tint,rx=0,ry=0,rz=0) {
    if (rx === 0 && ry === 0 && rz === 0) {
      // Fast path: origin.matrix * T(x,y,z) * S(w,h,d) directly into buffer.
      const o = origin.matrix.elements;
      const i = m.count++, k = i * 16, a = m.instanceMatrix.array;
      const o0 = o[0], o1 = o[1], o2 = o[2];
      const o4 = o[4], o5 = o[5], o6 = o[6];
      const o8 = o[8], o9 = o[9], o10 = o[10];
      a[k] = o0*w; a[k+1] = o1*w; a[k+2] = o2*w; a[k+3] = 0;
      a[k+4] = o4*h; a[k+5] = o5*h; a[k+6] = o6*h; a[k+7] = 0;
      a[k+8] = o8*d; a[k+9] = o9*d; a[k+10] = o10*d; a[k+11] = 0;
      a[k+12] = o0*x + o4*y + o8*z + o[12];
      a[k+13] = o1*x + o5*y + o9*z + o[13];
      a[k+14] = o2*x + o6*y + o10*z + o[14];
      a[k+15] = 1;
      writeColor(m, i, tint);
      return;
    }
    piece.position.set(x,y,z);
    piece.scale.set(w,h,d);
    piece.rotation.set(rx,ry,rz,'YXZ');
    push(m,tint);
  }

  function segment(m,x,y,z,u,v,w,r,tint,depth=1) {
    const dx = u - x, dy = v - y, dz = w - z;
    const len = Math.hypot(dx, dy, dz), inv = len ? 1 / len : 0;
    const nx = dx * inv, ny = dy * inv, nz = dz * inv;
    let m00, m10, m20, m01, m11, m21, m02, m12, m22;
    if (ny < -1 + 1e-8) {
      m00 = -1; m10 = 0; m20 = 0;
      m01 = 0; m11 = -1; m21 = 0;
      m02 = 0; m12 = 0; m22 = 1;
    } else {
      const s = 1 / (1 + ny);
      m00 = 1 - nx*nx*s; m10 = -nx; m20 = -nx*nz*s;
      m01 = nx; m11 = ny; m21 = nz;
      m02 = -nx*nz*s; m12 = -nz; m22 = 1 - nz*nz*s;
    }
    const sy = len + .002, sz = r * depth;
    const px = (x + u) * .5, py = (y + v) * .5, pz = (z + w) * .5;
    const o = origin.matrix.elements;
    const i = m.count++, k = i * 16, a = m.instanceMatrix.array;
    const o0 = o[0], o1 = o[1], o2 = o[2];
    const o4 = o[4], o5 = o[5], o6 = o[6];
    const o8 = o[8], o9 = o[9], o10 = o[10];
    a[k]    = (o0*m00 + o4*m10 + o8*m20) * r;
    a[k+1]  = (o1*m00 + o5*m10 + o9*m20) * r;
    a[k+2]  = (o2*m00 + o6*m10 + o10*m20) * r;
    a[k+3]  = 0;
    a[k+4]  = (o0*m01 + o4*m11 + o8*m21) * sy;
    a[k+5]  = (o1*m01 + o5*m11 + o9*m21) * sy;
    a[k+6]  = (o2*m01 + o6*m11 + o10*m21) * sy;
    a[k+7]  = 0;
    a[k+8]  = (o0*m02 + o4*m12 + o8*m22) * sz;
    a[k+9]  = (o1*m02 + o5*m12 + o9*m22) * sz;
    a[k+10] = (o2*m02 + o6*m12 + o10*m22) * sz;
    a[k+11] = 0;
    a[k+12] = o0*px + o4*py + o8*pz + o[12];
    a[k+13] = o1*px + o5*py + o9*pz + o[13];
    a[k+14] = o2*px + o6*py + o10*pz + o[14];
    a[k+15] = 1;
    writeColor(m, i, tint);
  }

  function begin() {
    for (const m of pools) m.count = 0;
  }
  function upload(attribute, count) {
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(0, count*attribute.itemSize);
    attribute.needsUpdate = true;
  }
  function finish() {
    for (const m of pools) {
      m.visible = m.count > 0;
      if (!m.visible) continue;
      upload(m.instanceMatrix,m.count);
      upload(m.instanceColor,m.count);
    }
  }
  return {pool,pose,part,segment,begin,finish};
}
