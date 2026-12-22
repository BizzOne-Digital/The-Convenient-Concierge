import { describe, expect, it } from 'vitest'
import { POST as submitBooking } from '@/app/api/bookings/route'
import { POST as submitContact } from '@/app/api/contact/route'
import { inquiryDetails } from '@/lib/inquiries'
import { deleteBooking, updateBookingStatus, updateContactSettings, saveBlogPost } from '@/lib/admin-service'
import { getPublishedPosts, getPublishedTestimonials, getSiteSettings } from '@/lib/data'
import { BookingInquiry, SiteSettings, StoredUpload, Testimonial } from '@/models'
import { multipart, setupTestDb } from '../helpers/db'

setupTestDb()

const human = () => String(Date.now() - 20_000)
const valid = { name: 'Jane Doe', email: 'jane@example.com', phone: '647-555-0100', serviceType: 'tasks', urgency: 'Flexible', pickupAddress: 'Liberty Village', description: 'Weekly grocery run from Loblaws, please.' }
const post = (fields: Record<string, string | Blob | Blob[]>, ip = '10.0.0.1') =>
  submitBooking(new Request('http://localhost/api/bookings', multipart({ startedAt: human(), company: '', ...fields }, { 'x-forwarded-for': ip })))

describe('POST /api/bookings', () => {
  it('persists a valid enquiry as "new" and returns no internal data', async () => {
    const res = await post(valid)
    const json = await res.json()
    expect(res.status).toBe(200)
    expect(Object.keys(json).sort()).toEqual(['message', 'success'])
    expect(json.message).toMatch(/not a confirmed booking/i)
    const saved = await BookingInquiry.findOne({ email: 'jane@example.com' }).lean()
    expect(saved).toMatchObject({ serviceType: 'tasks', status: 'new', name: 'Jane Doe' })
  })

  it('rejects invalid submissions with field errors', async () => {
    const res = await post({ ...valid, email: 'not-an-email', serviceType: 'moving', form: 'full' })
    const json = await res.json()
    expect(res.status).toBe(422)
    expect(json.errors.email).toBeTruthy()
    expect(json.errors.moveType).toBeTruthy()
    expect(await BookingInquiry.countDocuments()).toBe(0)
  })

  it('silently drops honeypot and too-fast submissions', async () => {
    expect((await post({ ...valid, company: 'Spam Inc' })).status).toBe(200)
    expect((await post({ ...valid, startedAt: String(Date.now()) })).status).toBe(200)
    expect(await BookingInquiry.countDocuments()).toBe(0)
  })

  it('ignores injected fields (no mass assignment, no operator injection)', async () => {
    await post({ ...valid, status: 'completed', attachmentUrl: '/evil', 'email[$ne]': 'x' })
    const saved = await BookingInquiry.findOne().lean()
    expect(saved?.status).toBe('new')
    expect(saved?.attachmentUrl).toBe('')
  })

  const move = {
    ...valid,
    serviceType: 'moving',
    moveType: 'new-address',
    form: 'full',
    description: '',
    preferredDate: new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10),
    pickupAddress: '1 King St W',
    destinationAddress: '2 Queen St W',
    pickupAccess: 'Stairs only',
    pickupFloor: '2nd-floor walk-up',
    pickupParking: 'Short carry from parking (under 30 m)',
    destinationAccess: 'Elevator available',
    destinationElevatorBooking: 'Sat 9 am - 12 pm',
    destinationParking: 'Parking at the door or loading dock',
    packing: 'I would like help with packing',
    inventory: JSON.stringify({
      rooms: [
        { room: 'Bedroom 1', items: [{ name: 'Queen bed', qty: 1, assembly: true }] },
        { room: 'Living room', items: [{ name: 'Sofa', qty: 1, assembly: false }] },
      ],
      boxes: 20,
      bins: 2,
      wardrobeBoxes: 1,
    }),
    assembly: 'yes',
  }
  const png = () => new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0])], 'p.jpg', { type: 'image/jpeg' })

  it('stores a full moving request with its inventory and photos privately, then deletes them with the request', async () => {
    // The old PDF checklist upload is gone: a stray "attachment" file is ignored, not stored.
    const pdf = new File([new TextEncoder().encode('%PDF-1.4 checklist')], 'list.pdf', { type: 'application/pdf' })
    const res = await post({ ...move, attachment: pdf, photos: [png(), png()] })
    expect(res.status).toBe(200)
    const saved = await BookingInquiry.findOne().lean()
    expect(saved).toMatchObject({
      pickupAccess: 'Stairs only',
      pickupFloor: '2nd-floor walk-up',
      destinationElevatorBooking: 'Sat 9 am - 12 pm',
      destinationParking: 'Parking at the door or loading dock',
      packing: move.packing,
      assembly: 'yes',
      attachmentUrl: '',
      moveType: 'new-address',
      urgency: 'Flexible',
    })
    expect(saved?.inventory).toMatchObject({ boxes: 20, bins: 2, wardrobeBoxes: 1, rooms: [{ room: 'Bedroom 1', items: [{ name: 'Queen bed', qty: 1, assembly: true }] }, { room: 'Living room' }] })
    const rows = Object.fromEntries(inquiryDetails(saved as never))
    expect(rows['Inventory totals']).toBe('2 furniture pieces/items · 20 boxes · 2 bins · 1 wardrobe box')
    expect(rows['Inventory']).toBe('Bedroom 1: Queen bed ×1\nLiving room: Sofa ×1')
    expect(rows['Disassembly / reassembly']).toBe('Yes\nQueen bed (Bedroom 1)')
    expect(rows['Pickup access']).toBe('Stairs only · Floor/flights: 2nd-floor walk-up · Short carry from parking (under 30 m)')
    expect(saved?.photoUrls).toHaveLength(2)
    for (const u of saved!.photoUrls) expect(u).toMatch(/^\/api\/admin\/attachments\/\d{13}-[a-f0-9]{16}\.png$/)
    expect(await StoredUpload.countDocuments({ folder: 'bookings' })).toBe(2)
    expect((await deleteBooking(String(saved!._id))).ok).toBe(true)
    expect(await StoredUpload.countDocuments({ folder: 'bookings' })).toBe(0)
  })

  it('stores a same-building move with one address and both units, and labour-only jobs without stale fields', async () => {
    const same = { ...move, moveType: 'same-building', destinationAddress: '9 Stale Rd', destinationAccess: '', destinationParking: '', pickupFloor: 'Unit 1204', destinationFloor: 'Unit 307', source: 'google' }
    expect((await post(same, '10.0.0.4')).status).toBe(200)
    const saved = await BookingInquiry.findOne({ moveType: 'same-building' }).lean()
    expect(saved).toMatchObject({ destinationAddress: '', pickupFloor: 'Unit 1204', destinationFloor: 'Unit 307', source: 'google' })
    const rows = Object.fromEntries(inquiryDetails(saved as never))
    expect(rows['Building address']).toBe('1 King St W')
    expect(rows['New unit / floor']).toBe('Floor/flights: Unit 307')

    const load = { ...valid, form: 'full', serviceType: 'moving', moveType: 'load', preferredDate: move.preferredDate, pickupAddress: '1 King St W', pickupAccess: 'Stairs only', pickupParking: 'Not sure yet', destinationAddress: '9 Stale Rd', packing: 'Not sure yet', inventory: move.inventory, description: 'Load my 16 ft U-Haul' }
    expect((await post(load, '10.0.0.5')).status).toBe(200)
    const crew = await BookingInquiry.findOne({ moveType: 'load' }).lean()
    expect(crew).toMatchObject({ destinationAddress: '', packing: '', inventory: null })
  })

  it('accepts optional photos with delivery requests', async () => {
    const res = await post({ ...valid, serviceType: 'delivery', form: 'full', description: '', pickupAddress: 'IKEA Etobicoke', destinationAddress: '2 Queen St W', itemDetails: 'Wardrobe', photos: [png()] }, '10.0.0.3')
    expect(res.status).toBe(200)
    expect((await BookingInquiry.findOne().lean())?.photoUrls).toHaveLength(1)
  })

  it('rejects non-image photos, too many photos and photos on other services, storing nothing', async () => {
    const fake = new File([new TextEncoder().encode('<svg onload=alert(1)>')], 'x.png', { type: 'image/png' })
    expect((await post({ ...move, photos: [png(), fake] }, '10.0.0.2')).status).toBe(422)
    expect((await post({ ...move, photos: Array.from({ length: 6 }, png) }, '10.0.0.2')).status).toBe(422)
    expect((await post({ ...valid, form: 'full', pickupAddress: 'Liberty Village', photos: [png()] }, '10.0.0.2')).status).toBe(422)
    expect(await StoredUpload.countDocuments()).toBe(0)
    expect(await BookingInquiry.countDocuments()).toBe(0)
  })

  it('rate-limits repeated submissions from one address', async () => {
    for (let i = 0; i < 5; i++) expect((await post(valid, '10.9.9.9')).status).toBe(200)
    expect((await post(valid, '10.9.9.9')).status).toBe(429)
  })
})

describe('POST /api/contact', () => {
  it('stores general enquiries for the admin inbox', async () => {
    const res = await submitContact(
      new Request('http://localhost/api/contact', multipart({ name: 'Sam', email: 'sam@example.com', message: 'Do you serve Leslieville?', startedAt: human() }, { 'x-forwarded-for': '10.0.0.7' })),
    )
    expect(res.status).toBe(200)
    expect((await BookingInquiry.findOne().lean())?.serviceType).toBe('general')
  })
})

describe('admin updates are allowlisted', () => {
  it('updates booking status and nothing else', async () => {
    const b = await BookingInquiry.create({ ...valid, status: 'new' })
    const r = await updateBookingStatus(String(b._id), { status: 'contacted', email: 'hacked@x.com', name: 'Hacked' } as never)
    expect(r.ok).toBe(true)
    const after = await BookingInquiry.findById(b._id).lean()
    expect(after).toMatchObject({ status: 'contacted', email: 'jane@example.com', name: 'Jane Doe' })
    expect((await updateBookingStatus(String(b._id), { status: 'deleted' })).ok).toBe(false)
    expect((await updateBookingStatus('not-an-id', { status: 'new' })).ok).toBe(false)
  })

  it('cannot modify settings outside phone and email', async () => {
    const r = await updateContactSettings({ contactPhone: '416-555-0100', contactEmail: 'hello@example.com', homepageHeroImageUrl: '/x', key: 'other' })
    expect(r.ok).toBe(false)
    expect(await SiteSettings.countDocuments()).toBe(0)
    expect((await updateContactSettings({ contactPhone: '416-555-0100', contactEmail: 'hello@example.com' })).ok).toBe(true)
    expect((await getSiteSettings()).contactPhone).toBe('416-555-0100')
  })
})

describe('public data never exposes private fields', () => {
  it('only returns published testimonials with public fields', async () => {
    await Testimonial.create([
      { customerName: 'Visible', quote: 'Great service!', isPublished: true },
      { customerName: 'Hidden', quote: 'Not approved yet', isPublished: false },
    ])
    const list = await getPublishedTestimonials()
    expect(list).toEqual([{ customerName: 'Visible', quote: 'Great service!', serviceType: '' }])
  })

  it('hides drafts and future posts', async () => {
    await saveBlogPost(null, { title: 'Draft post', status: 'draft' })
    await saveBlogPost(null, { title: 'Future post', status: 'published', publishedAt: new Date(Date.now() + 864e5 * 10).toISOString() })
    await saveBlogPost(null, { title: 'Live post', status: 'published' })
    const posts = await getPublishedPosts()
    expect(posts.map((p) => p.title)).toEqual(['Live post'])
    expect(Object.keys(posts[0]!).sort()).toEqual(['excerpt', 'featuredImageUrl', 'publishedAt', 'slug', 'title'])
  })

  it('enforces unique blog slugs', async () => {
    expect((await saveBlogPost(null, { title: 'Moving tips', status: 'draft' })).ok).toBe(true)
    const dup = await saveBlogPost(null, { title: 'Moving Tips', status: 'draft' })
    expect(dup.ok).toBe(false)
  })
})
