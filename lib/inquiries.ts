import 'server-only'
import { connectDB } from '@/lib/mongodb'
import { notifyNewInquiry } from '@/lib/mail'
import { serviceByType } from '@/lib/content'
import { assemblyItems, inventoryLines, totalsLine, type Inventory } from '@/lib/inventory'
import { BookingInquiry } from '@/models'
import { fullMoveTypes, moveSides, moveTypes, type BookingInput } from '@/lib/validations'

export const attachmentUrl = (filename: string) => `/api/admin/attachments/${filename}`

/** Labels shared by the admin view and the notification email. */
export function inquiryFieldLabels(serviceType: string, moveType = '') {
  const moving = serviceType === 'moving'
  const labour = moving && moveType !== '' && !fullMoveTypes.includes(moveType)
  return {
    pickupAddress:
      moveType === 'same-building' ? 'Building address' : labour ? 'Crew location' : moving ? 'Pickup address' : serviceType === 'tasks' ? 'Location' : 'Pickup location',
    pickupAccess: moveType === 'same-building' ? 'Current unit / access' : labour ? 'Crew location access' : 'Pickup access',
    destinationAddress: moveType === 'unload' ? 'Crew location' : moving ? 'Destination address' : 'Delivery location',
    destinationAccess: moveType === 'same-building' ? 'New unit / floor' : 'Destination access',
    itemDetails: moving ? 'Furniture inventory' : serviceType === 'junk' ? 'Items to remove' : 'Item details',
  }
}

type Stored = {
  serviceType: string
  moveType?: string
  urgency?: string
  source?: string
  preferredDate?: Date | null
  pickupAddress?: string
  destinationAddress?: string
  propertyType?: string
  accessDetails?: string
  pickupAccess?: string
  pickupFloor?: string
  pickupElevatorBooking?: string
  pickupParking?: string
  destinationAccess?: string
  destinationFloor?: string
  destinationElevatorBooking?: string
  destinationParking?: string
  packing?: string
  inventory?: Inventory | null
  assembly?: string
  assemblyNotes?: string
  itemDetails?: string
}

const access = (how?: string, floor?: string, elevator?: string, parking?: string) =>
  [how, floor && `Floor/flights: ${floor}`, elevator && `Elevator booking: ${elevator}`, parking].filter(Boolean).join(' · ')

/** Request details as [label, value, wide] rows. One source for the admin view and the notification email. */
export function inquiryDetails(b: Stored): [string, string, boolean?][] {
  const l = inquiryFieldLabels(b.serviceType, b.moveType)
  const inv = b.inventory?.rooms ? b.inventory : null
  const assembly =
    b.assembly === 'yes' ? ['Yes', ...(inv ? assemblyItems(inv) : []), b.assemblyNotes ?? ''].filter(Boolean).join('\n') : b.assembly === 'no' ? 'No' : ''
  const rows: [string, string | undefined, boolean?][] = [
    ['Type of move', moveTypes[b.moveType as keyof typeof moveTypes]],
    ['How soon', b.urgency],
    ['Preferred date', b.preferredDate ? new Date(b.preferredDate).toLocaleDateString('en-CA', { dateStyle: 'full', timeZone: 'America/Toronto' }) : ''],
    ['Property type', b.propertyType],
    [l.pickupAddress, b.pickupAddress],
    [l.pickupAccess, access(b.pickupAccess, b.pickupFloor, b.pickupElevatorBooking, b.pickupParking)],
    [l.destinationAddress, b.destinationAddress],
    [l.destinationAccess, access(b.destinationAccess, b.destinationFloor, b.destinationElevatorBooking, b.destinationParking)],
    ['Stairs / elevator', b.accessDetails],
    ['Packing', b.packing],
    ['Inventory totals', inv ? totalsLine(inv) : '', true],
    ['Inventory', inv ? inventoryLines(inv).join('\n') : '', true],
    ['Disassembly / reassembly', assembly, true],
    [l.itemDetails, b.itemDetails, true],
    ['Found us via', b.source],
  ]
  return rows.filter((r): r is [string, string, boolean?] => Boolean(r[1]))
}

export async function createBookingInquiry(input: BookingInput, photoUrls: string[] = []) {
  await connectDB()
  const moving = input.serviceType === 'moving'
  const junk = input.serviceType === 'junk'
  // Only the locations where the crew works are kept, so a stale field from a switched form never reaches the team.
  const side = moving ? moveSides(input.moveType) : { pickup: true, destination: !junk && input.serviceType !== 'tasks' }
  const full = moving && fullMoveTypes.includes(input.moveType)
  const doc = await BookingInquiry.create({
    name: input.name,
    email: input.email,
    phone: input.phone,
    serviceType: input.serviceType,
    moveType: moving ? input.moveType : '',
    urgency: input.urgency,
    source: input.source,
    preferredDate: input.preferredDate ? new Date(`${input.preferredDate}T12:00:00`) : null,
    pickupAddress: side.pickup ? input.pickupAddress : '',
    destinationAddress: side.destination ? input.destinationAddress : '',
    propertyType: input.propertyType,
    ...((moving || junk) &&
      side.pickup && {
        pickupAccess: input.pickupAccess,
        pickupFloor: input.pickupFloor,
        pickupElevatorBooking: input.pickupElevatorBooking,
        pickupParking: input.pickupParking,
      }),
    ...(moving && {
      ...(side.destination && {
        destinationAccess: input.destinationAccess,
        destinationElevatorBooking: input.destinationElevatorBooking,
        destinationParking: input.destinationParking,
      }),
      ...((side.destination || input.moveType === 'same-building') && { destinationFloor: input.destinationFloor }),
      ...(full && {
        packing: input.packing,
        inventory: input.form === 'full' ? input.inventory : null,
        assembly: input.assembly,
        assemblyNotes: input.assemblyNotes,
      }),
    }),
    itemDetails: input.itemDetails,
    description: input.description,
    photoUrls,
    status: 'new',
  })
  await notifyNewInquiry({
    serviceLabel: serviceByType(input.serviceType)?.name ?? input.serviceType,
    name: input.name,
    email: input.email,
    phone: input.phone,
    details: [
      ...inquiryDetails(doc.toObject() as Stored).map(([k, v]) => [k, v] as [string, string]),
      ['Photos', photoUrls.length ? `${photoUrls.length} photo(s) (view in the admin portal)` : ''],
    ],
    description: input.description,
  })
}

export async function createContactInquiry(input: { name: string; email: string; phone: string; message: string }) {
  await connectDB()
  await BookingInquiry.create({ ...input, description: input.message, serviceType: 'general', status: 'new' })
  await notifyNewInquiry({ serviceLabel: 'general enquiry', ...input, description: input.message })
}
