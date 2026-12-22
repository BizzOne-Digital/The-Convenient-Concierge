import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose'
import { serviceTypes } from '@/lib/content'

function model<T>(name: string, schema: Schema<T>): Model<T> {
  return (mongoose.models[name] as Model<T>) ?? mongoose.model<T>(name, schema)
}

/* ---------- AdminUser ---------- */
const adminUserSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['owner', 'admin'], default: 'admin' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
)
export type AdminUserDoc = InferSchemaType<typeof adminUserSchema>
export const AdminUser = model('AdminUser', adminUserSchema)

/* ---------- AdminSession (server-side sessions: real logout + expiry) ---------- */
const adminSessionSchema = new Schema(
  {
    tokenHash: { type: String, required: true, unique: true },
    adminId: { type: Schema.Types.ObjectId, ref: 'AdminUser', required: true, index: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
)
adminSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })
export const AdminSession = model('AdminSession', adminSessionSchema)

/* ---------- RateLimit (persistent, works across serverless instances) ---------- */
const rateLimitSchema = new Schema({
  key: { type: String, required: true, unique: true },
  count: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },
})
rateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })
export const RateLimit = model('RateLimit', rateLimitSchema)

/* ---------- BookingInquiry ---------- */
/** Pipeline: inquiry → quoted → booked → completed. 'in-progress' is kept so older records still load. */
export const bookingStatuses = ['new', 'contacted', 'quoted', 'booked', 'in-progress', 'completed', 'archived'] as const
/** Statuses whose first-reached time is stamped, for the conversion report. */
export const trackedStatuses = ['quoted', 'booked', 'completed'] as const
export const inquiryServiceTypes = [...serviceTypes, 'general'] as const

const inventorySchema = new Schema(
  {
    rooms: [
      {
        _id: false,
        room: { type: String, maxlength: 60 },
        items: [{ _id: false, name: { type: String, maxlength: 80 }, qty: Number, assembly: Boolean }],
      },
    ],
    boxes: { type: Number, default: 0 },
    bins: { type: Number, default: 0 },
    wardrobeBoxes: { type: Number, default: 0 },
  },
  { _id: false },
)

const bookingInquirySchema = new Schema(
  {
    name: { type: String, required: true, maxlength: 120 },
    email: { type: String, required: true, maxlength: 200 },
    phone: { type: String, default: '', maxlength: 40 },
    serviceType: { type: String, enum: inquiryServiceTypes, required: true },
    moveType: { type: String, default: '', maxlength: 20 },
    urgency: { type: String, default: '', maxlength: 60 },
    source: { type: String, default: '', maxlength: 40 },
    preferredDate: { type: Date, default: null },
    pickupAddress: { type: String, default: '', maxlength: 300 },
    destinationAddress: { type: String, default: '', maxlength: 300 },
    propertyType: { type: String, default: '', maxlength: 60 },
    accessDetails: { type: String, default: '', maxlength: 500 }, // legacy free-text access (before 2026-11-17)
    pickupAccess: { type: String, default: '', maxlength: 60 },
    pickupFloor: { type: String, default: '', maxlength: 100 },
    pickupElevatorBooking: { type: String, default: '', maxlength: 150 },
    pickupParking: { type: String, default: '', maxlength: 60 },
    destinationAccess: { type: String, default: '', maxlength: 60 },
    destinationFloor: { type: String, default: '', maxlength: 100 },
    destinationElevatorBooking: { type: String, default: '', maxlength: 150 },
    destinationParking: { type: String, default: '', maxlength: 60 },
    packing: { type: String, default: '', maxlength: 60 },
    inventory: { type: inventorySchema, default: null },
    assembly: { type: String, default: '', maxlength: 3 },
    assemblyNotes: { type: String, default: '', maxlength: 1000 },
    itemDetails: { type: String, default: '', maxlength: 2000 },
    description: { type: String, default: '', maxlength: 4000 },
    attachmentUrl: { type: String, default: '' },
    photoUrls: { type: [String], default: [] },
    status: { type: String, enum: bookingStatuses, default: 'new' },
    quotedAt: { type: Date, default: null },
    bookedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true },
)
bookingInquirySchema.index({ status: 1, createdAt: -1 })
bookingInquirySchema.index({ serviceType: 1, createdAt: -1 })
bookingInquirySchema.index({ email: 1 })
export type BookingInquiryDoc = InferSchemaType<typeof bookingInquirySchema>
export const BookingInquiry = model('BookingInquiry', bookingInquirySchema)

/* ---------- BlogPost ---------- */
const blogPostSchema = new Schema(
  {
    title: { type: String, required: true, maxlength: 160 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    excerpt: { type: String, default: '', maxlength: 400 },
    content: { type: String, default: '', maxlength: 60000 },
    featuredImageUrl: { type: String, default: '' },
    status: { type: String, enum: ['draft', 'published'], default: 'draft' },
    publishedAt: { type: Date, default: null },
    seoTitle: { type: String, default: '', maxlength: 70 },
    seoDescription: { type: String, default: '', maxlength: 170 },
  },
  { timestamps: true },
)
blogPostSchema.index({ status: 1, publishedAt: -1 })
export type BlogPostDoc = InferSchemaType<typeof blogPostSchema>
export const BlogPost = model('BlogPost', blogPostSchema)

/* ---------- FAQ ---------- */
const faqSchema = new Schema(
  {
    question: { type: String, required: true, maxlength: 300 },
    answer: { type: String, required: true, maxlength: 3000 },
    sortOrder: { type: Number, default: 0 },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true },
)
faqSchema.index({ isPublished: 1, sortOrder: 1 })
faqSchema.index({ question: 1 }, { unique: true })
export type FaqDoc = InferSchemaType<typeof faqSchema>
export const FAQ = model('FAQ', faqSchema)

/* ---------- Testimonial (never seeded) ---------- */
const testimonialSchema = new Schema(
  {
    customerName: { type: String, required: true, maxlength: 120 },
    quote: { type: String, required: true, maxlength: 1500 },
    serviceType: { type: String, enum: [...serviceTypes, ''], default: '' },
    sortOrder: { type: Number, default: 0 },
    isPublished: { type: Boolean, default: false },
  },
  { timestamps: true },
)
testimonialSchema.index({ isPublished: 1, sortOrder: 1 })
export type TestimonialDoc = InferSchemaType<typeof testimonialSchema>
export const Testimonial = model('Testimonial', testimonialSchema)

/* ---------- SiteSettings (single document, approved fields only) ---------- */
export const imageSettingKeys = [
  'homepageHeroImageUrl',
  'movingImageUrl',
  'deliveryImageUrl',
  'tasksImageUrl',
  'aboutImageUrl',
  'labourImageUrl',
  'officeImageUrl',
  'junkImageUrl',
] as const
const siteSettingsSchema = new Schema(
  {
    key: { type: String, default: 'site', unique: true },
    contactPhone: { type: String, default: '' },
    contactEmail: { type: String, default: '' },
    homepageHeroImageUrl: { type: String, default: '' },
    movingImageUrl: { type: String, default: '' },
    deliveryImageUrl: { type: String, default: '' },
    tasksImageUrl: { type: String, default: '' },
    aboutImageUrl: { type: String, default: '' },
    labourImageUrl: { type: String, default: '' },
    officeImageUrl: { type: String, default: '' },
    junkImageUrl: { type: String, default: '' },
    galleryImageUrls: { type: [String], default: [] },
  },
  { timestamps: true, strict: 'throw' },
)
export type SiteSettingsDoc = InferSchemaType<typeof siteSettingsSchema>
export const SiteSettings = model('SiteSettings', siteSettingsSchema)

/* ---------- Organisation (read-only mirror of the source-controlled list) ---------- */
const organisationSchema = new Schema({
  name: { type: String, required: true, unique: true },
  sortOrder: { type: Number, default: 0 },
})
export const Organisation = model('Organisation', organisationSchema)

/* ---------- StoredUpload (image binaries live in MongoDB, never on disk) ---------- */
const storedUploadSchema = new Schema(
  {
    folder: { type: String, required: true },
    filename: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true },
)
storedUploadSchema.index({ folder: 1, filename: 1 }, { unique: true })
export const StoredUpload = model('StoredUpload', storedUploadSchema)
