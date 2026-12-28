'use strict'

// ---- 00_util.js ----
const TAU = Math.PI * 2
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
const hypot2 = (x, z) => Math.sqrt(x * x + z * z)
function angNorm(a) {
  while (a > Math.PI) a -= TAU
  while (a < -Math.PI) a += TAU
  return a
}
function yawOf(dx, dz) { return Math.atan2(dx, dz) }
function toLocal(dx, dz, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  return { x: dx * c - dz * s, z: dx * s + dz * c }
}
function toWorld(lx, lz, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  return { x: lx * c + lz * s, z: -lx * s + lz * c }
}
function quatYaw(q) {
  if (!q) return 0
  return Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.z * q.z))
}
function shapeHalfExtents(w, d, yaw) {
  const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw))
  return { x: w * 0.5 * c + d * 0.5 * s, z: w * 0.5 * s + d * 0.5 * c }
}
function computeIsHeavy(sp, kg) {
  if (kg > 55) return true
  const w = sp.width || 0, d = sp.depth || 0
  if (w >= 2.5 || d >= 2.5) return true
  if (sp.parts && sp.parts.length > 1) return true
  return false
}
function safeMove(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return { x: 0, z: 0 }
  const l = Math.hypot(x, z)
  if (l > 0.999999) return { x: x / l * 0.999999, z: z / l * 0.999999 }
  return { x, z }
}


// ---- 10_nav.js ----
function createNav(map, radius = 0.36) {
  const CS = 0.25
  const b = map.bounds
  const minX = b.minX - 0.5, minZ = b.minZ - 0.5
  const nx = Math.ceil((b.maxX + 0.5 - minX) / CS) + 1
  const nz = Math.ceil((b.maxZ + 0.5 - minZ) / CS) + 1

  // Polygon helpers (vertices in world XZ)
  function polyVerts(sh) {
    if (sh.vertices) return sh.vertices.map(v => ({ x: v.x, z: v.z }))
    if (sh.shape === 'box') {
      const cx = sh.center.x, cz = sh.center.z, hw = sh.width / 2, hd = sh.depth / 2, yaw = sh.yaw || 0
      return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([lx, lz]) => {
        const w = toWorld(lx, lz, yaw)
        return { x: cx + w.x, z: cz + w.z }
      })
    }
    return []
  }
  function pointInPoly(x, z, verts) {
    let inside = false
    for (let i = 0, j = verts.length - 1; i < verts.length; j = i++) {
      const xi = verts[i].x, zi = verts[i].z, xj = verts[j].x, zj = verts[j].z
      if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi + 1e-12) + xi)) inside = !inside
    }
    return inside
  }
  function distToSegSq(px, pz, ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az
    const l2 = dx * dx + dz * dz
    let t = l2 > 1e-12 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0
    t = clamp(t, 0, 1)
    const qx = ax + t * dx - px, qz = az + t * dz - pz
    return qx * qx + qz * qz
  }
  function pointPolySignedDist(x, z, verts) {
    // negative inside, positive outside
    let d2 = Infinity
    for (let i = 0, j = verts.length - 1; i < verts.length; j = i++) {
      const d = distToSegSq(x, z, verts[j].x, verts[j].z, verts[i].x, verts[i].z)
      if (d < d2) d2 = d
    }
    const d = Math.sqrt(d2)
    return pointInPoly(x, z, verts) ? -d : d
  }

  // Build surface polygons for a list of surface ids
  const surfById = new Map(map.surfaces.map(s => [s.id, s]))
  function surfContains(s, x, z) {
    if (s.shape === 'cylinder') return Math.hypot(x - s.center.x, z - s.center.z) <= s.radius
    if (s.shape === 'box') {
      const l = toLocal(x - s.center.x, z - s.center.z, s.yaw || 0)
      return Math.abs(l.x) <= s.width / 2 && Math.abs(l.z) <= s.depth / 2
    }
    if (s.shape === 'convexHull') return pointInPoly(x, z, s._verts)
    return false
  }
  for (const s of map.surfaces) if (s.shape === 'convexHull') s._verts = polyVerts(s)

  // Obstacles relevant per level
  const obstacles = map.obstacles
  function obsBoxVerts(o) {
    if (o._verts) return o._verts
    if (o.shape === 'box') {
      const hw = o.width / 2, hd = o.depth / 2, yaw = o.yaw || 0
      o._verts = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([lx, lz]) => {
        const w = toWorld(lx, lz, yaw)
        return { x: o.center.x + w.x, z: o.center.z + w.z }
      })
    } else if (o.shape === 'convexHull') {
      o._verts = (o.vertices || []).map(v => ({ x: v.x, z: v.z }))
    } else {
      // cylinder or fallback circle
      const r = o.radius || Math.max(o.width || 0.2, o.depth || 0.2) / 2
      const pts = []
      for (let k = 0; k < 12; k++) {
        const a = k / 12 * TAU
        pts.push({ x: o.center.x + Math.cos(a) * r, z: o.center.z + Math.sin(a) * r })
      }
      o._verts = pts
    }
    return o._verts
  }
  function obsSDF(o, x, z) {
    const v = obsBoxVerts(o)
    if (!v.length) return 999
    return pointPolySignedDist(x, z, v)
  }

  const stepConns = map.connections.filter(c => c.type === 'stair' || c.type === 'spiral' || c.type === 'slide')
  const stepPolys = stepConns.map(c => ({ id: c.id, polys: (c.steps || []).map(s => ({ s, v: polyVerts(s) })) }))

  // Levels from map.floors
  const levels = []
  for (const f of map.floors) {
    levels.push({ id: 'F' + f.floor, floorNum: f.floor, gy: f.groundY, surfIds: new Set(f.surfaceIds || []), extraPolys: [] })
  }
  // Intermediate platforms (like L1 st_095 at y=1.75)
  for (const c of map.connections) {
    if (c.type !== 'platform') continue
    const y = c.start.y
    if (Math.abs(c.toFloor - c.fromFloor) === 0) continue
    if (levels.some(L => Math.abs(L.gy - y) < 0.2)) continue
    const polys = []
    if (c.landing) polys.push({ shape: 'custom', v: polyVerts(c.landing) })
    for (const s of (c.steps || [])) polys.push({ shape: 'custom', v: polyVerts(s) })
    levels.push({ id: 'P_' + c.id, floorNum: null, gy: y, surfIds: new Set(), extraPolys: polys, onlyPolys: true })
  }
  levels.sort((a, b) => a.gy - b.gy)
  levels.forEach((L, i) => L.idx = i)

  const glassIds = []
  const glassIdx = new Map()
  for (const o of obstacles) if (o.glassId && !glassIdx.has(o.glassId)) { glassIdx.set(o.glassId, glassIds.length); glassIds.push(o.glassId) }

  const HASH = 2.0
  const hkey = (gx, gz) => (gx + 512) * 2048 + (gz + 512)
  function buildHash(boxes) {
    const m = new Map()
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i]
      const gx0 = Math.floor(b.x0 / HASH), gx1 = Math.floor(b.x1 / HASH)
      const gz0 = Math.floor(b.z0 / HASH), gz1 = Math.floor(b.z1 / HASH)
      for (let gx = gx0; gx <= gx1; gx++) for (let gz = gz0; gz <= gz1; gz++) {
        const k = hkey(gx, gz)
        let arr = m.get(k)
        if (!arr) { arr = []; m.set(k, arr) }
        arr.push(i)
      }
    }
    return m
  }
  function sdfBoxes(boxes, hash, x, z, rad, brokenMask) {
    const k = hkey(Math.floor(x / HASH), Math.floor(z / HASH))
    const arr = hash.get(k)
    if (!arr) return 999
    let best = 999
    for (let j = 0; j < arr.length; j++) {
      const b = boxes[arr[j]]
      if (b.gbit && (b.gbit & ~brokenMask) === 0) continue
      if (x < b.x0 - rad || x > b.x1 + rad || z < b.z0 - rad || z > b.z1 + rad) continue
      const d = obsSDF(b.o || b, x, z)
      if (d < best) best = d
    }
    return best
  }
  function inSurfNear(L, x, z) {
    const ix = Math.floor((x - minX) / CS), iz = Math.floor((z - minZ) / CS)
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const jx = ix + dx, jz = iz + dz
      if (jx < 0 || jz < 0 || jx >= nx || jz >= nz || !L.inSurf[jz * nx + jx]) return false
    }
    return true
  }
  function clearSolidAt(L, x, z, brokenMask) {
    const k = hkey(Math.floor(x / HASH), Math.floor(z / HASH))
    const arr = L.allHash.get(k)
    if (!arr) return 999
    let best = 999
    for (let j = 0; j < arr.length; j++) {
      const b = L.allBoxes[arr[j]]
      if (b.isStep) continue
      if (b.gbit && (b.gbit & ~(brokenMask || 0)) === 0) continue
      if (x < b.x0 - 0.9 || x > b.x1 + 0.9 || z < b.z0 - 0.9 || z > b.z1 + 0.9) continue
      const d = obsSDF(b.o || b, x, z)
      if (d < best) best = d
    }
    return best
  }
  function clearAt(L, x, z, brokenMask) {
    return sdfBoxes(L.allBoxes, L.allHash, x, z, 0.9, brokenMask || 0)
  }
  function isPosFree(L, x, z, brokenMask, rad, circles) {
    if (!inSurfNear(L, x, z)) return false
    if (clearAt(L, x, z, brokenMask) < rad) return false
    if (circles) {
      for (let i = 0; i < circles.length; i++) {
        const c = circles[i]
        if (Math.hypot(x - c.x, z - c.z) < c.r + rad) return false
      }
    }
    return true
  }

  for (const L of levels) {
    const n = nx * nz
    L.base = new Uint8Array(n)
    L.gbits = new Uint32Array(n)
    L.inSurf = new Uint8Array(n)
    L.clearArr = new Float32Array(n)
    L.surfs = L.surfIds.size ? map.surfaces.filter(s => L.surfIds.has(s.id)) : []
    L.extraPolysV = (L.extraPolys || []).map(p => p.v)

    const allBoxes = []
    for (const o of obstacles) {
      if (o.type === 'stairCore' || o.type === 'doorFrame') continue
      if (o.bottomY >= L.gy + 1.5 || o.topY <= L.gy + 0.13) continue
      const v = obsBoxVerts(o)
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity
      for (const p of v) { if (p.x < x0) x0 = p.x; if (p.z < z0) z0 = p.z; if (p.x > x1) x1 = p.x; if (p.z > z1) z1 = p.z }
      allBoxes.push({ o, x0, z0, x1, z1, gbit: o.glassId != null ? (1 << glassIdx.get(o.glassId)) : 0 })
    }
    for (const sc of stepPolys) {
      for (const sp of sc.polys) {
        const s = sp.s, v = sp.v
        if (s.topY <= L.gy + 0.12 || s.bottomY >= L.gy + 1.45) continue
        let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity
        for (const p of v) { if (p.x < x0) x0 = p.x; if (p.z < z0) z0 = p.z; if (p.x > x1) x1 = p.x; if (p.z > z1) z1 = p.z }
        allBoxes.push({ o: { _verts: v }, x0, z0, x1, z1, gbit: 0, isStep: true })
      }
    }
    L.allBoxes = allBoxes
    L.allHash = buildHash(allBoxes)

    for (let iz = 0; iz < nz; iz++) {
      const z = minZ + (iz + 0.5) * CS
      for (let ix = 0; ix < nx; ix++) {
        const x = minX + (ix + 0.5) * CS
        const idx = iz * nx + ix
        let inS = false
        for (const s of L.surfs) {
          if (s.topY !== undefined && Math.abs(s.topY - L.gy) > 0.12 && !(L.gy < 0.5 && (s.material === 'truck' || s.material === 'ramp' || s.material === 'cushion'))) continue
          if (surfContains(s, x, z)) { inS = true; break }
        }
        if (!inS && L.extraPolysV.length) {
          for (const v of L.extraPolysV) if (pointInPoly(x, z, v)) { inS = true; break }
        }
        L.inSurf[idx] = inS ? 1 : 0
        const d = inS ? sdfBoxes(allBoxes, L.allHash, x, z, 0.9, 0) : -1
        L.clearArr[idx] = d
        if (d < 0) L.base[idx] = 1
      }
    }
  }

  // Connections between levels for portal graph
  const conns = []
  for (const c of map.connections) {
    if (!c.centerline || c.centerline.length < 2) continue
    if (c.type === 'platform') continue
    const i0 = nearestLevelIdx(c.start.y, c.start.x, c.start.z)
    const i1 = nearestLevelIdx(c.end.y, c.end.x, c.end.z)
    conns.push({ id: c.id, type: c.type, c, a: { lvl: i0, x: c.start.x, y: c.start.y, z: c.start.z }, b: { lvl: i1, x: c.end.x, y: c.end.y, z: c.end.z } })
  }

  function nearestLevelIdx(y, x, z) {
    let best = 0, bd = Infinity
    for (const L of levels) {
      const dy = Math.abs(L.gy - y)
      const d = dy * 4
      if (d < bd) { bd = d; best = L.idx }
    }
    return best
  }

  function isPosFreeCached(L, ix, iz, brokenMask, need, circles) {
    if (ix < 0 || iz < 0 || ix >= nx || iz >= nz) return false
    const idx = iz * nx + ix
    if (!L.inSurf[idx]) return false
    const x = minX + (ix + 0.5) * CS, z = minZ + (iz + 0.5) * CS
    if ((L.gbits[idx] & ~brokenMask) !== 0) {
      if (clearAt(L, x, z, brokenMask) < need) return false
    } else if (L.clearArr[idx] < need) return false
    if (circles) {
      for (let k = 0; k < circles.length; k++) {
        const c = circles[k]
        const r = c.r + need
        if ((x - c.x) * (x - c.x) + (z - c.z) * (z - c.z) < r * r) return false
      }
    }
    return true
  }
  function cellBlocked(L, ix, iz, brokenMask, circles, extraR) {
    return !isPosFreeCached(L, ix, iz, brokenMask, extraR != null ? extraR : radius, circles)
  }

  function worldFree(L, x, z, brokenMask = 0, circles = null, radOverride = null) {
    return isPosFree(L, x, z, brokenMask, radOverride != null ? radOverride : radius, circles)
  }

  function snapCell(L, x, z, brokenMask, circles, rad) {
    const need = rad != null ? rad : radius
    const ix0 = clamp(Math.floor((x - minX) / CS), 0, nx - 1)
    const iz0 = clamp(Math.floor((z - minZ) / CS), 0, nz - 1)
    if (isPosFree(L, minX + (ix0 + 0.5) * CS, minZ + (iz0 + 0.5) * CS, brokenMask, need, circles)) return [ix0, iz0]
    for (let r = 1; r <= 16; r++) {
      let best = null, bd = Infinity
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue
          const ix = ix0 + dx, iz = iz0 + dz
          if (ix < 0 || iz < 0 || ix >= nx || iz >= nz) continue
          const wx = minX + (ix + 0.5) * CS, wz = minZ + (iz + 0.5) * CS
          if (!isPosFree(L, wx, wz, brokenMask, need, circles)) continue
          const d = (wx - x) * (wx - x) + (wz - z) * (wz - z)
          if (d < bd) { bd = d; best = [ix, iz] }
        }
      }
      if (best) return best
    }
    for (let r = 1; r <= 20; r++) {
      let best = null, bd = Infinity
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        const ix = ix0 + dx, iz = iz0 + dz
        if (ix < 0 || iz < 0 || ix >= nx || iz >= nz) continue
        const wx = minX + (ix + 0.5) * CS, wz = minZ + (iz + 0.5) * CS
        if (!isPosFree(L, wx, wz, brokenMask, need * 0.85, null)) continue
        const d = (wx - x) * (wx - x) + (wz - z) * (wz - z)
        if (d < bd) { bd = d; best = [ix, iz] }
      }
      if (best) return best
    }
    return [ix0, iz0]
  }

  function ixOut(ix, iz) { return ix < 0 || iz < 0 || ix >= nx || iz >= nz }
  class MinHeap {
    constructor() { this.k = []; this.v = [] }
    push(key, val) {
      const k = this.k, v = this.v
      k.push(key); v.push(val)
      let i = k.length - 1
      while (i > 0) {
        const p = (i - 1) >> 1
        if (k[p] <= k[i]) break
        const tk = k[p]; k[p] = k[i]; k[i] = tk
        const tv = v[p]; v[p] = v[i]; v[i] = tv
        i = p
      }
    }
    pop() {
      const k = this.k, v = this.v
      const top = v[0]
      const lk = k.pop(), lv = v.pop()
      if (k.length) {
        k[0] = lk; v[0] = lv
        let i = 0
        for (;;) {
          let l = i * 2 + 1, r = l + 1, m = i
          if (l < k.length && k[l] < k[m]) m = l
          if (r < k.length && k[r] < k[m]) m = r
          if (m === i) break
          const tk = k[m]; k[m] = k[i]; k[i] = tk
          const tv = v[m]; v[m] = v[i]; v[i] = tv
          i = m
        }
      }
      return top
    }
    get size() { return this.k.length }
  }

  const doorPortalsByLevel = levels.map(() => [])
  for (const p of map.passages || []) {
    if (p.type !== 'door') continue
    let li = 0, bd = Infinity
    for (const L of levels) { const d = Math.abs(L.gy - (p.start.y || 0)); if (d < bd) { bd = d; li = L.idx } }
    const L = levels[li]
    let mid
    if (p.points && p.points.length >= 3) mid = p.points[Math.floor(p.points.length / 2)]
    else mid = { x: (p.start.x + p.end.x) / 2, z: (p.start.z + p.end.z) / 2 }
    const dx = p.end.x - p.start.x, dz = p.end.z - p.start.z, dl = Math.hypot(dx, dz) || 1
    doorPortalsByLevel[li].push({
      mid: { x: mid.x, z: mid.z },
      nx: -dz / dl, nz: dx / dl,
      sx: p.start.x, sz: p.start.z, ex: p.end.x, ez: p.end.z,
      w: p.clearWidth || dl
    })
  }

  function segSegIntersect(ax, az, bx, bz, cx, cz, dx, dz) {
    const rX = bx - ax, rZ = bz - az, sX = dx - cx, sZ = dz - cz
    const den = rX * sZ - rZ * sX
    if (Math.abs(den) < 1e-9) return null
    const t = ((cx - ax) * sZ - (cz - az) * sX) / den
    const u = ((cx - ax) * rZ - (cz - az) * rX) / den
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return t
    return null
  }

  function insertDoorWaypoints(L, raw, brokenMask, hardC, navRad) {
    const doors = doorPortalsByLevel[L.idx]
    if (!doors.length || raw.length < 2) return raw
    const insertions = []
    for (const d of doors) {
      for (let i = 0; i < raw.length - 1; i++) {
        const t = segSegIntersect(raw[i].x, raw[i].z, raw[i + 1].x, raw[i + 1].z, d.sx, d.sz, d.ex, d.ez)
        if (t !== null) {
          // compute local direction through door
          const pdx = raw[i + 1].x - raw[i].x, pdz = raw[i + 1].z - raw[i].z
          const s = (pdx * d.nx + pdz * d.nz) >= 0 ? 1 : -1
          insertions.push({ idx: i, t, d, s })
          break // one crossing point per door (first)
        }
      }
    }
    if (!insertions.length) return raw
    insertions.sort((a, b) => (a.idx - b.idx) || (b.t - a.t)) // descending idx so splice from later first
    const out = raw.slice()
    for (const ins of insertions) {
      const d = ins.d
      const ux = d.nx * ins.s, uz = d.nz * ins.s
      const dd = Math.min(0.8, d.w * 0.38)
      const pre = { x: d.mid.x - ux * dd, z: d.mid.z - uz * dd }
      const mid = { x: d.mid.x, z: d.mid.z }
      const post = { x: d.mid.x + ux * dd, z: d.mid.z + uz * dd }
      const list = []
      if (isPosFree(L, pre.x, pre.z, brokenMask, 0.34, hardC)) list.push(pre)
      list.push(mid)
      if (isPosFree(L, post.x, post.z, brokenMask, 0.34, hardC)) list.push(post)
      out.splice(ins.idx + 1, 0, ...list)
    }
    return out
  }

  // Reusable typed arrays per level for A*
  for (const L of levels) {
    L.gScore = new Float32Array(nx * nz)
    L.parent = new Int32Array(nx * nz)
    L.stamp = new Int32Array(nx * nz)
    L.closed = new Int32Array(nx * nz)
    L._stamp = 1
  }

  function astar(L, sx, sz, gx, gz, opts = {}) {
    const brokenMask = opts.brokenMask || 0
    const circles = opts.circles || null
    const navRad = opts.radius != null ? opts.radius : radius
    const hardC = opts.hardCircles ? opts.hardCircles.map(h => ({ x: h.x, z: h.z, r: Math.max(0.05, h.r - navRad) })) : null
    let nearC = null
    if (circles && circles.length) {
      const pad = 1.8
      const x0 = Math.min(sx, gx) - pad, x1 = Math.max(sx, gx) + pad, z0 = Math.min(sz, gz) - pad, z1 = Math.max(sz, gz) + pad
      nearC = circles.filter(c => c.x >= x0 && c.x <= x1 && c.z >= z0 && c.z <= z1)
      if (nearC.length > 14) {
        const mx = (sx + gx) / 2, mz = (sz + gz) / 2
        nearC.sort((a, b) => ((a.x - mx) ** 2 + (a.z - mz) ** 2) - ((b.x - mx) ** 2 + (b.z - mz) ** 2))
        nearC = nearC.slice(0, 14)
      }
      if (!nearC.length) nearC = null
    }
    let [six, siz] = snapCell(L, sx, sz, brokenMask, hardC, navRad)
    let [gix, giz] = snapCell(L, gx, gz, brokenMask, hardC, navRad)
    const start = siz * nx + six, goal = giz * nx + gix
    if (start === goal) return [{ x: minX + (six + 0.5) * CS, z: minZ + (siz + 0.5) * CS }, { x: gx, z: gz }]

    L._stamp++
    const st = L._stamp
    const gs = L.gScore, par = L.parent, stamps = L.stamp, closed = L.closed
    const heap = new MinHeap()
    gs[start] = 0; par[start] = -1; stamps[start] = st; closed[start] = 0
    const hx0 = gix * CS, hz0 = giz * CS
    const h0 = Math.hypot(six - gix, siz - giz)
    heap.push(h0, start)

    const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41421356], [1, -1, 1.41421356], [-1, 1, 1.41421356], [-1, -1, 1.41421356]]
    let found = false, iter = 0
    const maxIter = opts.maxIter || 16000
    while (heap.size && iter++ < maxIter) {
      const cur = heap.pop()
      if (closed[cur] === st) continue
      closed[cur] = st; stamps[cur] = st
      if (cur === goal) { found = true; break }
      const cx = cur % nx, cz = (cur / nx) | 0
      for (let d = 0; d < 8; d++) {
        const dx = DIRS[d][0], dz = DIRS[d][1], cost = DIRS[d][2]
        const nx2 = cx + dx, nz2 = cz + dz
        if (ixOut(nx2, nz2) || !isPosFreeCached(L, nx2, nz2, brokenMask, navRad, hardC)) continue
        if (dx !== 0 && dz !== 0) {
          if (ixOut(cx + dx, cz) || ixOut(cx, cz + dz) || !isPosFreeCached(L, cx + dx, cz, brokenMask, navRad, hardC) || !isPosFreeCached(L, cx, cz + dz, brokenMask, navRad, hardC)) continue
        }
        const ni = nz2 * nx + nx2
        if (closed[ni] === st) continue
        const clr = L.clearArr[ni]
        let soft = clr < 0.8 ? (0.8 - clr) * 4.0 : 0
        if (nearC) {
          const wx2 = minX + (nx2 + 0.5) * CS, wz2 = minZ + (nz2 + 0.5) * CS
          for (let ci = 0; ci < nearC.length; ci++) {
            const cc = nearC[ci]
            const d2 = (wx2 - cc.x) * (wx2 - cc.x) + (wz2 - cc.z) * (wz2 - cc.z)
            const rr = cc.r + 0.35
            if (d2 < rr * rr) soft += (cc.cost || 8) * (1 - d2 / (rr * rr) * 0.5)
          }
        }
        const ng = gs[cur] + cost + soft
        if (stamps[ni] !== st || ng < gs[ni] - 1e-6) {
          stamps[ni] = st; gs[ni] = ng; par[ni] = cur
          const ex = nx2 - gix, ez = nz2 - giz
          const h = Math.sqrt(ex * ex + ez * ez) * 1.01
          heap.push(ng + h, ni)
        }
      }
    }
    if (!found) return null
    let raw = []
    let c = goal
    while (c !== -1) {
      raw.push({ x: minX + ((c % nx) + 0.5) * CS, z: minZ + (((c / nx) | 0) + 0.5) * CS })
      c = par[c]
    }
    raw.reverse()
    if (isPosFree(L, sx, sz, brokenMask, navRad, null)) raw[0] = { x: sx, z: sz }
    if (isPosFree(L, gx, gz, brokenMask, navRad, null)) raw[raw.length - 1] = { x: gx, z: gz }

    raw = insertDoorWaypoints(L, raw, brokenMask, hardC, navRad)
    // Smooth with line of sight on static grid (+ circles optionally)
    const los = (a, b) => {
      const dist = Math.hypot(b.x - a.x, b.z - a.z)
      const steps = Math.max(1, Math.ceil(dist / 0.12))
      for (let i = 1; i <= steps; i++) {
        const t = i / steps
        const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t
        if (!isPosFree(L, x, z, brokenMask, Math.min(Math.max(navRad, 0.40), 0.58), hardC)) return false
      }
      return true
    }
    const out = [raw[0]]
    let i = 0
    while (i < raw.length - 1) {
      let j = raw.length - 1
      for (; j > i + 1; j--) if (los(raw[i], raw[j])) break
      out.push(raw[j])
      i = j
    }
    return out
  }

  function pathLen(pts) {
    let s = 0
    for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z)
    return s
  }

  // Portal graph: portal nodes per connection endpoint on its level
  const portalsByLevel = levels.map(() => [])
  const connEdges = []
  for (const cn of conns) {
    const pa = { id: portalsByLevel[cn.a.lvl].length, lvl: cn.a.lvl, x: cn.a.x, z: cn.a.z }
    const pb = { id: portalsByLevel[cn.b.lvl].length, lvl: cn.b.lvl, x: cn.b.x, z: cn.b.z }
    portalsByLevel[cn.a.lvl].push(pa)
    portalsByLevel[cn.b.lvl].push(pb)
    const len = pathLen(cn.c.centerline)
    let factor = 1.35
    if (cn.type === 'spiral') factor = 1.5
    if (cn.type === 'slide') factor = 1.35
    connEdges.push({ cn, pa: { lvl: cn.a.lvl, localId: pa.id, p: pa }, pb: { lvl: cn.b.lvl, localId: pb.id, p: pb }, cost: len * factor })
  }

  const pairCache = new Map()
  function cachedLevelPath(lvl, ax, az, bx, bz, brokenMask) {
    const L = levels[lvl]
    const [aix, aiz] = snapCell(L, ax, az, brokenMask, null)
    const [bix, biz] = snapCell(L, bx, bz, brokenMask, null)
    const key = lvl + ':' + aiz * nx + aix + '>' + biz * nx + bix + ':' + brokenMask
    if (pairCache.has(key)) return pairCache.get(key)
    const p = astar(L, ax, az, bx, bz, { brokenMask })
    pairCache.set(key, p)
    if (pairCache.size > 4000) pairCache.clear()
    return p
  }

  function levelForPos(x, y, z, fallbackFloor) {
    // Prefer levels where groundY matches y and point is in surfaces
    let best = -1, bestScore = Infinity
    for (const L of levels) {
      const dy = Math.abs(L.gy - y)
      if (dy > 1.6) continue
      let sc = dy * 10
      // sample walkable surface membership
      let inS = false
      for (const s of L.surfs) if (surfContains(s, x, z)) { inS = true; break }
      if (!inS && L.extraPolysV.length) for (const v of L.extraPolysV) if (pointInPoly(x, z, v)) { inS = true; break }
      if (!inS) sc += 25
      if (fallbackFloor != null && L.floorNum === fallbackFloor) sc -= 2
      if (sc < bestScore) { bestScore = sc; best = L.idx }
    }
    if (best === -1) return nearestLevelIdx(y, x, z)
    return best
  }

  // Full multi-level route: returns array of segments:
  // { kind: 'walk', lvl, pts: [{x,z}...] } and { kind: 'conn', connId, pts: [{x,y,z}...] }
  function findRoute(sx, sy, sz, gx, gy, gz, opts = {}) {
    const brokenMask = opts.brokenMask || 0
    const circles = opts.circles || null
    const sLvl = opts.sLevel != null ? opts.sLevel : levelForPos(sx, sy, sz, opts.sFloor)
    const gLvl = opts.gLevel != null ? opts.gLevel : levelForPos(gx, gy, gz, opts.gFloor)

    if (sLvl === gLvl) {
      const p = astar(levels[sLvl], sx, sz, gx, gz, { brokenMask, circles })
      if (!p) return null
      return [{ kind: 'walk', lvl: sLvl, pts: p }]
    }

    // Build small graph of nodes: start (id 0), goal (id 1), portals
    // Simpler: run Dijkstra over states [start, goal, ...portalNodes] where portal identity includes level + localId
    const allP = []
    for (const cn of connEdges) {
      allP.push({ lvl: cn.pa.lvl, lid: cn.pa.localId, x: cn.pa.p.x, z: cn.pa.p.z, key: cn.pa.lvl + ':' + cn.pa.localId })
      allP.push({ lvl: cn.pb.lvl, lid: cn.pb.localId, x: cn.pb.p.x, z: cn.pb.p.z, key: cn.pb.lvl + ':' + cn.pb.localId })
    }
    // dedupe by key (each endpoint belongs to one connection so no dup unless shared coordinates)
    const nodeMap = new Map()
    nodeMap.set('S', { key: 'S', x: sx, z: sz, lvl: sLvl })
    nodeMap.set('G', { key: 'G', x: gx, z: gz, lvl: gLvl })
    for (const p of allP) if (!nodeMap.has(p.key)) nodeMap.set(p.key, p)
    const keys = [...nodeMap.keys()]
    const adj = new Map(keys.map(k => [k, []]))

    const hasC = !!(circles && circles.length)
    function linkSameLevel(ka, kb) {
      const na = nodeMap.get(ka), nb = nodeMap.get(kb)
      if (na.lvl !== nb.lvl) return
      const useC = (hasC || (opts.hardCircles && opts.hardCircles.length)) && (ka === 'S' || kb === 'G')
      const kaKey = ka === 'S' ? ('S@' + na.x.toFixed(2) + ',' + na.z.toFixed(2)) : ka
      const kbKey = kb === 'G' ? ('G@' + nb.x.toFixed(2) + ',' + nb.z.toFixed(2)) : kb
      const ck = na.lvl + ':' + kaKey + '>' + kbKey + ':' + brokenMask + (opts.radius ? ':r' + opts.radius.toFixed(2) : '')
      let plen
      if (!useC && pairCache.has(ck + ':len')) plen = pairCache.get(ck + ':len')
      else {
        const p = astar(levels[na.lvl], na.x, na.z, nb.x, nb.z, { brokenMask, circles: useC ? circles : null, hardCircles: opts.hardCircles, radius: opts.radius })
        plen = p ? pathLen(p) : Infinity
        if (!useC) {
          pairCache.set(ck + ':len', plen)
          if (p) pairCache.set(ck + ':pts', p)
        } else {
          pairCache.set(ck + ':nocache', p)
        }
      }
      if (plen < Infinity) {
        adj.get(ka).push({ to: kb, cost: plen })
        adj.get(kb).push({ to: ka, cost: plen })
      }
    }

    // Connect S and G to portals on their levels
    for (const p of allP) {
      if (p.lvl === sLvl) linkSameLevel('S', p.key)
      if (p.lvl === gLvl) linkSameLevel('G', p.key)
    }
    // Connect portals on same level to each other (for multi-step landings/transfers)
    for (let l = 0; l < levels.length; l++) {
      const ps = portalsByLevel[l]
      for (let i = 0; i < ps.length; i++) {
        for (let j = i + 1; j < ps.length; j++) {
          linkSameLevel(ps[i] ? keyOfPortal(l, ps[i]) : '', ps[j] ? keyOfPortal(l, ps[j]) : '')
        }
      }
    }
    function keyOfPortal(lvl, p) { return lvl + ':' + p.id }

    // Connection edges
    for (const e of connEdges) {
      const ka = e.cn.a.lvl + ':' + e.pa.localId, kb = e.cn.b.lvl + ':' + e.pb.localId
      // ensure nodes exist in adj (they should)
      if (!adj.has(ka) || !adj.has(kb)) continue
      let cab = e.cost, cba = e.cost
      if (e.cn.type === 'slide') {
        if (e.cn.a.y < e.cn.b.y) { cab *= 1.3; cba *= 0.7 }
        else { cab *= 0.7; cba *= 1.3 }
      }
      adj.get(ka).push({ to: kb, cost: cab, conn: e.cn, fromAtoB: true })
      adj.get(kb).push({ to: ka, cost: cba, conn: e.cn, fromAtoB: false })
    }

    // Dijkstra from S to G
    const dist = new Map(keys.map(k => [k, Infinity]))
    const prev = new Map()
    const done = new Set()
    dist.set('S', 0)
    for (;;) {
      let u = null, ud = Infinity
      for (const k of keys) if (!done.has(k) && dist.get(k) < ud) { ud = dist.get(k); u = k }
      if (u === null || u === 'G') break
      done.add(u)
      for (const e of adj.get(u)) {
        const nd = ud + e.cost
        if (nd < dist.get(e.to)) { dist.set(e.to, nd); prev.set(e.to, { from: u, edge: e }) }
      }
    }
    if (!isFinite(dist.get('G'))) return null

    // Reconstruct chain of node keys
    const chain = []
    let cur = 'G'
    while (cur) { chain.unshift(cur); cur = prev.get(cur) ? prev.get(cur).from : null }

    const segs = []
    for (let i = 0; i < chain.length - 1; i++) {
      const ka = chain[i], kb = chain[i + 1]
      const step = prev.get(kb).edge
      const na = nodeMap.get(ka), nb = nodeMap.get(kb)
      if (step.conn) {
        const cl = step.conn.c.centerline
        const pts = (step.fromAtoB ? cl : cl.slice().reverse()).map(p => ({ x: p.x, y: p.y, z: p.z }))
        // Prepend actual start of segment if far from first centerline point? Keep centerline pure.
        segs.push({ kind: 'conn', connId: step.conn.id, ctype: step.conn.type, pts })
      } else {
        const ck = na.lvl + ':' + ka + '>' + kb + ':' + brokenMask
        let pts = pairCache.get(ck + ':pts')
        if (!pts) {
          pts = astar(levels[na.lvl], na.x, na.z, nb.x, nb.z, { brokenMask, circles: (hasC && (ka === 'S' || kb === 'G')) ? circles : null, hardCircles: (opts.hardCircles && (ka === 'S' || kb === 'G')) ? opts.hardCircles : null, radius: opts.radius })
        }
        if (!pts) return null
        pts = pts.slice()
        if (ka === 'S' && isPosFree(levels[na.lvl], na.x, na.z, brokenMask, radius, null)) pts[0] = { x: na.x, z: na.z }
        if (kb === 'G' && isPosFree(levels[na.lvl], nb.x, nb.z, brokenMask, radius, null)) pts[pts.length - 1] = { x: nb.x, z: nb.z }
        if (!pts) return null
        // Clean consecutive walk segments on same level
        if (segs.length && segs[segs.length - 1].kind === 'walk' && segs[segs.length - 1].lvl === na.lvl) {
          const last = segs[segs.length - 1].pts
          for (let j = 1; j < pts.length; j++) last.push(pts[j])
        } else {
          segs.push({ kind: 'walk', lvl: na.lvl, pts: pts.slice() })
        }
      }
    }
    return segs
  }

  return {
    CS, minX, minZ, nx, nz, levels, conns, glassIds,
    levelForPos, nearestLevelIdx, astar, findRoute, worldFree, isPosFree, clearAt, clearSolidAt, snapCell, cellBlocked, surfContains, obsSDF,
    brokenMaskFromState(state) {
      const set = new Set(state.changes ? state.changes.brokenGlass : [])
      let m = 0
      glassIds.forEach((id, i) => { if (set.has(id)) m |= (1 << i) })
      return m
    }
  }
}


// ---- 20_drive.js ----
function createDriver(nav, map) {
  const T = map.truck

  function baseAct(extra) {
    return Object.assign({ x: 0, z: 0, use: false, lock: false, jump: false, charge: false, spin: 0 }, extra || {})
  }

  function steerFilter(p, dx, dz, speedScale, maxTurnAng) {
    let len = Math.hypot(dx, dz)
    if (len < 1e-6) return { x: 0, z: 0 }
    let ux = dx / len, uz = dz / len
    const vx = p.velocity.x, vz = p.velocity.z
    const v = Math.hypot(vx, vz)
    if (v > 1.5) {
      const vux = vx / v, vuz = vz / v
      let cosA = clamp(ux * vux + uz * vuz, -1, 1)
      let ang = Math.acos(cosA)
      const maxA = maxTurnAng != null ? maxTurnAng : 0.55
      if (ang > maxA) {
        const cross = vux * uz - vuz * ux
        const sgn = cross >= 0 ? 1 : -1
        const a0 = Math.atan2(vuz, vux)
        const na = a0 + sgn * maxA
        ux = Math.cos(na); uz = Math.sin(na)
      }
    }
    const mag = clamp(speedScale == null ? 1 : speedScale, 0, 1)
    return safeMove(ux * mag, uz * mag)
  }

  function flattenRoute(segs) {
    const wps = []
    for (const s of segs) {
      if (s.kind === 'walk') {
        const gy = nav.levels[s.lvl].gy
        for (const p of s.pts) {
          const last = wps[wps.length - 1]
          if (last && Math.hypot(last.x - p.x, last.z - p.z) < 0.06) continue
          wps.push({ x: p.x, z: p.z, y: gy, connId: null })
        }
      } else {
        for (const p of s.pts) {
          const last = wps[wps.length - 1]
          if (last && Math.hypot(last.x - p.x, last.z - p.z) < 0.04 && p.y - last.y === 0) continue
          wps.push({ x: p.x, z: p.z, y: p.y, connId: s.connId, ctype: s.ctype })
        }
      }
    }
    const cum = [0]
    for (let i = 1; i < wps.length; i++) {
      cum.push(cum[i - 1] + Math.hypot(wps[i].x - wps[i - 1].x, wps[i].z - wps[i - 1].z))
    }
    return { wps, cum, total: cum.length ? cum[cum.length - 1] : 0 }
  }

  function pointAtArc(flat, s) {
    const { wps, cum } = flat
    if (!wps.length) return { x: 0, z: 0, y: 0, connId: null, segIdx: 0 }
    if (s <= 0) return Object.assign({ segIdx: 0 }, wps[0])
    if (s >= flat.total) return Object.assign({ segIdx: wps.length - 2 }, wps[wps.length - 1])
    // binary search
    let lo = 0, hi = cum.length - 1
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1
      if (cum[mid] <= s) lo = mid
      else hi = mid
    }
    const segLen = cum[hi] - cum[lo] || 1e-9
    const t = (s - cum[lo]) / segLen
    return {
      x: wps[lo].x + (wps[hi].x - wps[lo].x) * t,
      z: wps[lo].z + (wps[hi].z - wps[lo].z) * t,
      y: wps[lo].y + (wps[hi].y - wps[lo].y) * t,
      connId: wps[lo].connId || wps[hi].connId || null,
      segIdx: lo
    }
  }

  function projectOnFlat(p, flat, sPosCur) {
    const { wps, cum } = flat
    if (wps.length < 2) return { s: 0, x: wps[0]?.x || 0, z: wps[0]?.z || 0, d: 0, segIdx: 0 }
    let best = null
    for (let i = 0; i < wps.length - 1; i++) {
      if (cum[i + 1] < sPosCur - 0.05) continue
      if (cum[i] > sPosCur + 3.5) break
      const a = wps[i], b = wps[i + 1]
      const sx = b.x - a.x, sz = b.z - a.z
      const l2 = sx * sx + sz * sz
      let t = l2 > 1e-9 ? ((p.x - a.x) * sx + (p.z - a.z) * sz) / l2 : 0
      t = clamp(t, 0, 1)
      const qx = a.x + sx * t, qz = a.z + sz * t
      const d = Math.hypot(p.x - qx, p.z - qz)
      const sVal = cum[i] + t * (cum[i + 1] - cum[i])
      // prefer projections not going backward
      const pen = sVal < sPosCur ? 5 : 0
      if (!best || d + pen < best.d + best.pen) best = { s: Math.max(sPosCur, sVal), x: qx, z: qz, d, segIdx: i, pen }
    }
    return best
  }

  function makeFollower() {
    return { flat: null, sPos: 0, segHint: 0, goalKey: '', lastRepath: -999, chkTick: 0, lastX: 0, lastZ: 0, stuckCount: 0, avoidDirs: [], backTicks: 0, backDir: null }
  }

  function setRoute(f, segs, goalKey, tick) {
    f.flat = flattenRoute(segs)
    f.wpIdx = 0
    f.sPos = 0
    f.segHint = 0
    f.goalKey = goalKey || ''
    f.lastRepath = tick || 0
    f.stuckCount = 0
    f.chkTick = tick || 0
    f.lastX = 0; f.lastZ = 0
    f.avoidDirs = []
  }

  function clearRoute(f) { f.flat = null; f.goalKey = '' }

  function followStep(p, f, opts = {}) {
    if (!f.flat || f.flat.wps.length < 2) return { x: 0, z: 0, arrived: true }
    const wps = f.flat.wps
    const px = p.center.x, pz = p.center.z
    const groundY = p.groundY != null ? p.groundY : (p.center.y - 0.62)
    const last = wps[wps.length - 1]
    const arriveTol = opts.arriveTol != null ? opts.arriveTol : 0.2
    const maxSpeed = opts.maxSpeed || 4.2
    const heightOk = last.y == null || p.groundY == null || Math.abs(groundY - last.y) < (opts.arriveHeightTol || 0.8)
    const distGoalDirect = Math.hypot(last.x - px, last.z - pz)

    const tick = opts.tick != null ? opts.tick : (f.chkTick + 30)
    if (tick - f.chkTick >= 30) {
      if (f.lastX !== 0 || f.lastZ !== 0) {
        const moved = Math.hypot(px - f.lastX, pz - f.lastZ)
        if (!opts.pauseStuckCheck && moved < 0.16) f.stuckCount++
        else f.stuckCount = 0
      }
      f.lastX = px; f.lastZ = pz; f.chkTick = tick
    }

    let cw = wps[Math.min(f.wpIdx || 0, wps.length - 1)]
    const onConnPhys = !!p.connectionId
    let wpTol = opts.wpTol != null ? opts.wpTol : 0.24
    if (onConnPhys) wpTol = opts.connTol || 0.34

    let guard = 0
    while (f.wpIdx < wps.length - 1 && guard++ < 2) {
      const w = wps[f.wpIdx]
      const d = Math.hypot(w.x - px, w.z - pz)
      const sameY = w.y == null || p.groundY == null || Math.abs(groundY - w.y) < 1.2 || w.connId
      if (d < (w.connId ? 0.36 : wpTol) && sameY) { f.wpIdx++; continue }
      if (!w.connId && f.wpIdx < wps.length - 1) {
        const nxw = wps[f.wpIdx + 1]
        const sx = nxw.x - w.x, sz = nxw.z - w.z, sl = Math.hypot(sx, sz)
        if (sl > 1e-4) {
          const along = ((px - w.x) * sx + (pz - w.z) * sz) / sl
          const lat = Math.hypot(px - (w.x + sx / sl * along), pz - (w.z + sz / sl * along))
          if (along > 0.05 && lat < 0.22) { f.wpIdx++; continue }
        }
      }
      break
    }

    cw = wps[f.wpIdx]
    const inConnSpan = !!cw.connId || (onConnPhys && f.wpIdx < wps.length - 1)
    const onConn = inConnSpan || onConnPhys

    if (f.wpIdx === wps.length - 1 && distGoalDirect < arriveTol && heightOk) {
      const v = Math.hypot(p.velocity.x, p.velocity.z)
      if (v < 1.3 || opts.brakeHard) return { x: 0, z: 0, arrived: true, onConn: false, distGoal: distGoalDirect, stuckCount: f.stuckCount }
    }

    let dx, dz
    if (inConnSpan) {
      // True arc-length projection on centerline waypoints, then arc lookahead
      let bestP = null
      const startI = Math.max(0, Math.min(f.wpIdx, wps.length - 2) - 1)
      for (let i = startI; i < wps.length - 1; i++) {
        const a = wps[i], b = wps[i + 1]
        const sx = b.x - a.x, sz = b.z - a.z
        const l2 = sx * sx + sz * sz
        let t = l2 > 1e-9 ? ((px - a.x) * sx + (pz - a.z) * sz) / l2 : 0
        t = clamp(t, 0, 1)
        const qx = a.x + sx * t, qz = a.z + sz * t
        const dd = Math.hypot(px - qx, pz - qz)
        if (!bestP || dd < bestP.d) bestP = { x: qx, z: qz, d: dd, seg: i, t, segLen: Math.sqrt(l2) || 0 }
      }
      const ahead = opts.lookahead != null ? opts.lookahead : 0.65
      let target = { x: bestP.x, z: bestP.z }
      if (bestP.d < 0.38) {
        // advance along polyline arc from projection point
        let rem = ahead
        let ax = bestP.x, az = bestP.z
        let found = false
        for (let i = bestP.seg; i < wps.length; i++) {
          const b = wps[i]
          const sx = b.x - ax, sz = b.z - az, sl = Math.hypot(sx, sz)
          if (sl >= rem && sl > 1e-6) { target = { x: ax + sx / sl * rem, z: az + sz / sl * rem }; found = true; break }
          rem -= sl; ax = b.x; az = b.z
        }
        if (!found) target = { x: last.x, z: last.z }
      } else {
        // off centerline: blend projection point + a bit along arc tangent
        const b = wps[Math.min(wps.length - 1, bestP.seg + 1)]
        const sx = b.x - bestP.x, sz = b.z - bestP.z, sl = Math.hypot(sx, sz) || 1
        target = { x: bestP.x + sx / sl * 0.25, z: bestP.z + sz / sl * 0.25 }
      }
      dx = target.x - px; dz = target.z - pz
    } else {
      dx = cw.x - px; dz = cw.z - pz
    }

    let vDes = maxSpeed
    if (onConn) vDes = Math.min(vDes, opts.connSpeed || 2.5)
    if (!onConn) {
      let remW = 0
      for (let i = f.wpIdx; i < wps.length - 1; i++) remW += Math.hypot(wps[i + 1].x - wps[i].x, wps[i + 1].z - wps[i].z)
      const remEff = Math.max(distGoalDirect, remW * 0.6)
      vDes = Math.min(vDes, Math.max(0.3, remEff * 3.2))
      if (f.wpIdx < wps.length - 1 && !wps[f.wpIdx + 1].connId) {
        const dW = Math.hypot(cw.x - px, cw.z - pz)
        if (dW < 1.2) {
          const a1 = Math.atan2(cw.z - pz, cw.x - px)
          const a2 = Math.atan2(wps[f.wpIdx + 1].z - cw.z, wps[f.wpIdx + 1].x - cw.x)
          const da = Math.abs(angNorm(a2 - a1))
          if (da > 0.5) vDes *= clamp(1 - (da - 0.5) * 0.35 * (1 - dW / 1.2), 0.42, 1)
        }
      }
    }

    const throttle = clamp(vDes / maxSpeed, 0.12, 1)
    const sf = steerFilter(p, dx, dz, throttle, onConn ? 0.8 : (opts.maxTurnAng || 0.65))

    let ox = 0, oz = 0
    if (!onConn && opts.wallAvoid !== false) {
      const L = nav.levels[opts.lvl != null ? opts.lvl : nav.levelForPos(px, groundY, pz, p.floor)]
      const bm = opts.brokenMask || 0
      const c0 = nav.clearSolidAt(L, px, pz, bm)
      if (c0 < 0.52) {
        const eps = 0.12
        const gx = (nav.clearSolidAt(L, px + eps, pz, bm) - c0) / eps
        const gz = (nav.clearSolidAt(L, px, pz + eps, bm) - c0) / eps
        const gl = Math.hypot(gx, gz)
        if (gl > 1e-4) {
          const w = clamp((0.52 - c0) * 1.1, 0, 0.55)
          let rx = gx / gl * w, rz = gz / gl * w
          const dl = Math.hypot(dx, dz) || 1
          const dirx = dx / dl, dirz = dz / dl
          const dot = rx * dirx + rz * dirz
          if (dot < 0) { rx -= dot * dirx; rz -= dot * dirz }
          ox = rx; oz = rz
        }
      }
    }

    const mv = safeMove(sf.x + ox, sf.z + oz)
    return {
      x: mv.x, z: mv.z,
      arrived: false,
      onConn,
      distGoal: distGoalDirect,
      offTrack: Math.hypot(cw.x - px, cw.z - pz),
      stuck: f.stuckCount >= 2,
      stuckCount: f.stuckCount
    }
  }

  return { baseAct, steerFilter, makeFollower, setRoute, clearRoute, followStep, flattenRoute, pointAtArc }
}


// ---- 30_bot.js ----
function makeBot(map) {
  const CFG = Object.assign({
    enableTeam: false,
    enableGlove: true,
    teamStartDelay: 150,
    soloSpeed: 3.8,
    carrySpeed: 2.5,
    fragileSpeed: 2.0,
    animalSpeed: 4.5,
    teamCarryThrottle: 0.85,
    releaseMargin: 0.045,
    verifyTicks: 36,
    carryStallTicks: 75,
    maxCarryStalls: 5,
    teamMinScore: 26,
    carryLockLight: true,
    wideHeavyValFactor: 0.35,
    upperHeavyValFactor: 0.35,
    fragileItemSpeed: 2.4,
    normalItemSpeed: 2.9
  }, (typeof globalThis !== 'undefined' && globalThis.__BOT_CFG) || {})

  const nav = createNav(map, 0.36)
  const drv = createDriver(nav, map)
  const T = map.truck
  const tcx = (T.minX + T.maxX) / 2, tcz = (T.minZ + T.maxZ) / 2
  const levelId = map.levelId || 1
  const floorStepY = map.floors.length > 1 ? (map.floors[1].groundY - map.floors[0].groundY) : 3.5

  const shMap = new Map()
  const heavyMap = new Map()
  const comMap = new Map()
  const itemRadMap = new Map()
  for (const sp of map.itemShapes) {
    shMap.set(sp.id, sp)
    heavyMap.set(sp.id, computeIsHeavy(sp, sp.kg))
    let cx = 0, cz = 0, m = 0
    for (const p of (sp.parts || [])) {
      const w = p.width || (p.radius ? p.radius * 2 : sp.width)
      const d = p.depth || (p.radius ? p.radius * 2 : sp.depth)
      const wt = w * d * (p.height || sp.height || 1)
      cx += (p.offset ? p.offset.x : 0) * wt
      cz += (p.offset ? p.offset.z : 0) * wt
      m += wt
    }
    if (m > 0) { cx /= m; cz /= m }
    comMap.set(sp.id, { x: cx, z: cz })
    itemRadMap.set(sp.id, Math.max(0.2, Math.min(sp.width, sp.depth) * 0.45))
  }

  // Precompute walls for engine blocked() replica: [cx, cz, hw, hd, lo, hi, cos, sin, id]
  const wallsByLevel = nav.levels.map(L => {
    const out = []
    for (const o of map.obstacles) {
      if (o.type === 'stairCore') continue
      if (o.width == null || o.depth == null) continue
      const hw = o.width / 2, hd = o.depth / 2, yaw = o.yaw || 0
      // engine walls array stores half extents; use local box clip with yaw
      out.push({
        cx: o.center.x, cz: o.center.z, hw, hd, lo: o.bottomY, hi: o.topY,
        cos: Math.cos(yaw), sin: Math.sin(yaw), yaw, id: o.id,
        minX: o.center.x - (hw * Math.abs(Math.cos(yaw)) + hd * Math.abs(Math.sin(yaw))),
        maxX: o.center.x + (hw * Math.abs(Math.cos(yaw)) + hd * Math.abs(Math.sin(yaw))),
        minZ: o.center.z - (hw * Math.abs(Math.sin(yaw)) + hd * Math.abs(Math.cos(yaw))),
        maxZ: o.center.z + (hw * Math.abs(Math.sin(yaw)) + hd * Math.abs(Math.cos(yaw)))
      })
    }
    return out
  })
  let disabledIdsNow = new Set()
  let gGroundCache = new Map()
  let routeBudget = 3

  function engineBlocked(Lidx, ax, ay, az, bx, bz) {
    const arr = wallsByLevel[Lidx]
    const minSx = ax < bx ? ax : bx, maxSx = ax < bx ? bx : ax
    const minSz = az < bz ? az : bz, maxSz = az < bz ? bz : az
    for (let i = 0; i < arr.length; i++) {
      const b = arr[i]
      if (ay < b.lo || ay > b.hi) continue
      if (b.minX > maxSx || b.maxX < minSx || b.minZ > maxSz || b.maxZ < minSz) continue
      if (disabledIdsNow.has(b.id)) continue
      const dax = ax - b.cx, daz = az - b.cz, dbx = bx - b.cx, dbz = bz - b.cz
      const lax = dax * b.cos - daz * b.sin, laz = dax * b.sin + daz * b.cos
      const lbx = dbx * b.cos - dbz * b.sin, lbz = dbx * b.sin + dbz * b.cos
      const dx = lbx - lax, dz = lbz - laz
      let D = 0, S = 1
      // matches engine slab code: for [w,G,s,k] of [[A.x,I.x,C,Q],[A.z,I.z,B,E]]
      // K = G - w, h = (s - k - w)/K, y = (s + k - w)/K
      const Kx = bx - ax, Kz = bz - az
      // note: use local endpoints for rotated boxes (equivalent for yaw=0)
      const KX = lbx - lax, KZ = lbz - laz
      const hX = (0 - b.hw - lax) / (KX || 1e-7), yX = (0 + b.hw - lax) / (KX || 1e-7)
      const hZ = (0 - b.hd - laz) / (KZ || 1e-7), yZ = (0 + b.hd - laz) / (KZ || 1e-7)
      D = Math.max(D, Math.min(hX, yX), Math.min(hZ, yZ))
      S = Math.min(S, Math.max(hX, yX), Math.max(hZ, yZ))
      if (D < S) return true
    }
    return false
  }

  // Per-tick context caches
  let tickNow = 0
  let bmNow = 0
  let brokenSetNow = new Set()
  let itemById = new Map()
  let animById = new Map()
  const lockedUntil = new Map()
  const cooldownUntil = new Map()
  const failCount = new Map()
  let teamJob = null
  let lastTeamEndT = -999
  const stats = { soloDone: 0, soloTimeout: 0, soloGiveUp: 0, grabCycleFail: 0, teamDone: 0, teamAbort: 0 }
  const truckPathCache = new Map()
  // Precompute truck walk path length per cargo & animal initial position (bounded ~60 A* runs)
  try {
    for (const it of map.itemShapes) {
      // only compute for deliverable cargo shapes (state items type cargo matched later) - compute lazily below to save init
    }
  } catch (e) {}
  function truckPathLen(state, obj) {
    if (truckPathCache.has(obj.id)) {
      const c = truckPathCache.get(obj.id)
      if (Math.hypot(c.ox - obj.center.x, c.oz - obj.center.z) < 3.5) return c.len
    }
    if (routeBudget <= 0) return Math.hypot(obj.center.x - tcx, obj.center.z - (T.minZ + 1.4)) * 1.15
    routeBudget--
    const gy = groundOf(obj)
    const gx = obj.center.x, gz = obj.center.z
    const segs = nav.findRoute(gx, gy, gz, tcx, T.groundY, T.minZ + 1.4, { brokenMask: bmNow })
    let len = 999
    if (segs) {
      len = 0
      for (const sg of segs) {
        for (let i = 1; i < sg.pts.length; i++) len += Math.hypot(sg.pts[i].x - sg.pts[i - 1].x, sg.pts[i].z - sg.pts[i - 1].z)
        if (sg.kind === 'conn') {
          // add centerline pts distance (pts have x,z)
          for (let i = 1; i < sg.pts.length; i++) {}
        }
      }
      // recompute cleanly with 3D segments per seg
      len = 0
      for (const sg of segs) {
        for (let i = 1; i < sg.pts.length; i++) {
          const a = sg.pts[i - 1], b = sg.pts[i]
          const ya = a.y != null ? a.y : gy, yb = b.y != null ? b.y : gy
          len += Math.hypot(b.x - a.x, b.z - a.z) + Math.abs(yb - ya) * 1.5
        }
      }
    }
    truckPathCache.set(obj.id, { len, ox: obj.center.x, oz: obj.center.z })
    return len
  }

  function objById(job) {
    if (!job) return null
    if (job.kind === 'animal') return animById.get(job.id) || null
    return itemById.get(job.id) || null
  }
  function objByAnyId(id) { return itemById.get(id) || animById.get(id) || null }

  function animalR(sp) {
    return (sp.parts && sp.parts[0] && sp.parts[0].radius) ? sp.parts[0].radius : sp.width / 2
  }
  const cushionSurfs = map.surfaces.filter(s => s.material === 'cushion')
  function groundOf(o) {
    const cached = gGroundCache.get(o.id)
    if (cached !== undefined) return cached
    const val = groundOfCompute(o)
    gGroundCache.set(o.id, val)
    return val
  }
  function groundOfCompute(o) {
    // Engine internal A.ground replica
    const x = o.center.x, z = o.center.z, botY = o.bottomY
    if (o.connectionId && o.groundY != null) return o.groundY
    // truck & ramp height (eI / xI): inside truck footprint or ramp
    const rampLen = T.rampLength || 0.72
    if (x >= T.minX && x <= T.maxX && z >= T.minZ && z <= T.maxZ) return T.groundY
    if (x >= T.minX && x <= T.maxX && z >= T.minZ - rampLen && z < T.minZ) return T.groundY * clamp((z - (T.minZ - rampLen)) / rampLen, 0, 1)
    // cushions (GB)
    for (const s of cushionSurfs) {
      if (nav.surfContains(s, x, z)) {
        // approximate bevel height: use bottomY capped by surface groundY
        return Math.min(s.groundY || 0.33, botY)
      }
    }
    // floors from highest down: bottomY >= floor.groundY - 0.1 and point on that floor surfaces
    for (let f = map.floors.length - 1; f >= 1; f--) {
      const fl = map.floors[f]
      if (botY >= fl.groundY - 0.1) {
        const L = nav.levels.find(lv => lv.floorNum === fl.floor)
        if (L) {
          for (const sf of L.surfs) if (nav.surfContains(sf, x, z)) return fl.groundY
        }
      }
    }
    return map.floors[0].groundY || 0
  }
  function hcode(s) {
    let h = 0
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
    return Math.abs(h)
  }
  function nearClosestLocal(obj, sp, px, pz) {
    const yaw = obj.yaw || 0
    const l = toLocal(px - obj.center.x, pz - obj.center.z, yaw)
    if (levelId === 1 || obj.type === 'animal') {
      const sx = clamp(l.x, -sp.width / 2, sp.width / 2), sz = clamp(l.z, -sp.depth / 2, sp.depth / 2)
      return { G: Math.hypot(l.x - sx, l.z - sz), sx, sz, lx: l.x, lz: l.z }
    }
    // GB near(): iterate E.boxes intervals; pick min G (ties keep earlier part -> strict <)
    let G = 1e9, sx = 0, sz = 0
    const parts = sp.parts || []
    if (parts.length && parts[0].width != null) {
      for (let i = 0; i < parts.length; i++) {
        const pt = parts[i]
        const x0 = pt.offset.x - pt.width / 2, x1 = pt.offset.x + pt.width / 2
        const z0 = pt.offset.z - pt.depth / 2, z1 = pt.offset.z + pt.depth / 2
        const cx = clamp(l.x, x0, x1), cz = clamp(l.z, z0, z1)
        const g = Math.hypot(l.x - cx, l.z - cz)
        if (g < G) { G = g; sx = cx; sz = cz }
      }
    } else {
      const cx = clamp(l.x, -sp.width / 2, sp.width / 2), cz = clamp(l.z, -sp.depth / 2, sp.depth / 2)
      G = Math.hypot(l.x - cx, l.z - cz); sx = cx; sz = cz
    }
    return { G, sx, sz, lx: l.x, lz: l.z }
  }

  function rectDistG(p, obj, sp, px, pz) {
    return nearClosestLocal(obj, sp, px != null ? px : p.center.x, pz != null ? pz : p.center.z).G
  }

  // Exact near() replica. Returns { id, K, secondK, margin, winG, winDy }
  function predictGrabCached(p, lockFlag) {
    const key = (p.id === 'P1' ? 0 : 1) * 2 + (lockFlag ? 1 : 0)
    let e = predSlotCache[key]
    if (e && e.tick === tickNow) return e.val
    const v = predictGrab(stateCur, p, lockFlag)
    predSlotCache[key] = { tick: tickNow, val: v }
    return v
  }
  const predSlotCache = [null, null, null, null]
  let stateCur = null

  function predictGrab(state, p, lockFlag, px, pz, py) {
    const X = px != null ? px : p.center.x
    const Z = pz != null ? pz : p.center.z
    const Y = py != null ? py : p.center.y
    if (p.downSec > 0) return { id: null, K: 9, secondK: 9, margin: 0, winG: 9, winDy: 9 }
    const Lidx = nav.levelForPos(X, Y - 0.62, Z, p.floor)
    let bestId = null, bestK = 1.32, secondK = 1.32, winG = 9, winDy = 9, winSp = null
    for (let pass = 0; pass < 2; pass++) {
      const list = pass === 0 ? state.items : state.animals
      for (let idx = 0; idx < list.length; idx++) {
        const E = list[idx]
        if (E.state === 'in' || E.state === 'broken') continue
        const isAn = E.type === 'animal'
        if (isAn && E.state === 'charge') continue
        if (lockedUntil.get(E.id) > tickNow) continue
        const sp = shMap.get(E.shapeId)
        if (!sp) continue
        const heavy = isAn ? E.kg > 55 : heavyMap.get(E.shapeId)
        const gripsN = E.holders ? E.holders.length : 0
        if (gripsN >= (heavy ? 2 : 1)) continue
        if (gripsN > 0) continue // avoid teammate-held items deliberately
        const ground = groundOf(E)
        const yaw = E.yaw || 0
        const nc = nearClosestLocal(E, sp, X, Z)
        const G = nc.G, sx = nc.sx, sz = nc.sz
        const high = (E.bottomY - ground) > 0.23 && gripsN === 0
        if (Math.abs(Y - 0.62 - ground) > 1.18) continue
        if (isAn && Math.hypot(nc.lx, nc.lz) > animalR(sp) + 1.12) continue
        const K = G + (isAn ? 0.12 : 0) + (high ? (lockFlag ? 1.29 : -0.57) : 0)
        if (K >= bestK || G >= 1.32) continue
        if (E.center.y > sp.height / 2 + 1.25 + ground) continue
        const hy = high ? Math.max(Y, E.bottomY + 0.06) : Y
        const wp = toWorld(sx, sz, yaw)
        if (engineBlocked(Lidx, X, hy, Z, E.center.x + wp.x, E.center.z + wp.z)) continue
        secondK = bestK
        bestK = K
        bestId = E.id
        winG = G; winDy = Math.abs(Y - 0.62 - ground); winSp = E
      }
    }
    return { id: bestId, K: bestK, secondK, margin: secondK - bestK, winG, winDy }
  }

  function getAvoidCircles(state, excludeId, includeLoose, itemExtraR) {
    const circles = []
    for (const c of state.changes.clutter) {
      if (c.active && (c.type === 'peel' || c.type === 'soap')) circles.push({ x: c.center.x, z: c.center.z, r: 0.26, cost: 40 })
    }
    for (const pk of state.changes.pickups) {
      if (pk.id === 'skates' && pk.active) circles.push({ x: pk.center.x, z: pk.center.z, r: 0.55, cost: 60 })
    }
    if (includeLoose) {
      for (const it of state.items) {
        if (it.type !== 'cargo' || it.state !== 'floor' || it.holders.length || it.id === excludeId) continue
        const sp = shMap.get(it.shapeId)
        if (!sp) continue
        const r = Math.max(0.25, Math.min(sp.width, sp.depth) * 0.42) + (itemExtraR || 0) * 0.5
        circles.push({ x: it.center.x, z: it.center.z, r, cost: 9 })
      }
    }
    return circles
  }
  function getLooseHardCircles(state, excludeId, scaleR, extraMargin) {
    const out = []
    for (const it of state.items) {
      if (it.type !== 'cargo' || it.state !== 'floor' || it.holders.length || it.id === excludeId) continue
      const sp = shMap.get(it.shapeId)
      if (!sp) continue
      // skip items on elevated furniture above head (still avoid on same floor)
      const gy = it.groundY != null ? it.groundY : 0
      const he = shapeHalfExtents(sp.width, sp.depth, it.yaw || 0)
      const r = Math.min(he.x, he.z) * (scaleR || 0.8) + (extraMargin || 0)
      if (r < 0.18) continue
      out.push({ x: it.center.x, z: it.center.z, r: Math.min(r, 1.05) })
    }
    return out
  }
  function getHardCircles(state) {
    const out = []
    for (const c of state.changes.clutter) {
      if (c.active && (c.type === 'peel' || c.type === 'soap')) out.push({ x: c.center.x, z: c.center.z, r: 0.66 })
    }
    for (const pk of state.changes.pickups) {
      if (pk.id === 'skates' && pk.active) out.push({ x: pk.center.x, z: pk.center.z, r: 0.95 })
    }
    return out
  }
  function getPeelCircles(state) {
    const out = []
    for (const c of state.changes.clutter) if (c.active && (c.type === 'peel' || c.type === 'soap')) out.push({ x: c.center.x, z: c.center.z, r: 0.25 })
    return out
  }

  // Apply non-cancelling local avoidance on path steering (px,pz = base input)
  function applyLocalAvoid(state, i, mx, mz, opts = {}) {
    const p = state.players[i]
    const px = p.center.x, pz = p.center.z
    let ox = 0, oz = 0
    const onStairs = !!p.connectionId

    // peels / soap: radial push around them
    for (const c of state.changes.clutter) {
      if (!c.active || (c.type !== 'peel' && c.type !== 'soap')) continue
      const dx = px - c.center.x, dz = pz - c.center.z
      const d = Math.hypot(dx, dz)
      if (d < 0.8) {
        const w = clamp((0.8 - d) * 2.2, 0, 1.0)
        if (d > 1e-4) {
          ox += dx / d * w; oz += dz / d * w
          const ml = Math.hypot(mx, mz)
          if (ml > 0.1) {
            const cross = (dx / d) * mz - (dz / d) * mx
            if (Math.abs(cross) < 0.18) {
              const sgn = ((Math.round(c.center.x * 4) + Math.round(c.center.z * 4)) % 2) === 0 ? 1 : -1
              ox += (-dz / d) * 0.5 * sgn; oz += (dx / d) * 0.5 * sgn
            }
          }
        }
      }
    }

    // loose cargo gentle repulsion for empty hands (avoid kicking items)
    if (!p.heldItemId && !opts.ignoreLoose) {
      for (const it of state.items) {
        if (it.type !== 'cargo' || it.state !== 'floor' || it.holders.length || it.id === opts.targetId) continue
        const dx = px - it.center.x, dz = pz - it.center.z
        if (Math.abs(dx) > 1.5 || Math.abs(dz) > 1.5) continue
        const gy = it.groundY != null ? it.groundY : 0
        if (Math.abs(gy - (p.groundY || 0)) > 0.65) continue
        const sp = shMap.get(it.shapeId)
        if (!sp) continue
        const he = shapeHalfExtents(sp.width, sp.depth, it.yaw || 0)
        const dEdge = Math.hypot(Math.max(0, Math.abs(dx) - he.x), Math.max(0, Math.abs(dz) - he.z))
        if (dEdge < 0.42) {
          const d = Math.hypot(dx, dz) || 0.01
          const w = clamp((0.42 - dEdge) * 1.5, 0, 0.6)
          ox += dx / d * w; oz += dz / d * w
        }
      }
    }

    // teammate gentle repulsion when independent
    if (!opts.withTeammate) {
      const q = state.players[1 - i]
      const dx = px - q.center.x, dz = pz - q.center.z
      const d = Math.hypot(dx, dz)
      if (d < 0.85 && d > 1e-4 && Math.abs(p.center.y - q.center.y) < 1.2) {
        const w = (0.85 - d) * 0.9
        ox += dx / d * w; oz += dz / d * w
      }
    }

    // Dodge charging animals (warn/charge) coming at player
    for (const an of state.animals) {
      if (an.state !== 'charge' && an.state !== 'warn') continue
      if (an.holders.length) continue
      const dx = px - an.center.x, dz = pz - an.center.z
      const d = Math.hypot(dx, dz)
      if (d < 2.6 && d > 1e-3) {
        // sidestep perpendicular to vector animal->player
        const sgn = (dx * mz - dz * mx) >= 0 ? -1 : 1
        ox += (-dz / d) * 0.6 * sgn; oz += (dx / d) * 0.6 * sgn
      }
    }

    let tx = mx + ox, tz = mz + oz
    // Non-cancellation guarantee: forward projection along base input stays >= 55% of base magnitude
    const ml = Math.hypot(mx, mz)
    if (ml > 0.08) {
      const dirx = mx / ml, dirz = mz / ml
      const proj = tx * dirx + tz * dirz
      const minProj = ml * 0.55
      if (proj < minProj) { tx += (minProj - proj) * dirx; tz += (minProj - proj) * dirz }
      // also limit sideways deviation so total direction doesn't exceed ~50 deg from path dir
      const maxSide = ml * 1.1
      const sxComp = tx - (tx * dirx + tz * dirz) * dirx, szComp = tz - (tx * dirx + tz * dirz) * dirz
      const sl = Math.hypot(sxComp, szComp)
      if (sl > maxSide && sl > 1e-6) {
        const f = Math.max(minProj, ml * 0.4)
        const cx2 = f * dirx + sxComp / sl * maxSide, cz2 = f * dirz + szComp / sl * maxSide
        tx = cx2; tz = cz2
      }
    }
    // Skates pickup hard avoidance (don't accidentally equip skates)
    for (const pk of state.changes.pickups) {
      if (pk.id !== 'skates' || !pk.active) continue
      const dx = px - pk.center.x, dz = pz - pk.center.z
      const d = Math.hypot(dx, dz)
      if (d < 0.95 && d > 1e-4) {
        const w = clamp((0.95 - d) * 2.5, 0, 1.2)
        tx += dx / d * w; tz += dz / d * w
      }
    }

    // Project out input components pushing into current contacts (slide along walls/items instead of rubbing)
    const contacts = state.contacts ? state.contacts[p.id] : null
    if (contacts && contacts.length) {
      let vx = tx, vz = tz
      for (let k = 0; k < contacts.length && k < 8; k++) {
        const c = contacts[k]
        const nx = c.normal.x, nz = c.normal.z
        const nl = Math.hypot(nx, nz)
        if (nl < 1e-4) continue
        const ux = nx / nl, uz = nz / nl
        const push = vx * ux + vz * uz
        if (push > 0) { vx -= push * ux; vz -= push * uz }
      }
      tx = vx; tz = vz
    }
    return safeMove(tx, tz)
  }

  function moveAgent(state, i, gx, gy, gz, opts = {}) {
    const a = ag[i]
    const p = state.players[i]
    const f = a.f
    const rad = opts.radius || 0.36
    const key = `${gx.toFixed(2)},${gy.toFixed(2)},${gz.toFixed(2)},${rad.toFixed(2)}`
    const maxR = opts.repathEvery != null ? opts.repathEvery : 240
    const needRepath = !f.flat || f.goalKey !== key || (maxR > 0 && tickNow - f.lastRepath >= maxR) || opts.forceRepath
    if (needRepath) {
      // skip replan if recently failed this exact key and still in cooldown (unless goal changed)
      if (!f.flat && f.goalKey === key && f.nullUntil && tickNow < f.nullUntil) {
        return drv.baseAct()
      }
      let circles = null
      if (opts.useAvoidCircles !== false) {
        circles = getAvoidCircles(state, opts.excludeId || opts.targetId || (a.job ? a.job.id : null), opts.includeLoose !== false, opts.itemExtraR || 0)
        if (opts.extraCircles) circles = circles.concat(opts.extraCircles)
      }
      const sY = p.groundY != null ? p.groundY : (p.center.y - 0.62)
      const rads = (rad > 0.37 && opts.allowFallbackRadius !== false) ? [rad, Math.min(rad, 0.55), 0.36] : [rad]
      const baseHardC = opts.hardCircles !== false ? getHardCircles(state) : null
      const exId = opts.excludeId || opts.targetId || (a.job ? a.job.id : null)
      const itemMar = levelId === 4 ? 0 : (opts.itemExtraR || 0) * 0.7
      const s1 = levelId === 4 ? 0.8 : 0.75
      const loose1 = opts.avoidLooseHard !== false ? getLooseHardCircles(state, exId, s1, itemMar) : null
      const loose2 = opts.avoidLooseHard !== false ? getLooseHardCircles(state, exId, 0.45, itemMar * 0.5) : null
      let segs = null

      if (p.connectionId) {
        // Currently ON a stair/slide connection: get off via its centerline to nearest sensible endpoint first
        const cn = nav.conns.find(c => c.id === p.connectionId)
        if (cn) {
          const cl = cn.c.centerline
          // find nearest centerline index
          let ni = 0, nd = Infinity
          for (let k = 0; k < cl.length; k++) {
            const d = Math.hypot(cl[k].x - p.center.x, cl[k].z - p.center.z)
            if (d < nd) { nd = d; ni = k }
          }
          // Prefer going in direction toward goal floor height, else nearest endpoint
          const goalHigher = gy > (p.groundY != null ? p.groundY : sY) + 0.6
          const goalLower = gy < (p.groundY != null ? p.groundY : sY) - 0.6
          let toEndB = true
          if (goalHigher) toEndB = (cn.b.y >= cn.a.y)
          else if (goalLower) toEndB = (cn.b.y < cn.a.y)
          else toEndB = (ni < cl.length / 2) ? true : false // closer endpoint: if ni small -> start is closer -> go to a
          // Note: if ni near start (small ni) -> closer is start (a). So toEndB should be false when ni small!
          if (!goalHigher && !goalLower) toEndB = ni > (cl.length - 1) / 2

          const subPts = []
          if (toEndB) { for (let k = ni; k < cl.length; k++) subPts.push({ x: cl[k].x, y: cl[k].y, z: cl[k].z }) }
          else { for (let k = ni; k >= 0; k--) subPts.push({ x: cl[k].x, y: cl[k].y, z: cl[k].z }) }
          const endPt = toEndB ? cn.b : cn.a
          // If endpoint itself far in Z from last cl point? last cl point ~ endPt
          const endHard = (loose1 && baseHardC) ? baseHardC.concat(loose1) : baseHardC
          let rest = nav.findRoute(endPt.x, endPt.y, endPt.z, gx, gy, gz, { brokenMask: bmNow, circles, hardCircles: endHard, radius: rads[0], sLevel: endPt.lvl })
          if (!rest) {
            const midHard = (loose2 && baseHardC) ? baseHardC.concat(loose2) : baseHardC
            rest = nav.findRoute(endPt.x, endPt.y, endPt.z, gx, gy, gz, { brokenMask: bmNow, circles, hardCircles: midHard, radius: 0.36, sLevel: endPt.lvl })
          }
          if (!rest) rest = nav.findRoute(endPt.x, endPt.y, endPt.z, gx, gy, gz, { brokenMask: bmNow, hardCircles: baseHardC, sLevel: endPt.lvl })
          if (rest) {
            // If first walk segment starts near endPt, combine directly after conn pts
            segs = [{ kind: 'conn', connId: cn.id, ctype: cn.type, pts: subPts }, ...rest]
          } else {
            segs = [{ kind: 'conn', connId: cn.id, ctype: cn.type, pts: subPts }]
          }
        }
      }

      if (!segs) {
        // Try progressive combinations of radius and loose hard circles
        const combos = []
        for (const rr of rads) combos.push([rr, loose1])
        if (loose2) for (const rr of rads) combos.push([rr, loose2])
        for (const rr of rads) combos.push([rr, null])
        for (const [rr, lc] of combos) {
          const hc = (lc && baseHardC) ? baseHardC.concat(lc) : (lc || baseHardC)
          segs = nav.findRoute(p.center.x, sY, p.center.z, gx, gy, gz, { brokenMask: bmNow, circles, hardCircles: hc, radius: rr })
          if (segs) break
        }
      }

      f.stuckCount = 0
      f.chkTick = tickNow
      f.lastX = p.center.x; f.lastZ = p.center.z
      f.lastRepath = tickNow
      if (segs && segs.length) {
        drv.setRoute(f, segs, key, tickNow)
        f.nullUntil = 0
      } else {
        f.flat = null
        f.goalKey = key
        f.nullUntil = tickNow + 45
      }
    }
    if (!f.flat) {
      // While on a connection with no path, walk along nearest centerline direction toward goal Y so we never freeze mid-stair
      if (p.connectionId) {
        const cn = nav.conns.find(c => c.id === p.connectionId)
        if (cn && cn.c.centerline.length > 1) {
          const cl = cn.c.centerline
          const gyP = p.groundY != null ? p.groundY : sY
          // move toward cl point whose y is closer to gy (or just next cl point by index)
          let ni = 0, nd = Infinity
          for (let k = 0; k < cl.length; k++) { const d = Math.hypot(cl[k].x - p.center.x, cl[k].z - p.center.z); if (d < nd) { nd = d; ni = k } }
          const dirIdx = gy >= gyP ? 1 : -1
          const nextP = cl[clamp(ni + dirIdx * 2, 0, cl.length - 1)]
          const dx = nextP.x - p.center.x, dz = nextP.z - p.center.z, l = Math.hypot(dx, dz) || 1
          return { x: dx / l * 0.6, z: dz / l * 0.6, arrived: false, r: { stuckCount: 0, distGoal: 99 } }
        }
      }
      if (levelId === 4) return { x: 0, z: 0, arrived: false, r: { stuckCount: 0, distGoal: Math.hypot(gx - p.center.x, gz - p.center.z) } }
      const dgx = gx - p.center.x, dgz = gz - p.center.z, dl = Math.hypot(dgx, dgz) || 1
      const gmv = applyLocalAvoid(state, i, dgx / dl * 0.6, dgz / dl * 0.6, opts)
      return { x: gmv.x, z: gmv.z, arrived: false, r: { stuckCount: 0, distGoal: dl } }
    }
    const icy = (p.grip != null && p.grip < 0.55)
    let maxSp = opts.maxSpeed || CFG.soloSpeed
    if (icy) maxSp = Math.min(maxSp, opts.iceSpeed || 2.5)
    const r = drv.followStep(p, f, {
      tick: tickNow,
      maxSpeed: maxSp,
      arriveTol: opts.arriveTol != null ? opts.arriveTol : 0.2,
      connSpeed: opts.connSpeed || (icy ? 1.8 : 2.3),
      brokenMask: bmNow,
      maxTurnAng: icy ? 0.34 : (opts.maxTurnAng || 0.65),
      pauseStuckCheck: !!opts.pauseStuckCheck
    })
    const mv = opts.rawSteer ? { x: r.x, z: r.z } : applyLocalAvoid(state, i, r.x, r.z, opts)
    return { x: mv.x, z: mv.z, arrived: r.arrived, r }
  }

  function chooseStandPoint(state, i, obj, sp, isAnimal, angleBias) {
    const p = state.players[i]
    const peelC = getPeelCircles(state)
    const gy = groundOf(obj)
    const Lv = nav.levels[nav.levelForPos(obj.center.x, gy, obj.center.z, obj.floor || obj.lastFloor)]
    const r = isAnimal ? animalR(sp) : 0
    let best = null
    const nA = 16
    for (let k = 0; k < nA; k++) {
      const ang = angleBias + (k / nA) * TAU
      const ux = Math.sin(ang), uz = Math.cos(ang)
      let dStand
      if (isAnimal) dStand = r + 0.58
      else {
        const lu = toLocal(ux, uz, obj.yaw || 0)
        const tx = Math.abs(lu.x) > 1e-6 ? (sp.width / 2) / Math.abs(lu.x) : 999
        const tz = Math.abs(lu.z) > 1e-6 ? (sp.depth / 2) / Math.abs(lu.z) : 999
        dStand = Math.min(tx, tz) + 0.56
      }
      const gx = obj.center.x + ux * dStand, gz = obj.center.z + uz * dStand
      if (!nav.isPosFree(Lv, gx, gz, bmNow, 0.38, peelC)) continue
      const pyEst = gy + 0.62
      const wL = predictGrab(state, p, true, gx, gz, pyEst)
      const wN = predictGrab(state, p, false, gx, gz, pyEst)
      const okL = wL && wL.id === obj.id && wL.margin > 0.04 && wL.winG < 1.15 && wL.winDy < 1.06
      const okN = wN && wN.id === obj.id && wN.margin > 0.04 && wN.winG < 1.15 && wN.winDy < 1.06
      if (!okL && !okN) continue
      let sc = Math.hypot(gx - p.center.x, gz - p.center.z) - uz * 0.8
      for (const it of state.items) {
        if (it.id === obj.id || it.type !== 'cargo' || it.state !== 'floor' || it.holders.length) continue
        const dd = Math.hypot(it.center.x - gx, it.center.z - gz)
        if (dd < 1.0) sc += (1.0 - dd) * 0.8
      }
      const lockMode = okL ? true : false
      if (!best || sc < best.sc) best = { x: gx, z: gz, y: gy, lock: lockMode, sc }
    }
    return best // null when no verified stand point exists
  }

  const ag = [0, 1].map(i => ({
    idx: i,
    f: drv.makeFollower(),
    job: null,
    stage: 'approach',
    stageT: 0,
    lastUseT: -10,
    useAngleBias: 0,
    grabLock: false,
    standX: 0, standZ: 0, standY: 0, standLock: false, standT: -999,
    approachTries: 0,
    wrongGrabs: 0,
    dropCount: 0,
    carryStall: 0,
    carryProgX: 0, carryProgZ: 0, carryProgT: 0,
    escT: 0, escX: 0, escZ: 0,
    teamAtSide: false,
    inTeam: false,
    predCacheT: -10, predW: null,
    smX: 0, smZ: 0
  }))

  function setStage(a, st) {
    a.stage = st
    a.stageT = tickNow
  }
  function markCooldown(id, ticks, incFail) {
    cooldownUntil.set(id, tickNow + ticks)
    if (incFail) failCount.set(id, (failCount.get(id) || 0) + 1)
  }
  function finishJob(i, ok, failTicks) {
    const a = ag[i]
    if (ok) stats.soloDone++
    else {
      stats.soloFail = (stats.soloFail || 0) + 1
      if (a.job && a.job.kind !== 'pickup') {
        const id = a.job.id
        const fc = (failCount.get(id) || 0) + 1
        failCount.set(id, fc)
        const base = failTicks || 600
        const dur = Math.min(9000, Math.round(base * (1 + (fc - 1) * 1.6)))
        cooldownUntil.set(id, Math.max(cooldownUntil.get(id) || 0, tickNow + dur))
      }
    }
    if (a.job && ok && a.job.kind !== 'pickup') {
      cooldownUntil.delete(a.job.id)
      failCount.delete(a.job.id)
    }
    a.job = null
    a.stage = 'approach'
    a.stageT = tickNow
    a.dropCount = 0
    a.wrongGrabs = 0
    a.approachTries = 0
    a.standT = -999
    a.appBestT = undefined; a.appBestD = undefined
    a.carryStall = 0
    a.escT = 0
    a.predCacheT = -10
    drv.clearRoute(a.f)
  }

  function isInsideTruck(obj, sp, isAnimal, m) {
    if (isAnimal) {
      const r = animalR(sp)
      return obj.center.x - r >= T.minX + m && obj.center.x + r <= T.maxX - m &&
             obj.center.z - r >= T.minZ + m && obj.center.z + r <= T.maxZ - m
    }
    const he = shapeHalfExtents(sp.width, sp.depth, obj.yaw || 0)
    return obj.center.x - he.x >= T.minX + m && obj.center.x + he.x <= T.maxX - m &&
           obj.center.z - he.z >= T.minZ + m && obj.center.z + he.z <= T.maxZ - m
  }

  // Compute perpendicular half-width of item along direction perpendicular to player->item vector
  function carryHalfWidthPerp(p, obj, sp) {
    const dx = obj.center.x - p.center.x, dz = obj.center.z - p.center.z
    const l = Math.hypot(dx, dz)
    if (l < 1e-4) return sp.width * 0.5
    // direction of item relative to player (heading): h = (dx/l, dz/l); perp = (-h.z, h.x)
    const perpX = -dz / l, perpZ = dx / l
    const lp = toLocal(perpX, perpZ, obj.yaw || 0)
    return (sp.width * 0.5) * Math.abs(lp.x) + (sp.depth * 0.5) * Math.abs(lp.z)
  }

  function runSoloJob(state, i, job) {
    const p = state.players[i]
    const a = ag[i]
    const obj = objById(job)
    const act = drv.baseAct()
    if (!obj || obj.state === 'in') { finishJob(i, true); return act }
    if (obj.state === 'broken') { markCooldown(job.id, 1200, true); finishJob(i, false); return act }
    if (p.downSec > 0 || !p.canControl) return act

    const sp = shMap.get(obj.shapeId)
    const isAnimal = job.kind === 'animal'
    const gyObj = groundOf(obj)

    // Escape maneuver override (after grabbing/carrying or approaching, avoid stuck physics)
    if (a.escT > 0) {
      a.escT--
      const mv = safeMove(a.escX, a.escZ)
      act.x = mv.x; act.z = mv.z
      return act
    }

    if (a.stage === 'approach') {
      if (p.heldItemId === job.id) { setStage(a, 'carry'); a.carryProgT = tickNow; a.carryProgX = obj.center.x; a.carryProgZ = obj.center.z; return act }
      if (p.heldItemId && p.heldItemId !== job.id) {
        if (tickNow - a.lastUseT >= 4) { act.use = true; a.lastUseT = tickNow }
        return act
      }
      const objMoved = a.standT >= 0 && Math.hypot(obj.center.x - a.standObjX, obj.center.z - a.standObjZ) > (isAnimal ? 0.35 : 0.3)
      if (a.standT < 0 || (tickNow - a.standT > (isAnimal ? 35 : 300)) || objMoved) {
        const spPt = chooseStandPoint(state, i, obj, sp, isAnimal, a.useAngleBias)
        if (spPt) {
          a.standX = spPt.x; a.standZ = spPt.z; a.standY = spPt.y; a.standLock = spPt.lock
          a.standObjX = obj.center.x; a.standObjZ = obj.center.z
          a.standT = tickNow
          a.appBestT = tickNow; a.appBestD = undefined
          a.f.flat = null // replan to new stand point
        } else {
          a.standFailT = (a.standFailT || 0)
          if (tickNow - a.stageT > (a.standT < 0 ? 90 : 0) && !a.hadValidStand) {
            // no valid stand point right now -> give up item cleanly and fast
            finishJob(i, false, 700)
            return act
          }
          // keep old stand point briefly if had one
          if (!a.standT || tickNow - a.standT > 300) { finishJob(i, false, 700); return act }
        }
      }
      a.hadValidStand = true

      if (a.appBestD === undefined || a.appStandKey !== (Math.round(a.standX * 4) + ',' + Math.round(a.standZ * 4))) {
        a.appBestD = 999; a.appStandKey = Math.round(a.standX * 4) + ',' + Math.round(a.standZ * 4)
      }
      const curDStand = Math.hypot(p.center.x - a.standX, p.center.z - a.standZ)
      if (curDStand < a.appBestD - 0.3) { a.appBestD = curDStand; a.appBestT = tickNow }
      if (a.appBestT === undefined) a.appBestT = tickNow
      const mv = moveAgent(state, i, a.standX, a.standY, a.standZ, {
        maxSpeed: isAnimal ? CFG.animalSpeed : CFG.soloSpeed,
        arriveTol: 0.18,
        repathEvery: isAnimal ? 30 : 180,
        targetId: job.id
      })
      act.x = mv.x; act.z = mv.z

      const dStandP = Math.hypot(p.center.x - a.standX, p.center.z - a.standZ)
      const G = isAnimal ? Math.hypot(p.center.x - obj.center.x, p.center.z - obj.center.z) : rectDistG(p, obj, sp)
      const yOK = Math.abs(p.center.y - obj.center.y) < 1.45
      // Check predict at current pos (cached every 2 ticks)
      if (tickNow - a.predCacheT >= 2) {
        a.predW = predictGrabCached(p, false)
        a.predWL = predictGrabCached(p, true)
        a.predCacheT = tickNow
      }
      const okW = a.predW, okL = a.predWL
      const curGood = (okL && okL.id === job.id && okL.margin > 0.03) || (okW && okW.id === job.id && okW.margin > 0.03)
      if ((curGood && G < 1.18 && yOK && (dStandP < 0.32 || G < 0.85)) || (dStandP < 0.2 && yOK)) {
        setStage(a, 'grab')
        a.slowTicks = 0
      } else if (levelId === 4
        ? (tickNow - a.stageT > 900)
        : (tickNow - a.stageT > (job.multiFloor ? 1200 : 750) || (tickNow - (a.appBestT || a.stageT) > 270))) {
        a.appBestT = tickNow
        finishJob(i, false, levelId === 4 ? 480 : 500)
      }
      return act
    }

    if (a.stage === 'grab') {
      if (p.heldItemId === job.id) {
        setStage(a, 'carry')
        a.offX = null
        a.carryStall = 0
        a.carryProgT = tickNow; a.carryProgX = obj.center.x; a.carryProgZ = obj.center.z
        job.radiusBoost = 0
        return act
      }
      if (p.heldItemId && p.heldItemId !== job.id) {
        if (tickNow - a.lastUseT >= 4) { act.use = true; a.lastUseT = tickNow; a.wrongGrabs++ }
        if (a.wrongGrabs >= 3) { a.wrongGrabs = 0; finishJob(i, false, 600) }
        return act
      }
      const G = isAnimal ? Math.hypot(p.center.x - obj.center.x, p.center.z - obj.center.z) : rectDistG(p, obj, sp)
      const wL = predictGrabCached(p, true)
      const wN = predictGrabCached(p, false)
      let lockMode = a.standLock
      let good = false
      if (wL && wL.id === job.id && wL.margin > 0.025 && wL.winG < 1.18 && wL.winDy < 1.08) { lockMode = true; good = true }
      else if (wN && wN.id === job.id && wN.margin > 0.025 && wN.winG < 1.18 && wN.winDy < 1.08) { lockMode = false; good = true }
      act.lock = lockMode

      if (good && G < 1.2) {
        if (tickNow - a.lastUseT >= 3) { act.use = true; a.lastUseT = tickNow }
        a.slowTicks = 0
      } else {
        // Return to exact verified stand point; if already there, count slow ticks
        const dx = a.standX - p.center.x, dz = a.standZ - p.center.z, dS = Math.hypot(dx, dz)
        if (dS > 0.16) {
          const mv = safeMove(dx / dS * 0.45, dz / dS * 0.45)
          act.x = mv.x; act.z = mv.z
        }
        a.slowTicks = (a.slowTicks || 0) + 1
        if (a.slowTicks > 24) {
          a.slowTicks = 0
          a.useAngleBias += 1.2
          a.standT = -999
          setStage(a, 'approach')
          a.approachTries++
          if (a.approachTries >= 3) { finishJob(i, false, 800); return act }
        }
      }
      if (tickNow - a.stageT > 110) {
        a.slowTicks = 0
        a.standT = -999
        setStage(a, 'approach')
        a.approachTries++
        if (a.approachTries >= 3) { finishJob(i, false, 800) }
      }
      return act
    }

    if (a.stage === 'verify') {
      if (obj.state === 'in') { finishJob(i, true); return act }
      if (p.heldItemId === job.id) {
        if (tickNow - a.lastUseT >= 4) { act.use = true; a.lastUseT = tickNow }
        return act
      }
      // Unheld: DO NOT touch use; let item settle in truck.
      if (tickNow - a.stageT > CFG.verifyTicks) {
        setStage(a, 'approach')
        a.standT = -999
        job.deepTry = (job.deepTry || 0) + 1
        if (job.deepTry > 4 || a.dropCount > 5) { markCooldown(job.id, 500, true); finishJob(i, false) }
      }
      return act
    }

    if (a.stage === 'carry') {
      if (obj.state === 'in') { finishJob(i, true); return act }
      if (!p.heldItemId) {
        if (isInsideTruck(obj, sp, isAnimal, 0.02)) { setStage(a, 'verify'); return act }
        a.dropCount++
        if (a.dropCount > 5 || obj.state === 'broken') {
          finishJob(i, false, 700)
          return act
        }
        setStage(a, 'approach')
        a.standT = -999
        return act
      }

      if (p.carryStyle === 'drag' && heavyMap.get(obj.shapeId) && obj.kg > p.capacityKg) {
        a.dragSince = a.dragSince || tickNow
        if (tickNow - a.dragSince > 40) {
          act.use = true; a.dragSince = 0; markCooldown(job.id, 120, false); job.failedSolo = true; finishJob(i, false)
          return act
        }
      } else a.dragSince = 0

      // Item movement stall monitor (every 80 ticks)
      if (tickNow - a.carryProgT >= 80) {
        const moved = Math.hypot(obj.center.x - a.carryProgX, obj.center.z - a.carryProgZ)
        a.carryProgX = obj.center.x; a.carryProgZ = obj.center.z; a.carryProgT = tickNow
        if (moved < 0.45) a.carryStall++
        else a.carryStall = 0
        const maxStalls = levelId === 4 ? 5 : CFG.maxCarryStalls
        if (a.carryStall >= maxStalls) {
          stats.soloGiveUp++
          act.use = true; a.lastUseT = tickNow
          finishJob(i, false, 900)
          return act
        }
      }

      // Compute current item half extents and current offset player->item
      const he = isAnimal ? { x: animalR(sp), z: animalR(sp) } : shapeHalfExtents(sp.width, sp.depth, obj.yaw || 0)
      const offX = obj.center.x - p.center.x, offZ = obj.center.z - p.center.z

      // Player feasible interval in truck (avoid rails and ramp edge): x in [minX+0.55, maxX-0.55], z in [minZ+0.6, maxZ-0.6]
      // Item feasible interval given offset: target item center must be in [minX+he.x+m, maxX-he.x-m] -> player = item - off in [minX+he.x+m-offX, ...]
      const m = 0.12
      const pxLo = Math.max(T.minX + 0.55, T.minX + he.x + m - offX), pxHi = Math.min(T.maxX - 0.55, T.maxX - he.x - m - offX)
      const pzLo = Math.max(T.minZ + 0.62, T.minZ + he.z + m - offZ), pzHi = Math.min(T.maxZ - 0.6, T.maxZ - he.z - m - offZ)
      const lane = (i === 0 ? -1.0 : 1.0) + ((hcode(job.id) % 5) - 2) * 0.15
      const preferPX = clamp(tcx + lane, pxLo, pxHi)
      const preferPZ = clamp(T.minZ + 1.45, pzLo, pzHi)
      const playerGoalX = pxHi >= pxLo ? preferPX : tcx
      const playerGoalZ = pzHi >= pzLo ? preferPZ : (T.minZ + T.maxZ) / 2

      const spd = obj.fragile ? CFG.fragileSpeed : CFG.carrySpeed
      const mv = moveAgent(state, i, playerGoalX, T.groundY, playerGoalZ, {
        maxSpeed: spd,
        connSpeed: obj.fragile ? 1.6 : 1.9,
        arriveTol: 0.25,
        repathEvery: 180,
        radius: 0.42,
        itemExtraR: 0.15,
        targetId: job.id,
        hardCircles: true
      })
      act.x = mv.x; act.z = mv.z
      act.lock = heavyMap.get(obj.shapeId) ? false : CFG.carryLockLight

      // Item horizontal speed governor: keep held item below impact threshold (3.4) to prevent whipping impacts
      const vIx = obj.velocity.x, vIz = obj.velocity.z
      const vItemH = Math.hypot(vIx, vIz)
      const safeV = obj.fragile ? CFG.fragileItemSpeed : CFG.normalItemSpeed
      if (vItemH > safeV) {
        const sc = clamp(safeV / vItemH, 0.18, 1)
        act.x *= sc; act.z *= sc
      } else {
        // predictive wall hit brake: check clearance ahead along item velocity
        const pxI = obj.center.x + vIx * 0.28, pzI = obj.center.z + vIz * 0.28
        const L = nav.levels[nav.levelForPos(obj.center.x, obj.bottomY, obj.center.z, p.floor)]
        const cNow = nav.clearAt(L, obj.center.x, obj.center.z, bmNow)
        const cAhead = nav.clearAt(L, pxI, pzI, bmNow)
        if (vItemH > 1.4 && cAhead < cNow - 0.12 && cAhead < 0.9) {
          const sc = clamp(cAhead / 0.9, 0.2, 0.8)
          act.x *= sc; act.z *= sc
        }
      }

      const inside = isInsideTruck(obj, sp, isAnimal, CFG.releaseMargin)
      const botAbove = obj.bottomY >= T.groundY - 0.03
      const dropH = obj.bottomY - T.groundY
      const maxDropH = obj.fragile ? 0.7 : 1.15
      const hSpd = Math.hypot(obj.velocity.x, obj.velocity.z)
      // Release as soon as item AABB inside truck with margin and reasonable speed (or held a while inside)
      if (inside && botAbove && (dropH < maxDropH || tickNow - a.stageT > 600) && (hSpd < 2.8 || (inside && tickNow - a.stageT > 450))) {
        act.use = true
        a.lastUseT = tickNow
        setStage(a, 'verify')
        return act
      }
      if (tickNow - a.stageT > 1200) {
        // Fallback: drop wherever near truck; verify handles outcome
        act.use = true
        a.lastUseT = tickNow
        setStage(a, 'verify')
        return act
      }
      return act
    }
    return act
  }

  function isWideHeavy(sp) {
    return !!(sp && (sp.width >= 1.5 || sp.depth >= 1.5 || (sp.parts && sp.parts.length > 1)))
  }

  function scoreTarget(state, i, obj, isAnimal) {
    const p = state.players[i]
    const sp = shMap.get(obj.shapeId)
    if (!sp) return -1
    if (cooldownUntil.get(obj.id) > tickNow) return -1
    if (teamJob && teamJob.id === obj.id) return -1
    const fc = failCount.get(obj.id) || 0
    if (fc >= 3) return -1
    const isH = heavyMap.get(obj.shapeId)
    if (isH && obj.kg > p.capacityKg) return -1
    const wideH = isH && isWideHeavy(sp)
    const upHeavy = isH && (obj.floor ?? obj.lastFloor ?? 1) > 1
    if (isAnimal && obj.state === 'charge') return -1
    if (obj.kg > 200) return -1

    const dP = Math.hypot(obj.center.x - p.center.x, obj.center.z - p.center.z)
    let dT = Math.hypot(obj.center.x - tcx, obj.center.z - (T.minZ + 1.4))
    // real path distance (cached per item until moved)
    const tp = truckPathLen(state, obj)
    if (tp < 900) dT = tp
    const flItem = obj.floor ?? obj.lastFloor ?? 1
    const flP = p.floor ?? p.lastFloor ?? 1
    const flDiff = Math.abs(flItem - 1)
    const flDiffP = Math.abs(flItem - flP)
    const cap = p.capacityKg
    const pace = (obj.kg * 5 <= cap * 3) ? 1 : 0.5
    const vCarry = (isAnimal ? 3.0 : 2.9) * (0.45 + 0.55 * pace)
    const estTime = (dP * 1.25) / 4.4 + (dT * 1.15) / vCarry + 3.5 + flDiffP * 3.5
    let val = obj.value
    if (obj.fragile) val *= 0.92
    if (isAnimal && obj.species === 'ram') val *= 1.5
    if (wideH) val *= CFG.wideHeavyValFactor // prefer compact items first, still deliver wide heavy when available
    if (upHeavy) val *= CFG.upperHeavyValFactor
    val /= (1 + fc * 0.7)
    return val / Math.max(4, estTime)
  }

  function runPickupJob(state, i, job) {
    const p = state.players[i]
    const act = drv.baseAct()
    if (job.id === 'glove' && p.equipment.glove) { finishJob(i, true); return act }
    const pk = state.changes.pickups.find(x => x.id === job.id)
    if (!pk || !pk.active) {
      finishJob(i, !!(p.equipment[job.id]))
      return act
    }
    const mv = moveAgent(state, i, pk.center.x, pk.center.y || 0, pk.center.z, { maxSpeed: 4.4, arriveTol: 0.16, repathEvery: 120 })
    act.x = mv.x; act.z = mv.z
    if (tickNow - ag[i].stageT > 900) finishJob(i, false)
    return act
  }

  function assignJob(state, i) {
    const p = state.players[i]
    const a = ag[i]
    const glove = state.changes.pickups.find(x => x.id === 'glove' && x.active)
    if (glove && CFG.enableGlove && !p.equipment.glove) {
      const other = ag[1 - i]
      const otherOnGlove = other.job && other.job.kind === 'pickup' && other.job.id === 'glove'
      const otherHas = state.players[1 - i].equipment.glove
      if (!otherOnGlove && !otherHas && (tickNow < 900 || Math.hypot(glove.center.x - p.center.x, glove.center.z - p.center.z) < 12)) {
        a.job = { kind: 'pickup', id: 'glove' }
        setStage(a, 'approach')
        return
      }
    }
    let best = null, bestScore = 0
    const otherJob = ag[1 - i].job
    for (const it of state.items) {
      if (it.type !== 'cargo' || it.state === 'in' || it.state === 'broken') continue
      if (state.players[1 - i].heldItemId === it.id) continue
      if (otherJob && otherJob.id === it.id) continue
      if (teamJob && teamJob.id === it.id) continue
      const sc = scoreTarget(state, i, it, false)
      if (sc > bestScore) { bestScore = sc; best = { kind: 'cargo', id: it.id } }
    }
    for (const an of state.animals) {
      if (an.state === 'in' || an.state === 'caught' || an.state === 'charge') continue
      if (state.players[1 - i].heldItemId === an.id) continue
      if (otherJob && otherJob.id === an.id) continue
      if (teamJob && teamJob.id === an.id) continue
      const sc = scoreTarget(state, i, an, true)
      if (sc > bestScore) { bestScore = sc; best = { kind: 'animal', id: an.id } }
    }
    if (!best) {
      // Fallback pass ignoring cooldown (only failCount < 3 & liftable) so players never idle while eligible items remain
      for (const it of state.items) {
        if (it.type !== 'cargo' || it.state === 'in' || it.state === 'broken') continue
        if (state.players[1 - i].heldItemId === it.id) continue
        if (otherJob && otherJob.id === it.id) continue
        if ((failCount.get(it.id) || 0) >= 3) continue
        const isH = heavyMap.get(it.shapeId)
        if (isH && it.kg > p.capacityKg) continue
        const d = Math.hypot(it.center.x - p.center.x, it.center.z - p.center.z)
        const sc = (it.value * (it.fragile ? 0.9 : 1)) / (d + 5)
        if (sc > bestScore) { bestScore = sc; best = { kind: 'cargo', id: it.id } }
      }
    }
    if (best) {
      a.job = best
      setStage(a, 'approach')
      a.useAngleBias = (hcode(best.id) % 16) * (TAU / 16)
      a.standT = -999
    }
  }

  // ---------------- TEAM JOBS ----------------
  function findTeamCandidate(state) {
    const capTeam = (state.players[0].equipment.glove ? 80 : 55) + (state.players[1].equipment.glove ? 80 : 55)
    const soloCapMax = Math.max(state.players[0].capacityKg, state.players[1].capacityKg)
    let best = null, bestSc = 0
    const consider = (obj, isAnimal) => {
      if (obj.state === 'in' || obj.state === 'broken' || obj.state === 'caught') return
      if (cooldownUntil.get(obj.id) > tickNow) return
      if ((failCount.get(obj.id) || 0) >= 2) return
      if (obj.kg > 200) return
      const sp = shMap.get(obj.shapeId)
      if (!sp) return
      const isH = isAnimal ? obj.kg > 55 : heavyMap.get(obj.shapeId)
      if (!isH) return
      const wide = isAnimal ? false : isWideHeavy(sp)
      if (obj.kg <= soloCapMax && !wide) return // non-wide items handled by solo jobs
      if (obj.kg > capTeam) return
      const flObj = obj.floor ?? obj.lastFloor ?? 1
      if (flObj !== 1) return // team jobs on ground floor only (stairs solo only)
      const dT = Math.hypot(obj.center.x - tcx, obj.center.z - (T.minZ + 1.4))
      const dAvg = (Math.hypot(obj.center.x - state.players[0].center.x, obj.center.z - state.players[0].center.z) +
                   Math.hypot(obj.center.x - state.players[1].center.x, obj.center.z - state.players[1].center.z)) * 0.5
      const estT = dAvg * 1.2 / 4.2 + (dT * 1.3 + Math.abs(flObj - 1) * 12) / 1.5 + 10
      let sc = (obj.value * (wide ? 1.05 : 0.94)) / Math.max(8, estT)
      if (sc > bestSc) { bestSc = sc; best = { id: obj.id, isAnimal, canDrag: false, sc, value: obj.value } }
    }
    for (const it of state.items) if (it.type === 'cargo') consider(it, false)
    for (const an of state.animals) consider(an, true)
    return best && bestSc > CFG.teamMinScore ? best : null
  }

  function startTeamJob(state, cand) {
    teamJob = {
      bornT: tickNow,
      id: cand.id,
      isAnimal: cand.isAnimal,
      canDrag: false,
      stage: 'approach',
      t: tickNow,
      sideChoice: 0,
      roleOfPlayer: null,
      path: null,
      wp: 0,
      lastPathT: -999,
      grabTry: 0,
      stallN: 0,
      progX: 0, progZ: 0, progT: tickNow,
      assigned: null,
      skipDecided: false
    }
  }

  function abortTeamJob(coolTicks = 600, incFail = true) {
    stats.teamAbort = (stats.teamAbort || 0) + 1
    if (teamJob) {
      markCooldown(teamJob.id, coolTicks, incFail)
      lastTeamEndT = tickNow
    }
    teamJob = null
  }

  function rayBoxExitLocal(comL, dirLocal, hw, hd) {
    // distance from comL along dirLocal to box boundary [-hw,hw]x[-hd,hd]
    let t = Infinity
    if (Math.abs(dirLocal.x) > 1e-6) t = Math.min(t, (dirLocal.x > 0 ? (hw - comL.x) : (-hw - comL.x)) / dirLocal.x)
    if (Math.abs(dirLocal.z) > 1e-6) t = Math.min(t, (dirLocal.z > 0 ? (hd - comL.z) : (-hd - comL.z)) / dirLocal.z)
    return isFinite(t) && t > 0 ? t : Math.hypot(hw, hd)
  }

  function teamStandPoints(obj, sp, sideChoice) {
    // legacy fallback kept for compatibility with carry formation (returns simple axis points)
    const com = comMap.get(obj.shapeId) || { x: 0, z: 0 }
    const yaw = obj.yaw || 0
    const cw = toWorld(com.x, com.z, yaw)
    const comWx = obj.center.x + cw.x, comWz = obj.center.z + cw.z
    const u = sideChoice === 0 ? { x: Math.cos(yaw), z: -Math.sin(yaw) } : { x: Math.sin(yaw), z: Math.cos(yaw) }
    const lu = toLocal(u.x, u.z, yaw)
    const t = rayBoxExitLocal({ x: com.x, z: com.z }, lu, sp.width / 2, sp.depth / 2)
    const d = t + 0.6
    return [
      { x: comWx - u.x * d, z: comWz - u.z * d, u, lx: -d, lz: 0 },
      { x: comWx + u.x * d, z: comWz + u.z * d, u, lx: d, lz: 0 }
    ]
  }

  function findVerifiedTeamPair(state, obj, sp) {
    const peelC = getPeelCircles(state)
    const gy = groundOf(obj)
    const Lv = nav.levels[nav.levelForPos(obj.center.x, gy, obj.center.z, obj.floor || obj.lastFloor)]
    const com = comMap.get(obj.shapeId) || { x: 0, z: 0 }
    const yaw = obj.yaw || 0
    const cw = toWorld(com.x, com.z, yaw)
    const comWx = obj.center.x + cw.x, comWz = obj.center.z + cw.z
    const pyEst = gy + 0.62
    let best = null
    const nA = 12
    for (let k = 0; k < nA; k++) {
      const ang = k / nA * TAU + 0.13 // slight offset from exact diagonals
      const u = { x: Math.sin(ang), z: Math.cos(ang) }
      const lu = toLocal(u.x, u.z, yaw)
      const tPlus = rayBoxExitLocal({ x: com.x, z: com.z }, lu, sp.width / 2, sp.depth / 2)
      const tMinus = rayBoxExitLocal({ x: com.x, z: com.z }, { x: -lu.x, z: -lu.z }, sp.width / 2, sp.depth / 2)
      const dNeg = tMinus + 0.58, dPos = tPlus + 0.58
      const pNeg = { x: comWx - u.x * dNeg, z: comWz - u.z * dNeg }
      const pPos = { x: comWx + u.x * dPos, z: comWz + u.z * dPos }
      if (!nav.isPosFree(Lv, pNeg.x, pNeg.z, bmNow, 0.38, peelC)) continue
      if (!nav.isPosFree(Lv, pPos.x, pPos.z, bmNow, 0.38, peelC)) continue
      // Both must be predictable to target with some lock mode (for P0 and P1 individually we re-check lock in grab)
      const okP = (pt, player) => {
        const a = predictGrab(state, player, true, pt.x, pt.z, pyEst)
        const b = predictGrab(state, player, false, pt.x, pt.z, pyEst)
        const hitA = a && a.id === obj.id && a.margin > 0.02
        const hitB = b && b.id === obj.id && b.margin > 0.02
        if (!hitA && !hitB) return null
        return hitA ? true : false
      }
      // evaluate both role assignments of P0/P1 to Neg/Pos
      for (const swap of [false, true]) {
        const t0 = swap ? pPos : pNeg, t1 = swap ? pNeg : pPos
        const lk0 = okP(t0, state.players[0]), lk1 = okP(t1, state.players[1])
        if (lk0 === null || lk1 === null) continue
        const cost = Math.hypot(t0.x - state.players[0].center.x, t0.z - state.players[0].center.z) + Math.hypot(t1.x - state.players[1].center.x, t1.z - state.players[1].center.z)
        // small preference for side pairs with balanced stand distances
        const sc = cost + Math.abs(dNeg - dPos) * 0.3
        if (!best || sc < best.sc) {
          best = {
            sc, roleOfPlayer: swap ? [1, 0] : [0, 1],
            pts: swap ? [pPos, pPos] : null, // build pts indexed by role below
            rolesPts: { 0: pNeg, 1: pPos }, // role 0 = Neg side, role 1 = Pos side
            locks: { 0: lk0, 1: lk1 }, // note roleOfPlayer maps player i -> role; need per-role locks from the matching player
            u
          }
          // store locks per role from the player assigned to that role
          best.roleLocks = { [best.roleOfPlayer[0]]: lk0, [best.roleOfPlayer[1]]: lk1 }
          best.ptsByRole = best.rolesPts
        }
      }
    }
    if (!best) return null
    return { roleOfPlayer: best.roleOfPlayer, ptsByRole: best.ptsByRole, roleLocks: best.roleLocks, u: best.u }
  }

  function runTeamRole(state, i) {
    const p = state.players[i]
    const obj = teamJob.isAnimal ? animById.get(teamJob.id) : itemById.get(teamJob.id)
    const act = drv.baseAct()
    if (!obj || obj.state === 'in' || obj.state === 'caught' || obj.state === 'broken') return act
    if (tickNow - teamJob.bornT > 1500) {
      if (i === 0) abortTeamJob(1200, true)
      return act
    }
    if (p.downSec > 0 || !p.canControl) return act

    const sp = shMap.get(obj.shapeId)
    const gyObj = groundOf(obj)

    if (teamJob.stage === 'approach') {
      if (!teamJob.verifiedPair || tickNow - (teamJob.pairT || 0) > 120) {
        const vp = findVerifiedTeamPair(state, obj, sp)
        teamJob.verifiedPair = vp
        teamJob.pairT = tickNow
      }
      const vp = teamJob.verifiedPair
      if (!vp) {
        // no verified side pair currently -> abort quickly, don't waste 25s
        if (i === 0) abortTeamJob(600, true)
        return act
      }
      const role = vp.roleOfPlayer[i]
      const tgt = vp.ptsByRole[role]
      if (p.heldItemId && p.heldItemId !== obj.id) {
        if (tickNow - ag[i].lastUseT >= 4) { act.use = true; ag[i].lastUseT = tickNow }
        return act
      }
      const mv = moveAgent(state, i, tgt.x, gyObj, tgt.z, {
        maxSpeed: 3.6, arriveTol: 0.2, repathEvery: 180, targetId: obj.id
      })
      act.x = mv.x; act.z = mv.z

      const dT = Math.hypot(p.center.x - tgt.x, p.center.z - tgt.z)
      const predL = predictGrabCached(p, true)
      const predN = predictGrabCached(p, false)
      const predOk = (predL.id === obj.id && predL.margin > 0.02) || (predN.id === obj.id && predN.margin > 0.02)
      const prevReady = ag[i].teamAtSide
      if (p.heldItemId === obj.id) ag[i].teamAtSide = true
      else if (p.heldItemId && p.heldItemId !== obj.id) ag[i].teamAtSide = false
      else if (dT < 0.34 && predOk) ag[i].teamAtSide = true
      else if (ag[i].teamAtSide && dT < 0.75) ag[i].teamAtSide = true
      else ag[i].teamAtSide = false
      if (ag[i].teamAtSide && !prevReady) teamJob.t = tickNow

      if (ag[0].teamAtSide && ag[1].teamAtSide) {
        teamJob.stage = 'grab'
        teamJob.t = tickNow
        teamJob.grabTry++
        ag[0].f.flat = null; ag[1].f.flat = null
      } else if (tickNow - teamJob.t > 900) {
        if (i === 0) abortTeamJob(700, true)
      }
      return act
    }

    if (teamJob.stage === 'grab') {
      if (state.players[0].heldItemId === obj.id && state.players[1].heldItemId === obj.id) {
        teamJob.stage = 'carry'
        if (teamJob.verifiedPair) teamJob.roleOfPlayer = teamJob.verifiedPair.roleOfPlayer
        teamJob.carryOff = null
        teamJob.t = tickNow
        teamJob.path = null
        teamJob.wp = 0
        teamJob.progX = obj.center.x; teamJob.progZ = obj.center.z; teamJob.progT = tickNow
        teamJob.stallN = 0
        return act
      }
      if (p.heldItemId === obj.id) {
        // holding target, wait for partner (stay put gently toward our side point to keep geometry)
        return act
      }
      if (p.heldItemId && p.heldItemId !== obj.id) {
        if (tickNow - ag[i].lastUseT >= 4) { act.use = true; ag[i].lastUseT = tickNow }
        return act
      }
      const wL = predictGrabCached(p, true)
      const wN = predictGrabCached(p, false)
      let lockMode = true, good = false
      if (wL.id === obj.id && wL.margin > 0.02 && wL.winG < 1.2 && wL.winDy < 1.09) { lockMode = true; good = true }
      else if (wN.id === obj.id && wN.margin > 0.02 && wN.winG < 1.2 && wN.winDy < 1.09) { lockMode = false; good = true }
      act.lock = lockMode
      const G = teamJob.isAnimal ? Math.hypot(p.center.x - obj.center.x, p.center.z - obj.center.z) : rectDistG(p, obj, sp)
      if (good && G < 1.25) {
        if (tickNow - ag[i].lastUseT >= 4) { act.use = true; ag[i].lastUseT = tickNow }
      } else {
        const dx = obj.center.x - p.center.x, dz = obj.center.z - p.center.z, l = Math.hypot(dx, dz) || 1
        act.x = dx / l * 0.35; act.z = dz / l * 0.35
      }
      if (tickNow - teamJob.t > 140) {
        if (teamJob.grabTry >= 3) { abortTeamJob(700, true); return act }
        for (let k = 0; k < 2; k++) ag[k].teamAtSide = false
        teamJob.verifiedPair = null
        teamJob.stage = 'approach'
        teamJob.t = tickNow
      }
      return act
    }

    if (teamJob.stage === 'carry') {
      if (p.heldItemId !== obj.id) {
        teamJob.regrabN = (teamJob.regrabN || 0) + 1
        if (teamJob.regrabN > 4 || tickNow - teamJob.t > 2800) { abortTeamJob(800, true); return act }
        for (let k = 0; k < 2; k++) ag[k].teamAtSide = false
        teamJob.stage = 'approach'
        teamJob.t = tickNow
        return act
      }

      // Stall monitor for team carry
      if (tickNow - teamJob.progT >= 90) {
        const moved = Math.hypot(obj.center.x - teamJob.progX, obj.center.z - teamJob.progZ)
        teamJob.progX = obj.center.x; teamJob.progZ = obj.center.z; teamJob.progT = tickNow
        if (moved < 0.4) teamJob.stallN++
        else teamJob.stallN = 0
        if (teamJob.stallN >= 4) { abortTeamJob(1000, true); return act }
      }

      const tx = tcx - 0.2, tz = T.minZ + 1.55
      if (!teamJob.path || tickNow - teamJob.lastPathT > 150) {
        const circles = getAvoidCircles(state, obj.id, true, Math.min(sp.width, sp.depth) * 0.2)
        const wantR = clamp(Math.min(sp.width, sp.depth) * 0.5 + 0.15, 0.45, 1.25)
        let segs = nav.findRoute(obj.center.x, gyObj, obj.center.z, tx, T.groundY, tz, { brokenMask: bmNow, circles, radius: wantR, hardCircles: getHardCircles(state) })
        if (!segs) segs = nav.findRoute(obj.center.x, gyObj, obj.center.z, tx, T.groundY, tz, { brokenMask: bmNow, radius: 0.45 })
        if (segs) {
          const pts = []
          for (const s of segs) for (const pt of s.pts) pts.push({ x: pt.x, z: pt.z })
          if (pts.length) { teamJob.path = pts; teamJob.wp = 0; teamJob.lastPathT = tickNow }
        } else teamJob.lastPathT = tickNow
      }
      const wps = teamJob.path || [{ x: tx, z: tz }]
      while (teamJob.wp < wps.length - 1 && Math.hypot(wps[teamJob.wp].x - obj.center.x, wps[teamJob.wp].z - obj.center.z) < 1.05) teamJob.wp++
      const w = wps[teamJob.wp] || { x: tx, z: tz }
      let dx = w.x - obj.center.x, dz = w.z - obj.center.z
      let dl = Math.hypot(dx, dz)
      if (dl < 1e-4) { dx = tx - obj.center.x; dz = tz - obj.center.z; dl = Math.hypot(dx, dz) || 1 }
      const dirX = dx / dl, dirZ = dz / dl

      const role = teamJob.roleOfPlayer ? teamJob.roleOfPlayer[i] : (teamJob.verifiedPair ? teamJob.verifiedPair.roleOfPlayer[i] : i)
      let errX = 0, errZ = 0
      if (teamJob.verifiedPair) {
        // desired offset relative to current item center: standPt - initialObjCenterAtApproach approx using current comWorld
        const u = teamJob.verifiedPair.u
        const standPt = teamJob.verifiedPair.ptsByRole[role]
        // offset vector fixed at grab time is most stable -> store at carry start
        if (!teamJob.carryOff) {
          teamJob.carryOff = [0, 1].map(k => ({ x: state.players[k].center.x - obj.center.x, z: state.players[k].center.z - obj.center.z }))
        }
        // player i is index i in carryOff
        const offI = teamJob.carryOff[i]
        errX = (obj.center.x + offI.x) - p.center.x
        errZ = (obj.center.z + offI.z) - p.center.z
      }

      const dTruck = Math.hypot(tx - obj.center.x, tz - obj.center.z)
      let throttle = clamp(dTruck * 0.6, 0.3, obj.fragile ? 0.72 : CFG.teamCarryThrottle)
      let mx = dirX * throttle + clamp(errX, -0.5, 0.5) * 0.75
      let mz = dirZ * throttle + clamp(errZ, -0.5, 0.5) * 0.75
      if (teamJob.stallN >= 1) { mx = dirX * 0.85; mz = dirZ * 0.85 }
      // contact projection for team players so they slide along walls instead of pushing
      const cts = state.contacts ? state.contacts[p.id] : null
      if (cts && cts.length) {
        for (let k = 0; k < cts.length && k < 6; k++) {
          const c = cts[k]
          const nl = Math.hypot(c.normal.x, c.normal.z)
          if (nl < 1e-4) continue
          const ux = c.normal.x / nl, uz = c.normal.z / nl
          const push = mx * ux + mz * uz
          if (push > 0) { mx -= push * ux; mz -= push * uz }
        }
      }
      const mv = safeMove(mx, mz)
      act.x = mv.x; act.z = mv.z

      const pad = teamJob.isAnimal ? (animalR(sp) + 0.08) : 0.1
      const inside = teamJob.isAnimal
        ? (obj.center.x - pad >= T.minX && obj.center.x + pad <= T.maxX && obj.center.z - pad >= T.minZ && obj.center.z + pad <= T.maxZ)
        : isInsideTruck(obj, sp, false, pad)
      const botOk = obj.bottomY >= T.groundY - 0.03 && (obj.bottomY - T.groundY) < 1.0
      if (inside && botOk) {
        teamJob.stage = 'place'
        teamJob.t = tickNow
        act.use = true
        ag[i].lastUseT = tickNow
      } else if (tickNow - teamJob.t > 2600) {
        abortTeamJob(900, true)
      }
      return act
    }

    if (teamJob.stage === 'place') {
      if (obj.state === 'in' || obj.state === 'caught') return act
      if (p.heldItemId === obj.id) {
        if (tickNow - ag[i].lastUseT >= 4) { act.use = true; ag[i].lastUseT = tickNow }
        return act
      }
      // Step back out of truck slightly so not blocking teammate/other items
      const dx = p.center.x - tcx, dz = -1
      const l = Math.hypot(dx, dz) || 1
      act.x = dx / l * 0.3; act.z = dz / l * 0.3
      if (tickNow - teamJob.t > 60) abortTeamJob(500, true)
      return act
    }
    return act
  }

  function checkTeamDone(state) {
    if (!teamJob) return
    const obj = teamJob.isAnimal ? animById.get(teamJob.id) : itemById.get(teamJob.id)
    if (!obj || obj.state === 'in' || obj.state === 'caught' || obj.state === 'broken') {
      const ok = obj && (obj.state === 'in' || obj.state === 'caught')
      const id = teamJob.id
      for (let i = 0; i < 2; i++) {
        ag[i].inTeam = false
        ag[i].job = null
        ag[i].teamAtSide = false
        ag[i].stage = 'approach'
        drv.clearRoute(ag[i].f)
      }
      teamJob = null
      lastTeamEndT = tickNow + (ok ? -150 : 0) // shorter pause after success
      if (ok) { cooldownUntil.delete(id); failCount.delete(id); stats.teamDone++ } else markCooldown(id, 800, true)
    }
  }

  const api = {
    _predictDetail(state, pi, lockFlag) {
      tickNow = state.tick
      itemById = new Map(state.items.map(x => [x.id, x]))
      animById = new Map(state.animals.map(x => [x.id, x]))
      brokenSetNow = new Set(state.changes ? state.changes.brokenGlass : [])
      disabledIdsNow = new Set(state.changes ? state.changes.disabledObstacleIds : [])
      const p = state.players[pi]
      const out = []
      for (const E of [...state.items, ...state.animals]) {
        const sp = shMap.get(E.shapeId)
        if (!sp) continue
        const isAn = E.type === "animal"
        const ground = groundOf(E)
        const nc = nearClosestLocal(E, sp, p.center.x, p.center.z)
        const G = nc.G
        const high = (E.bottomY - ground) > 0.23
        const K = G + (isAn ? 0.12 : 0) + (high ? (lockFlag ? 1.29 : -0.57) : 0)
        out.push({ id: E.id, G: +G.toFixed(3), K: +K.toFixed(3), high, ground: +ground.toFixed(3), gY: E.groundY, bot: +E.bottomY.toFixed(3), py: +p.center.y.toFixed(3), st: E.state, hold: E.holders, yaw: +(E.yaw||0).toFixed(2) })
      }
      out.sort((a,b)=>a.K-b.K)
      return { pred: predictGrab(state, p, lockFlag), top: out.slice(0, 8) }
    },
    _debug() {
      return {
        ag: ag.map(a => ({ stage: a.stage, job: a.job, stageT: a.stageT, atSide: a.teamAtSide, stall: a.carryStall, wpIdx: a.f.wpIdx, wpsLen: a.f.flat ? a.f.flat.wps.length : 0, cw: a.f.flat && a.f.flat.wps[a.f.wpIdx] ? a.f.flat.wps[a.f.wpIdx] : null, wps: a.f.flat ? a.f.flat.wps.map(w=>({x:+w.x.toFixed(2),z:+w.z.toFixed(2),c:w.connId})) : null })),
        teamJob: teamJob ? { id: teamJob.id, stage: teamJob.stage, bornAgo: tickNow - teamJob.bornT, tAgo: tickNow - teamJob.t, assigned: teamJob.assigned } : null,
        stats
      }
    },
    next(state) {
      tickNow = state.tick
      stateCur = state
      bmNow = nav.brokenMaskFromState(state)
      brokenSetNow = new Set(state.changes ? state.changes.brokenGlass : [])
      itemById = new Map()
      animById = new Map()
      gGroundCache = new Map()
      routeBudget = 3
      for (const it of state.items) itemById.set(it.id, it)
      for (const an of state.animals) animById.set(an.id, an)
      for (const e of state.gameEvents) {
        if (e.type === 'throw' && e.objectId) lockedUntil.set(e.objectId, tickNow + 18)
      }
      if (tickNow % 600 === 0) {
        for (const [k, v] of cooldownUntil) if (v < tickNow) cooldownUntil.delete(k)
      }
      checkTeamDone(state)

      // Assign solo/glove jobs to players not in team first (so team start knows who is genuinely free)
      for (let i = 0; i < 2; i++) if (!ag[i].job) assignJob(state, i)

      const glovePending = state.changes.pickups.some(pk => pk.id === 'glove' && pk.active) && !state.players[0].equipment.glove && !state.players[1].equipment.glove && tickNow < 700
      if (!teamJob && CFG.enableTeam && tickNow >= CFG.teamStartDelay && tickNow - lastTeamEndT > 180 && !glovePending) {
        const cand = findTeamCandidate(state)
        if (cand) {
          let shouldStart = !ag[0].job || !ag[1].job
          if (!shouldStart && cand.value >= 2500 && tickNow > 300) {
            for (let i = 0; i < 2; i++) {
              const a = ag[i]
              if (a.job && a.stage === 'approach' && a.job.kind !== 'pickup' && tickNow - a.stageT < 360) {
                const o = objByAnyId(a.job.id)
                if (o && o.value < cand.value * 0.95) shouldStart = true
              }
            }
          }
          if (shouldStart) startTeamJob(state, cand)
        }
      }

      if (teamJob) {
        if (!teamJob.skipDecided) {
          teamJob.assigned = [false, false]
          for (let i = 0; i < 2; i++) {
            const a = ag[i], p = state.players[i]
            const delivering = a.job && (a.stage === 'carry' || a.stage === 'verify') && !!p.heldItemId
            if (delivering) teamJob.assigned[i] = false
            else { teamJob.assigned[i] = true; a.job = null; a.inTeam = true }
          }
          teamJob.skipDecided = true
        } else {
          for (let i = 0; i < 2; i++) {
            if (!teamJob.assigned[i]) {
              const p = state.players[i], a = ag[i]
              const stillDelivering = a.job && (a.stage === 'carry' || a.stage === 'verify') && !!p.heldItemId
              if (!stillDelivering) { teamJob.assigned[i] = true; a.job = null; a.inTeam = true }
              else if (!a.job) assignJob(state, i)
            }
          }
        }
      }

      const out = [null, null]
      for (let i = 0; i < 2; i++) {
        const a = ag[i]
        if (teamJob && teamJob.assigned && teamJob.assigned[i]) {
          out[i] = runTeamRole(state, i)
          if (!teamJob) {
            // team ended mid-step -> assign fresh solo right away
            if (!a.job) assignJob(state, i)
            out[i] = a.job ? (a.job.kind === 'pickup' ? runPickupJob(state, i, a.job) : runSoloJob(state, i, a.job)) : drv.baseAct()
          }
        } else {
          a.inTeam = false
          a.teamAtSide = false
          if (!a.job) assignJob(state, i)
          if (a.job) {
            if (a.job.kind === 'pickup') out[i] = runPickupJob(state, i, a.job)
            else out[i] = runSoloJob(state, i, a.job)
          } else out[i] = drv.baseAct()
        }
      }

      for (let i = 0; i < 2; i++) {
        const r = out[i] || drv.baseAct()
        const p = state.players[i]
        const a = ag[i]
        let mx = r.x || 0, mz = r.z || 0
        // Watchdog position tracking every 45 ticks
        if (p.canControl && p.grounded && p.downSec <= 0) {
          if (a.wdT === undefined) { a.wdT = tickNow; a.wdX = p.center.x; a.wdZ = p.center.z; a.wdEsc = 0 }
          if (a.wdEsc > 0) {
            a.wdEsc--
            mx = a.wdEX; mz = a.wdEZ
            a.smX = mx * 0.5; a.smZ = mz * 0.5
          } else if (tickNow - a.wdT >= 45) {
            const moved = Math.hypot(p.center.x - a.wdX, p.center.z - a.wdZ)
            // wanted to move if base input non-zero and not holding at grab-wait or verify-wait
            const wantedMove = (Math.hypot(r.x || 0, r.z || 0) > 0.15) && !(a.stage === 'verify' || a.teamAtSide)
            if (wantedMove && moved < 0.18 && (a.lastEscT == null || tickNow - a.lastEscT > 150)) {
              // choose escape direction with best wall clearance at 0.8m, away from contacts
              const gyP = p.groundY != null ? p.groundY : 0
              const L = nav.levels[nav.levelForPos(p.center.x, gyP, p.center.z, p.floor)]
              let bestAng = 0, bestSc = -1
              for (let k = 0; k < 16; k++) {
                const ang = k / 16 * TAU
                const ex = Math.cos(ang), ez = Math.sin(ang)
                let sc = 0
                for (const dd of [0.45, 0.8]) {
                  const qx = p.center.x + ex * dd, qz = p.center.z + ez * dd
                  sc += nav.isPosFree(L, qx, qz, bmNow, 0.3, null) ? 1 : -1.5
                }
                // bonus for direction perpendicular/opposite to recent desired input
                const dot = ex * (r.x || 0) + ez * (r.z || 0)
                sc -= dot * 0.8
                if (sc > bestSc) { bestSc = sc; bestAng = ang }
              }
              a.wdEX = Math.cos(bestAng) * 0.7; a.wdEZ = Math.sin(bestAng) * 0.7
              a.wdEsc = 35
              a.lastEscT = tickNow
              a.f.flat = null // repath after escape
              mx = a.wdEX; mz = a.wdEZ
            }
            a.wdT = tickNow; a.wdX = p.center.x; a.wdZ = p.center.z
          }
        }
        const vx = p.velocity.x, vz = p.velocity.z
        const v = Math.hypot(vx, vz)
        if (p.canControl && p.grounded && p.downSec <= 0) {
          let ml = Math.hypot(mx, mz)
          if (ml < 0.06 && v > 1.6) {
            // gentle forward braking along velocity instead of hard stop
            mx = vx / v * 0.2; mz = vz / v * 0.2; ml = 0.2
          }
          if (ml > 0.05 && v > 2.0) {
            const dot = (mx * vx + mz * vz) / (ml * v)
            const minDot = p.grip < 0.55 ? 0.72 : 0.5
            if (dot < minDot) {
              // rotate desired direction toward velocity direction
              const va = Math.atan2(vz, vx), ma = Math.atan2(mz, mx)
              let diff = angNorm(ma - va)
              const maxAng = Math.acos(minDot)
              if (diff > maxAng) diff = maxAng
              else if (diff < -maxAng) diff = -maxAng
              const na = va + diff
              mx = Math.cos(na) * ml; mz = Math.sin(na) * ml
            }
          }
        }
        const agI = ag[i]
        // Do not slew-limit when player is down/airborne (zero input desired)
        if (!p.canControl || p.downSec > 0 || !p.grounded) { agI.smX = 0; agI.smZ = 0 }
        else {
          const maxStep = r.use ? 0.5 : 0.12
          const dxs = mx - agI.smX, dzs = mz - agI.smZ
          const dsl = Math.hypot(dxs, dzs)
          if (dsl > maxStep && dsl > 1e-6) { mx = agI.smX + dxs / dsl * maxStep; mz = agI.smZ + dzs / dsl * maxStep }
          agI.smX = mx; agI.smZ = mz
        }
        const sm = safeMove(mx, mz)
        out[i] = {
          x: sm.x, z: sm.z,
          use: !!r.use, lock: !!r.lock, jump: !!r.jump, charge: !!r.charge,
          spin: (r.spin === 1 || r.spin === -1) ? r.spin : 0
        }
      }
      return out
    }
  }
  return api
}


module.exports = function createBot(map) { return makeBot(map) }
