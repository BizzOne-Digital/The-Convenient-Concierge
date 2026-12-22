import { z } from 'zod'
import { serviceTypes } from '@/lib/content'
import { isAllowedImageUrl } from '@/lib/uploads'
import { accessOptions, emptyInventory, inventorySchema, parkingOptions } from '@/lib/inventory'

const text = (max: number) => z.string().trim().max(max, `Please keep this under ${max} characters`)
const optionalText = (max: number) => text(max).optional().default('')
const email = z.string().trim().toLowerCase().max(200).pipe(z.email('Please enter a valid email address'))
const phone = z
  .string()
  .trim()
  .regex(/^(?=(?:\D*\d){7,15}\D*$)[+()\d\s.-]{7,25}$/, 'Please enter a valid phone number')

/** YYYY-MM-DD, today or later (Toronto local date is close enough for a preference field). */
const preferredDate = z
  .string()
  .trim()
  .optional()
  .default('')
  .refine((v) => v === '' || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))), 'Please choose a valid date')
  .refine((v) => v === '' || v >= new Date(Date.now() - 864e5).toISOString().slice(0, 10), 'Please choose a date in the future')

export const packingOptions = ['Everything will be packed and ready', 'I would like help with packing', 'Not sure yet'] as const
/** What kind of move. Labour-only types send a crew to the customer's own truck, container or home. */
export const moveTypes = {
  'new-address': 'Move to a new address',
  'same-building': 'Same-building move (unit to unit or floor to floor)',
  load: 'Labour only: load my truck or container',
  unload: 'Labour only: unload my truck or container',
  'load-unload': 'Labour only: load and unload',
  'in-home': 'Labour only: move items within my home or office',
} as const
export type MoveType = keyof typeof moveTypes
/** Move types that need the room-by-room inventory and packing questions. */
export const fullMoveTypes: readonly string[] = ['new-address', 'same-building']
/** Where the crew works for each move type. */
export const moveSides = (t: string) => ({
  pickup: t !== 'unload',
  destination: t === 'new-address' || t === 'unload' || t === 'load-unload',
})
export const urgencyOptions = ['Flexible', 'Within a week', 'Same or next day (subject to availability)'] as const

/** Photos per request (moving, delivery and junk removal). Kept small: the whole request must fit in one 4 MB body. */
export const MAX_PHOTOS = 5

const choice = <T extends readonly [string, ...string[]]>(options: T) =>
  z.enum([...options, ''], { error: 'Please choose an option' }).optional().default('')

/** The online inventory arrives as one JSON field built by the form. */
const inventoryField = z
  .string()
  .max(30000, 'Your inventory is too long. Please list the rest in the notes.')
  .optional()
  .default('')
  .transform((s, ctx) => {
    if (!s) return emptyInventory
    try {
      return JSON.parse(s) as unknown
    } catch {
      ctx.addIssue({ code: 'custom', message: 'Please check your inventory' })
      return z.NEVER
    }
  })
  .pipe(inventorySchema)

export const bookingSchema = z
  .object({
    form: z.enum(['quick', 'full']).default('full'),
    name: text(120).min(2, 'Please enter your name'),
    email,
    phone,
    serviceType: z.enum(serviceTypes, { error: 'Please choose a service' }),
    moveType: z.enum([...(Object.keys(moveTypes) as MoveType[]), ''], { error: 'Please choose the type of move' }).optional().default(''),
    urgency: choice(urgencyOptions),
    // First-touch traffic source category (e.g. google, facebook, direct). Never a full URL or anything personal.
    source: z.string().trim().toLowerCase().max(40).regex(/^[a-z0-9._-]*$/).catch(''),
    preferredDate,
    pickupAddress: optionalText(300),
    destinationAddress: optionalText(300),
    propertyType: optionalText(60),
    pickupAccess: choice(accessOptions),
    pickupFloor: optionalText(100),
    pickupElevatorBooking: optionalText(150),
    pickupParking: choice(parkingOptions),
    destinationAccess: choice(accessOptions),
    destinationFloor: optionalText(100),
    destinationElevatorBooking: optionalText(150),
    destinationParking: choice(parkingOptions),
    packing: choice(packingOptions),
    inventory: inventoryField,
    assembly: choice(['yes', 'no'] as const),
    assemblyNotes: optionalText(1000),
    itemDetails: optionalText(2000),
    description: optionalText(4000),
  })
  // Full moving, delivery and junk requests carry their detail in dedicated fields, so the free-text note is optional there.
  // Labour-only moves have no inventory, so the note is where the customer says what is moving.
  // `when` keeps this check running even if other fields failed, so every error shows at once.
  .refine(
    (v) =>
      (v.form === 'full' &&
        (v.serviceType === 'delivery' || v.serviceType === 'junk' || (v.serviceType === 'moving' && fullMoveTypes.includes(v.moveType)))) ||
      (typeof v.description === 'string' && v.description.length >= 10),
    {
    path: ['description'],
      message: 'Please tell us a little more about your request (at least 10 characters)',
      when: (p) => typeof (p.value as { description?: unknown })?.description === 'string',
    },
  )
  .superRefine((v, ctx) => {
    const full = v.form === 'full'
    if (!full) return
    const issue = (field: string, message: string) => ctx.addIssue({ code: 'custom', path: [field], message })
    const need = (field: keyof typeof v, message: string) => {
      if (!v[field]) issue(field, message)
    }
    need('urgency', 'Please tell us how soon you need this')
    if (v.serviceType === 'moving') {
      need('moveType', 'Please choose the type of move')
      need('preferredDate', 'Please choose your preferred moving date')
      const t = v.moveType
      const side = moveSides(t)
      const same = t === 'same-building'
      if (side.pickup) {
        need('pickupAddress', same ? 'Please enter the building address' : t === 'new-address' ? 'Please enter the pickup address' : 'Please enter the address where you need the crew')
        // Labour-only jobs are billed by the hour, so stairs/elevator details are not asked.
        if (fullMoveTypes.includes(t)) need('pickupAccess', 'Please tell us about stairs or elevator access')
        need('pickupParking', 'Please tell us about parking')
      }
      if (side.destination) {
        need('destinationAddress', t === 'unload' ? 'Please enter the address where you need the crew' : 'Please enter the destination address')
        if (fullMoveTypes.includes(t)) need('destinationAccess', 'Please tell us about stairs or elevator access at the destination')
        need('destinationParking', 'Please tell us about parking at the destination')
      }
      if (same) {
        need('pickupFloor', 'Please enter your current unit or floor')
        need('destinationFloor', 'Please enter your new unit or floor')
      }
      if (fullMoveTypes.includes(t)) {
        need('packing', 'Please choose a packing option')
        // Unused rooms never block submission, but a move needs at least one thing to move.
        const inv = v.inventory
        if (!inv.rooms.some((r) => r.items.length) && !inv.boxes && !inv.bins && !inv.wardrobeBoxes)
          issue('inventory', 'Please add at least one item, box or bin to your inventory')
        need('assembly', 'Please tell us whether any items need disassembly or reassembly')
        if (v.assembly === 'yes' && !inv.rooms.some((r) => r.items.some((i) => i.assembly)) && !v.assemblyNotes)
          issue('assembly', 'Please tick the items that need disassembly or reassembly, or describe them')
      }
    }
    if (v.serviceType === 'junk') {
      need('pickupAddress', 'Please enter the pickup address')
      need('pickupAccess', 'Please tell us about stairs or elevator access')
      need('pickupParking', 'Please tell us about parking')
      need('itemDetails', 'Please tell us what needs to go')
    }
    if (v.serviceType === 'delivery') {
      need('pickupAddress', 'Please enter the pickup location')
      need('destinationAddress', 'Please enter the delivery location')
      need('itemDetails', 'Please describe the item(s)')
    }
    if (v.serviceType === 'tasks') need('pickupAddress', 'Please tell us where the service is needed')
  })
export type BookingInput = z.infer<typeof bookingSchema>

export const contactSchema = z.object({
  name: text(120).min(2, 'Please enter your name'),
  email,
  phone: z.union([z.literal(''), phone]).optional().default(''),
  message: text(4000).min(10, 'Please write a short message (at least 10 characters)'),
})

/** Anti-spam: honeypot must be empty and the form must have been open for at least 3 seconds. */
export function looksLikeSpam(honeypot: unknown, startedAt: unknown, now = Date.now()): boolean {
  if (typeof honeypot === 'string' && honeypot.trim() !== '') return true
  const t = Number(startedAt)
  if (!Number.isFinite(t)) return true
  return now - t < 3000 || now - t > 1000 * 60 * 60 * 24
}

export const loginSchema = z.object({ email, password: z.string().min(1, 'Please enter your password').max(200) })

/* ---------- Admin content ---------- */
const imageUrl = z.string().trim().max(300).refine(isAllowedImageUrl, 'Unsupported image URL')
const checkbox = z.preprocess((v) => v === 'on' || v === 'true' || v === true, z.boolean())
const sortOrder = z.coerce.number().int().min(0).max(10000).default(0)

export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '')
}

export const blogPostSchema = z
  .strictObject({
    title: text(160).min(3, 'Please enter a title'),
    slug: optionalText(80),
    excerpt: optionalText(400),
    content: optionalText(60000),
    featuredImageUrl: imageUrl.optional().default(''),
    status: z.enum(['draft', 'published']),
    publishedAt: z
      .string()
      .trim()
      .optional()
      .default('')
      .refine((v) => v === '' || !Number.isNaN(Date.parse(v)), 'Invalid date'),
    seoTitle: optionalText(70),
    seoDescription: optionalText(170),
  })
  .transform((v) => ({ ...v, slug: slugify(v.slug || v.title) }))
  .refine((v) => v.slug.length > 0, { path: ['slug'], message: 'Please enter a slug using letters or numbers' })

export const faqSchema = z.strictObject({
  question: text(300).min(5, 'Please enter the question'),
  answer: text(3000).min(5, 'Please enter the answer'),
  sortOrder,
  isPublished: checkbox,
})

export const testimonialSchema = z.strictObject({
  customerName: text(120).min(2, 'Please enter the customer name'),
  quote: text(1500).min(5, 'Please enter the testimonial'),
  serviceType: z.enum([...serviceTypes, '']).default(''),
  sortOrder,
  isPublished: checkbox,
})

/** Only these two business settings are editable. Unknown keys are rejected, not ignored. */
export const contactSettingsSchema = z.strictObject({
  contactPhone: phone,
  contactEmail: email,
})

export const imageSettingsSchema = z.strictObject({
  homepageHeroImageUrl: imageUrl,
  movingImageUrl: imageUrl,
  deliveryImageUrl: imageUrl,
  tasksImageUrl: imageUrl,
  aboutImageUrl: imageUrl,
  labourImageUrl: imageUrl,
  officeImageUrl: imageUrl,
  junkImageUrl: imageUrl,
  galleryImageUrls: z.array(imageUrl.refine((v) => v !== '')).max(12),
})

export type FieldErrors = Record<string, string[] | undefined>
export const fieldErrors = (err: z.ZodError): FieldErrors => z.flattenError(err).fieldErrors as FieldErrors

/** Picks only allowlisted keys from FormData (mass-assignment guard before schema validation). */
export function pick(fd: FormData, keys: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {}
  for (const k of keys) {
    const v = fd.get(k)
    if (typeof v === 'string') out[k] = v
  }
  return out
}
