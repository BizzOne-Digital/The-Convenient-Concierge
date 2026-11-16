import { z } from 'zod'

/**
 * Online moving inventory. Rooms and items come from the client's former PDF checklist, with spelling and labels cleaned up.
 * Boxes, bins and wardrobe boxes are counted separately (so "Plastic bin" is not also listed under Garage).
 */
export const inventoryRooms = [
  {
    key: 'bedroom',
    label: 'Bedroom',
    repeatable: true,
    items: ['Armoire', 'Bunk bed', 'King bed', 'Queen bed', 'Double bed', 'Bed frame', 'Nightstand', 'Tall dresser', 'Wide dresser', 'Dresser', 'Trunk', 'Bookshelf', 'Dressing table', 'Desk', 'Blanket box', 'Lounge chair', 'Futon', 'TV', 'TV stand', 'Sofa', 'Chaise lounge', 'Walk-in closet contents', 'Rug'],
  },
  {
    key: 'living-room',
    label: 'Living room',
    items: ['Bookcase', 'Cabinet', 'Armchair', 'Lounge chair', 'Overstuffed chair', 'Recliner', 'Rocking chair', 'Chaise lounge', 'Grandfather clock', 'Credenza', 'Curio cabinet', 'Entertainment centre', 'Futon', 'Lamp', 'Mirror', 'Ottoman', 'Piano', 'Rug', 'Side table', 'Loveseat', 'Sofa', 'Sectional sofa', 'Stereo cabinet', 'Stereo system', 'Coffee table', 'End table', 'TV', 'TV projector', 'Wall shelves'],
  },
  {
    key: 'dining-room',
    label: 'Dining room',
    items: ['Cabinet', 'Dining table', 'Dining chair', 'High-back chair', 'China cabinet', 'Drop-leaf table', 'Hutch', 'Buffet', 'Lamp', 'Mirror', 'Wall shelves', 'Corner cabinet'],
  },
  {
    key: 'kitchen',
    label: 'Kitchen',
    items: ["Baker's rack", 'Cabinet', 'Kitchen chair', 'Dishwasher', 'Freezer', 'High chair', 'Microwave', 'Refrigerator', 'Bar stool', 'Stove', 'Kitchen table', 'Wall shelves', 'Wine rack', 'Wine fridge'],
  },
  {
    key: 'home-office',
    label: 'Home office',
    items: ['Office chair', 'Armchair', 'Computer desk', 'Computer monitor', 'Computer tower', 'Copier', 'Desk', 'Fax machine', 'Filing cabinet', 'Lamp', 'Wall shelves'],
  },
  { key: 'nursery', label: 'Nursery', items: ['Changing table', 'Crib', 'Dresser', 'Chair', 'Toddler bed', 'Bookcase'] },
  { key: 'bathrooms', label: 'Bathrooms', items: ['Cabinet', 'Mirror', 'Wall shelves'] },
  {
    key: 'rec-room',
    label: 'Rec room',
    items: ['Couch', 'Sectional couch', 'Loveseat', 'Wingback chair', 'Recliner', 'Cabinet', 'Side table', 'Coffee table', 'Wall unit', 'Bookshelf', 'Chest', 'Desk', 'Grandfather clock', 'Piano', 'TV', 'TV stand', 'Stereo', 'Entertainment centre', 'Rug'],
  },
  {
    key: 'basement',
    label: 'Basement',
    items: ['Couch', 'Sectional couch', 'Loveseat', 'Wingback chair', 'Recliner', 'Cabinet', 'Side table', 'Coffee table', 'Wall unit', 'Bookshelf', 'Chest', 'Desk', 'Grandfather clock', 'Piano', 'TV', 'TV stand', 'Stereo', 'Entertainment centre', 'Rug'],
  },
  { key: 'hallways', label: 'Hallways and entryways', items: ['Bench', 'Hall table', 'Coat rack', 'Mirror', 'Shelves'] },
  { key: 'laundry', label: 'Laundry room', items: ['Shelves', 'Dryer', 'Hamper', 'Ironing board', 'Washing machine'] },
  { key: 'exercise', label: 'Exercise equipment', items: ['Exercise bike', 'Weights', 'Weight bench', 'Treadmill', 'Elliptical', 'Other exercise equipment'] },
  {
    key: 'garage',
    label: 'Garage',
    items: ['Bicycle', 'Ladder', 'Push lawnmower', 'Tires', 'Snowblower', 'Table saw', 'Tool chest', 'Toolbox', 'Garden tools', 'Other furniture'],
  },
  {
    key: 'outdoor',
    label: 'Outdoor furniture',
    items: ['Barbecue', 'Patio table', 'Patio chair', 'Wicker chair', 'Chaise lounge', 'Lounge chair', 'Patio umbrella', 'Patio couch', 'Fire pit'],
  },
  {
    key: 'misc',
    label: 'Miscellaneous',
    items: ['Aquarium', 'Folding chair', 'Stackable chair', 'Grandfather clock', 'Piano', 'Safe', 'Sewing machine', 'Ping pong table', 'Pool table'],
  },
] as const satisfies readonly { key: string; label: string; items: readonly string[]; repeatable?: boolean }[]

export const containerCounts = [
  { key: 'boxes', label: 'Boxes' },
  { key: 'bins', label: 'Bins' },
  { key: 'wardrobeBoxes', label: 'Wardrobe boxes' },
] as const

export const accessOptions = ['Ground level, no stairs', 'Stairs only', 'Elevator available', 'Not sure yet'] as const
export const parkingOptions = [
  'Parking at the door or loading dock',
  'Short carry from parking (under 30 m)',
  'Long carry from parking (30 m or more)',
  'Not sure yet',
] as const

const count = z.number().int().min(0).max(9999)
export const inventorySchema = z.object({
  rooms: z
    .array(
      z.object({
        room: z.string().trim().min(1).max(60),
        items: z
          .array(z.object({ name: z.string().trim().min(1).max(80), qty: z.number().int().min(1).max(999), assembly: z.boolean().default(false) }))
          .max(100),
      }),
    )
    .max(30),
  boxes: count.default(0),
  bins: count.default(0),
  wardrobeBoxes: count.default(0),
})
export type Inventory = z.infer<typeof inventorySchema>
export const emptyInventory: Inventory = { rooms: [], boxes: 0, bins: 0, wardrobeBoxes: 0 }

/** Furniture/item pieces and container counts, each counted once. */
export function inventoryTotals(inv: Inventory) {
  const pieces = inv.rooms.reduce((n, r) => n + r.items.reduce((m, i) => m + i.qty, 0), 0)
  return { pieces, boxes: inv.boxes, bins: inv.bins, wardrobeBoxes: inv.wardrobeBoxes }
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

export function totalsLine(inv: Inventory): string {
  const t = inventoryTotals(inv)
  return [plural(t.pieces, 'furniture piece/item', 'furniture pieces/items'), plural(t.boxes, 'box', 'boxes'), plural(t.bins, 'bin'), plural(t.wardrobeBoxes, 'wardrobe box', 'wardrobe boxes')].join(' · ')
}

/** One line per room, e.g. "Bedroom 1: Queen bed ×1, Dresser ×2". */
export function inventoryLines(inv: Inventory): string[] {
  return inv.rooms.map((r) => `${r.room}: ${r.items.map((i) => `${i.name} ×${i.qty}`).join(', ')}`)
}

export function assemblyItems(inv: Inventory): string[] {
  return inv.rooms.flatMap((r) => r.items.filter((i) => i.assembly).map((i) => `${i.name} (${r.room})`))
}
