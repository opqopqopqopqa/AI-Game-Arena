module.exports = function createBot(map) {
  const CS = 0.25
  const INFL = [0.42, 0.62, 0.85]
  const B = map.bounds
  const NX = Math.ceil((B.maxX - B.minX) / CS), NZ = Math.ceil((B.maxZ - B.minZ) / CS)
  const NN = NX * NZ, FL = map.floors.length, GY = map.floors.map(f => f.groundY)
  const TR = map.truck
  const CAPN = map.rules.capacityKg.normal
  const LV = Number(map.levelId)
  const CFG = LV === 4 ? { occl: false, thr: 0.92, rc: [0.9], rg: [1.0], end: false }
    : LV === 3 ? { occl: true, thr: 1.0, rc: [0.8, 1.05, 1.25], rg: [0.8, 1.05, 1.25], end: true }
    : { occl: true, thr: 0.88, rc: [0.9], rg: [1.0], end: false }

  // ---------- geometry ----------
  function hull2(pts) {
    const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1])
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    const lo = []
    for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q) }
    const up = []
    for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q) }
    lo.pop(); up.pop()
    return lo.concat(up)
  }
  function mkGeo(o) {
    const g = { shape: o.shape, cx: o.center.x, cz: o.center.z, top: o.topY, bot: o.bottomY }
    if (o.shape === 'box') {
      g.hw = o.width / 2; g.hd = o.depth / 2; g.yaw = o.yaw || 0; g.c = Math.cos(g.yaw); g.s = Math.sin(g.yaw)
      const ex = Math.abs(g.c) * g.hw + Math.abs(g.s) * g.hd, ez = Math.abs(g.s) * g.hw + Math.abs(g.c) * g.hd
      g.mnx = g.cx - ex; g.mxx = g.cx + ex; g.mnz = g.cz - ez; g.mxz = g.cz + ez
    } else if (o.shape === 'cylinder') {
      g.rad = o.radius; g.mnx = g.cx - g.rad; g.mxx = g.cx + g.rad; g.mnz = g.cz - g.rad; g.mxz = g.cz + g.rad
    } else {
      g.poly = hull2(o.vertices.map(v => [v.x, v.z]))
      let mnx = 1e9, mxx = -1e9, mnz = 1e9, mxz = -1e9
      for (const v of g.poly) { mnx = Math.min(mnx, v[0]); mxx = Math.max(mxx, v[0]); mnz = Math.min(mnz, v[1]); mxz = Math.max(mxz, v[1]) }
      g.mnx = mnx; g.mxx = mxx; g.mnz = mnz; g.mxz = mxz
    }
    return g
  }
  function inGeo(g, x, z, infl) {
    if (x < g.mnx - infl || x > g.mxx + infl || z < g.mnz - infl || z > g.mxz + infl) return false
    if (g.shape === 'box') {
      const dx = x - g.cx, dz = z - g.cz
      if (g.yaw) { const lx = dx * g.c - dz * g.s, lz = dx * g.s + dz * g.c; return Math.abs(lx) <= g.hw + infl && Math.abs(lz) <= g.hd + infl }
      return Math.abs(dx) <= g.hw + infl && Math.abs(dz) <= g.hd + infl
    }
    if (g.shape === 'cylinder') { const dx = x - g.cx, dz = z - g.cz; const r = g.rad + infl; return dx * dx + dz * dz <= r * r }
    const p = g.poly, n = p.length
    for (let i = 0; i < n; i++) {
      const a = p[i], b = p[(i + 1) % n]
      const ex = b[0] - a[0], ez = b[1] - a[1]
      const cr = ex * (z - a[1]) - ez * (x - a[0])
      if (cr < 0) {
        const len2 = ex * ex + ez * ez
        let t = len2 > 0 ? ((x - a[0]) * ex + (z - a[1]) * ez) / len2 : 0
        t = t < 0 ? 0 : t > 1 ? 1 : t
        const px = a[0] + ex * t - x, pz = a[1] + ez * t - z
        if (px * px + pz * pz > infl * infl) return false
      }
    }
    return true
  }
  function distToGeo(g, x, z) {
    if (g.shape === 'box') {
      const dx = x - g.cx, dz = z - g.cz
      let lx, lz
      if (g.yaw) { lx = dx * g.c - dz * g.s; lz = dx * g.s + dz * g.c } else { lx = dx; lz = dz }
      const ex = Math.max(0, Math.abs(lx) - g.hw), ez = Math.max(0, Math.abs(lz) - g.hd)
      return Math.hypot(ex, ez)
    }
    if (g.shape === 'cylinder') return Math.max(0, Math.hypot(x - g.cx, z - g.cz) - g.rad)
    let best = 1e9
    const p = g.poly, n = p.length
    for (let i = 0; i < n; i++) {
      const a = p[i], b = p[(i + 1) % n]
      const ex = b[0] - a[0], ez = b[1] - a[1]
      const len2 = ex * ex + ez * ez
      let t = len2 > 0 ? ((x - a[0]) * ex + (z - a[1]) * ez) / len2 : 0
      t = t < 0 ? 0 : t > 1 ? 1 : t
      const d = Math.hypot(a[0] + ex * t - x, a[1] + ez * t - z)
      if (d < best) best = d
    }
    return best
  }

  function segHitsGeo(g, x0, z0, x1, z1, infl) {
    if (g.shape === 'box') {
      let ax = x0 - g.cx, az = z0 - g.cz, bx = x1 - g.cx, bz = z1 - g.cz
      if (g.yaw) { const t1 = ax * g.c - az * g.s, t2 = az * g.c + ax * g.s; ax = t1; az = t2; const u1 = bx * g.c - bz * g.s, u2 = bz * g.c + bx * g.s; bx = u1; bz = u2 }
      const hw = g.hw + infl, hd = g.hd + infl
      let t0 = 0, t1 = 1
      const dx = bx - ax, dz = bz - az
      if (Math.abs(dx) < 1e-9) { if (Math.abs(ax) > hw) return false }
      else { let ta = (-hw - ax) / dx, tb = (hw - ax) / dx; if (ta > tb) { const s = ta; ta = tb; tb = s } if (ta > t0) t0 = ta; if (tb < t1) t1 = tb; if (t0 > t1) return false }
      if (Math.abs(dz) < 1e-9) { if (Math.abs(az) > hd) return false }
      else { let ta = (-hd - az) / dz, tb = (hd - az) / dz; if (ta > tb) { const s = ta; ta = tb; tb = s } if (ta > t0) t0 = ta; if (tb < t1) t1 = tb; if (t0 > t1) return false }
      return true
    }
    if (g.shape === 'cylinder') {
      const dx = x1 - x0, dz = z1 - z0, len2 = dx * dx + dz * dz
      let t = len2 > 0 ? ((g.cx - x0) * dx + (g.cz - z0) * dz) / len2 : 0
      t = t < 0 ? 0 : t > 1 ? 1 : t
      return Math.hypot(x0 + dx * t - g.cx, z0 + dz * t - g.cz) <= g.rad + infl
    }
    const mnx = Math.min(x0, x1), mxx = Math.max(x0, x1), mnz = Math.min(z0, z1), mxz = Math.max(z0, z1)
    return !(mxx < g.mnx - infl || mnx > g.mxx + infl || mxz < g.mnz - infl || mnz > g.mxz + infl)
  }
  function nearestOnParts(parts, x, z) {
    let best = null, bd = 1e9
    for (const p of parts) {
      let px, pz
      if (p.shape === 'cylinder') { const dx = x - p.cx, dz = z - p.cz, d = Math.hypot(dx, dz) || 1; px = p.cx + dx / d * p.rad; pz = p.cz + dz / d * p.rad }
      else {
        const dx = x - p.cx, dz = z - p.cz
        let lx = dx * p.c - dz * p.s, lz = dx * p.s + dz * p.c
        lx = Math.max(-p.hw, Math.min(p.hw, lx)); lz = Math.max(-p.hd, Math.min(p.hd, lz))
        px = p.cx + lx * p.c + lz * p.s; pz = p.cz + lz * p.c - lx * p.s
      }
      const d = Math.hypot(px - x, pz - z)
      if (d < bd) { bd = d; best = { x: px, z: pz, d } }
    }
    return best
  }

  // ---------- static world ----------
  const surfBase = map.surfaces.map(mkGeo)
  const obsBase = map.obstacles.map(mkGeo)
  const stepGeos = []
  for (const c of map.connections) {
    for (const s of (c.steps || [])) stepGeos.push(mkGeo(s))
    if (c.landing) stepGeos.push(mkGeo(c.landing))
  }
  const cellX = i => B.minX + (i + 0.5) * CS, cellZ = j => B.minZ + (j + 0.5) * CS
  const supported = new Uint8Array(FL * NN)
  for (let f = 0; f < FL; f++) {
    const g = GY[f]
    const sup = surfBase.concat(stepGeos).filter(s => s.top >= g - 0.06 && s.top <= g + 0.36)
    for (let j = 0; j < NZ; j++) {
      const z = cellZ(j)
      for (let i = 0; i < NX; i++) {
        const x = cellX(i)
        for (const s of sup) if (inGeo(s, x, z, 0.02)) { supported[f * NN + j * NX + i] = 1; break }
      }
    }
  }
  const blkByFloor = []
  for (let f = 0; f < FL; f++) {
    const g = GY[f]
    blkByFloor.push(obsBase.concat(stepGeos).filter(o => o.bot < g + 1.15 && o.top > g + 0.28))
  }
  function buildGrid(infl) {
    const w = new Uint8Array(FL * NN)
    for (let f = 0; f < FL; f++) {
      const blk = blkByFloor[f]
      for (let j = 0; j < NZ; j++) {
        const z = cellZ(j)
        for (let i = 0; i < NX; i++) {
          const id = f * NN + j * NX + i
          if (!supported[id]) continue
          const x = cellX(i)
          let blocked = false
          for (const o of blk) if (inGeo(o, x, z, infl)) { blocked = true; break }
          if (!blocked) w[id] = 1
        }
      }
    }
    return w
  }
  const grids = INFL.map(buildGrid)

  // ---------- connection chains ----------
  const chainX = [], chainY = [], chainZ = [], chainAdj = []
  function addChainNode(x, y, z) { chainX.push(x); chainY.push(y); chainZ.push(z); chainAdj.push([]); return chainX.length - 1 }
  function link(a, b, w) { chainAdj[a].push([b, w]); chainAdj[b].push([a, w]) }
  const chainEnds = []
  for (const c of map.connections) {
    const pts = (c.centerline && c.centerline.length >= 2) ? c.centerline : [c.start, c.end]
    const ids = []
    for (let k = 0; k < pts.length; k++) {
      const a = pts[k]
      if (k > 0) {
        const p = pts[k - 1]
        const len = Math.hypot(a.x - p.x, a.y - p.y, a.z - p.z)
        const n = Math.max(1, Math.round(len / 0.2))
        for (let m = 1; m <= n; m++) {
          const t = m / n
          ids.push(addChainNode(p.x + (a.x - p.x) * t, p.y + (a.y - p.y) * t, p.z + (a.z - p.z) * t))
        }
      } else ids.push(addChainNode(a.x, a.y, a.z))
    }
    for (let k = 1; k < ids.length; k++) {
      const u = ids[k - 1], v = ids[k]
      link(u, v, Math.hypot(chainX[u] - chainX[v], chainY[u] - chainY[v], chainZ[u] - chainZ[v]) + 0.001)
    }
    chainEnds.push(ids[0], ids[ids.length - 1])
  }
  const CN = chainX.length, TOTAL = FL * NN + CN
  const extraByGrid = grids.map(w => {
    const extra = new Map()
    const add = (node, to, wt) => { let a = extra.get(node); if (!a) { a = []; extra.set(node, a) } a.push([to, wt]) }
    for (let a = 0; a < CN; a++) {
      for (let b = a + 1; b < CN; b++) {
        if (Math.abs(chainY[a] - chainY[b]) < 0.3 && Math.hypot(chainX[a] - chainX[b], chainZ[a] - chainZ[b]) < 0.3) link(a, b, Math.hypot(chainX[a] - chainX[b], chainZ[a] - chainZ[b]) + 0.001)
      }
    }
    for (const a of chainEnds) {
      let best = -1, bd = 1.2
      for (let f = 0; f < FL; f++) {
        if (Math.abs(chainY[a] - GY[f]) > 0.35) continue
        const i0 = Math.floor((chainX[a] - B.minX) / CS), j0 = Math.floor((chainZ[a] - B.minZ) / CS)
        for (let dj = -4; dj <= 4; dj++) for (let di = -4; di <= 4; di++) {
          const i = i0 + di, j = j0 + dj
          if (i < 0 || j < 0 || i >= NX || j >= NZ) continue
          const cell = f * NN + j * NX + i
          if (!w[cell]) continue
          const d = Math.hypot(cellX(i) - chainX[a], cellZ(j) - chainZ[a])
          if (d < bd) { bd = d; best = cell }
        }
      }
      if (best >= 0) { add(FL * NN + a, best, bd + 0.01); add(best, FL * NN + a, bd + 0.01) }
    }
    return extra
  })
  function nodePos(id) {
    if (id < FL * NN) { const r = id % NN, i = r % NX, j = (r - i) / NX, f = (id - r) / NN; return { x: cellX(i), y: GY[f], z: cellZ(j), f } }
    const k = id - FL * NN; return { x: chainX[k], y: chainY[k], z: chainZ[k], f: -1 }
  }
  function nearestNode(w, x, y, z, rad) {
    let best = -1, bd = 1e9
    for (let f = 0; f < FL; f++) {
      if (Math.abs(y - GY[f]) > 1.3) continue
      const i0 = Math.floor((x - B.minX) / CS), j0 = Math.floor((z - B.minZ) / CS)
      for (let dj = -rad; dj <= rad; dj++) for (let di = -rad; di <= rad; di++) {
        const i = i0 + di, j = j0 + dj
        if (i < 0 || j < 0 || i >= NX || j >= NZ) continue
        const id = f * NN + j * NX + i
        if (!w[id]) continue
        const d = Math.hypot(cellX(i) - x, cellZ(j) - z) + Math.abs(GY[f] - y) * 2
        if (d < bd) { bd = d; best = id }
      }
    }
    if (best < 0) {
      let bd2 = 1.8
      for (let a = 0; a < CN; a++) {
        const d = Math.hypot(chainX[a] - x, chainZ[a] - z) + Math.abs(chainY[a] - y) * 1.5
        if (d < bd2) { bd2 = d; best = FL * NN + a }
      }
    }
    return best
  }

  // ---------- dijkstra ----------
  const dist = new Float64Array(TOTAL), prev = new Int32Array(TOTAL)
  const heapK = [], heapV = []
  function hpush(k, v) {
    let i = heapK.length
    heapK.push(k); heapV.push(v)
    while (i > 0) { const p = (i - 1) >> 1; if (heapK[p] <= k) break; heapK[i] = heapK[p]; heapV[i] = heapV[p]; i = p }
    heapK[i] = k; heapV[i] = v
  }
  function hpop() {
    const top = heapV[0]
    const n = heapK.length - 1
    const k = heapK.pop(), v = heapV.pop()
    if (n > 0) {
      let i = 0
      for (;;) {
        let l = 2 * i + 1
        if (l >= n) break
        if (l + 1 < n && heapK[l + 1] < heapK[l]) l++
        if (heapK[l] >= k) break
        heapK[i] = heapK[l]; heapV[i] = heapV[l]; i = l
      }
      heapK[i] = k; heapV[i] = v
    }
    return top
  }
  const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1]
  function dijkstra(gi, src) {
    const w = grids[gi], extra = extraByGrid[gi]
    dist.fill(1e9); prev.fill(-1); heapK.length = 0; heapV.length = 0
    dist[src] = 0; hpush(0, src)
    while (heapK.length > 0) {
      const k = heapK[0], u = hpop()
      if (k > dist[u]) continue
      if (u < FL * NN) {
        const r = u % NN, i = r % NX, j = (r - i) / NX, base = u - r
        for (let d = 0; d < 8; d++) {
          const ni = i + DX[d], nj = j + DZ[d]
          if (ni < 0 || nj < 0 || ni >= NX || nj >= NZ) continue
          const v = base + nj * NX + ni
          if (!w[v]) continue
          if (d >= 4 && (!w[base + j * NX + ni] || !w[base + nj * NX + i])) continue
          const nd = k + (d >= 4 ? CS * 1.4142 : CS)
          if (nd < dist[v]) { dist[v] = nd; prev[v] = u; hpush(nd, v) }
        }
      } else {
        const c = u - FL * NN
        for (const e of chainAdj[c]) { const v2 = FL * NN + e[0]; const nd = k + e[1]; if (nd < dist[v2]) { dist[v2] = nd; prev[v2] = u; hpush(nd, v2) } }
      }
      const ex = extra.get(u)
      if (ex) for (const e of ex) { const nd = k + e[1]; if (nd < dist[e[0]]) { dist[e[0]] = nd; prev[e[0]] = u; hpush(nd, e[0]) } }
    }
  }
  function pathTo(dst) {
    const out = []
    let u = dst, guard = 0
    while (u >= 0 && guard++ < 30000) { out.push(u); u = prev[u] }
    out.reverse()
    return out
  }

  // ---------- item shapes ----------
  const shapes = {}
  for (const s of map.itemShapes) shapes[s.id] = s
  const halfCache = {}
  function itemHalf(it) {
    const sh = shapes[it.shapeId]
    if (!sh) return 0.5
    if (halfCache[it.shapeId] != null) return halfCache[it.shapeId]
    let mnx = 1e9, mxx = -1e9, mnz = 1e9, mxz = -1e9
    for (const p of sh.parts) {
      const ox = p.offset.x, oz = p.offset.z
      const hx = p.shape === 'cylinder' ? p.radius : p.width / 2, hz = p.shape === 'cylinder' ? p.radius : p.depth / 2
      mnx = Math.min(mnx, ox - hx); mxx = Math.max(mxx, ox + hx); mnz = Math.min(mnz, oz - hz); mxz = Math.max(mxz, oz + hz)
    }
    return (halfCache[it.shapeId] = Math.max((mxx - mnx) / 2, (mxz - mnz) / 2))
  }
  function gridFor(it) { const r = itemHalf(it); for (let k = 0; k < INFL.length; k++) if (INFL[k] >= r - 0.02) return k; return INFL.length - 1 }
  function itemParts(it) {
    const sh = shapes[it.shapeId]
    if (!sh) return []
    const c = Math.cos(it.yaw), s = Math.sin(it.yaw)
    return sh.parts.map(p => {
      const ox = p.offset.x, oz = p.offset.z
      const cx = it.center.x + ox * c + oz * s, cz = it.center.z + oz * c - ox * s
      if (p.shape === 'cylinder') return { shape: 'cylinder', cx, cz, rad: p.radius }
      return { shape: 'box', cx, cz, hw: p.width / 2, hd: p.depth / 2, yaw: it.yaw, c, s }
    })
  }
  function itemDist(it, x, z) { let d = 1e9; for (const p of itemParts(it)) d = Math.min(d, distToGeo(p, x, z)); return d }
  function itemAABB(it) {
    let mnx = 1e9, mxx = -1e9, mnz = 1e9, mxz = -1e9
    for (const p of itemParts(it)) {
      if (p.shape === 'cylinder') { mnx = Math.min(mnx, p.cx - p.rad); mxx = Math.max(mxx, p.cx + p.rad); mnz = Math.min(mnz, p.cz - p.rad); mxz = Math.max(mxz, p.cz + p.rad); continue }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const lx = sx * p.hw, lz = sz * p.hd
        const x = p.cx + lx * p.c + lz * p.s, z = p.cz + lz * p.c - lx * p.s
        mnx = Math.min(mnx, x); mxx = Math.max(mxx, x); mnz = Math.min(mnz, z); mxz = Math.max(mxz, z)
      }
    }
    return { mnx, mxx, mnz, mxz }
  }
  function itemFloor(it) { let best = 0; for (let f = 0; f < FL; f++) if (it.bottomY >= GY[f] - 0.6) best = f; return best }

  // ---------- truck fields ----------
  const truckX = (TR.minX + TR.maxX) / 2
  const entranceX = truckX, entranceZ = TR.minZ - 0.9
  const truckFields = []
  const entranceNodes = [], dropNodes = []
  for (let k = 0; k < INFL.length; k++) {
    const w = grids[k]
    const dn = nearestNode(w, truckX, TR.groundY, TR.minZ + 1.2, 6)
    const en = nearestNode(w, entranceX, 0, entranceZ, 6)
    dropNodes.push(dn); entranceNodes.push(en)
    const save = new Float64Array(TOTAL)
    if (dn >= 0) { dijkstra(k, dn); for (let i = 0; i < TOTAL; i++) save[i] = dist[i] }
    truckFields.push(save)
  }

  // ---------- state ----------
  const P = [0, 1].map(i => ({ i, target: null, mode: 'pick', path: null, pi: 0, goal: null, gi: 0, pulse: 0, stuck: 0, lastX: 0, lastZ: 0, progTick: 0, black: {}, tries: {}, spinDir: 0, spinT: 0 }))
  const reserved = {}
  let tick = 0
  const SPEED = 5.6

  function planFrom(gi, x, y, z, dst) {
    const src = nearestNode(grids[gi], x, y, z, 4)
    if (src < 0 || dst < 0) return null
    dijkstra(gi, src)
    if (dist[dst] > 1e8) return null
    const p = pathTo(dst)
    return p.length ? p : null
  }
  function losClear(w, f, x0, z0, x1, z1) {
    const d = Math.hypot(x1 - x0, z1 - z0)
    const n = Math.max(1, Math.ceil(d / 0.12))
    for (let k = 1; k < n; k++) {
      const t = k / n
      const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t
      const i = Math.floor((x - B.minX) / CS), j = Math.floor((z - B.minZ) / CS)
      if (i < 0 || j < 0 || i >= NX || j >= NZ) return false
      if (!w[f * NN + j * NX + i]) return false
    }
    return true
  }
  function follow(p, me, out) {
    const w = grids[p.gi]
    const path = p.path
    if (!path || !path.length) { out.x = 0; out.z = 0; return 1e9 }
    let bi = p.pi, bd = 1e9
    const lim = Math.min(path.length - 1, p.pi + 12)
    for (let k = p.pi; k <= lim; k++) { const q = nodePos(path[k]); const d = Math.hypot(q.x - me.center.x, q.z - me.center.z); if (d < bd) { bd = d; bi = k } }
    p.pi = bi
    let tgt = bi
    const here = nodePos(path[bi])
    if (here.f >= 0) {
      for (let k = Math.min(path.length - 1, bi + 16); k > bi; k--) {
        const q = nodePos(path[k])
        if (q.f !== here.f) continue
        if (losClear(w, here.f, me.center.x, me.center.z, q.x, q.z)) { tgt = k; break }
      }
    }
    if (tgt === bi && bi + 1 < path.length) tgt = bi + 1
    const q = nodePos(path[tgt])
    const dx = q.x - me.center.x, dz = q.z - me.center.z
    const d = Math.hypot(dx, dz)
    if (d < 0.04) { out.x = 0; out.z = 0; return d }
    out.x = dx / d; out.z = dz / d
    return d
  }

  function occluded(parts, x, z, f) {
    const np = nearestOnParts(parts, x, z)
    if (!np) return true
    const list = blkByFloor[f]
    for (const o of list) if (segHitsGeo(o, x, z, np.x, np.z, 0.04)) return true
    return false
  }
  function candidateCells(w, it, f, maxD) {
    const out = []
    const bb = itemAABB(it)
    const i0 = Math.max(0, Math.floor((bb.mnx - maxD - B.minX) / CS)), i1 = Math.min(NX - 1, Math.ceil((bb.mxx + maxD - B.minX) / CS))
    const j0 = Math.max(0, Math.floor((bb.mnz - maxD - B.minZ) / CS)), j1 = Math.min(NZ - 1, Math.ceil((bb.mxz + maxD - B.minZ) / CS))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const id = f * NN + j * NX + i
      if (!w[id]) continue
      if (itemDist(it, cellX(i), cellZ(j)) > maxD) continue
      if (CFG.occl && occluded(itemParts(it), cellX(i), cellZ(j), f)) continue
      out.push(id)
    }
    return out
  }
  function cellsTier(w, it, f, radii) {
    for (const r of radii) { const c = candidateCells(w, it, f, r); if (c.length) return c }
    return []
  }

  function choose(p, st) {
    const me = st.players[p.i], other = st.players[1 - p.i]
    const gi = 0
    const src = nearestNode(grids[gi], me.center.x, me.center.y - 0.62, me.center.z, 4)
    if (src < 0) return null
    dijkstra(gi, src)
    let best = null, bs = 0
    for (const it of st.items) {
      if (it.type !== 'cargo' || it.state === 'in' || it.state === 'broken') continue
      if (it.holders && it.holders.length) continue
      if (p.black[it.id] && p.black[it.id] > tick) continue
      if (reserved[it.id] != null && reserved[it.id] !== p.i) continue
      if (other.heldItemId === it.id) continue
      if (it.kg > CAPN + (me.equipment.glove ? 25 : 0)) continue
      const f = itemFloor(it)
      const cells = cellsTier(grids[gi], it, f, CFG.rc)
      let dGo = 1e9
      for (const c of cells) if (dist[c] < dGo) dGo = dist[c]
      if (dGo > 1e8) continue
      const k = gridFor(it)
      let dBack = 1e9
      for (const c of cells) { const v = truckFields[k][c]; if (v < dBack) dBack = v }
      if (dBack > 1e8) { dBack = 1e9; for (const c of cells) { const v = truckFields[0][c]; if (v < dBack) dBack = v } }
      const pace = it.kg <= (LV === 1 || LV === 4 ? CAPN + (me.equipment.glove ? 25 : 0) : CAPN) * 0.6 ? 1 : 0.5
      const t = dGo / SPEED + dBack / (SPEED * pace) + 1.5
      const sc = it.value / t
      if (sc > bs) { bs = sc; best = it }
    }
    return best
  }

  function grabNode(p, st, it) {
    const me = st.players[p.i]
    const gi = 0
    const src = nearestNode(grids[gi], me.center.x, me.center.y - 0.62, me.center.z, 4)
    if (src < 0) return -1
    dijkstra(gi, src)
    const f = itemFloor(it)
    const cells = cellsTier(grids[gi], it, f, CFG.rg)
    // prefer cells on the truck side: item should be farther from truck than the cell
    const tdx = truckX - it.center.x, tdz = (TR.minZ - 0.5) - it.center.z
    const tl = Math.hypot(tdx, tdz) || 1
    let best = -1, bs = 1e9
    for (const c of cells) {
      if (dist[c] > 1e8) continue
      const x = cellX(c % NX), z = cellZ(Math.floor((c % NN) / NX))
      const ox = it.center.x - x, oz = it.center.z - z
      const ol = Math.hypot(ox, oz) || 1
      const along = (ox * tdx + oz * tdz) / (ol * tl)   // 1 => item lies toward truck from cell
      const side = along < -0.25 ? 0 : 4
      const s = dist[c] + side
      if (s < bs) { bs = s; best = c }
    }
    return best
  }

  function trailing(p, me, it, out) {
    const ox = it.center.x - me.center.x, oz = it.center.z - me.center.z
    const ml = Math.hypot(out.x, out.z)
    if (ml < 0.05) return
    const des = Math.atan2(-out.x / ml, -out.z / ml)
    const cur = Math.atan2(ox, oz)
    let d = des - cur
    while (d > Math.PI) d -= 2 * Math.PI
    while (d < -Math.PI) d += 2 * Math.PI
    const ad = Math.abs(d)
    if (ad > 0.3) {
      out.spin = d > 0 ? 1 : -1
      const k = Math.max(0.2, Math.cos(Math.min(ad, 1.5)))
      out.x *= k; out.z *= k
    }
  }

  // ---------- equipment ----------
  let gloveRunner = -1
  function floorOfY(y) { let best = 0; for (let f = 0; f < FL; f++) if (y >= GY[f] - 0.6) best = f; return best }
  function pickupOf(st, id) {
    const l = st.changes && st.changes.pickups
    if (!l) return null
    for (const k of l) if (k.id === id) return k
    return null
  }
  function gloveWorth(st) {
    let v = 0
    for (const it of st.items) {
      if (it.type !== 'cargo' || it.state === 'in' || it.state === 'broken') continue
      if (it.kg > CAPN && it.kg <= CAPN + 25 && it.value >= 900) v += it.value
    }
    return v
  }
  function glovePlan(p, st) {
    if (p.noGlove) return false
    const me = st.players[p.i]
    if (me.equipment && me.equipment.glove) return false
    const pk = pickupOf(st, 'glove')
    if (!pk || !pk.active || pk.owner) return false
    if (gloveRunner < 0) {
      const o = st.players[1 - p.i]
      const d0 = Math.hypot(me.center.x - pk.center.x, me.center.z - pk.center.z)
      const d1 = Math.hypot(o.center.x - pk.center.x, o.center.z - pk.center.z)
      gloveRunner = d0 <= d1 ? p.i : 1 - p.i
    }
    if (gloveRunner !== p.i) return false
    if (LV !== 1 && LV !== 4) return false
    if (gloveWorth(st) < 1500) return false
    p.goal = 'glove'; p.path = null; p.gi = 0
    return true
  }

  const bot = {
    next(state) {
      tick = state.tick
      const outs = [{}, {}]
      for (const p of P) {
        const me = state.players[p.i], out = outs[p.i]
        out.x = 0; out.z = 0; out.use = false; out.lock = false; out.jump = false; out.charge = false; out.spin = 0
        if (p.pulse > 0) { p.pulse--; continue }
        if (!me.canControl) { p.path = null; continue }
        // progress tracking
        if (tick - p.progTick >= 45) {
          const moved = Math.hypot(me.center.x - p.lastX, me.center.z - p.lastZ)
          if (moved < 0.35 && (out.x || out.z || p.path)) p.stuck++
          else p.stuck = 0
          p.lastX = me.center.x; p.lastZ = me.center.z; p.progTick = tick
        }
        const held = me.heldItemId
        if (held) {
          const it = state.items.find(x => x.id === held)
          if (p.goal !== 'truck') {
            p.gi = it ? gridFor(it) : 0
            p.path = planFrom(p.gi, me.center.x, me.center.y - 0.62, me.center.z, entranceNodes[p.gi])
            if (!p.path && p.gi > 0) { p.gi = 0; p.path = planFrom(0, me.center.x, me.center.y - 0.62, me.center.z, entranceNodes[0]) }
            p.goal = 'truck'; p.pi = 0; p.final = false
          }
          const bb = it ? itemAABB(it) : null
          const inside = bb && bb.mnx >= TR.minX + 0.02 && bb.mxx <= TR.maxX - 0.02 && bb.mnz >= TR.minZ + 0.02 && bb.mxz <= TR.maxZ - 0.02
          if (inside && it && Math.abs(it.velocity.y) < 1.0) {
            out.use = true; p.pulse = 3; p.goal = null; p.path = null; p.target = null; reserved[held] = null; p.stuck = 0; p.final = false
            continue
          }
          const dEn = Math.hypot(me.center.x - entranceX, me.center.z - entranceZ)
          if (!p.final && dEn < 1.1) p.final = true
          if (!p.final) {
            if (p.path) follow(p, me, out); else { out.x = 0; out.z = 0 }
          } else if (it && bb) {
            const hx = (bb.mxx - bb.mnx) / 2, hz = (bb.mxz - bb.mnz) / 2
            let tx = Math.min(Math.max(it.center.x, TR.minX + hx + 0.2), TR.maxX - hx - 0.2)
            if (TR.maxX - hx - 0.2 < TR.minX + hx + 0.2) tx = truckX
            const tz = TR.minZ + hz + 0.25
            const ox = it.center.x - me.center.x, oz = it.center.z - me.center.z
            const px = tx - ox, pz = tz - oz
            const dx = px - me.center.x, dz = pz - me.center.z
            const d = Math.hypot(dx, dz)
            if (d > 0.06) { const k = Math.min(1, d / 0.5 + 0.3); out.x = dx / d * k; out.z = dz / d * k }
            if (d < 0.1 || me.center.z > TR.maxZ - 0.4) { out.use = true; p.pulse = 3; p.goal = null; p.path = null; p.target = null; reserved[held] = null; p.stuck = 0; p.final = false }
          }
          if (it) trailing(p, me, it, out)
          if (p.stuck >= 3) {
            out.use = true; p.pulse = 3; p.goal = null; p.path = null; p.target = null; reserved[held] = null; p.black[held] = tick + 900; p.stuck = 0; p.final = false
          }
          continue
        }
        // empty handed
        if (p.goal === 'glove' || (!p.target && glovePlan(p, state))) {
          const pk = pickupOf(state, 'glove')
          if (!pk || !pk.active || pk.owner || (me.equipment && me.equipment.glove)) { p.goal = null; p.path = null; p.stuck = 0; continue }
          if (!p.path) {
            const f = floorOfY(pk.center.y)
            const gn = nearestNode(grids[0], pk.center.x, GY[f], pk.center.z, 6)
            if (gn < 0) { p.noGlove = true; p.goal = null; continue }
            p.path = planFrom(0, me.center.x, me.center.y - 0.62, me.center.z, gn)
            p.pi = 0
            if (!p.path) { p.noGlove = true; p.goal = null; continue }
          }
          const dg = Math.hypot(me.center.x - pk.center.x, me.center.z - pk.center.z)
          if (dg < 0.22) { out.x = 0; out.z = 0 }
          else if (p.pi >= p.path.length - 1 || dg < 0.9) { out.x = (pk.center.x - me.center.x) / dg * 0.7; out.z = (pk.center.z - me.center.z) / dg * 0.7 }
          else follow(p, me, out)
          if (p.stuck >= 3) { p.noGlove = true; p.goal = null; p.path = null; p.stuck = 0 }
          continue
        }
        if (!p.target) {
          const c = choose(p, state)
          if (!c) { p.path = null; continue }
          p.target = c.id; reserved[c.id] = p.i; p.path = null
        }
        const it = state.items.find(x => x.id === p.target)
        if (!it || it.state === 'in' || it.state === 'broken') { reserved[p.target] = null; p.target = null; p.path = null; continue }
        if (p.goal !== 'item' || !p.path) {
          const gn = grabNode(p, state, it)
          if (gn < 0) { p.black[p.target] = tick + 1800; reserved[p.target] = null; p.target = null; p.path = null; continue }
          p.gi = 0
          p.path = planFrom(0, me.center.x, me.center.y - 0.62, me.center.z, gn)
          p.goal = 'item'; p.pi = 0
          if (!p.path) { p.black[p.target] = tick + 1800; reserved[p.target] = null; p.target = null; continue }
        }
        const dItem = itemDist(it, me.center.x, me.center.z)
        if (dItem < CFG.thr) {
          let best = dItem, other = null
          for (const o of state.items) {
            if (o === it || o.state === 'in' || o.state === 'broken') continue
            if (o.holders && o.holders.length) continue
            const dd = itemDist(o, me.center.x, me.center.z)
            if (dd < best) { best = dd; other = o }
          }
          for (const a of state.animals) {
            if (a.state === 'in') continue
            const dd = Math.hypot(a.center.x - me.center.x, a.center.z - me.center.z) - 0.35 + 0.12
            if (dd < best) { best = dd; other = a }
          }
          if (other) { out.x = 0; out.z = 0; p.wait = (p.wait || 0) + 1; if (p.wait > 90) { p.black[p.target] = tick + 900; reserved[p.target] = null; p.target = null; p.path = null; p.wait = 0 } continue }
          p.wait = 0
          out.x = 0; out.z = 0; out.use = true; p.pulse = 3
          p.tries[p.target] = (p.tries[p.target] || 0) + 1
          if (p.tries[p.target] > 40) { p.black[p.target] = tick + 1800; reserved[p.target] = null; p.target = null; p.path = null; p.tries[p.target] = 0 }
          continue
        }
        if (p.stuck >= 3) { p.black[p.target] = tick + 900; reserved[p.target] = null; p.target = null; p.path = null; p.stuck = 0; continue }
        if (CFG.end && dItem < 1.5 && (!p.path || p.pi >= p.path.length - 2)) {
          const np = nearestOnParts(itemParts(it), me.center.x, me.center.z)
          if (np) { const dx = np.x - me.center.x, dz = np.z - me.center.z, d = Math.hypot(dx, dz); if (d > 0.05) { out.x = dx / d * 0.6; out.z = dz / d * 0.6 } }
          continue
        }
        follow(p, me, out)
      }
      if (LV === 4 || LV === 2) {
        for (const p of P) {
          const out = outs[p.i]
          const holding = !!(state.players[p.i].heldItemId)
          if (out.use || (false && !holding)) { p.sx = out.x; p.sz = out.z; continue }
          const k = 0.5
          const nx = (p.sx || 0) * (1 - k) + out.x * k
          const nz = (p.sz || 0) * (1 - k) + out.z * k
          p.sx = nx; p.sz = nz
          out.x = nx; out.z = nz
        }
      }
      return outs
    }
  }
  bot._dbg = { grids, NX, NZ, NN, FL, B, CS, cellX, cellZ, nodePos, itemParts, itemAABB, GY, chainX, chainY, chainZ, truckFields, dist, prev, dijkstra, nearestNode, INFL, entranceNodes, dropNodes, P, TOTAL }
  return bot
}
