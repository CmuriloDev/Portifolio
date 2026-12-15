// Extrai os contornos (externo e furos) do alfa de um PNG RGBA 8-bit e imprime paths SVG.
// Uso: node --stack-size=65500 scripts/contorno-alfa.cjs photos/mascara.png [tolerancia=2]
const fs = require('fs'), zlib = require('zlib')
const buf = fs.readFileSync(process.argv[2])
const W = buf.readUInt32BE(16), H = buf.readUInt32BE(20)
const idat = []
for (let p = 8; p < buf.length;) {
  const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8)
  if (type === 'IDAT') idat.push(buf.subarray(p + 8, p + 8 + len))
  p += 12 + len
}
const raw = zlib.inflateSync(Buffer.concat(idat))
const bpp = 4, stride = W * bpp
const px = Buffer.alloc(H * stride)
for (let y = 0; y < H; y++) {
  const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, dst = y * stride
  for (let x = 0; x < stride; x++) {
    const r = raw[src + x], a = x >= bpp ? px[dst + x - bpp] : 0
    const b = y ? px[dst - stride + x] : 0, c = y && x >= bpp ? px[dst - stride + x - bpp] : 0
    let v
    if (f === 0) v = r
    else if (f === 1) v = r + a
    else if (f === 2) v = r + b
    else if (f === 3) v = r + ((a + b) >> 1)
    else { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v = r + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) }
    px[dst + x] = v & 255
  }
}
const dentro = (x, y) => x >= 0 && y >= 0 && x < W && y < H && px[y * stride + x * 4 + 3] > 128

// Bordas: para cada pixel de dentro, cada lado que encosta em pixel de fora vira uma aresta orientada (sentido horário).
// Indexadas pelo vértice de origem, encadeá-las fecha os laços.
const k = (x, y) => y * (W + 1) + x
const arestas = new Map()
const add = (x1, y1, x2, y2) => { const key = k(x1, y1); if (!arestas.has(key)) arestas.set(key, []); arestas.get(key).push([x2, y2]) }
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if (!dentro(x, y)) continue
  if (!dentro(x, y - 1)) add(x, y, x + 1, y)
  if (!dentro(x + 1, y)) add(x + 1, y, x + 1, y + 1)
  if (!dentro(x, y + 1)) add(x + 1, y + 1, x, y + 1)
  if (!dentro(x - 1, y)) add(x, y + 1, x, y)
}
const lacos = []
for (const [key, lista] of arestas) {
  while (lista.length) {
    const sx = key % (W + 1), sy = Math.floor(key / (W + 1))
    const laco = [[sx, sy]]
    let [cx, cy] = lista.pop()
    while (!(cx === sx && cy === sy)) {
      laco.push([cx, cy])
      const l = arestas.get(k(cx, cy)); [cx, cy] = l.pop()
    }
    lacos.push(laco)
  }
}
function rdp(pts, eps) {
  if (pts.length < 3) return pts
  const [ax, ay] = pts[0], [bx, by] = pts[pts.length - 1]
  let max = 0, idx = 0
  const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / L
    if (d > max) { max = d; idx = i }
  }
  if (max <= eps) return [pts[0], pts[pts.length - 1]]
  return rdp(pts.slice(0, idx + 1), eps).slice(0, -1).concat(rdp(pts.slice(idx), eps))
}
const area = (p) => p.reduce((s, [x, y], i) => { const [x2, y2] = p[(i + 1) % p.length]; return s + x * y2 - x2 * y }, 0) / 2
const eps = Number(process.argv[3] || 2)
for (const l of lacos.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)))) {
  const A = area(l)
  if (Math.abs(A) < 2000) continue
  // fecha o laço: começa num ponto afastado para o RDP não colapsar
  const meio = Math.floor(l.length / 2)
  const s = rdp(l.slice(0, meio + 1), eps).concat(rdp(l.slice(meio).concat([l[0]]), eps).slice(1, -1))
  const xs = s.map((p) => p[0]), ys = s.map((p) => p[1])
  console.error(`area=${A} pts=${s.length} bbox=${Math.min(...xs)},${Math.min(...ys)}-${Math.max(...xs)},${Math.max(...ys)}`)
  console.log('M' + s.map(([x, y]) => `${x} ${y}`).join('L') + 'Z')
}
