'use strict'

// 07 号豆包：公开状态驱动的双人独立搬运机器人。
// 设计目标：先稳定完成“选货—接近—抓取—车边对位—放手—结算”闭环。

const TAU = Math.PI * 2

function clamp(v, a, b) { return v < a ? a : (v > b ? b : v) }
function dist2(ax, az, bx, bz) { const dx = ax - bx, dz = az - bz; return dx * dx + dz * dz }
function dist(ax, az, bx, bz) { return Math.sqrt(dist2(ax, az, bx, bz)) }
function norm(x, z) { const l = Math.hypot(x, z); return l > 1e-9 ? { x: x / l, z: z / l, l } : { x: 0, z: 0, l: 0 } }
function angleLerp(a, b, t) {
  let d = (b - a) % TAU
  if (d > Math.PI) d -= TAU
  if (d < -Math.PI) d += TAU
  return a + d * t
}

function localPoint(wx, wz, cx, cz, yaw) {
  const dx = wx - cx, dz = wz - cz
  const c = Math.cos(yaw || 0), s = Math.sin(yaw || 0)
  // yaw=0 时局部 +Z 与世界 +Z 一致；正 yaw 把 +Z 转向 +X。
  return { x: c * dx + s * dz, z: -s * dx + c * dz }
}

function obbPointDistance(px, pz, cx, cz, yaw, hw, hd) {
  const q = localPoint(px, pz, cx, cz, yaw)
  const lx = clamp(q.x, -hw, hw)
  const lz = clamp(q.z, -hd, hd)
  const dx = q.x - lx, dz = q.z - lz
  return { d: Math.hypot(dx, dz), qx: q.x, qz: q.z, lx, lz }
}

function shapeParts(shape) {
  if (!shape) return [{ x: 0, z: 0, yaw: 0, hw: 0.25, hd: 0.25 }]
  if (Array.isArray(shape.parts) && shape.parts.length) {
    return shape.parts.map(p => ({
      x: p.offset?.x ?? p.x ?? 0,
      z: p.offset?.z ?? p.z ?? 0,
      yaw: p.yaw || 0,
      hw: (p.width ?? shape.width ?? 0.5) / 2,
      hd: (p.depth ?? shape.depth ?? 0.5) / 2
    }))
  }
  return [{ x: 0, z: 0, yaw: shape.yaw || 0, hw: (shape.width ?? 0.5) / 2, hd: (shape.depth ?? 0.5) / 2 }]
}

function itemParts(map, item) {
  if (item?.type === 'animal') {
    const r = item.species === 'cow' ? 0.82 : 0.52
    return [{ cx: item.center.x, cz: item.center.z, yaw: item.yaw || 0, hw: r, hd: r * 1.15 }]
  }
  const shape = (map.itemShapes || []).find(s => s.id === item.shapeId)
  const yaw = item.yaw || 0
  return shapeParts(shape).map(p => {
    const c = Math.cos(yaw), s = Math.sin(yaw)
    return {
      cx: item.center.x + c * p.x + s * p.z,
      cz: item.center.z - s * p.x + c * p.z,
      yaw: yaw + p.yaw,
      hw: p.hw, hd: p.hd
    }
  })
}

function itemEdgeInfo(map, item, px, pz) {
  const parts = itemParts(map, item)
  let best = null
  for (const p of parts) {
    const r = obbPointDistance(px, pz, p.cx, p.cz, p.yaw, p.hw, p.hd)
    let nx, nz
    if (r.d > 1e-6) {
      const wx = p.cx + Math.cos(p.yaw) * r.lx - Math.sin(p.yaw) * r.lz
      const wz = p.cz + Math.sin(p.yaw) * r.lx + Math.cos(p.yaw) * r.lz
      nx = (px - wx) / r.d
      nz = (pz - wz) / r.d
    } else {
      // 中心在物体内部时，沿玩家相对中心的水平方向推出。
      const q = localPoint(px, pz, p.cx, p.cz, p.yaw)
      const ex = p.hw - Math.abs(q.x), ez = p.hd - Math.abs(q.z)
      let lx = 0, lz = 1
      if (ex < ez) { lx = q.x >= 0 ? 1 : -1; lz = 0 }
      const c = Math.cos(p.yaw), s = Math.sin(p.yaw)
      nx = c * lx + s * lz
      nz = -s * lx + c * lz
    }
    if (!best || r.d < best.d) best = { d: r.d, nx, nz, cx: p.cx, cz: p.cz, yaw: p.yaw, hw: p.hw, hd: p.hd }
  }
  return best
}

function itemCorners(map, item) {
  const out = []
  for (const p of itemParts(map, item)) {
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const lx = sx * p.hw, lz = sz * p.hd
      out.push({ x: p.cx + c * lx + s * lz, z: p.cz - s * lx + c * lz })
    }
  }
  return out
}

function horizontalExtents(map, item) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity
  for (const q of itemCorners(map, item)) {
    minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x)
    minZ = Math.min(minZ, q.z); maxZ = Math.max(maxZ, q.z)
  }
  return { minX, maxX, minZ, maxZ, ex: (maxX - minX) / 2, ez: (maxZ - minZ) / 2 }
}

class GridNav {
  constructor(map, groundY) {
    this.map = map
    this.cell = 0.25
    this.minX = map.bounds.minX - 1
    this.minZ = map.bounds.minZ - 1
    this.maxX = map.bounds.maxX + 1
    this.maxZ = map.bounds.maxZ + 1
    this.w = Math.ceil((this.maxX - this.minX) / this.cell)
    this.h = Math.ceil((this.maxZ - this.minZ) / this.cell)
    this.n = this.w * this.h
    this.blocked = new Uint8Array(this.n)
    const inflate = 0.36
    for (const o of map.obstacles || []) {
      const bottom = o.bottomY ?? 0
      const top = o.topY ?? 10
      // 低栏杆和台阶实体仍会阻挡平面绕行；高处楼层物体按底面高度过滤。
      if (bottom > groundY + 0.75 || top < groundY + 0.75) continue
      if (o.shape === 'circle' || o.radius) {
        const r = (o.radius || 0.5) + inflate
        this.markCircle(o.center.x, o.center.z, r)
      } else if (Number.isFinite(o.width) && Number.isFinite(o.depth)) {
        this.markBox(o.center.x, o.center.z, o.yaw || 0, o.width / 2 + inflate, o.depth / 2 + inflate)
      }
    }
  }
  markBox(cx, cz, yaw, hw, hd) {
    const r = Math.hypot(hw, hd)
    const x0 = this.xToI(cx - r), x1 = this.xToI(cx + r)
    const z0 = this.zToJ(cz - r), z1 = this.zToJ(cz + r)
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
      if (i < 0 || j < 0 || i >= this.w || j >= this.h) continue
      const p = this.cellCenter(i, j)
      if (obbPointDistance(p.x, p.z, cx, cz, yaw, hw, hd).d <= 0) this.blocked[j * this.w + i] = 1
    }
  }
  markCircle(cx, cz, r) {
    const x0 = this.xToI(cx - r), x1 = this.xToI(cx + r)
    const z0 = this.zToJ(cz - r), z1 = this.zToJ(cz + r)
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
      if (i < 0 || j < 0 || i >= this.w || j >= this.h) continue
      const p = this.cellCenter(i, j)
      if (dist(p.x, p.z, cx, cz) <= r) this.blocked[j * this.w + i] = 1
    }
  }
  xToI(x) { return clamp(Math.floor((x - this.minX) / this.cell), 0, this.w - 1) }
  zToJ(z) { return clamp(Math.floor((z - this.minZ) / this.cell), 0, this.h - 1) }
  cellCenter(i, j) { return { x: this.minX + (i + 0.5) * this.cell, z: this.minZ + (j + 0.5) * this.cell } }
  nearestFreeCell(i, j, maxR = 10) {
    i = clamp(i, 0, this.w - 1); j = clamp(j, 0, this.h - 1)
    if (!this.blocked[j * this.w + i]) return i + j * this.w
    for (let r = 1; r <= maxR; r++) {
      for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue
        const x = i + di, z = j + dj
        if (x >= 0 && z >= 0 && x < this.w && z < this.h && !this.blocked[z * this.w + x]) return x + z * this.w
      }
    }
    return -1
  }
  path(sx, sz, gx, gz) {
    let si = this.xToI(sx), sj = this.zToJ(sz), gi = this.xToI(gx), gj = this.zToJ(gz)
    const s = this.nearestFreeCell(si, sj, 6)
    const g = this.nearestFreeCell(gi, gj, 10)
    if (s < 0 || g < 0) return null
    if (s === g) return [this.cellCenter(g % this.w, Math.floor(g / this.w))]
    const parent = new Int32Array(this.n).fill(-2)
    parent[s] = -1
    const queue = new Int32Array(this.n)
    let qh = 0, qt = 0
    queue[qt++] = s
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]]
    while (qh < qt) {
      const cur = queue[qh++]
      if (cur === g) break
      const ci = cur % this.w, cj = Math.floor(cur / this.w)
      for (const [di, dj] of dirs) {
        const ni = ci + di, nj = cj + dj
        if (ni < 0 || nj < 0 || ni >= this.w || nj >= this.h) continue
        const nid = nj * this.w + ni
        if (this.blocked[nid] || parent[nid] !== -2) continue
        parent[nid] = cur
        queue[qt++] = nid
      }
    }
    if (parent[g] === -2) return null
    const cells = []
    let cur = g
    while (cur !== -1) {
      const i = cur % this.w, j = Math.floor(cur / this.w)
      cells.push(this.cellCenter(i, j))
      if (cur === s) break
      cur = parent[cur]
    }
    cells.reverse()
    return cells
  }
  distances(sx, sz) {
    const s = this.nearestFreeCell(this.xToI(sx), this.zToJ(sz), 8)
    const dist = new Int32Array(this.n).fill(-1)
    if (s < 0) return dist
    dist[s] = 0
    const queue = new Int32Array(this.n)
    let qh = 0, qt = 0
    queue[qt++] = s
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]]
    while (qh < qt) {
      const cur = queue[qh++]
      const ci = cur % this.w, cj = Math.floor(cur / this.w)
      const nd = dist[cur] + 1
      for (const [di, dj] of dirs) {
        const ni = ci + di, nj = cj + dj
        if (ni < 0 || nj < 0 || ni >= this.w || nj >= this.h) continue
        const nid = nj * this.w + ni
        if (this.blocked[nid] || dist[nid] !== -1) continue
        dist[nid] = nd
        queue[qt++] = nid
      }
    }
    return dist
  }
}

function makePlayerMemory() {
  return {
    targetId: null,
    dropId: null,
    dropWait: 0,
    cooldown: 0,
    pulseAt: -999,
    navKey: '',
    path: null,
    pathTick: -999,
    goalX: null, goalZ: null,
    lastX: null, lastZ: null,
    stuckTicks: 0,
    stuckCheckTick: 0,
    unstuckTicks: 0,
    strafeSign: 1,
    fieldTick: -999,
    fieldCell: '',
    fieldData: null,
    attemptId: null,
    watchId: null,
    samples: [],
    nearId: null,
    nearSince: -999,
    carryWatchId: null,
    carrySamples: [],
    blockedSince: null,
    failCount: 0,
    sx: 0, sz: 0,
    settleUntil: -999,
    blacklist: new Map(),
    lastMode: 'init',
    logTick: -999
  }
}

module.exports = function createBot(map) {
  const truck = map.truck
  const grids = new Map()
  const mem = [makePlayerMemory(), makePlayerMemory()]
  const failUntil = new Map()
  const failCounts = new Map()
  const animalRestUntil = new Map()
  let gloveTaken = false
  let delivered = 0
  let currentTick = 0

  function noteFailure(id, tick) {
    if (!id) return
    const n = (failCounts.get(id) || 0) + 1
    failCounts.set(id, n)
    failUntil.set(id, tick + (n >= 3 ? 3600 : 1200))
  }
  function clearFailure(id) {
    if (!id) return
    failCounts.delete(id)
    failUntil.delete(id)
  }

  function groundYFor(p) {
    if (Number.isFinite(p.groundY)) return p.groundY
    if (Number.isFinite(p.center?.y)) return p.center.y - 0.62
    return 0
  }
  function gridFor(gy) {
    const key = Math.round(gy * 2)
    if (!grids.has(key)) grids.set(key, new GridNav(map, gy))
    return grids.get(key)
  }
  function itemById(state, id) {
    if (!id) return null
    const dead = s => s === 'in' || s === 'broken' || s === 'caught' || s === 'delivered'
    return (state.items || []).find(it => it.id === id && !dead(it.state)) ||
      (state.animals || []).find(it => it.id === id && !dead(it.state)) || null
  }
  function isCargoActive(it) {
    if (!it || !Number.isFinite(it.center?.x)) return false
    if (it.type === 'animal') return !['in', 'broken', 'caught', 'delivered'].includes(it.state)
    return it.type === 'cargo' && !['in', 'broken'].includes(it.state)
  }
  function truckCenter() {
    return { x: (truck.minX + truck.maxX) / 2, z: (truck.minZ + truck.maxZ) / 2 }
  }
  function truckInsideInfo(map, item, preferredX) {
    const e = horizontalExtents(map, item)
    const margin = 0.025
    const inside = e.minX >= truck.minX + margin && e.maxX <= truck.maxX - margin &&
      e.minZ >= truck.minZ + margin && e.maxZ <= truck.maxZ - margin
    const needMinZ = truck.minZ + e.ez + margin
    const needMaxZ = truck.maxZ - e.ez - margin
    const needMinX = truck.minX + e.ex + margin
    const needMaxX = truck.maxX - e.ex - margin
    const wantX = Number.isFinite(preferredX) ? preferredX : (truck.minX + truck.maxX) / 2
    const tx = needMinX <= needMaxX ? clamp(wantX, needMinX, needMaxX) : (truck.minX + truck.maxX) / 2
    // 优先停在车厢前半段；若物体较长，则使用满足完全入厢的最低中心 z。
    const frontZ = truck.minZ + e.ez + 0.10
    const midZ = (truck.minZ + truck.maxZ) / 2
    const wantZ = Math.max(frontZ, Math.min(midZ, frontZ + 0.55))
    const tz = needMinZ <= needMaxZ ? clamp(wantZ, needMinZ, needMaxZ) : (truck.minZ + truck.maxZ) / 2
    return { ...e, inside, tx, tz, needMinX, needMaxX, needMinZ, needMaxZ }
  }
  function canReleaseInTruck(state, p, item) {
    const info = truckInsideInfo(map, item)
    if (!info.inside) return { ok: false, info }
    const gy = truck.groundY ?? 0.16
    const vy = item.velocity?.y ?? 0
    const ivx = item.velocity?.x ?? 0, ivz = item.velocity?.z ?? 0
    const pvx = p.velocity?.x ?? 0, pvz = p.velocity?.z ?? 0
    const itemSpeed = Math.hypot(ivx, ivz)
    const playerSpeed = Math.hypot(pvx, pvz)
    // 抓持高度本身高于车板是正常的；松手后让货物短距离落到车板。
    const bottomGap = (item.bottomY ?? gy) - gy
    const heightOk = (item.bottomY ?? gy) < gy + 1.25
    const gapOk = item.type === 'animal' ? bottomGap < 0.30 : true
    const vyOk = Math.abs(vy) < (item.type === 'animal' ? 1.15 : 2.2)
    const speedOk = itemSpeed < (item.type === 'animal' ? 0.55 : 1.6) && playerSpeed < (item.type === 'animal' ? 0.55 : 2.0)
    return { ok: heightOk && gapOk && vyOk && speedOk, info, heightOk, vyOk, speedOk }
  }
  function navigate(p, m, gx, gz, state, urgency = 1) {
    const tick = state.tick
    const px = p.center.x, pz = p.center.z
    const direct = norm(gx - px, gz - pz)
    const goalD = direct.l
    if (goalD < 0.35) return { x: 0, z: 0 }

    // 近距离直接伺服，避免网格路径在目标附近抖动。
    if (goalD < 2.2) {
      m.pathOk = true
      m.pathFailSince = null
      let speed = clamp(goalD * 1.4, 0.18, 1) * urgency
      return { x: direct.x * speed, z: direct.z * speed }
    }

    const gy = groundYFor(p)
    const grid = gridFor(gy)
    const gcx = grid.xToI(gx), gcz = grid.zToJ(gz)
    const pcx = grid.xToI(px), pcz = grid.zToJ(pz)
    const key = `${gcx},${gcz}`
    if (m.navKey !== key || !m.path || tick - m.pathTick > 25) {
      m.navKey = key
      m.pathTick = tick
      m.path = grid.path(px, pz, gx, gz)
    }
    m.pathOk = !!(m.path && m.path.length)
    if (m.pathOk) m.pathFailSince = null
    else if (m.pathFailSince == null) m.pathFailSince = tick
    let dx = direct.x, dz = direct.z
    if (m.path && m.path.length) {
      let wp = m.path[0]
      let idx = 0
      while (idx < m.path.length - 1 && dist(px, pz, m.path[idx].x, m.path[idx].z) < 0.72) idx++
      wp = m.path[idx]
      const v = norm(wp.x - px, wp.z - pz)
      if (v.l > 0) { dx = v.x; dz = v.z }
    }

    // 与队友保持轻微分离，减少同帧顶牛。
    const other = state.players[1 - (p === state.players[0] ? 0 : 1)]
    if (other && Number.isFinite(other.center?.x)) {
      const od = dist(px, pz, other.center.x, other.center.z)
      if (od < 0.85 && od > 1e-4) {
        const push = (0.85 - od) / 0.85 * 0.45
        dx += (px - other.center.x) / od * push
        dz += (pz - other.center.z) / od * push
        const n = norm(dx, dz)
        dx = n.x; dz = n.z
      }
    }
    const n = norm(dx, dz)
    const speed = clamp(goalD * 0.8, 0.45, 1) * urgency
    return { x: n.x * speed, z: n.z * speed }
  }
  function updateStuck(p, m, move, tick) {
    if (m.lastX === null || tick - m.stuckCheckTick > 45) {
      if (m.lastX !== null) {
        const moved = dist(p.center.x, p.center.z, m.lastX, m.lastZ)
        const moving = Math.hypot(move.x, move.z) > 0.12
        if (moving && moved < 0.18 && (p.grounded !== false)) m.stuckTicks += 45
        else m.stuckTicks = Math.max(0, m.stuckTicks - 20)
      }
      m.lastX = p.center.x; m.lastZ = p.center.z; m.stuckCheckTick = tick
    }
    if (m.unstuckTicks > 0) m.unstuckTicks--
    if (m.stuckTicks > 70 && m.unstuckTicks <= 0) {
      m.unstuckTicks = 38
      m.stuckTicks = 0
      m.strafeSign *= -1
    }
  }
  function unstuckMove(p, m, base) {
    if (m.unstuckTicks <= 0) return base
    // 不直接反向：在期望方向上叠加侧向偏转，避免高速反向失衡。
    const baseAngle = Math.atan2(base.x || 0, base.z || 1)
    const a = baseAngle + m.strafeSign * 1.05
    return { x: Math.sin(a) * 0.55, z: Math.cos(a) * 0.55 }
  }
  function oscillationWatch(p, m, tick, id, goalD) {
    if (m.watchId !== id) {
      m.watchId = id
      m.samples = []
    }
    if (tick % 120 !== 0) return false
    m.samples.push({ x: p.center.x, z: p.center.z })
    if (m.samples.length > 6) m.samples.shift()
    if (m.samples.length < 5 || goalD < 2.2) return false
    const a = m.samples[0], b = m.samples[m.samples.length - 1]
    return dist(a.x, a.z, b.x, b.z) < 1.15
  }
  function reachableCargo(p, it, gy) {
    if (!isCargoActive(it)) return false
    if (it.holders && it.holders.length) return false
    if (it.type === 'animal' && (it.state === 'rest' || (animalRestUntil.get(it.id) || 0) > currentTick)) return false
    const bottom = it.bottomY ?? it.center.y - 0.4
    if (Math.abs(bottom - gy) > 1.15) return false
    const shape = (map.itemShapes || []).find(s => s.id === it.shapeId)
    const cap = p.equipment?.glove ? 80 : 55
    const kg = it.kg ?? shape?.kg ?? 999
    if (kg > cap + 0.1) return false
    if (it.type === 'animal') {
      const speed = Math.hypot(it.velocity?.x || 0, it.velocity?.z || 0)
      if (speed > 3.2) return false
    }
    return true
  }
  function chooseTarget(state, pi, p, m, gy, reserved) {
    const tc = truckCenter()
    const tick = state.tick
    let best = null, bestScore = -Infinity
    const cap = p.equipment?.glove ? 80 : 55
    // 动物移动和休息结算耗时较长，当前版本默认不主动占用搬运位；保留识别/释放兼容逻辑。
    const candidates = [...(state.items || [])]
    for (const it of candidates) {
      if (!reachableCargo(p, it, gy)) continue
      if (reserved.has(it.id) && it.id !== m.targetId) continue
      if ((failUntil.get(it.id) || 0) > tick) continue
      const shape = (map.itemShapes || []).find(s => s.id === it.shapeId)
      const edge = itemEdgeInfo(map, it, p.center.x, p.center.z)
      const approach = edge.d
      const carry = dist(it.center.x, it.center.z, tc.x, tc.z)
      const kg = it.kg ?? shape?.kg ?? 20
      const pace = kg <= cap * 0.6 ? 1 : (kg <= cap ? 0.52 : 0.18)
      const cost = approach + carry * 1.15 / pace + 3
      let score = (it.value || 1) / Math.pow(cost, 0.92)
      // 小型动物单只价值不低，且没有易碎损耗；略提优先级，但仍受距离和负重约束。
      if (it.type === 'animal') score *= 1.12
      if (score > bestScore) { bestScore = score; best = it }
    }
    return best
  }
  function wantGrab(p, it, gy) {
    const bottom = it.bottomY ?? it.center.y - 0.4
    if (Math.abs(bottom - gy) > 1.22) return false
    const info = itemEdgeInfo(map, it, p.center.x, p.center.z)
    return info.d < (it.type === 'animal' ? 0.92 : 1.22)
  }
  function log(tick, pi, mode, extra) {
    if (tick % 120 === 0 && tick !== mem[pi].logTick) {
      mem[pi].logTick = tick
      console.log(`[${tick}] P${pi + 1} ${mode} ${extra || ''}`)
    }
  }

  return {
    next(state) {
      const tick = state.tick
      currentTick = tick
      const players = state.players || []
      const reserved = new Set()

      // 处理上一决策步事件，主要用于空抓冷却和入账清理。
      for (const ev of state.gameEvents || []) {
        if (ev.type === 'in' || ev.type === 'caught') {
          delivered++
          clearFailure(ev.objectId)
          animalRestUntil.delete(ev.objectId)
          for (const m of mem) {
            if (m.dropId === ev.objectId || m.targetId === ev.objectId) {
              m.targetId = null; m.dropId = null; m.dropWait = 0; m.attemptId = null
            }
          }
          continue
        }
        const pi = ev.playerId === 0 || ev.playerId === 'P1' ? 0 : (ev.playerId === 1 || ev.playerId === 'P2' ? 1 : -1)
        if (pi < 0) continue
        const m = mem[pi]
        if (ev.type === 'release' && ev.reason === 'slip') {
          noteFailure(ev.objectId || m.targetId, tick)
          m.cooldown = Math.max(m.cooldown, 42)
          m.targetId = null
          m.attemptId = null
          m.path = null
          m.nearId = null
          m.samples = []
        }
        if (ev.type === 'miss') {
          m.cooldown = Math.max(m.cooldown, 18)
          m.stuckTicks += 25
          noteFailure(m.attemptId || m.targetId, tick)
        }
        if (ev.type === 'grab' && ev.objectId) {
          m.targetId = ev.objectId; m.attemptId = ev.objectId
          m.dropWait = 0; m.settleUntil = tick + 7
          m.blockedSince = null
          // 成功抓取说明空抓/接近失败已结束；强制放手的短期回避由 forgetDrop 单独控制。
          clearFailure(ev.objectId)
          animalRestUntil.delete(ev.objectId)
        }
        if (ev.type === 'fall') {
          // 动物/滑倒属于环境干扰，不拉黑货物；急刹、重载碰撞等则短期换目标，避免反复摔倒。
          const reason = String(ev.reason || '')
          const environmental = /绵羊|奶牛|动物|香蕉|肥皂|滑倒|顶翻/.test(reason)
          const fallId = m.attemptId || m.targetId
          if (!environmental && fallId) noteFailure(fallId, tick)
          m.cooldown = 48
          m.settleUntil = tick + 48
          m.unstuckTicks = 0
          m.sx = 0; m.sz = 0
          m.carrySamples = []
        }
        if (ev.type === 'blockedStart') {
          m.blockedSince = Number.isFinite(ev.startTick) ? ev.startTick : tick
        }
        if (ev.type === 'blockedEnd') {
          m.blockedSince = null
        }
      }

      const actions = [0, 1].map(pi => {
        const p = players[pi]
        const m = mem[pi]
        if (!p) return { x: 0, z: 0, use: false, lock: false, jump: false, charge: false }
        if (m.cooldown > 0) m.cooldown--
        if (m.dropWait > 0) m.dropWait--

        const gy = groundYFor(p)
        const heldId = p.heldItemId || null
        let held = heldId ? itemById(state, heldId) : null
        if (heldId && !held) {
          // 已入账/破碎/转换状态：清空记忆。
          m.targetId = null; m.dropId = null; m.dropWait = 0
        }
        if (!heldId && m.targetId) {
          const t = itemById(state, m.targetId)
          if (!t || (t.holders && t.holders.length && !t.holders.includes(pi))) m.targetId = null
        }

        let ax = 0, az = 0, use = false, jump = false, charge = false, spin = 0
        let mode = 'idle'

        // 1) 已抓货：优先车边对位和释放。
        if (held) {
          m.targetId = held.id
          const rel = canReleaseInTruck(state, p, held)
          let forceDrop = false
          if (m.carryWatchId !== held.id) { m.carryWatchId = held.id; m.carrySamples = [] }
          if (map.levelId === 2) {
            // 博物馆大件可能在车口外被展柜/其他货物长期顶住；用较长窗口和最大往返范围识别。
            const entranceX = clamp(held.center.x, truck.minX, truck.maxX)
            const entranceD = dist(held.center.x, held.center.z, entranceX, truck.minZ)
            if (tick % 60 === 0 && !rel.info.inside && entranceD > 2.4) {
              m.carrySamples.push({ x: held.center.x, z: held.center.z })
              if (m.carrySamples.length > 12) m.carrySamples.shift()
              if (m.carrySamples.length >= 12) {
                let maxRange = 0
                for (let i = 0; i < m.carrySamples.length; i++) {
                  for (let j = i + 1; j < m.carrySamples.length; j++) {
                    maxRange = Math.max(maxRange, dist(
                      m.carrySamples[i].x, m.carrySamples[i].z,
                      m.carrySamples[j].x, m.carrySamples[j].z
                    ))
                  }
                }
                if (maxRange < 1.05) forceDrop = true
              }
            }
          } else {
            const farFromTruck = dist(held.center.x, held.center.z, truckCenter().x, truck.minZ - 1.2) > 4.2
            const tightMap = map.levelId === 4
            const sampleEvery = tightMap ? 60 : 90
            const stuckRadius = tightMap ? 0.85 : 0.75
            if (tick % sampleEvery === 0 && farFromTruck && !rel.info.inside) {
              m.carrySamples.push({ x: held.center.x, z: held.center.z })
              if (m.carrySamples.length > 5) m.carrySamples.shift()
              if (m.carrySamples.length >= 5) {
                const a = m.carrySamples[0], b = m.carrySamples[m.carrySamples.length - 1]
                if (dist(a.x, a.z, b.x, b.z) < stuckRadius) forceDrop = true
              }
            }
          }
          if (m.dropWait > 0 && m.dropId === held.id) {
            if (held.type === 'animal') {
              ax = 0; az = 0
              mode = 'animal-rest'
            } else {
              // 释放请求已发出，短暂后退避免挡住货物落稳。
              ax = -Math.sin(p.yaw || 0) * 0.45
              az = -Math.cos(p.yaw || 0) * 0.45
              mode = 'backoff'
            }
          } else if (rel.ok || forceDrop) {
            if (m.cooldown <= 0 && tick - m.pulseAt > 12) {
              use = true
              m.pulseAt = tick
              m.dropId = held.id
              m.dropWait = forceDrop ? 45 : (held.type === 'animal' ? 135 : 105)
              m.cooldown = 18
              m.forgetDrop = !!forceDrop
              if (held.type === 'animal') animalRestUntil.set(held.id, tick + 260)
              if (forceDrop) {
                noteFailure(held.id, tick)
                m.targetId = null
                m.carrySamples = []
                mode = 'stuck-drop'
              } else {
                mode = 'release'
              }
            }
          } else {
            const info = rel.info
            const laneX = truckCenter().x + (pi === 0 ? -1.25 : 1.25)
            const placed = truckInsideInfo(map, held, laneX)
            const gx = placed.tx, gz = placed.tz
            const dv = norm(gx - held.center.x, gz - held.center.z)
            const itemSpeed = held.velocity ? Math.hypot(held.velocity.x || 0, held.velocity.z || 0) : 0
            const nearEntrance = held.center.z > truck.minZ - 2.4 &&
              Math.abs(held.center.x - gx) < 2.4
            if (!info.inside && !nearEntrance) {
              // 长距离搬运沿静态障碍网格到车厢入口，避免直线推墙。
              const nav = navigate(p, m, gx, truck.minZ - 1.15, state, 0.95)
              ax = nav.x; az = nav.z
              mode = 'carry-path'
            } else {
              let speedScale = info.inside ? 0.20 : clamp(dv.l * 1.25, 0.20, 0.82)
              if (dv.l < 0.10) speedScale = 0
              if (itemSpeed > 2.0 && info.inside) speedScale = 0
              const dir = dv.l > 1e-4 ? dv : { x: 0, z: 0 }
              ax = dir.x * speedScale; az = dir.z * speedScale
              mode = `carry${info.inside ? '-settle' : '-entrance'}`
            }
            updateStuck(p, m, { x: ax, z: az }, tick)
            if (m.unstuckTicks > 0 && !info.inside) {
              const u = unstuckMove(p, m, { x: ax, z: az })
              ax = u.x * 0.65; az = u.z * 0.65
            }
            // 车口附近把货物长轴回正，降低斜向外包超宽和剐蹭。
            if (nearEntrance || info.inside) {
              const yaw = held.yaw || 0
              const targetYaw = Math.abs(Math.atan2(Math.sin(yaw), Math.cos(yaw))) > Math.PI / 2 ? Math.PI : 0
              let yawErr = yaw - targetYaw
              while (yawErr > Math.PI) yawErr -= TAU
              while (yawErr < -Math.PI) yawErr += TAU
              if (Math.abs(yawErr) > 0.14) {
                spin = yawErr > 0 ? 1 : -1
                ax *= 0.22; az *= 0.22
              }
            }
          }
          reserved.add(held.id)
        } else {
          let dropBusy = false
          // 2) 释放后等待入账；等待期间禁止重新抓取。
          if (m.dropId && m.dropWait > 0) {
            const d = itemById(state, m.dropId)
            if (!d || d.state === 'in') {
              m.dropId = null; m.targetId = null
            } else {
              dropBusy = true
              const dInside = truckInsideInfo(map, d).inside
              if (d.type === 'animal' && dInside) {
                ax = 0; az = 0
              } else {
                const exitZ = truck.minZ - 1.05
                const dz = exitZ - p.center.z
                if (dz < -0.12) { ax = 0; az = -0.42 }
                else { ax = 0; az = 0 }
              }
              mode = dInside ? 'wait-in' : 'drop-wait'
              if (m.dropWait === 1) {
                const forget = m.forgetDrop || d?.type === 'animal'
                m.dropId = null
                m.forgetDrop = false
                dropBusy = false
                m.targetId = forget ? null : d.id
              }
            }
          }

          // 3) P1 先取手套。
          const glove = (state.changes?.pickups || []).find(q => q.id === 'glove')
          if (!dropBusy && !held && pi === 0 && !p.equipment?.glove && glove && glove.active !== false && !gloveTaken) {
            const nav = navigate(p, m, glove.center.x, glove.center.z, state, 1)
            ax = nav.x; az = nav.z
            mode = 'glove'
            updateStuck(p, m, { x: ax, z: az }, tick)
            const u = unstuckMove(p, m, { x: ax, z: az })
            if (m.unstuckTicks > 0) { ax = u.x; az = u.z }
          } else if (!dropBusy) {
            if (pi === 0 && p.equipment?.glove) gloveTaken = true

            // 4) 选货并接近。
            const currentTarget = m.targetId ? itemById(state, m.targetId) : null
            const targetFailed = m.targetId && (failUntil.get(m.targetId) || 0) > tick
            if (!m.targetId || targetFailed || !reachableCargo(p, currentTarget, gy)) {
              if (targetFailed) m.targetId = null
              const t = chooseTarget(state, pi, p, m, gy, reserved)
              m.targetId = t ? t.id : null
              m.path = null
            }
            const target = m.targetId ? itemById(state, m.targetId) : null
            if (target) {
              reserved.add(target.id)
              const edge = itemEdgeInfo(map, target, p.center.x, p.center.z)
              if (wantGrab(p, target, gy)) {
                if (m.cooldown <= 0 && tick - m.pulseAt > 10) {
                  use = true
                  m.pulseAt = tick
                  m.attemptId = target.id
                  m.cooldown = 16
                }
                // 抓取瞬间停止推进，减少把货顶飞或输入反向。
                ax = 0; az = 0
                mode = 'grab'
              } else {
                if (edge.d < 1.8) {
                  if (m.nearId !== target.id) { m.nearId = target.id; m.nearSince = tick }
                } else {
                  m.nearId = null
                }
                const standX = edge.cx + edge.nx * 0.78
                const standZ = edge.cz + edge.nz * 0.78
                const nav = navigate(p, m, standX, standZ, state, 1)
                ax = nav.x; az = nav.z
                mode = 'approach'
                const nearTimeout = m.nearId === target.id && tick - m.nearSince > 240
                const noPathTimeout = edge.d > 2.3 && m.pathOk === false &&
                  m.pathFailSince != null && tick - m.pathFailSince > 70
                if (oscillationWatch(p, m, tick, target.id, edge.d) || nearTimeout || noPathTimeout) {
                  noteFailure(target.id, tick)
                  m.targetId = null
                  m.attemptId = null
                  m.watchId = null
                  m.samples = []
                  m.nearId = null
                  m.path = null
                  m.pathFailSince = null
                  ax = 0; az = 0
                }
                updateStuck(p, m, { x: ax, z: az }, tick)
                const u = unstuckMove(p, m, { x: ax, z: az })
                if (m.unstuckTicks > 0) { ax = u.x; az = u.z }
                // 长时间无法接近：暂时拉黑，避免卡死整场。
                if (m.stuckTicks > 170) {
                  noteFailure(target.id, tick)
                  m.targetId = null
                  m.attemptId = null
                  m.stuckTicks = 0
                  m.path = null
                  m.nearId = null
                  m.samples = []
                }
              }
            } else {
              // 本层暂无可独立搬运货物：回到车附近等待，不做无意义长途。
              const c = truckCenter()
              const nav = navigate(p, m, c.x - 1.5 + pi * 2.2, truck.minZ - 1.4, state, 0.5)
              ax = nav.x * 0.35; az = nav.z * 0.35
              mode = 'idle-near-truck'
            }
          }
        }

        // 倒地/失控时不强行输出抓取。
        if (p.canControl === false) {
          ax = 0; az = 0; use = false; mode = 'down'
          m.sx = 0; m.sz = 0
        } else if (tick < m.settleUntil) {
          ax = 0; az = 0
          m.sx = 0; m.sz = 0
          if (mode === 'idle') mode = 'grab-settle'
        } else {
          // 高速时沿当前速度方向缓转；若目标已在身后，先收输入滑行，禁止反向急刹。
          const vx = p.velocity?.x || 0, vz = p.velocity?.z || 0
          const speed = Math.hypot(vx, vz)
          const moveLen = Math.hypot(ax, az)
          if (speed > 1.25 && moveLen > 0.05) {
            const dot = (ax * vx + az * vz) / (moveLen * speed)
            if (dot < 0.0) {
              ax = 0; az = 0
            } else if (dot < 0.72) {
              const turn = speed > 2.1 ? 0.10 : 0.18
              const dx = vx / speed, dz = vz / speed
              const tx = ax / moveLen, tz = az / moveLen
              ax = dx * (1 - turn) + tx * turn
              az = dz * (1 - turn) + tz * turn
            }
          }
          // 低通平滑方向，降低急转/反向失衡；目标为零时更快收住。
          const alpha = (Math.abs(ax) + Math.abs(az) < 0.02) ? 0.50 : 0.20
          m.sx += (ax - m.sx) * alpha
          m.sz += (az - m.sz) * alpha
          if (Math.hypot(m.sx, m.sz) < 0.025 && ax === 0 && az === 0) { m.sx = 0; m.sz = 0 }
          ax = m.sx; az = m.sz
        }
        let len = Math.hypot(ax, az)
        if (len > 1) { ax /= len; az /= len; len = 1 }
        // 持重时主动降速；车口对位和旋转时进一步降速，用时间换不倒地。
        let speedCap = held ? 0.58 : 0.78
        if (held) {
          const shape = (map.itemShapes || []).find(s => s.id === held.shapeId)
          const kg = held.kg ?? shape?.kg ?? 20
          const cap = p.equipment?.glove ? 80 : 55
          if (kg > cap * 0.58) speedCap = 0.40
          if (mode.startsWith('carry-')) speedCap *= 0.78
        }
        if (spin !== 0) speedCap *= 0.25
        if (len > speedCap) { ax = ax / len * speedCap; az = az / len * speedCap }
        const dbgTarget = held || (m.targetId ? itemById(state, m.targetId) : null)
        const dbgEdge = dbgTarget ? itemEdgeInfo(map, dbgTarget, p.center.x, p.center.z) : null
        log(tick, pi, mode, `${held ? held.id : (m.targetId || '-')} pos=${p.center.x.toFixed(1)},${p.center.z.toFixed(1)} gy=${gy.toFixed(2)} bottom=${dbgTarget ? (dbgTarget.bottomY ?? 0).toFixed(2) : '-'} edge=${dbgEdge ? dbgEdge.d.toFixed(2) : '-'} cd=${m.cooldown} st=${m.stuckTicks} dw=${m.dropWait}`)
        return { x: ax, z: az, use, lock: !!held && spin === 0, jump, charge, spin }
      })

      // 避免 P2 与 P1 选同一目标：reserved 在顺序 map 中已加入，但 P1 选择时 P2 尚未加入。
      // 因此在 P2 后若撞目标，下一帧自动重选；这里不做额外状态改写。
      return actions
    }
  }
}
