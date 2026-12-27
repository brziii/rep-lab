import { ExercisePlayer } from './player.js'
import { Library } from './library.js'
import { PLANS } from './plans.js'
import * as store from './store.js'

const $ = (id) => document.getElementById(id)
const app = $('app')
const panel = $('panel')
/** Makes an element. Text always goes in as text, never as markup. */
function h(tag, props, ...kids) {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue
    if (k.startsWith('on')) el[k] = v
    else if (k === 'class') el.className = v
    else if (k === 'value') el.value = v
    else el.setAttribute(k, v === true ? '' : v)
  }
  el.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false))
  return el
}
function s(tag, props, ...kids) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [k, v] of Object.entries(props ?? {})) el.setAttribute(k, v)
  el.append(...kids)
  return el
}
const icon = (d, size = 22) => s('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, s('path', { d }))
const copy = (x) => JSON.parse(JSON.stringify(x))
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)

// ---------- What is what ----------
let all = []
let byId = new Map()
const ex = (id) => byId.get(id) ?? { id, name: id.replaceAll('-', ' '), kit: '', muscles: [], mistakes: [], set: '' }
const TIMED = /plank|-hold|dead-hang|towel-hang|wall-sit|carry|bear-crawl|jump-rope|balance|body-saw|hollow/
const counts = (id) => (ex(id).set === 'r_cardio' ? 'min' : TIMED.test(id) || ex(id).set === 'q_mobility' ? 'sec' : 'reps')
const loaded = (id) => !['Bodyweight', 'Straps', 'Cardio', 'Band'].includes(ex(id).kit)
const starter = (id) => ({ ex: id, ...{ reps: { sets: 3, lo: 8, hi: 12, rest: 90 }, sec: { sets: 3, lo: 30, hi: 45, rest: 45 }, min: { sets: 1, lo: 20, hi: 30, rest: 0 } }[counts(id)] })

const LB = 2.20462
const conv = (w, from, to) => (w === null || w === undefined || from === to ? w : Math.round((from === 'kg' ? w * LB : w / LB) * 2) / 2)
const fmt = (n) => String(Math.round(n * 100) / 100)
const prefs = () => ({ unit: 'lb', sex: 'female', bar: null, sound: true, ...store.get('prefs') })
const barWeight = () => prefs().bar ?? (prefs().unit === 'lb' ? 45 : 20)
const plan = () => store.get('plan') ?? { name: 'Upper / lower, 4 days', days: PLANS['Upper / lower, 4 days'].map((d, i) => ({ id: 'd' + i, ...d })) }
/** Estimated one-rep max (Epley). */
const best = (w, r) => (w > 0 && r > 0 ? w * (1 + Math.min(r, 20) / 30) : 0)

// ---------- State of the screen ----------
let view = 'today'
let cur = ''
let dayId = ''
let pick = null // { how: 'swap' | 'today' | 'plan', at, day, name }
let find = { q: '', muscle: '', kit: '' }
let shown = 60
let chartOf = ''
let restEnd = 0
let restLen = 0

// ---------- The 3D stage ----------
let player = null
let mistake = null
let wrong = true
let muscle = 0
let speed = 1
const say = (text, retry) => {
  $('say').hidden = !text
  $('say').replaceChildren(retry ? h('button', { onclick: () => show(cur, true) }, text) : text)
}
function drawStage() {
  const e = ex(cur)
  $('name').textContent = e.name
  $('stage').classList.toggle('near', Boolean(mistake))
  $('muscles').className = muscle ? 'one' : ''
  $('muscles').replaceChildren(
    ...e.muscles.slice(0, 5).map(([name, share], i) =>
      h('button', { 'aria-pressed': String(muscle === i + 1), onclick: () => single(muscle === i + 1 ? 0 : i + 1) }, h('i', { style: `--w:${Math.round(share * 100)}%` }), name)),
  )
  const chip = (text, on, bad, onclick) => h('button', { class: bad ? 'bad' : '', 'aria-pressed': String(on), onclick }, text)
  $('form').replaceChildren(
    chip('Good form', !mistake, false, () => compare(null)),
    ...e.mistakes.flatMap(([id, label, region]) => {
      const on = mistake?.id === id
      const list = [chip(label, on && wrong, true, () => compare(on && wrong ? null : { id, region }, true))]
      if (on) list.push(chip('Fixed', !wrong, false, () => compare({ id, region }, !wrong)))
      return list
    }),
  )
}
function single(n) {
  if (mistake) compare(null)
  muscle = n
  player?.select(n)
  drawStage()
}
function compare(next, bad = true) {
  mistake = next
  wrong = bad
  player?.compare(next, bad)
  drawStage()
}
function playing() {
  const on = player?.playing ?? true
  $('play').replaceChildren(icon(on ? 'M8 5v14M16 5v14' : 'M8 5l11 7-11 7z'))
  $('play').setAttribute('aria-label', on ? 'Pause' : 'Play')
}
async function show(id, again) {
  if (id === cur && !again) return
  cur = id
  mistake = null
  muscle = 0
  drawStage()
  if (!player) return
  const slow = setTimeout(() => cur === id && say('Loading the exercise'), 250)
  try {
    if (await player.load(id, prefs().sex, ex(id).muscles.map((m) => m[1]))) say('')
  } catch (error) {
    if (cur === id && error?.name !== 'AbortError') {
      console.error(error)
      say("Couldn't load this exercise. Tap to try again.", true)
    }
  } finally {
    clearTimeout(slow)
  }
}
function pads() {
  if (!player) return
  const wide = innerWidth >= 900
  player.pad = wide ? { top: 90, right: 40, bottom: 90, left: 60 } : { top: 18, right: 40, bottom: 48, left: app.classList.contains('big') ? 40 : 96 }
  player.resize()
}
function startStage() {
  try {
    player = new ExercisePlayer(document.querySelector('#stage canvas'), { data: 'd', accent: '#ff3b2f', onMuscle: (n) => single(n === muscle ? 0 : n) })
  } catch (error) {
    console.error(error)
    return say("This browser can't show 3D. Everything else works.")
  }
  pads()
  addEventListener('resize', pads)
}
$('play').onclick = () => {
  if (player?.playing) player.pause()
  else player?.play()
  playing()
}
$('speed').onclick = () => {
  speed = { 1: 0.5, 0.5: 0.25, 0.25: 1 }[speed]
  if (player) player.speed = speed
  $('speed').textContent = { 1: '1×', 0.5: '½×', 0.25: '¼×' }[speed]
}
$('size').onclick = () => {
  app.classList.toggle('big')
  $('size').setAttribute('aria-label', app.classList.contains('big') ? 'Smaller' : 'Bigger')
  pads()
}

// ---------- Small helpers for the screen ----------
let toastTimer = 0
function toast(text, label, act) {
  clearTimeout(toastTimer)
  $('toast').hidden = false
  $('toast').replaceChildren(text, act ? h('button', { onclick: () => { $('toast').hidden = true; act() } }, label) : ' ')
  toastTimer = setTimeout(() => ($('toast').hidden = true), act ? 7000 : 3500)
}
const typing = () => panel.contains(document.activeElement) && /INPUT|SELECT/.test(document.activeElement.tagName)
const scrolls = {}
function go(next, keepPick) {
  scrolls[view] = panel.scrollTop
  if (!keepPick) pick = null
  view = next
  app.classList.remove('big')
  render()
  panel.scrollTop = keepPick ? 0 : (scrolls[view] ?? 0)
  pads()
}
for (const b of $('tabs').children) b.onclick = () => go(b.dataset.go)

function render() {
  app.dataset.view = view
  for (const b of $('tabs').children) b.dataset.go === view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')
  panel.replaceChildren(...{ today, library, plan: planView, log: logView }[view]().flat().filter(Boolean))
}

// ---------- Workout ----------
const current = () => store.get('active')
const blank = (it) => ({ ...it, sets: Array.from({ length: it.sets }, () => ({ w: null, r: null, done: false })) })
/** The day after the one trained last. */
function nextDay() {
  const days = plan().days
  const last = store.log()[0]
  const i = days.findIndex((d) => d.id === last?.day)
  return days[(i + 1) % days.length]
}
/** The workout on screen. It is only saved once something is typed or ticked. */
let draft = null
function workout() {
  const live = current()
  if (live?.items) return live
  const days = plan().days
  const day = days.find((d) => d.id === dayId) ?? nextDay()
  if (!day) return null
  const key = JSON.stringify(day)
  if (draft?.key !== key) draft = { key, w: { id: uid(), day: day.id, name: day.name, start: 0, unit: prefs().unit, items: day.items.map(blank) } }
  return draft.w
}
let saving = 0
function save(w, soon) {
  w.start ||= Date.now()
  clearTimeout(saving)
  if (soon) saving = setTimeout(() => store.put('active', w), 500)
  else store.put('active', w)
  draft = null
}
addEventListener('pagehide', () => saving && current()?.items && store.put('active', current()))

function lastTime(id) {
  for (const w of store.log()) {
    const it = w.items.find((i) => i.ex === id)
    if (it) return { ...it, sets: it.sets.map((x) => ({ w: conv(x.w, w.unit, prefs().unit), r: x.r })), start: w.start }
  }
  return null
}
const line = (sets) => {
  const same = sets.every((x) => x.w === sets[0].w)
  return same ? (sets[0].w ? fmt(sets[0].w) + ' × ' : '') + sets.map((x) => x.r).join(', ') : sets.map((x) => (x.w ? fmt(x.w) + ' × ' : '') + x.r).join(', ')
}
/** What to aim for in a set, from this workout or the last one. */
function aim(it, i, last) {
  const typed = it.sets.slice(0, i).reverse().find((x) => x.w !== null)
  const then = last?.sets[Math.min(i, last.sets.length - 1)]
  const up = last && loaded(it.ex) && counts(it.ex) === 'reps' && last.sets.length >= it.sets.length && last.sets.every((x) => x.w > 0 && x.r >= it.hi)
  const step = up ? (prefs().unit === 'lb' ? 5 : 2.5) : 0
  const inc = prefs().unit === 'lb' ? 2.5 : 1.25
  const w = typed ? typed.w : then?.w ? (up ? Math.floor((then.w + step) / inc) * inc : then.w) : ex(it.ex).kit === 'Barbell' && !last ? barWeight() : null
  return { w, r: up || !then ? it.lo : then.r, up }
}

const PLATES = {
  lb: [[45, 56, 10, '#1c4fd4'], [35, 50, 9, '#ffc928'], [25, 42, 8, '#12904f'], [10, 32, 6, '#e9ebef'], [5, 24, 5, '#8d93a0'], [2.5, 18, 4, '#8d93a0']],
  kg: [[25, 56, 10, '#d1201a'], [20, 56, 9, '#1c4fd4'], [15, 50, 8, '#ffc928'], [10, 42, 7, '#12904f'], [5, 32, 6, '#e9ebef'], [2.5, 24, 5, '#8d93a0'], [1.25, 18, 4, '#8d93a0']],
}
function plates(w) {
  const u = prefs().unit
  const svg = s('svg', { viewBox: '0 0 150 64', 'aria-hidden': 'true' })
  const box = (x, y, width, height, fill, rx = 1.5) => svg.append(s('rect', { x, y, width, height, rx, fill, stroke: '#0004', 'stroke-width': 0.5 }))
  box(0, 30, 42, 4, '#9aa0ac')
  box(42, 25, 5, 14, '#7d8390')
  box(47, 28.5, 100, 7, '#b4b9c4')
  let left = (w - barWeight()) / 2
  if (left < 0) return h('div', { class: 'plates' }, svg, h('span', {}, `Lighter than the ${fmt(barWeight())} ${u} bar`))
  const on = []
  let x = 49
  for (const [weight, tall, thick, fill] of PLATES[u]) {
    while (left >= weight - 1e-6 && on.length < 11) {
      box(x, 32 - tall / 2, thick, tall, fill)
      x += thick + 1
      left -= weight
      on.push(weight)
    }
  }
  const text = on.length ? `Each side: ${on.map(fmt).join(' + ')}` : 'Just the bar'
  return h('div', { class: 'plates' }, svg, h('span', {}, h('strong', {}, `${fmt(w)} ${u}`), h('br'), text, left > 0.01 ? ` (${fmt(left)} ${u} short)` : ''))
}

function today() {
  const w = workout()
  if (!w) return [h('div', { class: 'blank' }, h('h2', {}, 'Your plan is empty'), h('p', { class: 'soft' }, 'Add a day, or start from a ready-made plan.'), h('button', { class: 'btn main', onclick: () => go('plan') }, 'Open the plan'))]
  const started = Boolean(w.start)
  const sets = w.items.flatMap((i) => i.sets)
  const done = sets.filter((x) => x.done).length
  if (!w.items.some((i) => i.ex === cur) && w.items.length) show((w.items.find((i) => i.sets.some((x) => !x.done)) ?? w.items[0]).ex)
  return [
    h('div', { class: 'days', role: 'group', 'aria-label': 'Day' }, plan().days.map((d) =>
      h('button', { 'aria-pressed': String(d.id === w.day), disabled: started && d.id !== w.day, onclick: () => { dayId = d.id; draft = null; cur = ''; render() } }, d.name))),
    h('div', { class: 'meter' }, h('span', { id: 'count' }, `${done} of ${sets.length} sets`), h('span', {}, h('i', { style: `width:${sets.length ? (100 * done) / sets.length : 0}%` })),
      started && h('button', { class: 'link red', onclick: discard }, 'Discard')),
    h('ol', { class: 'work' }, w.items.map((it, i) => item(w, it, i))),
    h('button', { class: 'link', onclick: () => { pick = { how: 'today', name: w.name }; go('library', true) } }, '+ Add an exercise'),
    h('button', { class: 'btn main done', disabled: !done, onclick: finish }, 'Finish workout'),
  ]
}
function discard() {
  const old = copy(current())
  store.put('active', {})
  stopRest()
  render()
  toast('Workout discarded', 'Undo', () => { store.put('active', old); render() })
}
function item(w, it, i) {
  const e = ex(it.ex)
  const open = it.ex === cur
  const kind = counts(it.ex)
  const goal = `${it.sets.length} × ${it.lo === it.hi ? it.lo : `${it.lo}–${it.hi}`}${kind === 'reps' ? '' : ' ' + kind}${it.rest ? `, rest ${it.rest} s` : ''}`
  const li = h('li', { class: open ? 'open' : '', 'data-i': i },
    h('button', { class: 'row', 'aria-expanded': String(open), onclick: () => { show(it.ex); render() } },
      h('span', {}, h('strong', {}, e.name), h('small', {}, goal)),
      h('span', { class: 'dots', role: 'img', 'aria-label': `${it.sets.filter((x) => x.done).length} of ${it.sets.length} sets done` }, it.sets.map((x) => h('i', { class: x.done ? 'on' : '' })))))
  if (!open) return li
  const last = lastTime(it.ex)
  const first = aim(it, 0, last)
  const bar = ex(it.ex).kit === 'Barbell' && !/trap-bar|landmine|ez-bar|meadows/.test(it.ex)
  const tip = h('p', { class: 'tip soft' })
  if (last) tip.append(`Last time ${line(last.sets)}. `)
  if (first.up) tip.append(h('b', {}, `You hit the top of the range, so try ${fmt(first.w)} ${prefs().unit}.`))
  const grid = h('div', { class: 'sets' })
  const under = h('div')
  const fresh = () => {
    let next = null
    it.sets.forEach((x, k) => {
      const a = aim(it, k, last)
      const [, wi, ri] = [0, 1, 2].map((c) => grid.children[4 + 4 * k + c])
      wi.placeholder = a.w === null ? '–' : fmt(a.w)
      ri.placeholder = a.r
      if (!x.done && next === null) next = x.w ?? a.w
    })
    under.replaceChildren(...(bar ? [plates(next ?? it.sets.at(-1).w ?? barWeight())] : []))
  }
  const num = (el) => (el.value.trim() === '' || Number.isNaN(Number(el.value.replace(',', '.'))) ? null : Math.max(0, Number(el.value.replace(',', '.'))))
  const field = (x, k, key, label) => h('input', {
    id: `s${i}-${k}-${key}`, inputmode: 'decimal', autocomplete: 'off', 'aria-label': `Set ${k + 1} ${label}`, value: x[key] === null ? '' : fmt(x[key]),
    oninput: (ev) => { x[key] = num(ev.target); save(w, true); fresh() },
    onfocus: (ev) => ev.target.select(),
    onkeydown: (ev) => { if (ev.key === 'Enter') key === 'w' ? $(`s${i}-${k}-r`).focus() : tick(w, i, k) },
  })
  grid.append(h('span'), h('span', { style: 'text-align:center' }, loaded(it.ex) ? prefs().unit : `+ ${prefs().unit}`), h('span', { style: 'text-align:center' }, kind), h('span'))
  it.sets.forEach((x, k) => grid.append(
    h('span', { class: 'n num' }, String(k + 1)), field(x, k, 'w', 'weight'), field(x, k, 'r', kind),
    h('button', { 'aria-pressed': String(x.done), 'aria-label': `Set ${k + 1} done`, onclick: () => tick(w, i, k) }, icon('M5 12.5l4.500 4.500L19 7.500', 26))))
  fresh()
  li.append(...(last ? [tip] : []), grid, under, h('div', { class: 'acts' },
    h('button', { class: 'link', onclick: () => { it.sets.push({ w: null, r: null, done: false }); save(w); render() } }, '+ Set'),
    it.sets.length > 1 && h('button', { class: 'link', onclick: () => { it.sets.pop(); save(w); render() } }, '− Set'),
    h('button', { class: 'link', onclick: () => { pick = { how: 'swap', at: i, name: e.name }; find = { q: '', muscle: e.muscles[0]?.[0] ?? '', kit: '' }; go('library', true) } }, 'Swap'),
    h('button', { class: 'link red', onclick: () => {
      const gone = w.items.splice(i, 1)[0]
      save(w); cur = ''; render()
      toast(`${e.name} removed`, 'Undo', () => { w.items.splice(i, 0, gone); save(w); render() })
    } }, 'Remove')))
  return li
}
function tick(w, i, k) {
  const it = w.items[i]
  const x = it.sets[k]
  x.done = !x.done
  if (x.done) {
    const a = aim(it, k, lastTime(it.ex))
    x.w ??= a.w
    x.r ??= a.r
    wakeSound()
    if (it.rest) rest(it.rest)
    if (it.sets.every((y) => y.done)) {
      const next = [...w.items.slice(i + 1), ...w.items.slice(0, i)].find((y) => y.sets.some((z) => !z.done))
      if (next) show(next.ex)
    }
  }
  document.activeElement?.blur?.()
  save(w)
  render()
  panel.querySelector('.work .open')?.scrollIntoView({ block: 'nearest' })
}
function records(w) {
  const before = {}
  for (const old of store.log()) for (const it of old.items) for (const x of it.sets) before[it.ex] = Math.max(before[it.ex] ?? 0, best(conv(x.w, old.unit, w.unit), x.r))
  return w.items.filter((it) => counts(it.ex) === 'reps' && before[it.ex] > 0 && Math.max(...it.sets.map((x) => best(x.w, x.r))) > before[it.ex] + 0.01).map((it) => it.ex)
}
function finish() {
  const live = copy(workout())
  clearTimeout(saving)
  const w = { start: live.start, end: Date.now(), day: live.day, name: live.name, unit: live.unit, items: live.items.map((it) => ({ ex: it.ex, sets: it.sets.filter((x) => x.done).map(({ w, r }) => ({ w, r })) })).filter((it) => it.sets.length) }
  const won = records(w)
  store.putLog(live.id, w)
  store.put('active', {})
  stopRest()
  dayId = ''
  cur = ''
  go('log')
  panel.scrollTop = 0
  show(w.items[0].ex)
  toast(won.length ? `Saved. New best on ${won.length === 1 ? ex(won[0]).name : won.length + ' exercises'}!` : 'Workout saved', 'Undo', () => { store.putLog(live.id, null); store.put('active', live); go('today') })
}

// ---------- Rest timer ----------
let sound = null
function wakeSound() {
  if (!prefs().sound) return
  try {
    sound ??= new AudioContext()
    sound.resume()
  } catch {}
}
function beep() {
  try { navigator.vibrate?.([200, 100, 200]) } catch {}
  if (!sound || !prefs().sound) return
  for (const [t, f] of [[0, 660], [0.18, 880], [0.36, 1100]]) {
    const o = sound.createOscillator()
    const g = sound.createGain()
    o.frequency.value = f
    g.gain.setValueAtTime(0.25, sound.currentTime + t)
    g.gain.exponentialRampToValueAtTime(0.001, sound.currentTime + t + 0.16)
    o.connect(g).connect(sound.destination)
    o.start(sound.currentTime + t)
    o.stop(sound.currentTime + t + 0.17)
  }
}
let restTimer = 0
function rest(seconds) {
  restLen = seconds
  restEnd = Date.now() + seconds * 1000
  runRest()
}
function runRest() {
  clearInterval(restTimer)
  const draw = () => {
    const left = Math.ceil((restEnd - Date.now()) / 1000)
    if (left <= 0) {
      const now = left > -5
      stopRest()
      if (now) { beep(); toast('Rest over. Next set.') }
      return
    }
    $('rest').hidden = false
    $('rest').children[0].style.width = `${100 - (100 * left) / restLen}%`
    $('rest').children[1].textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
  }
  draw()
  if (restEnd) restTimer = setInterval(draw, 250)
}
function stopRest() {
  clearInterval(restTimer)
  restEnd = 0
  $('rest').hidden = true
}
$('more').onclick = () => { restEnd += 30000; restLen += 30; runRest() }
$('skip').onclick = stopRest

// ---------- Exercises ----------
function library() {
  const results = h('div')
  const fill = () => {
    const words = find.q.toLowerCase().split(/\s+/).filter(Boolean)
    const hit = all.filter((e) => (!find.kit || e.kit === find.kit) && (!find.muscle || e.muscles.some((m) => m[0] === find.muscle)) && words.every((q) => (e.name + ' ' + e.kit).toLowerCase().includes(q)))
    if (find.muscle) hit.sort((a, b) => share(b) - share(a))
    results.replaceChildren(
      h('p', { class: 'soft', role: 'status', style: 'margin:4px 0 8px' }, hit.length ? `${hit.length} exercise${hit.length === 1 ? '' : 's'}` : 'Nothing matches. Try fewer words or another filter.'),
      h('ul', { class: 'lib' }, hit.slice(0, shown).map((e) => libRow(e, fill))),
      hit.length > shown ? h('button', { class: 'btn', style: 'width:100%', onclick: () => { shown += 120; fill() } }, `Show more (${hit.length - shown} left)`) : '')
  }
  const share = (e) => e.muscles.find((m) => m[0] === find.muscle)?.[1] ?? 0
  const choose = (key, label, options) => h('select', { id: 'f-' + key, 'aria-label': label, onchange: (ev) => { find[key] = ev.target.value; shown = 60; fill() } }, h('option', { value: '' }, label), options.map((o) => h('option', { value: o, selected: find[key] === o }, o)))
  fill()
  if (!cur && all.length) show(all[0].id)
  return [
    pick && h('div', { class: 'pick' }, h('span', {}, pick.how === 'swap' ? `Swap ${pick.name} for…` : `Add to ${pick.name}`), h('button', { onclick: () => go(pick.how === 'plan' ? 'plan' : 'today') }, 'Cancel')),
    h('div', { class: 'find', style: pick ? 'margin-top:-14px' : '' },
      h('input', { id: 'q', type: 'search', placeholder: 'Search 680 exercises', 'aria-label': 'Search exercises', autocomplete: 'off', value: find.q, oninput: (ev) => { find.q = ev.target.value; shown = 60; fill() } }),
      choose('muscle', 'Any muscle', [...new Set(all.flatMap((e) => e.muscles.map((m) => m[0])))].sort()),
      choose('kit', 'Any equipment', [...new Set(all.map((e) => e.kit))].sort())),
    results,
  ]
}
function libRow(e, fill) {
  const open = e.id === cur
  const li = h('li', { class: open ? 'open' : '' },
    h('button', { class: 'row', 'aria-expanded': String(open), onclick: () => { show(e.id); fill() } },
      h('span', {}, h('strong', {}, e.name), h('small', {}, [e.muscles[0]?.[0], e.kit].filter(Boolean).join(' · ')))))
  if (!open) return li
  const acts = h('div', { class: 'acts' })
  if (pick) acts.append(h('button', { class: 'btn main', style: 'margin:4px 0 10px', onclick: () => choose(e.id) }, pick.how === 'swap' ? 'Swap to this' : 'Add this'))
  else {
    acts.append(h('button', { class: 'link', onclick: () => { pick = { how: 'today' }; choose(e.id) } }, 'Add to this workout'))
    acts.append(h('select', { 'aria-label': 'Add to a day of the plan', id: 'addto', style: 'background:none;color:var(--blue);font-weight:600;padding:0', onchange: (ev) => {
      pick = { how: 'plan', day: ev.target.value }
      choose(e.id, true)
      ev.target.value = ''
    } }, h('option', { value: '' }, 'Add to plan'), plan().days.map((d) => h('option', { value: d.id }, d.name))))
  }
  const last = lastTime(e.id)
  li.append(...(last ? [h('p', { class: 'tip soft' }, `Last time ${line(last.sets)}`)] : []), acts)
  return li
}
function choose(id, stay) {
  const p = pick
  pick = null
  if (p.how === 'plan') {
    const next = copy(plan())
    const day = next.days.find((d) => d.id === p.day)
    day.items.push(starter(id))
    store.put('plan', next)
    toast(`Added to ${day.name}`)
    return stay || go('plan')
  }
  const w = workout()
  if (!w) return go('plan')
  if (p.how === 'swap') {
    const old = w.items[p.at]
    const same = counts(old.ex) === counts(id)
    w.items[p.at] = blank(same ? { ex: id, sets: old.sets.length, lo: old.lo, hi: old.hi, rest: old.rest } : starter(id))
  } else if (!w.items.some((i) => i.ex === id)) w.items.push(blank(starter(id)))
  save(w)
  go('today')
  panel.querySelector('.work .open')?.scrollIntoView({ block: 'nearest' })
}

// ---------- Plan ----------
function planView() {
  const p = copy(plan())
  const put = (again) => { store.put('plan', p); draft = null; if (again) render() }
  const undo = (text) => { const old = copy(plan()); return () => toast(text, 'Undo', () => { store.put('plan', old); draft = null; render() }) }
  const small = (label, d, onclick, disabled) => h('button', { 'aria-label': label, onclick, disabled }, icon(d, 20))
  const num = (it, key, label, id) => h('label', { for: id }, label, h('input', { id, inputmode: 'numeric', autocomplete: 'off', value: it[key], onchange: (ev) => {
    const n = Math.round(Number(ev.target.value))
    const max = key === 'sets' ? 12 : 600
    if (Number.isFinite(n) && ev.target.value.trim() && n >= (key === 'rest' ? 0 : 1)) it[key] = Math.min(max, n)
    if (it.hi < it.lo) key === 'lo' ? (it.hi = it.lo) : (it.lo = it.hi)
    put(true)
  } }))
  return [
    h('div', { style: 'display:grid;gap:10px' }, h('h2', {}, 'Your plan'),
      h('select', { id: 'preset', 'aria-label': 'Start from a ready-made plan', onchange: (ev) => {
        const name = ev.target.value
        const say = undo(`Switched to ${name}`)
        p.name = name
        p.days = PLANS[name].map((d) => ({ id: uid(), ...copy(d) }))
        put(true)
        say()
      } }, h('option', { value: '' }, 'Start from a ready-made plan'), Object.keys(PLANS).map((n) => h('option', { value: n }, n)))),
    h('div', { class: 'plan' }, p.days.map((d, di) => h('section', {},
      h('div', { class: 'top' },
        h('input', { id: 'day' + di, value: d.name, 'aria-label': 'Name of the day', maxlength: 40, onchange: (ev) => { d.name = ev.target.value.trim() || d.name; put(true) } }),
        h('button', { class: 'link red', onclick: () => { const say = undo(`${d.name} removed`); p.days.splice(di, 1); put(true); say() } }, 'Remove day')),
      h('ol', {}, d.items.map((it, i) => {
        const move = (by) => { d.items.splice(i + by, 0, ...d.items.splice(i, 1)); put(true) }
        const kind = counts(it.ex)
        return h('li', {},
          h('button', { onclick: () => { find = { q: ex(it.ex).name, muscle: '', kit: '' }; show(it.ex); if (innerWidth < 900) go('library') } }, ex(it.ex).name),
          h('div', { class: 'mini' }, small('Move up', 'M6 14l6-6 6 6', () => move(-1), i === 0), small('Move down', 'M6 10l6 6 6-6', () => move(1), i === d.items.length - 1),
            small('Remove', 'M7 7l10 10M17 7L7 17', () => { const say = undo(`${ex(it.ex).name} removed`); d.items.splice(i, 1); put(true); say() })),
          h('div', { class: 'nums' }, num(it, 'sets', 'Sets', `n${di}-${i}-s`), num(it, 'lo', kind === 'reps' ? 'Reps from' : `From (${kind})`, `n${di}-${i}-l`), num(it, 'hi', 'to', `n${di}-${i}-h`), num(it, 'rest', 'Rest (s)', `n${di}-${i}-r`)))
      })),
      h('button', { class: 'link', onclick: () => { pick = { how: 'plan', day: d.id, name: d.name }; find = { q: '', muscle: '', kit: '' }; go('library', true) } }, '+ Add an exercise')))),
    h('button', { class: 'btn', style: 'width:100%;margin-top:20px', onclick: () => { p.days.push({ id: uid(), name: `Day ${p.days.length + 1}`, items: [] }); put(true) } }, 'Add a day'),
  ]
}

// ---------- Progress ----------
const date = (t, o = { weekday: 'short', month: 'short', day: 'numeric' }) => new Date(t).toLocaleDateString('en-CA', o)
function logView() {
  const list = store.log()
  if (!list.length) return [h('div', { class: 'blank' }, h('h2', {}, 'Nothing logged yet'), h('p', { class: 'soft' }, 'Finish a workout and your sets per muscle, best lifts and history show up here.'), h('button', { class: 'btn main', onclick: () => go('today') }, 'Go to the workout'))]
  const u = prefs().unit
  const week = {}
  for (const w of list) {
    if (w.start < Date.now() - 7 * 864e5) continue
    for (const it of w.items) for (const [m, share] of ex(it.ex).muscles) if (share >= 0.3) week[m] = (week[m] ?? 0) + share * it.sets.length
  }
  const bars = Object.entries(week).sort((a, b) => b[1] - a[1])
  const lifts = {}
  for (const w of [...list].reverse()) for (const it of w.items) {
    const top = Math.max(...it.sets.map((x) => best(conv(x.w, w.unit, u), x.r)))
    if (top > 0 && counts(it.ex) === 'reps') (lifts[it.ex] ??= []).push([w.start, top])
  }
  const names = Object.keys(lifts).sort((a, b) => lifts[b].length - lifts[a].length || ex(a).name.localeCompare(ex(b).name))
  if (!lifts[chartOf]) chartOf = names[0] ?? ''
  const holder = h('div')
  const chart = () => holder.replaceChildren(drawChart(lifts[chartOf], u))
  if (chartOf) requestAnimationFrame(chart)
  return [
    h('h2', {}, 'Sets per muscle, last 7 days'),
    bars.length
      ? h('div', { class: 'bars' }, bars.flatMap(([m, n]) => [h('span', {}, m), h('i', { style: `width:${(100 * n) / bars[0][1]}%` }), h('span', { class: 'num' }, fmt(Math.round(n * 2) / 2))]))
      : h('p', { class: 'soft' }, 'No workouts in the last 7 days.'),
    ...(chartOf ? [h('h2', { style: 'margin-bottom:8px' }, 'Strongest set'),
      h('select', { id: 'lift', 'aria-label': 'Exercise', style: 'width:100%', onchange: (ev) => { chartOf = ev.target.value; show(chartOf); chart() } }, names.map((n) => h('option', { value: n, selected: n === chartOf }, ex(n).name))), holder] : []),
    h('h2', { style: 'margin-bottom:8px' }, `${list.length} workout${list.length === 1 ? '' : 's'}`),
    h('div', {}, list.map((w) => {
      const n = w.items.reduce((a, it) => a + it.sets.length, 0)
      const lifted = w.items.reduce((a, it) => a + (counts(it.ex) === 'reps' ? it.sets.reduce((b, x) => b + (conv(x.w, w.unit, u) ?? 0) * x.r, 0) : 0), 0)
      return h('details', {}, h('summary', {}, h('span', {}, h('strong', {}, w.name), h('small', { class: 'soft' }, `${date(w.start)}, ${Math.max(1, Math.round((w.end - w.start) / 60000))} min`)),
        h('span', { style: 'text-align:right' }, `${n} set${n === 1 ? '' : 's'}`, h('br'), h('small', { class: 'soft' }, `${Math.round(lifted).toLocaleString('en-CA')} ${u}`))),
        h('ul', {}, w.items.map((it) => h('li', {}, h('span', {}, ex(it.ex).name), h('span', { class: 'soft' }, line(it.sets.map((x) => ({ w: conv(x.w, w.unit, u), r: x.r }))))))),
        h('button', { class: 'link red', onclick: () => { const { id, ...old } = w; store.putLog(id, null); render(); toast('Workout deleted', 'Undo', () => { store.putLog(id, old); render() }) } }, 'Delete'))
    })),
    h('button', { class: 'link', onclick: () => csv(list) }, 'Copy everything as CSV'),
  ]
}
function drawChart(points, u) {
  const wide = holderWidth()
  const [L, R, T, B] = [44, 14, 26, 24]
  const svg = s('svg', { class: 'chart', viewBox: `0 0 ${wide} 190`, role: 'img', 'aria-label': `Estimated one-rep max, latest ${Math.round(points.at(-1)[1])} ${u}` })
  const text = (x, y, t, anchor, big) => svg.append(s('text', { x, y, 'text-anchor': anchor, fill: big ? 'var(--ink)' : 'var(--soft)', 'font-size': big ? 17 : 13, 'font-weight': big ? 600 : 400 }, t))
  const vs = points.map((p) => p[1])
  let [lo, hi] = [Math.min(...vs), Math.max(...vs)]
  const room = Math.max((hi - lo) * 0.25, hi * 0.04)
  lo -= room; hi += room
  const x = (i) => (points.length === 1 ? (L + wide - R) / 2 : L + ((points[i][0] - points[0][0]) / (points.at(-1)[0] - points[0][0] || 1)) * (wide - L - R))
  const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (190 - T - B)
  for (const v of [lo + room, hi - room].filter((v, i, a) => i === 0 || Math.abs(v - a[0]) > 0.5)) {
    svg.append(s('line', { x1: L, x2: wide - R, y1: y(v), y2: y(v), stroke: 'var(--line)' }))
    text(L - 8, y(v) + 4, String(Math.round(v)), 'end')
  }
  svg.append(s('polyline', { points: points.map((p, i) => `${x(i)},${y(p[1])}`).join(' '), fill: 'none', stroke: 'var(--blue)', 'stroke-width': 3, 'stroke-linejoin': 'round' }))
  points.forEach((p, i) => svg.append(s('circle', { cx: x(i), cy: y(p[1]), r: 4.5, fill: 'var(--blue)', stroke: 'var(--bg)', 'stroke-width': 2 })))
  const md = { month: 'short', day: 'numeric' }
  text(L, 184, date(points[0][0], md), points.length === 1 ? 'start' : 'start')
  if (points.length > 1) text(wide - R, 184, date(points.at(-1)[0], md), 'end')
  text(L, 16, `${Math.round(vs.at(-1))} ${u} estimated one-rep max`, 'start', true)
  return svg
}
const holderWidth = () => Math.max(280, panel.clientWidth - 2 * parseFloat(getComputedStyle(panel).paddingLeft))
async function csv(list) {
  const q = (t) => `"${String(t).replaceAll('"', '""')}"`
  const rows = [...list].reverse().flatMap((w) => w.items.flatMap((it) => it.sets.map((x, i) => [new Date(w.start).toLocaleDateString('en-CA'), q(w.name), q(ex(it.ex).name), i + 1, x.w ?? '', w.unit, x.r ?? '', counts(it.ex)].join(','))))
  try {
    await navigator.clipboard.writeText(['date,workout,exercise,set,weight,unit,amount,counted in', ...rows].join('\n'))
    toast(`Copied ${rows.length} sets`)
  } catch {
    toast("This browser didn't allow copying")
  }
}

// ---------- Settings ----------
function setPrefs(change) {
  const old = prefs()
  const next = { ...old, ...change }
  if (next.unit !== old.unit) {
    next.bar = null
    const w = current()
    if (w?.items) {
      const live = copy(w)
      for (const it of live.items) for (const x of it.sets) x.w = conv(x.w, old.unit, next.unit)
      live.unit = next.unit
      store.put('active', live)
    }
    draft = null
  }
  store.put('prefs', next)
  drawPrefs()
  render()
  if (next.sex !== old.sex) show(cur, true)
}
function drawPrefs() {
  const p = prefs()
  $('sex').value = p.sex
  $('unit').value = p.unit
  $('sound').value = p.sound ? 'on' : 'off'
  $('bar').replaceChildren(...(p.unit === 'lb' ? [45, 35, 33, 25, 15] : [20, 15, 10]).map((n) => h('option', { value: n, selected: n === barWeight() }, `${n} ${p.unit}`)))
  $('where').textContent = 'Your log is saved in this browser only. Save a backup now and then, or load one to move it to another device.'
}
$('settings').onclick = () => { drawPrefs(); $('prefs').showModal() }
$('close').onclick = () => $('prefs').close()
$('prefs').onclick = (e) => e.target === $('prefs') && $('prefs').close()
$('sex').onchange = (e) => setPrefs({ sex: e.target.value })
$('unit').onchange = (e) => setPrefs({ unit: e.target.value })
$('bar').onchange = (e) => setPrefs({ bar: Number(e.target.value) })
$('sound').onchange = (e) => setPrefs({ sound: e.target.value === 'on' })
$('lic').ontoggle = async () => {
  const pre = $('lic').querySelector('pre')
  if (!pre.textContent) pre.textContent = await fetch('licenses.txt').then((r) => r.text()).catch(() => "Couldn't load the licences.")
}

// ---------- Backups ----------
$('backup').onclick = () => {
  const link = h('a', { href: URL.createObjectURL(new Blob([store.dump()], { type: 'application/json' })), download: `rep-lab-${new Date().toLocaleDateString('en-CA')}.json` })
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10000)
}
$('load').onclick = () => $('file').click()
$('file').onchange = async (e) => {
  const file = e.target.files[0]
  e.target.value = ''
  if (!file) return
  try {
    const n = store.restore(await file.text())
    draft = null
    $('prefs').close()
    render()
    toast(`Backup loaded. ${n} workout${n === 1 ? '' : 's'} in the log.`)
  } catch (error) {
    console.error(error)
    $('prefs').close()
    toast("That file isn't a Rep Lab backup")
  }
}
if (location.protocol === 'https:' || location.hostname === '127.0.0.1') navigator.serviceWorker?.register('sw.js').catch(console.error)

// ---------- Start ----------
store.onfail(() => toast("Couldn't save. This browser's storage is full or blocked."))
async function start() {
  playing()
  render()
  startStage()
  try {
    const index = await fetch('d/exercises.json').then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
    Library.index = index
    all = index.list
    byId = new Map(all.map((e) => [e.id, e]))
  } catch (error) {
    console.error(error)
    return say("Couldn't load the exercises. Check your connection and reload.")
  }
  render()
  if (!cur) show(workout()?.items[0]?.ex ?? all[0].id)
  else show(cur, true)
  if (restEnd > Date.now()) runRest()
}
start()
