import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowRight, Check, Info, Phone } from 'lucide-react'
import { PageHero } from '@/components/layout/page-hero'
import { BookingCTA } from '@/components/sections/booking-cta'
import { ArrowLink, ButtonLink } from '@/components/ui/button'
import { ServiceIcon } from '@/components/ui/icons'
import { JsonLd } from '@/components/ui/json-ld'
import { Reveal } from '@/components/ui/reveal'
import { SafeImage } from '@/components/ui/safe-image'
import { allServices, getService, serviceAreas } from '@/lib/content'
import { getPublishedPosts, getSiteSettings, serviceImage } from '@/lib/data'
import { pageMetadata, serviceJsonLd } from '@/lib/seo'

type Props = { params: Promise<{ slug: string }> }

export const dynamicParams = false
export const generateStaticParams = () => allServices.map((s) => ({ slug: s.slug }))

export async function generateMetadata({ params }: Props) {
  const s = getService((await params).slug)
  if (!s) return {}
  return pageMetadata({ title: s.seo.title, description: s.seo.description, path: `/services/${s.slug}`, image: s.images[0]!.src })
}

export default async function ServicePage({ params }: Props) {
  const s = getService((await params).slug)
  if (!s) notFound()
  const settings = await getSiteSettings()
  const hero = serviceImage(settings, s.slug)
  const others = allServices.filter((o) => o.slug !== s.slug)
  const ctaHref = s.ctaHref ?? `/booking?service=${s.type}`
  const kw = s.articleKeyword
  const articles = kw ? (await getPublishedPosts()).filter((p) => p.slug.includes(kw)) : []
  const tel = `tel:+1${settings.contactPhone.replace(/\D/g, '')}`

  return (
    <>
      <JsonLd data={serviceJsonLd(s.slug)} />
      <PageHero
        eyebrow={s.eyebrow}
        title={
          <>
            {s.heroTitle[0]}
            <span className="em-red">{s.heroTitle[1]}</span>
          </>
        }
        lead={s.heroLead ?? s.summary}
        image={s.type === 'delivery' ? '/images/photos/toronto-aerial-golden-hour.jpg' : s.type === 'tasks' ? '/images/photos/etobicoke-skyline-sunset.jpg' : '/images/photos/toronto-skyline-sunset.jpg'}
        imagePosition={s.type === 'tasks' ? 'center 35%' : 'center'}
        aside={
          <figure className="relative ml-auto w-full max-w-[24rem] rotate-[2deg]">
            <div className="relative aspect-[4/5] overflow-hidden rounded-[20px] border-[6px] border-white/95 bg-ink-2 shadow-paper">
              <SafeImage src={hero || s.images[0]!.src} fallback={s.images[0]!.src} alt={s.images[0]!.alt} fill priority sizes="24rem" className="object-cover" />
            </div>
            <figcaption className="absolute -bottom-5 -left-6 flex items-center gap-3 rounded-full bg-paper py-2 pl-2 pr-5 text-sm font-semibold text-text shadow-lift">
              <span className="grid size-9 place-items-center rounded-full bg-red text-white">
                <ServiceIcon icon={s.icon} className="size-4" />
              </span>
              {s.name}
            </figcaption>
          </figure>
        }
        crumbs={[
          { name: 'Services', path: '/services' },
          { name: s.name, path: `/services/${s.slug}` },
        ]}
      >
        <ButtonLink href={ctaHref}>{s.cta}</ButtonLink>
        <ButtonLink href={tel} variant="outline-light" arrow={false}>
          <Phone aria-hidden className="size-4" />
          {settings.contactPhone}
        </ButtonLink>
      </PageHero>

      <section className="section-y bg-cream" aria-labelledby={s.hideList ? undefined : 'what-title'}>
        <div className="container-x grid gap-14 lg:grid-cols-[1.15fr_0.85fr] lg:gap-20">
          <div>
            <Reveal>
              <p className="text-eyebrow eyebrow-rule text-red">{s.name}</p>
              {s.intro && <p className="mt-6 font-serif text-[clamp(1.6rem,1.25rem+1.2vw,2.35rem)] leading-[1.2]">{s.intro}</p>}
              {s.quickLinks && (
                <nav aria-label="Popular requests" className="mt-8">
                  <p className="text-sm font-semibold text-muted">Popular requests</p>
                  <ul className="mt-3 flex flex-wrap gap-2.5">
                    {s.quickLinks.map((q) => (
                      <li key={q.label}>
                        <Link href={q.href} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-paper px-4 text-sm font-semibold hover:border-red hover:text-red">
                          {q.label}
                          <ArrowRight aria-hidden className="size-3.5" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              )}
            </Reveal>

            {s.rates && (
              <Reveal delay={0.05}>
                <h2 className="mt-16 text-h3">{s.rates.title}</h2>
                <p className="mt-3 text-muted">{s.rates.intro}</p>
                <div className="mt-6 overflow-x-auto rounded-[18px] border border-line bg-paper">
                  <table className="w-full text-left text-[0.9375rem]">
                    <thead className="border-b border-line text-sm text-muted">
                      <tr>
                        <th scope="col" className="p-4 font-semibold">Crew</th>
                        <th scope="col" className="p-4 font-semibold">Hourly rate</th>
                        <th scope="col" className="p-4 font-semibold">2-hour minimum</th>
                      </tr>
                    </thead>
                    <tbody>
                      {s.rates.rows.map((row) => (
                        <tr key={row.crew} className="border-b border-line last:border-0">
                          <th scope="row" className="p-4 font-semibold">{row.crew}</th>
                          <td className="p-4">{row.rate}</td>
                          <td className="p-4">{row.minimum}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="mt-6 flex flex-wrap items-center gap-4">
                  <ButtonLink href={ctaHref}>{s.cta}</ButtonLink>
                  <a href={tel} className="inline-flex min-h-11 items-center gap-2 font-semibold hover:text-red">
                    <Phone aria-hidden className="size-4" /> or call {settings.contactPhone}
                  </a>
                </div>
              </Reveal>
            )}

            {!s.hideList && (
            <Reveal delay={0.05}>
              <h2 id="what-title" className="mt-16 text-h3">
                {s.listHeading}
              </h2>
              <ul className="mt-8 grid gap-px overflow-hidden rounded-[18px] bg-line sm:grid-cols-2">
                {s.items.map((item) => (
                  <li key={item} className="flex items-start gap-3.5 bg-paper p-5 sm:last:odd:col-span-2">
                    <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-red/[0.08] text-red">
                      <Check aria-hidden className="size-3.5" strokeWidth={2.75} />
                    </span>
                    <span className="text-[0.9875rem] font-medium leading-snug">{item}</span>
                  </li>
                ))}
              </ul>
              <ArrowLink href={`/services/${s.related.slug}`} className="mt-6">
                {s.related.label}
              </ArrowLink>
            </Reveal>
            )}

            {s.sections?.map((sec) => (
              <Reveal key={sec.heading} delay={0.05}>
                <h2 className="mt-14 text-h3">{sec.heading}</h2>
                <p className="mt-3 max-w-2xl leading-relaxed text-muted">{sec.body}</p>
              </Reveal>
            ))}

            {s.hideList && (
                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <ButtonLink href={ctaHref}>{s.cta}</ButtonLink>
                  <a href={tel} className="inline-flex min-h-11 items-center gap-2 font-semibold hover:text-red">
                    <Phone aria-hidden className="size-4" /> or call {settings.contactPhone}
                  </a>
                </div>
            )}

            {articles.length > 0 && (
              <Reveal delay={0.05}>
                <h2 className="mt-14 text-h3">Planning guides</h2>
                <ul className="mt-4 space-y-2">
                  {articles.map((a) => (
                    <li key={a.slug}>
                      <ArrowLink href={`/blog/${a.slug}`}>{a.title}</ArrowLink>
                    </li>
                  ))}
                </ul>
              </Reveal>
            )}

            {s.benefits && (
              <Reveal delay={0.05}>
                <h2 className="mt-16 text-h3">Why clients choose us</h2>
                <ul className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
                  {s.benefits.map((b, i) => (
                    <li key={b} className="rounded-[18px] border border-line bg-paper p-5">
                      <span className="font-serif text-xl italic text-red">0{i + 1}</span>
                      <p className="mt-3 font-semibold leading-tight">{b}</p>
                    </li>
                  ))}
                </ul>
              </Reveal>
            )}

            {s.notice && (
              <Reveal delay={0.05}>
                <div className="mt-14 rounded-[18px] border border-line bg-paper p-6 sm:p-8">
                  <div className="flex gap-4">
                    <Info aria-hidden className="mt-0.5 size-5 shrink-0 text-red" />
                    <div>
                      <h2 className="font-semibold">Before your move</h2>
                      <p className="mt-2 text-muted">
                        Our quote form includes a room-by-room inventory, so you can list exactly what is moving and we can plan your move accurately.{' '}
                        <strong className="font-semibold text-text">{s.notice} The form asks which items need it.</strong>
                      </p>
                      <Link href="/booking?service=moving" className="mt-5 inline-flex items-center gap-2 font-semibold text-red underline-offset-4 hover:underline">
                        Start your moving quote
                        <ArrowRight aria-hidden className="size-4" />
                      </Link>
                    </div>
                  </div>
                </div>
              </Reveal>
            )}
          </div>

          <aside className="lg:pt-2">
            <div className="space-y-5 lg:sticky lg:top-28">
              <div className="overflow-hidden rounded-[22px] bg-ink text-white shadow-lift">
                <div className="relative aspect-[4/3]">
                  <SafeImage src={s.images[1]?.src ?? s.images[0]!.src} alt={s.images[1]?.alt ?? s.images[0]!.alt} fill sizes="(min-width:1024px) 30vw, 100vw" className="object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/20 to-transparent" />
                </div>
                <div className="on-dark p-7">
                  <span className="grid size-12 place-items-center rounded-full bg-red">
                    <ServiceIcon icon={s.icon} className="size-5" />
                  </span>
                  <p className="mt-5 text-h3">Ready when you are.</p>
                  <p className="mt-3 text-sm text-white/65">
                    {s.priceNote ?? 'Every request is different. Send the details and we will contact you with a quote.'}
                  </p>
                  <ButtonLink href={ctaHref} className="mt-6 w-full">
                    {s.cta}
                  </ButtonLink>
                  <a href={tel} className="mt-3 flex items-center justify-center gap-2 py-2 text-sm font-semibold text-white/80 hover:text-white">
                    <Phone aria-hidden className="size-4" /> or call {settings.contactPhone}
                  </a>
                </div>
              </div>
              <div className="rounded-[22px] border border-line bg-paper p-6">
                <p className="text-eyebrow text-muted">Service area</p>
                <p className="mt-3 text-sm leading-relaxed">{serviceAreas.join(' · ')}</p>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {s.images.length > 2 && (
        <section aria-label="Gallery" className="bg-cream pb-[clamp(4.5rem,3rem+6vw,8.5rem)]">
          <div className="container-x grid gap-4 sm:grid-cols-3">
            {s.images.map((img) => (
              <Reveal key={img.src} className="relative aspect-[4/3] overflow-hidden rounded-[18px]">
                <SafeImage src={img.src} alt={img.alt} fill sizes="(min-width:640px) 33vw, 100vw" className="object-cover" />
              </Reveal>
            ))}
          </div>
        </section>
      )}

      <section className="section-y bg-paper" aria-labelledby="more-title">
        <div className="container-x">
          <h2 id="more-title" className="text-h2">
            Explore our <span className="em-red">other services</span>
          </h2>
          <ul className="mt-12 grid gap-5 md:grid-cols-2">
            {others.map((o) => (
              <li key={o.slug}>
                <Link
                  href={`/services/${o.slug}`}
                  className="group relative flex items-center gap-6 overflow-hidden rounded-[22px] bg-ink p-4 pr-8 text-white transition-transform duration-500 ease-[var(--ease-out-expo)] hover:-translate-y-1"
                >
                  <span className="relative block aspect-square w-28 shrink-0 overflow-hidden rounded-2xl sm:w-36">
                    <SafeImage src={o.images[0]!.src} alt="" fill sizes="150px" className="object-cover transition-transform duration-700 group-hover:scale-110" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-h3">{o.name}</span>
                    <span className="mt-2 line-clamp-2 text-sm text-white/60">{o.summary}</span>
                  </span>
                  <ArrowRight aria-hidden className="size-5 shrink-0 text-red-warm transition-transform group-hover:translate-x-1" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <BookingCTA phone={settings.contactPhone} defaultService={s.type} />
    </>
  )
}
