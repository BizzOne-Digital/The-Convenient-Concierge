// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { BookingForm } from '@/components/forms/booking-form'

afterEach(cleanup)

const inventoryJson = () => JSON.parse((document.querySelector('[name=inventory]') as HTMLInputElement).value)

describe('BookingForm', () => {
  it('shows moving fields, access questions for both addresses and the online inventory instead of the PDF', () => {
    render(<BookingForm variant="full" />)
    expect(screen.queryByLabelText('Pickup address')).toBeNull()
    fireEvent.click(screen.getByLabelText('Moving'))
    expect(screen.queryByLabelText('Pickup address')).toBeNull()
    fireEvent.change(screen.getByLabelText('Type of move'), { target: { value: 'new-address' } })
    for (const label of ['Preferred moving date', 'Pickup address', 'Destination address', 'Packing requirements']) expect(screen.getByLabelText(label)).toBeTruthy()
    expect(screen.getAllByLabelText('Stairs or elevator')).toHaveLength(2)
    expect(screen.getAllByLabelText('Parking and carrying distance')).toHaveLength(2)
    expect(screen.getByRole('heading', { name: 'Moving inventory' })).toBeTruthy()
    expect(screen.getByText('Do any items require disassembly or reassembly?')).toBeTruthy()
    expect(screen.queryByLabelText('Furniture inventory')).toBeNull()
    expect(screen.queryByText(/checklist/i)).toBeNull()
    expect(screen.queryByText(/do not offer/i)).toBeNull()
    expect(screen.getByLabelText(/Add photos/).getAttribute('multiple')).not.toBeNull()
  })

  it('same-building moves ask for one building address and both units; labour-only asks only where the crew works', () => {
    render(<BookingForm variant="full" defaultMoveType="same-building" />)
    expect(screen.getByLabelText('Building address').getAttribute('name')).toBe('pickupAddress')
    expect(screen.getByLabelText('Current unit or floor').getAttribute('name')).toBe('pickupFloor')
    expect(screen.getByLabelText('New unit or floor').getAttribute('name')).toBe('destinationFloor')
    expect(document.querySelector('[name=destinationAddress]')).toBeNull()
    expect(screen.getByRole('heading', { name: 'Moving inventory' })).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Type of move'), { target: { value: 'load' } })
    expect(document.querySelectorAll('[name=pickupAddress]')).toHaveLength(1)
    expect(document.querySelector('[name=destinationAddress]')).toBeNull()
    expect(screen.queryByLabelText('Packing requirements')).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Moving inventory' })).toBeNull()
    expect(screen.getByLabelText('What do you need moved?')).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Type of move'), { target: { value: 'unload' } })
    expect(document.querySelector('[name=pickupAddress]')).toBeNull()
    expect(document.querySelector('[name=destinationAddress]')).not.toBeNull()
  })

  it('junk removal asks what needs to go, with photos and urgency', () => {
    render(<BookingForm variant="full" defaultService="junk" />)
    for (const label of ['Pickup address', 'What needs to go?', 'How soon do you need this?']) expect(screen.getByLabelText(label)).toBeTruthy()
    expect(screen.getByLabelText(/Add photos/)).toBeTruthy()
    expect(screen.queryByLabelText('Destination address')).toBeNull()
  })

  it('asks for floor and elevator booking only when relevant', () => {
    render(<BookingForm variant="full" defaultMoveType="new-address" />)
    const [pickupAccess] = screen.getAllByLabelText('Stairs or elevator')
    expect(screen.queryByLabelText(/Floor or flights/)).toBeNull()
    fireEvent.change(pickupAccess!, { target: { value: 'Elevator available' } })
    expect(screen.getByLabelText(/Floor or flights/).getAttribute('name')).toBe('pickupFloor')
    expect(screen.getByLabelText(/Elevator booking time/).getAttribute('name')).toBe('pickupElevatorBooking')
  })

  it('builds the inventory, totals items and boxes separately, and keeps entries when a room is closed', () => {
    render(<BookingForm variant="full" defaultMoveType="new-address" />)
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Jane Doe' } })
    expect(screen.getByText(/For Jane Doe/)).toBeTruthy()

    const bedroom = screen.getByText('Bedroom 1').closest('details')!
    fireEvent.click(within(bedroom).getByLabelText('Queen bed'))
    fireEvent.change(within(bedroom).getByLabelText('Queen bed quantity, Bedroom 1'), { target: { value: '2' } })
    fireEvent.click(within(bedroom).getByRole('button', { name: /Add another item/ }))
    fireEvent.change(within(bedroom).getByLabelText('Other item name, Bedroom 1'), { target: { value: 'Mirror stand' } })
    const boxes = screen.getByText('Boxes and bins').closest('fieldset')!
    fireEvent.change(within(boxes).getByLabelText('Boxes'), { target: { value: '12' } })
    fireEvent.change(within(boxes).getByLabelText('Wardrobe boxes'), { target: { value: '3' } })

    // Closing and reopening a room keeps what was entered.
    bedroom.open = true
    bedroom.open = false
    bedroom.open = true
    expect((within(bedroom).getByLabelText('Queen bed') as HTMLInputElement).checked).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: /Add another bedroom/ }))
    expect(screen.getByText('Bedroom 2')).toBeTruthy()

    expect(screen.getByText(/Total:/).closest('p')!.textContent).toMatch(/3 furniture pieces and items · 12 boxes · 0 bins · 3 wardrobe boxes/)
    expect(inventoryJson()).toEqual({
      rooms: [{ room: 'Bedroom 1', items: [{ name: 'Queen bed', qty: 2, assembly: false }, { name: 'Mirror stand', qty: 1, assembly: false }] }],
      boxes: 12,
      bins: 0,
      wardrobeBoxes: 3,
    })

    const assembly = screen.getByText('Do any items require disassembly or reassembly?').closest('fieldset')!
    fireEvent.click(within(assembly).getByLabelText('Yes'))
    fireEvent.click(within(assembly).getByLabelText(/Queen bed\s*\(Bedroom 1\)/))
    expect(inventoryJson().rooms[0].items[0].assembly).toBe(true)
  })

  it('shows delivery fields and optional photos for Pick-up & Delivery', () => {
    render(<BookingForm variant="full" defaultService="delivery" />)
    expect(screen.getByLabelText('Pickup location')).toBeTruthy()
    expect(screen.getByLabelText('Item details')).toBeTruthy()
    expect(screen.getByLabelText(/Add photos/)).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Moving inventory' })).toBeNull()
  })

  it('reports accessible validation errors without sending', async () => {
    render(<BookingForm variant="quick" />)
    fireEvent.click(screen.getByRole('button', { name: /request a booking/i }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    const name = screen.getByLabelText('Full name')
    expect(name.getAttribute('aria-invalid')).toBe('true')
    // The anti-spam start time must survive the error re-render, or the corrected submission is dropped as spam.
    expect((document.querySelector('[name=startedAt]') as HTMLInputElement).value).toMatch(/^\d{13}$/)
    expect(name.getAttribute('aria-describedby')).toBe('name-error')
  })
})
