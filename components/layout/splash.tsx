import Image from 'next/image'
import { CityRoutes } from '@/components/ui/city-routes'
import { business } from '@/lib/content'

const TAGLINE = 'Life gets busy. Let us handle the details.'

// Total length in ms. Must match the CSS timeline in globals.css: --splash-out (2.6s) + iris delay (0.15s) + iris (0.7s).
const TOTAL_MS = 3450
const SKIP_FADE_MS = 400

// First-touch traffic source for inquiry reporting: a category only (utm_source, ad click id or referrer site), never a URL.
// Kept in sessionStorage and sent with the quote form.
const SOURCE = `try{if(!sessionStorage.getItem('tcc-src')){var q=new URLSearchParams(location.search),u=q.get('utm_source'),h='';try{h=document.referrer?new URL(document.referrer).hostname:''}catch(e){}var s=u?u.toLowerCase().replace(/[^a-z0-9._-]/g,'').slice(0,40):q.get('gclid')?'google-ads':q.get('fbclid')?'facebook':!h||h===location.hostname?'direct':/(^|\\.)google\\./.test(h)?'google':/(^|\\.)bing\\./.test(h)?'bing':/facebook\\.|(^|\\.)fb\\./.test(h)?'facebook':/instagram\\./.test(h)?'instagram':'referral';sessionStorage.setItem('tcc-src',s)}}catch(e){}`

// Runs before first paint: shows the splash once per session, never for reduced-motion users, without JS,
// or on the quote and contact pages (those show their form straight away).
// Click, tap or Escape skips it with a short fade; it removes itself after the sequence.
const SCRIPT = `${SOURCE};(function(){try{var d=document.documentElement;if(sessionStorage.getItem('tcc-splash')||matchMedia('(prefers-reduced-motion: reduce)').matches)return;sessionStorage.setItem('tcc-splash','1');if(/^\\/(booking|contact)(\\/|$)/.test(location.pathname))return;d.dataset.splash='on';var done=function(){d.dataset.splash='done';delete d.dataset.splashSkip};var skip=function(){if(d.dataset.splash!=='on'||d.dataset.splashSkip)return;d.dataset.splashSkip='';setTimeout(done,${SKIP_FADE_MS})};setTimeout(done,${TOTAL_MS});addEventListener('keydown',function(e){if(e.key==='Escape')skip()});document.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('#tcc-splash'))skip()})}catch(e){}})()`

const ticks = Array.from({ length: 12 }, (_, i) => i * 30)

export function Splash() {
  let n = 0
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />
      <div id="tcc-splash" className="grain">
        <CityRoutes tone="dark" className="splash-grid" />

        {/* Usable from the first frame: tapping either one also skips the intro. */}
        <div className="splash-actions">
          <a href={`tel:+1${business.phone.replace(/\D/g, '')}`} className="splash-action">
            Call {business.phone}
          </a>
          <a href="/booking" className="splash-action splash-action-primary">
            Request a Quote
          </a>
        </div>

        <div className="splash-stage" aria-hidden>
          <svg className="splash-clock" viewBox="0 0 200 200" fill="none">
            <circle cx="100" cy="100" r="78" stroke="rgb(255 255 255 / 0.06)" strokeWidth="1" />
            {ticks.map((a, i) => (
              <g key={a} transform={`rotate(${a} 100 100)`}>
                <line
                  className="splash-tick"
                  style={{ ['--i' as string]: i }}
                  x1="100"
                  y1="30"
                  x2="100"
                  y2={a % 90 === 0 ? 44 : 38}
                  stroke={a % 90 === 0 ? '#ffffff' : 'rgb(255 255 255 / 0.45)'}
                  strokeWidth={a % 90 === 0 ? 2.4 : 1.6}
                  strokeLinecap="round"
                />
              </g>
            ))}
            <path className="splash-arc" d="M100 12 A88 88 0 1 1 33 43" stroke="#e44442" strokeWidth="5" strokeLinecap="round" pathLength={1} />
            <path className="splash-arrow" d="M20 34 L33 43 L40 28" stroke="#e44442" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            <line className="splash-hour" x1="100" y1="100" x2="100" y2="66" stroke="#e44442" strokeWidth="5" strokeLinecap="round" />
            <line className="splash-minute" x1="100" y1="100" x2="100" y2="46" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
            <circle cx="100" cy="100" r="6" fill="#e44442" />
          </svg>

          <Image className="splash-logo" src="/images/brand/logo-on-dark.png" alt="" width={900} height={498} sizes="340px" loading="eager" />

          <p className="splash-tagline">
            {TAGLINE.split(' ').map((word, w) => (
              <span key={w} className="splash-word">
                {[...word].map((ch) => (
                  <span key={n} className="splash-char" style={{ ['--i' as string]: n++ }}>
                    {ch}
                  </span>
                ))}
              </span>
            ))}
          </p>
        </div>

        <div className="splash-meta" aria-hidden>
          <span>Moving · Deliveries · Tasks &amp; Errands</span>
          <span className="splash-skip">Tap or click to skip</span>
          <span className="splash-count" />
        </div>
        <div className="splash-progress" aria-hidden>
          <span />
        </div>
        <div className="splash-ring" aria-hidden />
      </div>
    </>
  )
}
