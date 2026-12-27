// Loads the packed exercise data. Each pack holds about a dozen similar exercises,
// so the neighbours of an exercise you open are already there.

const TYPES = { f: Float32Array, n: Float32Array, u: Uint16Array, b: Uint8Array }

/** Undoes the packing in tools/pack.py: low and high bytes, zigzag, differences per column. */
function words(bytes, at, count, stride, signed) {
  const out = signed ? new Int16Array(count) : new Uint16Array(count)
  const rows = count / stride
  for (let c = 0, i = at; c < stride; c++) {
    let value = 0
    for (let r = 0; r < rows; r++, i++) {
      const z = bytes[i] | (bytes[i + count] << 8)
      value += (z >>> 1) ^ -(z & 1)
      out[r * stride + c] = value
    }
  }
  return out
}

class Asset {
  constructor(header, bytes) {
    this.header = header
    this.bytes = bytes
    this.done = {}
  }
  has(key) {
    return key in this.header.s
  }
  floats(key) {
    return this.array(key)
  }
  array(key) {
    if (this.done[key]) return this.done[key]
    const span = this.header.s[key]
    if (!span) throw new Error(`Missing section "${key}"`)
    const [kind, at, count, stride, a, b] = span
    let out
    if (kind === 'u') out = words(this.bytes, at, count, stride, false)
    else if (kind === 'b') out = this.bytes.slice(at, at + count)
    else {
      out = new TYPES[kind](count)
      if (kind === 'n') {
        const rows = count / 3
        for (let c = 0, i = at; c < 3; c++) {
          let value = 0
          for (let r = 0; r < rows; r++, i++) {
            value = ((value + this.bytes[i]) << 24) >> 24
            out[3 * r + c] = value / 127
          }
        }
      } else {
        const raw = words(this.bytes, at, count, stride, true)
        for (let i = 0; i < count; i++) out[i] = raw[i] * (b !== undefined && (i % stride) % 4 === 3 ? b : a)
      }
    }
    return (this.done[key] = out)
  }
}

async function open(url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${response.status} for ${url}`)
  const file = await response.arrayBuffer()
  if (new TextDecoder().decode(new Uint8Array(file, 0, 4)) !== 'RLP1') throw new Error(`Not a pack: ${url}`)
  const stream = new Blob([new Uint8Array(file, 4)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  const data = await new Response(stream).arrayBuffer()
  const size = new DataView(data).getUint32(0, true)
  const items = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size)))
  return { items, bytes: new Uint8Array(data, 4 + size) }
}

export class Library {
  /** `base` is the data folder. `index` comes from exercises.json. */
  static index = { packs: {}, list: [] }
  constructor(base) {
    this.base = base
    this.packs = new Map()
    this.kit = new Map()
  }
  pack(name) {
    let pack = this.packs.get(name)
    this.packs.delete(name)
    if (!pack) {
      pack = open(`${this.base}/${name}.bin`).then((p) => {
        for (const [key, header] of Object.entries(p.items)) {
          if (key[0] === '@') this.kit.set(key.slice(1), new Asset(header, p.bytes))
        }
        return p
      })
      pack.catch(() => this.packs.delete(name))
    }
    this.packs.set(name, pack)
    // Keep the bodies, and only the last few packs of exercises.
    const old = [...this.packs.keys()].filter((k) => /^[fm]\d/.test(k))
    for (const k of old.slice(0, -5)) this.packs.delete(k)
    return pack
  }
  async clip(id, sex, signal) {
    const exercise = Library.index.list.find((e) => e.id === id)
    const { items, bytes } = await this.pack(sex[0] + String(exercise.pack).padStart(2, '0'))
    if (signal?.aborted) throw new DOMException('Another exercise was opened', 'AbortError')
    return new Asset(items[`${id}-${sex}`], bytes)
  }
  async rig(name) {
    const { items, bytes } = await this.pack(name)
    return new Asset(items[name], bytes)
  }
  async equipment(name) {
    if (!this.kit.has(name)) await this.pack(Library.index.packs[name])
    return this.kit.get(name)
  }
  skin(sex) {
    return `${this.base}/${sex}.jpg`
  }
}
