'use client'

import { ChevronDown, Plus, Trash2 } from 'lucide-react'
import { containerCounts, inventoryRooms, inventoryTotals, plural, type Inventory } from '@/lib/inventory'
import { inputClass } from './fields'

type Custom = { id: number; name: string; qty: number }
export type RoomState = { id: number; key: string; label: string; qty: Record<string, number>; custom: Custom[] }
export type InventoryState = {
  rooms: RoomState[]
  boxes: number
  bins: number
  wardrobeBoxes: number
  /** "roomId|item name" of items that need disassembly or reassembly. */
  assemblyFlags: Record<string, boolean>
  assembly: '' | 'yes' | 'no'
  assemblyNotes: string
  nextId: number
}

export function initialInventory(): InventoryState {
  const rooms = inventoryRooms.map((r, i) => ({ id: i, key: r.key, label: 'repeatable' in r ? `${r.label} 1` : r.label, qty: {}, custom: [] }))
  return { rooms, boxes: 0, bins: 0, wardrobeBoxes: 0, assemblyFlags: {}, assembly: '', assemblyNotes: '', nextId: rooms.length }
}

const template = (key: string) => inventoryRooms.find((r) => r.key === key)!
const flagKey = (roomId: number, name: string) => `${roomId}|${name}`

/** Only what the customer actually entered: unused rooms and items are dropped. */
export function toInventory(s: InventoryState): Inventory {
  const rooms = s.rooms
    .map((r) => {
      const picked = [
        ...template(r.key)
          .items.filter((name) => (r.qty[name] ?? 0) > 0)
          .map((name) => ({ name, qty: r.qty[name]! })),
        ...r.custom.filter((c) => c.name.trim() && c.qty > 0).map((c) => ({ name: c.name.trim(), qty: c.qty })),
      ]
      return { room: r.label, items: picked.map((i) => ({ ...i, assembly: s.assembly === 'yes' && Boolean(s.assemblyFlags[flagKey(r.id, i.name)]) })) }
    })
    .filter((r) => r.items.length)
  return { rooms, boxes: s.boxes, bins: s.bins, wardrobeBoxes: s.wardrobeBoxes }
}

const toQty = (v: string, min: number) => Math.max(min, Math.min(999, Math.floor(Number(v)) || 0))
// max-w caps the shared input's w-full.
const smallInput = `${inputClass} h-10 max-w-16 shrink-0 px-2 text-center`

export function MoveInventory({
  value: s,
  onChange,
  name,
  moveDate,
  errors,
}: {
  value: InventoryState
  onChange: (next: InventoryState) => void
  name: string
  moveDate: string
  errors: { inventory?: string; assembly?: string }
}) {
  const inv = toInventory(s)
  const totals = inventoryTotals(inv)
  const set = (patch: Partial<InventoryState>) => onChange({ ...s, ...patch })
  const setRoom = (id: number, patch: Partial<RoomState>) => set({ rooms: s.rooms.map((r) => (r.id === id ? { ...r, ...patch } : r)) })
  const bedrooms = s.rooms.filter((r) => r.key === 'bedroom')

  function addBedroom() {
    const last = s.rooms.findLastIndex((r) => r.key === 'bedroom')
    const room: RoomState = { id: s.nextId, key: 'bedroom', label: `Bedroom ${bedrooms.length + 1}`, qty: {}, custom: [] }
    set({ rooms: [...s.rooms.slice(0, last + 1), room, ...s.rooms.slice(last + 1)], nextId: s.nextId + 1 })
  }
  function removeBedroom(id: number) {
    let n = 0
    set({ rooms: s.rooms.filter((r) => r.id !== id).map((r) => (r.key === 'bedroom' ? { ...r, label: `Bedroom ${++n}` } : r)) })
  }
  const date = moveDate ? new Date(`${moveDate}T12:00:00`).toLocaleDateString('en-CA', { dateStyle: 'long' }) : ''

  return (
    <div className="space-y-6 sm:col-span-2">
      <section id="inventory" tabIndex={-1} aria-labelledby="inventory-title" className="rounded-2xl border border-line bg-cream/60 p-5 focus:outline-none">
        <h3 id="inventory-title" className="text-[0.9375rem] font-semibold">
          Moving inventory
        </h3>
        <p className="mt-1 text-[0.875rem] text-muted">
          {[name.trim() && `For ${name.trim()}`, date ? `Moving ${date}` : 'Moving date not chosen yet'].filter(Boolean).join(' · ')}
        </p>
        <p className="mt-3 text-[0.875rem] text-muted">
          Open the rooms you are moving and tick each item, then set the quantity. Moving only a few things? Just add those. You can leave other rooms
          untouched.
        </p>

        <div className="mt-5 space-y-2.5">
          {s.rooms.map((r) => {
            const room = inv.rooms.find((x) => x.room === r.label)
            const count = room?.items.reduce((n, i) => n + i.qty, 0) ?? 0
            return (
              <details key={r.id} className="group rounded-xl border border-line bg-white open:shadow-card">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 [&::-webkit-details-marker]:hidden">
                  <span className="font-semibold">{r.label}</span>
                  <span className="flex items-center gap-3 text-[0.8125rem] text-muted">
                    {count > 0 && <span className="rounded-full bg-red/[0.08] px-2.5 py-0.5 font-semibold text-red">{plural(count, 'item')}</span>}
                    <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180" />
                  </span>
                </summary>
                <div className="border-t border-line px-4 pb-4 pt-3">
                  <ul className="grid gap-x-6 sm:grid-cols-2">
                    {template(r.key).items.map((item) => {
                      const qty = r.qty[item] ?? 0
                      const id = `inv-${r.id}-${item.replace(/\W+/g, '-')}`
                      return (
                        <li key={item} className="flex min-h-12 items-center justify-between gap-3 border-b border-line/60 py-1.5">
                          <label htmlFor={id} className="flex flex-1 cursor-pointer items-center gap-3 text-[0.9375rem]">
                            <input
                              id={id}
                              type="checkbox"
                              checked={qty > 0}
                              onChange={(ev) => setRoom(r.id, { qty: { ...r.qty, [item]: ev.target.checked ? 1 : 0 } })}
                              className="size-4.5 accent-red"
                            />
                            {item}
                          </label>
                          {qty > 0 && (
                            <input
                              type="number"
                              inputMode="numeric"
                              min={1}
                              max={999}
                              value={qty}
                              aria-label={`${item} quantity, ${r.label}`}
                              onChange={(ev) => setRoom(r.id, { qty: { ...r.qty, [item]: toQty(ev.target.value, 1) } })}
                              className={smallInput}
                            />
                          )}
                        </li>
                      )
                    })}
                  </ul>

                  {r.custom.map((c) => (
                    <div key={c.id} className="mt-3 flex items-center gap-2">
                      <input
                        value={c.name}
                        maxLength={80}
                        placeholder="Item name"
                        aria-label={`Other item name, ${r.label}`}
                        onChange={(ev) => setRoom(r.id, { custom: r.custom.map((x) => (x.id === c.id ? { ...x, name: ev.target.value } : x)) })}
                        className={`${inputClass} h-10 min-w-0 flex-1`}
                      />
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={999}
                        value={c.qty}
                        aria-label={`Other item quantity, ${r.label}`}
                        onChange={(ev) => setRoom(r.id, { custom: r.custom.map((x) => (x.id === c.id ? { ...x, qty: toQty(ev.target.value, 1) } : x)) })}
                        className={smallInput}
                      />
                      <button
                        type="button"
                        onClick={() => setRoom(r.id, { custom: r.custom.filter((x) => x.id !== c.id) })}
                        className="grid size-10 shrink-0 place-items-center rounded-lg text-muted hover:bg-red/[0.06] hover:text-red"
                      >
                        <Trash2 aria-hidden className="size-4" />
                        <span className="sr-only">Remove this item</span>
                      </button>
                    </div>
                  ))}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => set({ rooms: s.rooms.map((x) => (x.id === r.id ? { ...x, custom: [...x.custom, { id: s.nextId, name: '', qty: 1 }] } : x)), nextId: s.nextId + 1 })}
                      className="inline-flex min-h-10 items-center gap-1.5 text-[0.875rem] font-semibold text-red hover:underline"
                    >
                      <Plus aria-hidden className="size-4" /> Add another item
                    </button>
                    {r.key === 'bedroom' && bedrooms.length > 1 && (
                      <button type="button" onClick={() => removeBedroom(r.id)} className="min-h-10 text-[0.8125rem] font-medium text-muted hover:text-red">
                        Remove {r.label}
                      </button>
                    )}
                  </div>
                </div>
              </details>
            )
          })}
        </div>
        <button
          type="button"
          onClick={addBedroom}
          className="mt-3 inline-flex min-h-10 items-center gap-1.5 text-[0.875rem] font-semibold text-red hover:underline"
        >
          <Plus aria-hidden className="size-4" /> Add another bedroom
        </button>

        <fieldset className="mt-5 border-t border-dashed border-[#d9cec7] pt-5">
          <legend className="float-left w-full text-[0.875rem] font-semibold">Boxes and bins</legend>
          <div className="clear-left grid grid-cols-3 gap-3 pt-3">
            {containerCounts.map((c) => (
              <label key={c.key} className="text-[0.8125rem] font-medium text-muted">
                {c.label}
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={9999}
                  value={s[c.key]}
                  onChange={(ev) => set({ [c.key]: Math.max(0, Math.min(9999, Math.floor(Number(ev.target.value)) || 0)) })}
                  className={`${inputClass} mt-1.5 h-11 text-center`}
                />
              </label>
            ))}
          </div>
        </fieldset>

        <p aria-live="polite" className="mt-5 rounded-xl bg-ink px-4 py-3 text-[0.875rem] text-white">
          <span className="font-semibold">Total:</span> {plural(totals.pieces, 'furniture piece or item', 'furniture pieces and items')} ·{' '}
          {plural(totals.boxes, 'box', 'boxes')} · {plural(totals.bins, 'bin')} · {plural(totals.wardrobeBoxes, 'wardrobe box', 'wardrobe boxes')}
        </p>
        {errors.inventory && <p className="mt-2 text-[0.8125rem] font-medium text-red">{errors.inventory}</p>}
        <input type="hidden" name="inventory" value={JSON.stringify(inv)} />
      </section>

      <fieldset aria-describedby={errors.assembly ? 'assembly-error' : undefined}>
        <legend className="text-[0.875rem] font-semibold">Do any items require disassembly or reassembly?</legend>
        <div className="mt-3 flex gap-3">
          {(['yes', 'no'] as const).map((v) => (
            <label
              key={v}
              className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-[#fbf9f7] px-5 has-[:checked]:border-red has-[:checked]:bg-white"
            >
              <input type="radio" name="assembly" value={v} checked={s.assembly === v} onChange={() => set({ assembly: v })} className="accent-red" />
              {v === 'yes' ? 'Yes' : 'No'}
            </label>
          ))}
        </div>
        {s.assembly === 'yes' && (
          <div className="mt-4 rounded-2xl border border-line bg-white p-4">
            <p className="text-[0.875rem] text-muted">Tick the items that need it, so we can include that work in your quote.</p>
            {inv.rooms.length === 0 ? (
              <p className="mt-2 text-[0.875rem] text-muted">Items you add to your inventory will appear here.</p>
            ) : (
              <ul className="mt-2 grid gap-x-6 sm:grid-cols-2">
                {s.rooms.flatMap((r) =>
                  (inv.rooms.find((x) => x.room === r.label)?.items ?? []).map((i, n) => {
                    const k = flagKey(r.id, i.name)
                    return (
                      <li key={`${k}-${n}`}>
                        <label className="flex min-h-10 cursor-pointer items-center gap-3 text-[0.9375rem]">
                          <input
                            type="checkbox"
                            checked={Boolean(s.assemblyFlags[k])}
                            onChange={(ev) => set({ assemblyFlags: { ...s.assemblyFlags, [k]: ev.target.checked } })}
                            className="size-4.5 accent-red"
                          />
                          {i.name} <span className="text-muted">({r.label})</span>
                        </label>
                      </li>
                    )
                  }),
                )}
              </ul>
            )}
            <label htmlFor="assemblyNotes" className="mt-4 block text-[0.875rem] font-semibold">
              Other items or details <span className="font-normal text-muted">(optional)</span>
            </label>
            <textarea
              id="assemblyNotes"
              name="assemblyNotes"
              rows={2}
              maxLength={1000}
              value={s.assemblyNotes}
              onChange={(ev) => set({ assemblyNotes: ev.target.value })}
              className={`${inputClass} mt-2 resize-y py-3`}
            />
          </div>
        )}
        {errors.assembly && (
          <p id="assembly-error" className="mt-2 text-[0.8125rem] font-medium text-red">
            {errors.assembly}
          </p>
        )}
      </fieldset>
    </div>
  )
}
