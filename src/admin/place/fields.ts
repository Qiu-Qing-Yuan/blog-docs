/** 后台的三个自定义字段：地点（选一座城市）、海况（当天心情）、足迹（所有去过的城市） */
import CMS from '@sveltia/cms'
import { dms, seaStates, type Spot } from '../../lib/geo'
import type { Globe } from '../../scripts/globe'
import { loadOverview } from '../data'
import { resolveWith, type GetAsset } from '../html'
import { findCities, loadCities, matchAll, readDates } from './search'
import css from './place.css?inline'

const { createElement: h, useEffect, useRef, useState } = CMS.React

interface FieldProps<T> {
  value?: T
  forID: string
  getAsset?: GetAsset
  onChange: (value: T | undefined) => void
  addFile: (file: File) => Promise<string>
}
type Kind = 'visited' | 'lived' | 'wish'
interface Place extends Spot { kind?: Kind; dates?: string[]; note?: string; photos?: string[] }

/** CMS 自带的 React 没有类型，状态和引用的类型在这里写明 */
type State<T> = [value: T, set: (value: T) => void]

const isSpot = (value: unknown): value is Spot => Boolean(value && typeof value === 'object' && (value as Spot).city)
const same = (a: Spot, b: Spot) => a.city === b.city && a.country === b.country
/** 在后台里按 Esc 会离开正在编辑的内容；输入时 Esc 只用来收起候选 */
const keepOpen = (event: { key: string; preventDefault: () => void }) => { if (event.key === 'Escape') event.preventDefault() }

/* ── 城市搜索 ── */

interface SearchProps { id?: string; placeholder: string; quick?: Spot[]; onPick: (spots: Spot[]) => void; many?: boolean }

function CitySearch({ id, placeholder, quick = [], onPick, many }: SearchProps) {
  const [text, setText] = useState('')
  const [found, setFound]: State<Spot[]> = useState([])
  const [active, setActive] = useState(0)
  const [note, setNote] = useState('')
  const [manual, setManual] = useState(false)
  const list = `${id ?? 'city'}-list`
  const batch = many && /[\s,，、;；]\S/.test(text.trim())

  useEffect(() => {
    let stale = false
    setActive(0)
    if (!text.trim()) { setFound([]); return }
    void findCities(text).then((spots) => { if (!stale) setFound(spots) }, () => { if (!stale) setNote('城市库没有加载成功，请检查网络后重试，或者手动填写坐标。') })
    return () => { stale = true }
  }, [text])

  const pick = (spots: Spot[]) => { onPick(spots); setText(''); setFound([]) }
  const submit = async () => {
    setNote('')
    if (found[active] && !(batch && found[active].city !== text.trim())) return pick([found[active]])
    if (!text.trim()) return
    const { spots, unknown } = await matchAll(text)
    if (spots.length) onPick(spots)
    setText(unknown.join(' '))
    setNote(unknown.length ? `没认出来：${unknown.join('、')}。换个写法试试，或者手动填写坐标。` : '')
  }
  const onKeyDown = (event: KeyboardEvent & { nativeEvent: KeyboardEvent }) => {
    keepOpen(event)
    // 输入法还在选字时，回车是给输入法的
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Enter') { event.preventDefault(); void submit() }
    else if (event.key === 'Escape') setFound([])
    else if (event.key === 'ArrowDown' && found.length) { event.preventDefault(); setActive((active + 1) % found.length) }
    else if (event.key === 'ArrowUp' && found.length) { event.preventDefault(); setActive((active + found.length - 1) % found.length) }
  }

  return h('div', { className: 'pl-search' },
    h('div', { className: 'pl-box' },
      h('input', {
        id, type: 'text', value: text, placeholder, autoComplete: 'off', role: 'combobox',
        'aria-expanded': found.length > 0, 'aria-controls': list, 'aria-activedescendant': found.length ? `${list}-${active}` : undefined,
        onChange: (e: { target: HTMLInputElement }) => setText(e.target.value),
        onFocus: () => void loadCities().catch(() => {}),
        onKeyDown
      }),
      many && h('button', { type: 'button', className: 'pl-main', onClick: () => void submit(), disabled: !text.trim() }, '添加')),
    found.length > 0 && !batch && h('ul', { className: 'pl-list', role: 'listbox', id: list }, found.map((spot, i) =>
      h('li', { key: `${spot.city}${spot.lat}${spot.lon}`, id: `${list}-${i}`, role: 'option', 'aria-selected': i === active, onPointerEnter: () => setActive(i), onPointerDown: (e: Event) => e.preventDefault(), onClick: () => pick([spot]) },
        h('strong', null, spot.city), h('span', null, spot.country), h('i', null, dms(spot.lat, spot.lon))))),
    note && h('p', { className: 'pl-note', role: 'status' }, note),
    h('div', { className: 'pl-quick' },
      quick.map((spot) => h('button', { key: spot.city + spot.country, type: 'button', onClick: () => pick([spot]) }, spot.city)),
      h('button', { type: 'button', className: 'pl-link', 'aria-expanded': manual, onClick: () => setManual(!manual) }, '手动填写坐标')),
    manual && h(ManualSpot, { onDone: (spot: Spot) => { pick([spot]); setManual(false) } }))
}

function ManualSpot({ onDone }: { onDone: (spot: Spot) => void }) {
  const [draft, setDraft] = useState({ city: '', country: '', lat: '', lon: '' })
  const lat = Number(draft.lat), lon = Number(draft.lon)
  const ready = draft.city.trim() && draft.country.trim() && draft.lat.trim() && draft.lon.trim() && Math.abs(lat) <= 90 && Math.abs(lon) <= 180
  const input = (key: keyof typeof draft, label: string, hint: string) => h('label', { key },
    h('span', null, label),
    h('input', { type: 'text', value: draft[key], placeholder: hint, inputMode: key === 'lat' || key === 'lon' ? 'decimal' : undefined, onKeyDown: keepOpen, onChange: (e: { target: HTMLInputElement }) => setDraft({ ...draft, [key]: e.target.value }) }))
  return h('div', { className: 'pl-manual' },
    input('city', '城市', '例如 阿那亚'), input('country', '国家', '中国'),
    input('lat', '纬度，南纬为负', '39.63'), input('lon', '经度，西经为负', '119.29'),
    h('button', { type: 'button', className: 'pl-main', disabled: !ready, onClick: () => onDone({ city: draft.city.trim(), country: draft.country.trim(), lat, lon }) }, '用这个地点'))
}

/* ── 日志里的地点 ── */

function PlaceField({ value, forID, onChange }: FieldProps<Spot>) {
  const [quick, setQuick]: State<Spot[]> = useState([])
  useEffect(() => { void loadOverview().then(({ places = [] }) => setQuick(places.slice(0, 6)), () => {}) }, [])
  if (isSpot(value)) {
    return h('div', { className: 'pl pl-chosen' },
      h('strong', null, value.city), h('span', null, value.country), h('i', null, dms(Number(value.lat), Number(value.lon))),
      h('button', { type: 'button', className: 'pl-link', onClick: () => onChange(undefined) }, '换一个'))
  }
  return h('div', { className: 'pl' }, h(CitySearch, { id: forID, placeholder: '输入城市名，例如 杭州 或 Kyoto', quick, onPick: ([spot]: Spot[]) => onChange(spot) }))
}

/* ── 海况 ── */

function wave(sea: number) {
  const points = Array.from({ length: 121 }, (_, i) => `${i * 4} ${(32 + Math.sin(i * 0.36) * (0.5 + sea * 2.9) * (0.75 + 0.25 * Math.sin(i * 0.11 + sea))).toFixed(1)}`)
  return `M${points.join('L')}`
}
function SeaField({ value, forID, onChange }: FieldProps<number>) {
  const set = typeof value === 'number'
  const sea = set ? value : 2
  return h('div', { className: 'pl pl-sea', 'data-set': set || undefined },
    h('svg', { viewBox: '0 0 480 64', preserveAspectRatio: 'none', 'aria-hidden': true }, h('path', { d: wave(sea) })),
    h('input', {
      id: forID, type: 'range', min: 0, max: 9, step: 1, value: sea,
      'aria-valuetext': set ? `${sea} 级，${seaStates[sea]}` : '没有填',
      onChange: (e: { target: HTMLInputElement }) => onChange(Number(e.target.value)),
      // 停在默认位置上点一下也算选了它
      onPointerUp: (e: { currentTarget: HTMLInputElement }) => { if (!set) onChange(Number(e.currentTarget.value)) }
    }),
    h('p', null, set
      ? [h('strong', { key: 'name' }, seaStates[sea]), h('span', { key: 'level' }, `${sea} 级`), h('button', { key: 'clear', type: 'button', className: 'pl-link', onClick: () => onChange(undefined) }, '不填')]
      : h('span', null, '拖动滑杆选一个；越往右，浪越大。')))
}

/* ── 足迹 ── */

const KINDS: [Kind, string][] = [['visited', '去过'], ['lived', '住过'], ['wish', '想去']]
let serial = 0
type Row = Place & { key: number; when: string; note: string; photos: string[]; kind: Kind }

/** CMS 把列表拆开存放，再拼回来时可能是带数字键的对象 */
const listOf = <T,>(value: unknown): T[] => (Array.isArray(value) ? value : value && typeof value === 'object' ? Object.values(value) : []) as T[]
const dayOf = (value: unknown) => (value instanceof Date ? value.toISOString().slice(0, 10) : String(value))
const toRow = (place: Place): Row => ({
  city: place.city, country: place.country, lat: Number(place.lat), lon: Number(place.lon),
  key: ++serial, kind: place.kind ?? 'visited', when: listOf(place.dates).map(dayOf).join('、'), note: place.note ?? '', photos: listOf<string>(place.photos)
})
/** 存进文件的样子：空的项目不写 */
const toPlace = ({ city, country, lat, lon, kind, when, note, photos }: Row): Place => {
  const { dates } = readDates(when)
  return { city, country, lat, lon, kind, ...(dates.length && { dates }), ...(note.trim() && { note: note.trim() }), ...(photos.length && { photos }) }
}
const print = (value: unknown) => JSON.stringify(listOf<Place>(value).map((p) => toPlace(toRow(p))))

function VoyageField(props: FieldProps<Place[]>) {
  const [rows, setRows]: State<Row[]> = useState(() => listOf<Place>(props.value).filter(isSpot).map(toRow))
  const [note, setNote] = useState('')
  const [focus, setFocus] = useState(-1)
  const sent = useRef(print(props.value))
  const canvas = useRef<HTMLCanvasElement>(null)
  const globe = useRef<Globe | null>(null)
  const latest: { current: Row[] } = useRef(rows)
  latest.current = rows

  // 草稿从外面变了（还原修改，或保存后照片换成正式地址），以外面的为准
  const incoming = print(props.value)
  useEffect(() => {
    if (incoming === sent.current) return
    sent.current = incoming
    setRows(listOf<Place>(props.value).filter(isSpot).map(toRow))
  }, [incoming])

  const change = (next: Row[]) => {
    const places = next.map(toPlace)
    sent.current = JSON.stringify(places)
    setRows(next)
    props.onChange(places)
  }
  const patch = (key: number, part: Partial<Row>) => change(latest.current.map((r) => (r.key === key ? { ...r, ...part } : r)))

  const chart = rows.map((r) => `${r.city}${r.lat}${r.lon}${r.kind}`).join()
  useEffect(() => {
    let gone = false
    void import('../../scripts/globe').then(({ Globe }) => {
      if (gone) return
      globe.current = new Globe(canvas.current!, { stops: latest.current, flat: true, onSelect: (i) => show(latest.current[i].key) })
      const [first] = latest.current
      if (first) globe.current.lookAt(first.lon, 10)
    })
    return () => { gone = true; globe.current?.destroy(); globe.current = null }
  }, [])
  useEffect(() => { globe.current?.setStops(rows) }, [chart])

  const show = (key: number) => {
    setFocus(key)
    document.getElementById(`voyage-${key}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }
  const add = (spots: Spot[]) => {
    const fresh = spots.filter((s) => !latest.current.some((r) => same(r, s))).map(toRow)
    const known = spots.filter((s) => latest.current.some((r) => same(r, s)))
    if (fresh.length) {
      change([...fresh, ...latest.current])
      setFocus(fresh[0].key)
      const { lon, lat } = fresh[0]
      setTimeout(() => globe.current?.flyTo(lon, lat, 1), 60)
    } else if (known.length) show(latest.current.find((r) => same(r, known[0]))!.key)
    setNote([fresh.length && `已添加 ${fresh.map((s) => s.city).join('、')}。`, known.length && `${known.map((s) => s.city).join('、')} 已经在列表里，再次到访请在它的日期里补上。`].filter(Boolean).join(''))
  }

  const count = (kind: Kind) => rows.filter((r) => r.kind === kind).length
  return h('div', { className: 'pl pl-voyage' },
    h('canvas', { ref: canvas, className: 'pl-map sea-zone', 'aria-hidden': true }),
    h(CitySearch, { id: props.forID, many: true, placeholder: '输入城市名；可以一次写多个，用空格隔开', onPick: add }),
    note && h('p', { className: 'pl-note', role: 'status' }, note),
    h('p', { className: 'pl-count' }, rows.length ? KINDS.filter(([k]) => count(k)).map(([k, text]) => `${text} ${count(k)} 座`).join('，') : '还没有城市。写几个去过的地方，地图会当场亮起来。'),
    h('ul', { className: 'pl-rows' }, rows.map((row) => h(VoyageRow, {
      key: row.key, row, active: row.key === focus, resolve: resolveWith(props.getAsset),
      onLocate: () => { setFocus(row.key); globe.current?.flyTo(row.lon, row.lat, 2) },
      onPatch: (part: Partial<Row>) => patch(row.key, part),
      onRemove: () => change(latest.current.filter((r) => r.key !== row.key)),
      onPhotos: async (files: File[]) => {
        const added: string[] = []
        for (const file of files) {
          try { added.push(await props.addFile(file)) } catch (error) { setNote(`照片“${file.name}”没有加上：${(error as Error).message}`) }
        }
        const now = latest.current.find((r) => r.key === row.key)
        if (now && added.length) patch(row.key, { photos: [...now.photos, ...added] })
      }
    }))))
}

interface RowProps { row: Row; active: boolean; resolve: (src: string) => string; onLocate: () => void; onPatch: (part: Partial<Row>) => void; onRemove: () => void; onPhotos: (files: File[]) => void }

function VoyageRow({ row, active, resolve, onLocate, onPatch, onRemove, onPhotos }: RowProps) {
  const [when, setWhen] = useState(row.when)
  const [checked, setChecked] = useState(true)
  useEffect(() => setWhen(row.when), [row.when])
  const { unknown } = readDates(when)
  const name = `voyage-kind-${row.key}`
  return h('li', { id: `voyage-${row.key}`, 'data-active': active || undefined, 'data-kind': row.kind },
    h('button', { type: 'button', className: 'pl-city', onClick: onLocate, title: '在地图上看' }, h('strong', null, row.city), h('span', null, row.country)),
    h('fieldset', { className: 'pl-kind', 'aria-label': `${row.city}：去过、住过还是想去` }, KINDS.map(([kind, text]) =>
      h('label', { key: kind }, h('input', { type: 'radio', name, checked: row.kind === kind, onChange: () => onPatch({ kind }) }), h('span', null, text)))),
    row.kind !== 'wish' && h('label', { className: 'pl-when' },
      h('span', { className: 'sr' }, '什么时候'),
      h('input', {
        type: 'text', value: when, placeholder: row.kind === 'lived' ? '从什么时候起，如 2022-07' : '什么时候，如 2024-05', 'aria-invalid': checked && unknown.length > 0,
        onKeyDown: keepOpen,
        onChange: (e: { target: HTMLInputElement }) => { setWhen(e.target.value); setChecked(false); onPatch({ when: e.target.value }) },
        onBlur: () => setChecked(true)
      }),
      checked && unknown.length > 0 && h('em', null, `看不懂“${unknown.join('、')}”，不会保存。写成 2024-05 这样；去过多次就用逗号隔开。`)),
    h('label', { className: 'pl-memo' }, h('span', { className: 'sr' }, '一句话'),
      h('input', { type: 'text', value: row.note, placeholder: row.kind === 'wish' ? '为什么想去（可不填）' : '一句话记住它（可不填）', onKeyDown: keepOpen, onChange: (e: { target: HTMLInputElement }) => onPatch({ note: e.target.value }) })),
    h('div', { className: 'pl-tools' },
      row.kind !== 'wish' && h('label', { className: 'pl-link' }, '加照片',
        h('input', { type: 'file', accept: 'image/*', multiple: true, className: 'sr', onChange: (e: { target: HTMLInputElement }) => { onPhotos([...e.target.files!]); e.target.value = '' } })),
      h('button', { type: 'button', className: 'pl-link', onClick: onRemove, 'aria-label': `删除${row.city}` }, '删除')),
    row.photos.length > 0 && h('div', { className: 'pl-photos' }, row.photos.map((src) =>
      h('figure', { key: src }, h('img', { src: resolve(src), alt: '' }),
        h('button', { type: 'button', 'aria-label': '去掉这张照片', onClick: () => onPatch({ photos: row.photos.filter((p) => p !== src) }) }, '×')))))
}

export function registerPlaceFields() {
  document.head.append(Object.assign(document.createElement('style'), { textContent: css }))
  CMS.registerFieldType({ name: 'place', controlComponent: PlaceField as never })
  CMS.registerFieldType({ name: 'sea', controlComponent: SeaField as never })
  CMS.registerFieldType({ name: 'voyage', controlComponent: VoyageField as never })
}
