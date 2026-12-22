import Link from 'next/link'
import { PageHeader, Panel } from '@/components/admin/page-header'
import { connectDB } from '@/lib/mongodb'
import { serviceByType } from '@/lib/content'
import { moveTypes } from '@/lib/validations'
import { BookingInquiry } from '@/models'

export const metadata = { title: 'Reports' }

const ranges = [30, 90, 365] as const
// A record counts as reaching a stage if it was stamped, or sits at that stage or a later one (covers records from before stamping).
const reached = (stage: 'quoted' | 'booked' | 'completed') => {
  const later = { quoted: ['quoted', 'booked', 'in-progress', 'completed'], booked: ['booked', 'in-progress', 'completed'], completed: ['completed'] }[stage]
  return { $sum: { $cond: [{ $or: [{ $ne: [{ $ifNull: [`$${stage}At`, null] }, null] }, { $in: ['$status', later] }] }, 1, 0] } }
}
type Row = { _id: string; total: number; quoted: number; booked: number; completed: number }

/** Start of the reporting window. Server-rendered per request (admin pages are dynamic). */
const since = (days: number) => new Date(Date.now() - days * 864e5)

const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : '–')

function Table({ title, rows, label }: { title: string; rows: Row[]; label: (k: string) => string }) {
  return (
    <Panel className="overflow-x-auto">
      <h2 className="border-b border-[#efe8e2] px-5 py-4 font-semibold">{title}</h2>
      {rows.length === 0 ? (
        <p className="px-5 py-8 text-sm text-muted">No requests in this period.</p>
      ) : (
        <table className="w-full min-w-[36rem] text-left text-sm">
          <thead className="text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="px-5 py-3 font-semibold"> </th>
              <th className="px-5 py-3 font-semibold">Inquiries</th>
              <th className="px-5 py-3 font-semibold">Quoted</th>
              <th className="px-5 py-3 font-semibold">Booked</th>
              <th className="px-5 py-3 font-semibold">Completed</th>
              <th className="px-5 py-3 font-semibold">Booking rate</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r._id} className="border-t border-[#efe8e2]">
                <th scope="row" className="px-5 py-3 font-medium">{label(r._id)}</th>
                <td className="px-5 py-3">{r.total}</td>
                <td className="px-5 py-3">{r.quoted}</td>
                <td className="px-5 py-3">{r.booked}</td>
                <td className="px-5 py-3">{r.completed}</td>
                <td className="px-5 py-3 font-semibold">{pct(r.booked, r.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  )
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const q = (await searchParams).days
  const days = ranges.find((d) => String(d) === q) ?? 90
  await connectDB()
  const match = { $match: { createdAt: { $gte: since(days) }, serviceType: { $ne: 'general' } } }
  const by = (key: string) =>
    BookingInquiry.aggregate<Row>([
      match,
      { $group: { _id: { $ifNull: [key, ''] }, total: { $sum: 1 }, quoted: reached('quoted'), booked: reached('booked'), completed: reached('completed') } },
      { $sort: { total: -1 } },
    ])
  // Counts only: no names, contact details or job notes leave the database here.
  const [service, move, source, urgency] = await Promise.all([
    by('$serviceType'),
    BookingInquiry.aggregate<Row>([
      { $match: { ...match.$match, serviceType: 'moving' } },
      { $group: { _id: { $ifNull: ['$moveType', ''] }, total: { $sum: 1 }, quoted: reached('quoted'), booked: reached('booked'), completed: reached('completed') } },
      { $sort: { total: -1 } },
    ]),
    by('$source'),
    by('$urgency'),
  ])
  const unknown = (k: string, v?: string) => v || (k ? k : 'Not recorded')
  return (
    <>
      <PageHeader
        title="Reports"
        description="Quote and booking requests by service, source and urgency. Set each request's status (Quoted, Booked, Completed) so these numbers stay accurate."
      />
      <nav aria-label="Period" className="mb-4 flex gap-1.5">
        {ranges.map((d) => (
          <Link
            key={d}
            href={`/admin/reports?days=${d}`}
            aria-current={d === days ? 'page' : undefined}
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${d === days ? 'bg-ink text-white' : 'bg-white hover:bg-cream'}`}
          >
            Last {d} days
          </Link>
        ))}
      </nav>
      <div className="space-y-5">
        <Table title="By service" rows={service} label={(k) => unknown(k, serviceByType(k)?.name)} />
        <Table title="Moves by type" rows={move} label={(k) => unknown(k, moveTypes[k as keyof typeof moveTypes])} />
        <Table title="By source" rows={source} label={(k) => unknown(k)} />
        <Table title="By urgency" rows={urgency} label={(k) => unknown(k)} />
      </div>
    </>
  )
}
