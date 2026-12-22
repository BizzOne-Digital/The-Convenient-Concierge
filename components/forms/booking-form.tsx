'use client'

import { useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { ArrowRight, CircleCheck, ImagePlus, LoaderCircle, Phone } from 'lucide-react'
import { bookableServices as services, business, type ServiceType } from '@/lib/content'
import {
  MAX_PHOTOS,
  bookingSchema,
  fieldErrors,
  fullMoveTypes,
  moveSides,
  moveTypes,
  packingOptions,
  urgencyOptions,
  type FieldErrors,
  type MoveType,
} from '@/lib/validations'
import { accessOptions, parkingOptions } from '@/lib/inventory'
import { maxUploadBytes } from '@/lib/uploads'
import { ServiceIcon } from '@/components/ui/icons'
import { buttonClass } from '@/components/ui/button'
import { Field, SpamGuards, describe, focusFirstError, idle, inputClass, postForm, type SubmitState } from './fields'
import { MoveInventory, initialInventory } from './move-inventory'

const propertyTypes = ['House', 'Condo', 'Apartment', 'Office', 'Storage unit', 'Other']

const copy: Record<ServiceType, { from: string; to: string; desc: string; descHint: string }> = {
  moving: {
    from: 'Pickup address',
    to: 'Destination address',
    desc: 'Anything else we should know?',
    descHint: 'Timing, special or fragile items, or anything else that helps us plan your move.',
  },
  delivery: {
    from: 'Pickup location',
    to: 'Delivery location',
    desc: 'Anything else we should know?',
    descHint: 'Timing, order number, pickup instructions or access details.',
  },
  tasks: {
    from: 'Where is the service needed?',
    to: '',
    desc: 'Describe your task or errand',
    descHint: 'Stores, shopping list, instructions and any deadlines.',
  },
  junk: {
    from: 'Pickup location',
    to: '',
    desc: 'Anything else we should know?',
    descHint: 'Unusual items, timing or anything else that helps us quote.',
  },
}

const PHOTO_EDGE = 1600

/** Downscales a photo in the browser (also strips EXIF/GPS) so several phone photos fit in one request. */
async function shrinkPhoto(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file)
    const scale = Math.min(1, PHOTO_EDGE / Math.max(bmp.width, bmp.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bmp.width * scale)
    canvas.height = Math.round(bmp.height * scale)
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
    bmp.close()
    return (await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.8))) ?? file
  } catch {
    return file // the server re-checks the real type and size
  }
}

const selectClass = `${inputClass} h-13`

/** Address plus stairs/elevator, elevator booking and parking/carry distance, asked the same way for both ends of a move. */
function AddressAccess({
  side,
  e,
  title = side === 'pickup' ? 'Pickup' : 'Destination',
  addressLabel = `${title} address`,
  unitLabel,
  noAccess = false,
}: {
  side: 'pickup' | 'destination'
  e: FieldErrors
  title?: string
  addressLabel?: string
  /** Same-building moves: ask for the unit or floor, required, instead of the optional floor field. */
  unitLabel?: string
  /** Labour-only (hourly) jobs: skip the stairs/elevator question. */
  noAccess?: boolean
}) {
  const [access, setAccess] = useState('')
  const id = (f: string) => `${side}${f}`
  const err = (f: string) => e[id(f)]?.[0]
  return (
    <fieldset className="grid gap-5 rounded-2xl border border-line p-5 sm:col-span-2 sm:grid-cols-2">
      <legend className="px-1.5 text-[0.9375rem] font-semibold">{title}</legend>
      <Field id={id('Address')} label={addressLabel} error={err('Address')} className="sm:col-span-2">
        <input {...describe(id('Address'), e)} autoComplete={side === 'pickup' ? 'street-address' : 'off'} className={selectClass} />
      </Field>
      {!noAccess && (
        <Field id={id('Access')} label="Stairs or elevator" error={err('Access')}>
          <select {...describe(id('Access'), e)} value={access} onChange={(ev) => setAccess(ev.target.value)} className={selectClass}>
            <option value="">Select…</option>
            {accessOptions.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </Field>
      )}
      <Field id={id('Parking')} label="Parking and carrying distance" error={err('Parking')}>
        <select {...describe(id('Parking'), e)} defaultValue="" className={selectClass}>
          <option value="">Select…</option>
          {parkingOptions.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      </Field>
      {unitLabel ? (
        <Field id={id('Floor')} label={unitLabel} error={err('Floor')} hint="e.g. Unit 1204, or 12th floor.">
          <input {...describe(id('Floor'), e, true)} maxLength={100} className={selectClass} />
        </Field>
      ) : (
        access &&
        access !== accessOptions[0] && (
          <Field id={id('Floor')} label="Floor or flights of stairs" optional error={err('Floor')} hint="e.g. 4th floor, or 2 flights up to the unit.">
            <input {...describe(id('Floor'), e, true)} maxLength={100} className={selectClass} />
          </Field>
        )
      )}
      {access === 'Elevator available' && (
        <Field
          id={id('ElevatorBooking')}
          label="Elevator booking time"
          optional
          error={err('ElevatorBooking')}
          hint="If the elevator must be booked, tell us the date and time window."
        >
          <input {...describe(id('ElevatorBooking'), e, true)} maxLength={150} className={selectClass} />
        </Field>
      )}
    </fieldset>
  )
}

/** Only the unit/floor for the new unit, when the move stays in one building. */
function NewUnit({ e }: { e: FieldErrors }) {
  return (
    <fieldset className="grid gap-5 rounded-2xl border border-line p-5 sm:col-span-2 sm:grid-cols-2">
      <legend className="px-1.5 text-[0.9375rem] font-semibold">Moving to</legend>
      <Field id="destinationFloor" label="New unit or floor" error={e.destinationFloor?.[0]} hint="e.g. Unit 307, or 3rd floor.">
        <input {...describe('destinationFloor', e, true)} maxLength={100} className={selectClass} />
      </Field>
    </fieldset>
  )
}

export function BookingForm({
  variant = 'full',
  defaultService,
  defaultMoveType,
}: {
  variant?: 'full' | 'quick'
  defaultService?: ServiceType
  defaultMoveType?: MoveType
}) {
  const [service, setService] = useState<ServiceType | ''>(defaultMoveType ? 'moving' : (defaultService ?? ''))
  const [moveType, setMoveType] = useState<MoveType | ''>(defaultMoveType ?? '')
  const [state, setState] = useState<SubmitState>(idle)
  const [photoCount, setPhotoCount] = useState(0)
  // Kept here (not in the inventory component) so nothing is lost if the customer switches service and back.
  const [inventory, setInventory] = useState(initialInventory)
  const [name, setName] = useState('')
  const [moveDate, setMoveDate] = useState('')
  const form = useRef<HTMLFormElement>(null)
  const today = new Date().toISOString().slice(0, 10)
  const full = variant === 'full'
  const fullMoving = full && service === 'moving'
  const withInventory = fullMoving && fullMoveTypes.includes(moveType)
  const sides = moveSides(moveType)
  const same = moveType === 'same-building'
  const labour = fullMoving && moveType !== '' && !withInventory
  // Delivery and junk carry their detail in "item details"; inventory moves in the inventory.
  const descOptional = withInventory || (full && (service === 'delivery' || service === 'junk'))
  const e = state.errors
  const err = (k: string) => e[k]?.[0]
  const t = service ? copy[service] : null

  async function onSubmit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault()
    const fd = new FormData(ev.currentTarget)
    fd.set('form', variant)
    try {
      fd.set('source', sessionStorage.getItem('tcc-src') ?? '')
    } catch {}
    const parsed = bookingSchema.safeParse(Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === 'string')))
    if (!parsed.success) {
      const errors = fieldErrors(parsed.error)
      setState({
        status: 'error',
        message: 'Please check the highlighted fields.',
        errors,
      })
      requestAnimationFrame(() => focusFirstError(form.current, errors))
      return
    }
    setState({ ...idle, status: 'submitting' })
    const photos = fd.getAll('photos').filter((f): f is File => f instanceof File && f.size > 0)
    fd.delete('photos')
    const fileError = (errors: Record<string, string[]>, message: string) => {
      setState({ status: 'error', message, errors })
      requestAnimationFrame(() => focusFirstError(form.current, errors))
    }
    if (photos.length > MAX_PHOTOS) return fileError({ photos: [`Please choose up to ${MAX_PHOTOS} photos`] }, `Please attach up to ${MAX_PHOTOS} photos.`)
    const shrunk = await Promise.all(photos.map(shrinkPhoto))
    shrunk.forEach((b, i) => fd.append('photos', b, `photo-${i + 1}.jpg`))
    const total = shrunk.reduce((n, b) => n + b.size, 0)
    if (total > maxUploadBytes())
      return fileError(
        { photos: ['Photos are too large'] },
        `Photos must be under ${maxUploadBytes() / 1024 / 1024} MB in total. Please remove a photo or email it to us.`,
      )
    const result = await postForm('/api/bookings', fd)
    setState(result)
    if (result.status === 'error') requestAnimationFrame(() => focusFirstError(form.current, result.errors))
  }

  if (state.status === 'success')
    return (
      <div role="status" className="py-6 text-center sm:py-10">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-red/[0.08] text-red">
          <CircleCheck aria-hidden className="size-8" strokeWidth={1.75} />
        </span>
        <h3 className="mt-6 text-h3">Request received</h3>
        <p className="mx-auto mt-3 max-w-md text-muted">{state.message}</p>
        <p className="mt-6 text-sm text-muted">
          Need something sooner? Call{' '}
          <a className="font-semibold text-red underline-offset-4 hover:underline" href={`tel:+1${business.phone.replace(/\D/g, '')}`}>
            {business.phone}
          </a>
        </p>
      </div>
    )

  return (
    <form
      ref={form}
      onSubmit={onSubmit}
      onChange={(ev) => {
        // The inventory header repeats the name and moving date entered above, so they are never asked twice.
        const el = ev.target as unknown as HTMLInputElement
        if (el.name === 'name') setName(el.value)
        if (el.name === 'preferredDate') setMoveDate(el.value)
      }}
      noValidate
      className="relative"
      aria-describedby="booking-note"
    >
      <SpamGuards />
      {state.status === 'error' && state.message && (
        <div role="alert" className="mb-6 rounded-xl border border-red/25 bg-red/[0.05] px-4 py-3 text-sm font-medium text-red">
          {state.message}
        </div>
      )}

      {full ? (
        <fieldset>
          <legend className="mb-3 text-[0.875rem] font-semibold">What can we help with?</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {services.map((s) => (
              <label
                key={s.type}
                className="group relative flex cursor-pointer items-center gap-3 rounded-2xl sm:flex-col sm:items-start border border-line bg-[#fbf9f7] p-4 transition-[border-color,background-color,box-shadow] duration-300 hover:border-[#d9cec7] has-[:checked]:border-red has-[:checked]:bg-white has-[:checked]:shadow-[0_0_0_4px_rgb(200_16_46/0.08)] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-red"
              >
                <input
                  type="radio"
                  name="serviceType"
                  value={s.type}
                  checked={service === s.type}
                  onChange={() => setService(s.type)}
                  className="peer sr-only"
                  aria-describedby={err('serviceType') ? 'serviceType-error' : undefined}
                />
                <span className="grid size-10 place-items-center rounded-full bg-red/[0.08] text-red transition-colors peer-checked:bg-red peer-checked:text-white">
                  <ServiceIcon icon={s.icon} className="size-[18px]" />
                </span>
                <span className="font-semibold leading-tight">{s.name}</span>
                <span className="absolute right-4 top-1/2 size-4 -translate-y-1/2 rounded-full sm:top-4 sm:translate-y-0 border border-[#cfc4bd] transition-colors peer-checked:border-[5px] peer-checked:border-red" />
              </label>
            ))}
          </div>
          {err('serviceType') && (
            <p id="serviceType-error" className="mt-2 text-[0.8125rem] font-medium text-red">
              {err('serviceType')}
            </p>
          )}
        </fieldset>
      ) : null}

      <div className={`grid gap-5 sm:grid-cols-2 ${full ? 'mt-7' : ''}`}>
        <Field id="name" label="Full name" error={err('name')} className={full ? '' : 'sm:col-span-2'}>
          <input {...describe('name', e)} autoComplete="name" className={selectClass} />
        </Field>
        <Field id="email" label="Email address" error={err('email')}>
          <input {...describe('email', e)} type="email" autoComplete="email" inputMode="email" className={selectClass} />
        </Field>
        <Field id="phone" label="Phone number" error={err('phone')}>
          <input {...describe('phone', e)} type="tel" autoComplete="tel" inputMode="tel" className={selectClass} />
        </Field>
        {!full && (
          <Field id="serviceType" label="Service" error={err('serviceType')}>
            <select
              {...describe('serviceType', e)}
              value={service}
              onChange={(ev) => setService(ev.target.value as ServiceType)}
              className={`${inputClass} h-13 appearance-none bg-[url("data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20width='16'%20height='16'%20fill='none'%20stroke='%236f6967'%20stroke-width='2'%3E%3Cpath%20d='m4%206%204%204%204-4'/%3E%3C/svg%3E")] bg-[position:right_1rem_center] bg-no-repeat pr-10`}
            >
              <option value="" disabled>
                Select a service
              </option>
              {services.map((s) => (
                <option key={s.type} value={s.type}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field id="preferredDate" label={fullMoving ? 'Preferred moving date' : 'Preferred date'} optional={!fullMoving} error={err('preferredDate')}>
          <input {...describe('preferredDate', e)} type="date" min={today} suppressHydrationWarning className={selectClass} />
        </Field>

        {full && t && service === 'delivery' && (
          <>
            <Field id="pickupAddress" label={t.from} error={err('pickupAddress')}>
              <input {...describe('pickupAddress', e)} autoComplete="street-address" className={selectClass} />
            </Field>
            <Field id="destinationAddress" label={t.to} error={err('destinationAddress')}>
              <input {...describe('destinationAddress', e)} className={selectClass} />
            </Field>
          </>
        )}
        {full && service === 'tasks' && (
          <Field id="pickupAddress" label={copy.tasks.from} error={err('pickupAddress')} hint="Address, neighbourhood or store.">
            <input {...describe('pickupAddress', e, true)} className={selectClass} />
          </Field>
        )}
        {fullMoving && (
          <Field id="moveType" label="Type of move" error={err('moveType')} className="sm:col-span-2">
            <select {...describe('moveType', e)} value={moveType} onChange={(ev) => setMoveType(ev.target.value as MoveType)} className={selectClass}>
              <option value="">Select…</option>
              {Object.entries(moveTypes).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        )}
        {fullMoving && moveType && (
          <>
            {sides.pickup && (
              <AddressAccess
                key={`p-${same}`}
                side="pickup"
                e={e}
                title={same ? 'Your building' : labour ? 'Where we load or work' : 'Pickup'}
                addressLabel={same ? 'Building address' : labour ? 'Address' : 'Pickup address'}
                unitLabel={same ? 'Current unit or floor' : undefined}
                noAccess={labour}
              />
            )}
            {same && <NewUnit e={e} />}
            {sides.destination && (
              <AddressAccess
                side="destination"
                e={e}
                title={moveType === 'unload' ? 'Where we unload' : moveType === 'load-unload' ? 'Where we unload' : 'Destination'}
                addressLabel={labour ? 'Address' : 'Destination address'}
                noAccess={labour}
              />
            )}
            <Field id="propertyType" label="Property type" optional error={err('propertyType')}>
              <select {...describe('propertyType', e)} defaultValue="" className={selectClass}>
                <option value="">Select…</option>
                {propertyTypes.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </Field>
            {withInventory && (
              <>
                <Field id="packing" label="Packing requirements" error={err('packing')}>
                  <select {...describe('packing', e)} defaultValue="" className={selectClass}>
                    <option value="">Select…</option>
                    {packingOptions.map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                </Field>
                <MoveInventory
                  value={inventory}
                  onChange={setInventory}
                  name={name}
                  moveDate={moveDate}
                  errors={{
                    inventory: err('inventory'),
                    assembly: err('assembly'),
                  }}
                />
              </>
            )}
          </>
        )}
        {full && service === 'junk' && (
          <>
            <AddressAccess side="pickup" e={e} title="Pickup location" addressLabel="Pickup address" />
            <Field
              id="itemDetails"
              label="What needs to go?"
              error={err('itemDetails')}
              className="sm:col-span-2"
              hint="List the items and roughly how many, e.g. 1 sofa, 2 mattresses, 10 boxes."
            >
              <textarea {...describe('itemDetails', e, true)} rows={3} className={`${inputClass} resize-y py-3.5`} />
            </Field>
          </>
        )}
        {full && service === 'delivery' && (
          <Field
            id="itemDetails"
            label="Item details"
            error={err('itemDetails')}
            className="sm:col-span-2"
            hint="What are we picking up? Size, weight and number of pieces help."
          >
            <textarea {...describe('itemDetails', e, true)} rows={3} className={`${inputClass} resize-y py-3.5`} />
          </Field>
        )}
        {full && service && (
          <Field id="urgency" label="How soon do you need this?" error={err('urgency')}>
            <select {...describe('urgency', e)} defaultValue="" className={selectClass}>
              <option value="">Select…</option>
              {urgencyOptions.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </Field>
        )}

        <Field
          id="description"
          label={labour ? 'What do you need moved?' : t && full ? t.desc : 'Short description of your request'}
          error={err('description')}
          hint={labour ? 'List the main items, roughly how many boxes, and anything heavy or awkward.' : t && full ? t.descHint : undefined}
          optional={descOptional}
          className="sm:col-span-2"
        >
          <textarea
            {...describe('description', e, Boolean(labour || (t && full)))}
            rows={withInventory ? 3 : full ? 5 : 3}
            className={`${inputClass} resize-y py-3.5`}
          />
        </Field>

        {full && service && service !== 'tasks' && (
          <div className="rounded-2xl border border-dashed border-[#d9cec7] bg-cream/60 p-5 sm:col-span-2">
            <p className="text-[0.875rem] font-semibold">
              Photos <span className="font-normal text-muted">(optional)</span>
            </p>
            <p className="mt-1 text-[0.875rem] text-muted">
              {service === 'moving'
                ? 'Photos of large or awkward items and tight access help us quote accurately.'
                : service === 'junk'
                  ? 'Photos of everything that needs to go help us give you a flat price up front.'
                  : 'Photos of the item(s) help us bring the right vehicle and equipment.'}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <label className={buttonClass('outline-dark', 'min-h-11 cursor-pointer px-5 text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-red')}>
                <ImagePlus aria-hidden className="size-4" />
                {photoCount ? 'Change photos' : 'Add photos'}
                <input
                  type="file"
                  name="photos"
                  multiple
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="sr-only"
                  onChange={(ev) => setPhotoCount(ev.target.files?.length ?? 0)}
                  aria-invalid={err('photos') ? true : undefined}
                  aria-describedby="photos-status"
                />
              </label>
              <span id="photos-status" className="text-sm text-muted" aria-live="polite">
                {photoCount ? `${photoCount} photo${photoCount === 1 ? '' : 's'} selected` : `Up to ${MAX_PHOTOS} photos`}
              </span>
            </div>
            {err('photos') && <p className="mt-2 text-[0.8125rem] font-medium text-red">{err('photos')}</p>}
          </div>
        )}
      </div>

      <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p id="booking-note" className="max-w-sm text-[0.8125rem] leading-relaxed text-muted">
          This sends a booking request, not a confirmed appointment. We will contact you to confirm details and provide a quote. See our{' '}
          <Link href="/privacy-policy" className="underline underline-offset-2 hover:text-red">
            Privacy Policy
          </Link>{' '}
          for how we handle your information.
        </p>
        <button type="submit" disabled={state.status === 'submitting'} className={buttonClass('primary', 'w-full shrink-0 sm:w-auto')}>
          {state.status === 'submitting' ? (
            <>
              <LoaderCircle aria-hidden className="size-4 animate-spin" />
              Sending…
            </>
          ) : (
            <>
              Request a Booking
              <ArrowRight aria-hidden className="size-4 transition-transform group-hover/btn:translate-x-1" />
            </>
          )}
        </button>
      </div>
      {!full && (
        <p className="mt-5 flex items-center gap-2 text-[0.8125rem] text-muted">
          <Phone aria-hidden className="size-3.5" /> Prefer to talk?
          <a href={`tel:+1${business.phone.replace(/\D/g, '')}`} className="font-semibold text-text underline-offset-4 hover:underline">
            {business.phone}
          </a>
        </p>
      )}
    </form>
  )
}
