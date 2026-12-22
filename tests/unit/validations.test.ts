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
    moveType: 'new-address',
    urgency: 'Flexible',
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
    const r = bookingSchema.safeParse({ ...base, form: 'full', serviceType: 'moving', moveType: 'new-address', description: '' })
    expect(r.success).toBe(false)
    expect(new Set(r.error!.issues.map((i) => i.path[0]))).toEqual(
      new Set(['urgency', 'preferredDate', 'pickupAddress', 'pickupAccess', 'pickupParking', 'destinationAddress', 'destinationAccess', 'destinationParking', 'packing', 'inventory', 'assembly']),
    )
    expect(bookingSchema.safeParse({ ...base, form: 'full', serviceType: 'moving' }).error!.issues.map((i) => i.path[0])).toContain('moveType')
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

  it('same-building moves need one building address and both units, not a destination address', () => {
    const same = { ...move, moveType: 'same-building', destinationAddress: '', destinationAccess: '', destinationParking: '' }
    expect(bookingSchema.safeParse(same).error?.issues.map((i) => i.path[0])).toEqual(['pickupFloor', 'destinationFloor'])
    expect(bookingSchema.safeParse({ ...same, pickupFloor: 'Unit 1204', destinationFloor: 'Unit 307' }).success).toBe(true)
  })

  it('labour-only moves ask only for where the crew works, plus what is moving', () => {
    const crew = { ...base, form: 'full', serviceType: 'moving', urgency: 'Flexible', preferredDate: tomorrow, description: '' }
    const at = (side: 'pickup' | 'destination') => ({ [`${side}Address`]: '1 King St W', [`${side}Access`]: 'Stairs only', [`${side}Parking`]: 'Not sure yet' })
    expect(bookingSchema.safeParse({ ...crew, moveType: 'load', ...at('pickup') }).error?.issues.map((i) => i.path[0])).toEqual(['description'])
    expect(bookingSchema.safeParse({ ...crew, moveType: 'load', ...at('pickup'), description: 'Load a 16 ft U-Haul, 1 bedroom' }).success).toBe(true)
    // Billed hourly: no stairs/elevator question.
    expect(bookingSchema.safeParse({ ...crew, moveType: 'load', ...at('pickup'), pickupAccess: '', description: 'Load a U-Haul' }).success).toBe(true)
    expect(bookingSchema.safeParse({ ...crew, moveType: 'unload', ...at('destination'), description: 'Unload a 16 ft U-Haul' }).success).toBe(true)
    expect(bookingSchema.safeParse({ ...crew, moveType: 'in-home', ...at('pickup'), description: 'Glider upstairs, bar fridge down' }).success).toBe(true)
    expect(
      bookingSchema.safeParse({ ...crew, moveType: 'load-unload', ...at('pickup'), description: 'Load and unload my truck' }).error?.issues.map((i) => i.path[0]),
    ).toEqual(['destinationAddress', 'destinationParking'])
  })

  it('requires a location and urgency for full tasks requests', () => {
    const r = bookingSchema.safeParse({ ...base, form: 'full', serviceType: 'tasks' })
    expect(r.error?.issues.map((i) => i.path[0])).toEqual(['urgency', 'pickupAddress'])
  })

  it('requires item details for full delivery requests, with the note optional', () => {
    const d = { ...base, form: 'full', serviceType: 'delivery', urgency: 'Within a week', pickupAddress: 'A', destinationAddress: 'B', description: '' }
    expect(bookingSchema.safeParse(d).error?.issues.map((i) => i.path[0])).toEqual(['itemDetails'])
    expect(bookingSchema.safeParse({ ...d, itemDetails: 'One dresser' }).success).toBe(true)
  })

  it('junk removal needs the pickup, access and what needs to go', () => {
    const j = { ...base, form: 'full', serviceType: 'junk', urgency: 'Same or next day (subject to availability)', description: '' }
    expect(new Set(bookingSchema.safeParse(j).error?.issues.map((i) => i.path[0]))).toEqual(new Set(['pickupAddress', 'pickupAccess', 'pickupParking', 'itemDetails']))
    expect(bookingSchema.safeParse({ ...j, pickupAddress: 'A', pickupAccess: 'Stairs only', pickupParking: 'Not sure yet', itemDetails: '1 sofa' }).success).toBe(true)
  })

  it('keeps only a safe source category', () => {
    const q = { ...base, form: 'quick', serviceType: 'tasks' }
    expect(bookingSchema.parse({ ...q, source: 'Google' }).source).toBe('google')
    expect(bookingSchema.parse({ ...q, source: 'https://evil.example/?email=a@b.c' }).source).toBe('')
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
    const ok = { homepageHeroImageUrl: '/api/uploads/pages/1700000000000-0123456789abcdef.webp', movingImageUrl: '', deliveryImageUrl: '/images/services/delivery-parcel.jpg', tasksImageUrl: '', aboutImageUrl: '', labourImageUrl: '', officeImageUrl: '', junkImageUrl: '', galleryImageUrls: [] }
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
