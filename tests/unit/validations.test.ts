import { describe, expect, it } from 'vitest'
import {
  blogPostSchema,
  bookingSchema,
  contactSettingsSchema,
  imageSettingsSchema,
  looksLikeSpam,
  pick,
  slugify,
} from '@/lib/validations'

const tomorrow = new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10)
const base = { name: 'Jane Doe', email: ' Jane@Example.com ', phone: '647-555-0100', description: 'Please help me move a sofa.' }

describe('slugify', () => {
  it('creates clean, readable slugs', () => {
    expect(slugify('  Moving Day: 10 Tips & Tricks!  ')).toBe('moving-day-10-tips-and-tricks')
    expect(slugify('Café déménagement')).toBe('cafe-demenagement')
    expect(slugify('---')).toBe('')
    expect(slugify('a'.repeat(120))).toHaveLength(80)
  })
})

describe('booking validation', () => {
  it('accepts a quick request and normalises email', () => {
    const r = bookingSchema.safeParse({ ...base, form: 'quick', serviceType: 'moving', preferredDate: tomorrow })
    expect(r.success).toBe(true)
    expect(r.data?.email).toBe('jane@example.com')
  })

  const move = {
    ...base,
    form: 'full',
    serviceType: 'moving',
    description: '',
    preferredDate: tomorrow,
    pickupAddress: '1 King St W',
    pickupAccess: 'Stairs only',
    pickupParking: 'Not sure yet',
    destinationAddress: '2 Queen St W',
    destinationAccess: 'Elevator available',
    destinationParking: 'Parking at the door or loading dock',
    packing: 'Not sure yet',
    inventory: JSON.stringify({ rooms: [{ room: 'Bedroom 1', items: [{ name: 'Queen bed', qty: 1, assembly: true }] }], boxes: 10, bins: 0, wardrobeBoxes: 0 }),
    assembly: 'yes',
  }

  it('requires the moving details for full moving requests, but not the free-text note', () => {
    const r = bookingSchema.safeParse({ ...base, form: 'full', serviceType: 'moving', description: '' })
    expect(r.success).toBe(false)
    expect(new Set(r.error!.issues.map((i) => i.path[0]))).toEqual(
      new Set(['preferredDate', 'pickupAddress', 'pickupAccess', 'pickupParking', 'destinationAddress', 'destinationAccess', 'destinationParking', 'packing', 'inventory', 'assembly']),
    )
    const ok = bookingSchema.safeParse(move)
    expect(ok.success).toBe(true)
    expect(ok.data?.inventory.rooms[0]?.items[0]).toEqual({ name: 'Queen bed', qty: 1, assembly: true })
    expect(bookingSchema.safeParse({ ...move, packing: 'Bubble wrap everything' }).success).toBe(false)
    expect(bookingSchema.safeParse({ ...move, pickupParking: 'Helicopter pad' }).success).toBe(false)
  })

  it('accepts a few boxes only, and rejects malformed inventories', () => {
    const boxesOnly = JSON.stringify({ rooms: [], boxes: 4, bins: 0, wardrobeBoxes: 0 })
    expect(bookingSchema.safeParse({ ...move, inventory: boxesOnly, assembly: 'no' }).success).toBe(true)
    for (const inventory of ['not json', JSON.stringify({ rooms: [{ room: 'Kitchen', items: [{ name: 'Stove', qty: 0 }] }] }), JSON.stringify({ rooms: 'x' })])
      expect(bookingSchema.safeParse({ ...move, inventory }).success, inventory).toBe(false)
  })

  it('asks which items need disassembly or reassembly when the answer is yes', () => {
    const noFlags = JSON.stringify({ rooms: [{ room: 'Bedroom 1', items: [{ name: 'Queen bed', qty: 1 }] }], boxes: 0, bins: 0, wardrobeBoxes: 0 })
    const r = bookingSchema.safeParse({ ...move, inventory: noFlags })
    expect(r.error?.issues.map((i) => i.path[0])).toEqual(['assembly'])
    expect(bookingSchema.safeParse({ ...move, inventory: noFlags, assemblyNotes: 'The IKEA wardrobe' }).success).toBe(true)
  })

  it('requires a location for full tasks requests', () => {
    const r = bookingSchema.safeParse({ ...base, form: 'full', serviceType: 'tasks' })
    expect(r.error?.issues.map((i) => i.path[0])).toEqual(['pickupAddress'])
  })

  it('requires item details for full delivery requests', () => {
    const r = bookingSchema.safeParse({ ...base, form: 'full', serviceType: 'delivery', pickupAddress: 'A', destinationAddress: 'B' })
    expect(r.error?.issues.map((i) => i.path[0])).toEqual(['itemDetails'])
  })

  it('rejects bad email, phone, service, past dates and short descriptions', () => {
    const r = bookingSchema.safeParse({ name: 'J', email: 'nope', phone: '12', serviceType: 'spaceship', preferredDate: '2001-01-01', description: 'hi' })
    expect(r.success).toBe(false)
    const paths = new Set(r.error!.issues.map((i) => i.path[0]))
    for (const p of ['name', 'email', 'phone', 'serviceType', 'preferredDate', 'description']) expect(paths).toContain(p)
  })

  it('rejects oversized input', () => {
    expect(bookingSchema.safeParse({ ...base, serviceType: 'tasks', description: 'x'.repeat(4001) }).success).toBe(false)
  })
})

describe('spam protection', () => {
  const now = 1_700_000_000_000
  it('flags filled honeypots and instant submissions', () => {
    expect(looksLikeSpam('ACME', now - 10_000, now)).toBe(true)
    expect(looksLikeSpam('', now - 500, now)).toBe(true)
    expect(looksLikeSpam('', 'garbage', now)).toBe(true)
  })
  it('allows a human-paced submission', () => {
    expect(looksLikeSpam('', now - 15_000, now)).toBe(false)
    expect(looksLikeSpam(null, String(now - 15_000), now)).toBe(false)
  })
})

describe('admin allowlists', () => {
  it('contact settings reject any field outside phone/email', () => {
    expect(contactSettingsSchema.safeParse({ contactPhone: '647-457-5252', contactEmail: 'a@b.ca' }).success).toBe(true)
    expect(contactSettingsSchema.safeParse({ contactPhone: '647-457-5252', contactEmail: 'a@b.ca', homepageHeroImageUrl: '/x' }).success).toBe(false)
  })

  it('image settings only accept site-hosted image URLs', () => {
    const ok = { homepageHeroImageUrl: '/api/uploads/pages/1700000000000-0123456789abcdef.webp', movingImageUrl: '', deliveryImageUrl: '/images/services/delivery-parcel.jpg', tasksImageUrl: '', aboutImageUrl: '', galleryImageUrls: [] }
    expect(imageSettingsSchema.safeParse(ok).success).toBe(true)
    expect(imageSettingsSchema.safeParse({ ...ok, movingImageUrl: 'https://evil.example/x.png' }).success).toBe(false)
    expect(imageSettingsSchema.safeParse({ ...ok, movingImageUrl: 'javascript:alert(1)' }).success).toBe(false)
  })

  it('blog posts derive a slug from the title and reject unknown fields', () => {
    const r = blogPostSchema.safeParse({ title: 'Moving Checklist Tips', status: 'draft' })
    expect(r.data?.slug).toBe('moving-checklist-tips')
    expect(blogPostSchema.safeParse({ title: 'Hi there', status: 'draft', views: '999' }).success).toBe(false)
  })

  it('pick() only copies allowlisted string fields (mass-assignment guard)', () => {
    const fd = new FormData()
    fd.set('status', 'contacted')
    fd.set('email', 'attacker@x.com')
    fd.set('$where', '1')
    expect(pick(fd, ['status'])).toEqual({ status: 'contacted' })
  })
})
