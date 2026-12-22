// Source-controlled business content. Verified against https://www.theconvenientconcierge.ca/
// Not editable from the admin portal by design.

export const business = {
  name: 'The Convenient Concierge',
  tagline: 'Deliveries, Moving, Tasks & Errands',
  promise: 'Life gets busy. Let us handle the details.',
  phone: '647-457-5252',
  email: 'info@theconvenientconcierge.ca',
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.theconvenientconcierge.ca',
  // Profile URLs taken from the client's existing website header/footer.
  social: [
    { label: 'Facebook', href: 'https://www.facebook.com/The-Convenient-Concierge-105434161244397/' },
    { label: 'Instagram', href: 'https://www.instagram.com/theconvenientconcierge/' },
  ],
} as const

export const serviceAreas = [
  'Downtown Toronto',
  'Liberty Village',
  'Parkdale',
  'Roncesvalles',
  'The Junction Triangle',
  'High Park',
  'Bloor West Village',
  'The Kingsway',
  'Etobicoke',
  'Humber Bay Shores',
  'Mississauga',
] as const

/** One consistent summary of the service area (client-confirmed 2026-11-13: all of Mississauga plus the surrounding GTA). */
export const areaSummary = 'Toronto, Etobicoke, Mississauga and the surrounding GTA'

export const serviceTypes = ['moving', 'delivery', 'tasks', 'junk'] as const
export type ServiceType = (typeof serviceTypes)[number]

export type Service = {
  type: ServiceType
  slug: string
  name: string
  shortName: string
  icon: 'moving' | 'delivery' | 'tasks' | 'junk' | 'office' | 'labour'
  /** Hero eyebrow and two-part title (second part in red). */
  eyebrow: string
  heroTitle: [string, string]
  /** Main button target; defaults to the booking form for this service type. */
  ctaHref?: string
  /** Extra content sections shown under the service list. */
  sections?: { heading: string; body: string }[]
  rates?: { title: string; intro: string; rows: { crew: string; rate: string; minimum: string }[] }
  /** Replaces the default "no fixed prices" line in the sidebar. */
  priceNote?: string
  /** Shortcuts to the most-asked-for jobs, shown near the top of the page. */
  quickLinks?: { href: string; label: string }[]
  /** Blog posts whose slug contains this word are linked from this page (and back). */
  articleKeyword?: string
  summary: string
  /** Hero paragraph on the service page, when it differs from the shared summary. */
  heroLead?: string
  intro?: string
  /** Client-authored page: skip the bullet list, repeat the CTA after the last section. */
  hideList?: boolean
  items: string[]
  /** Short labels for the services overview, when an item is too long to scan. */
  highlights?: string[]
  benefits?: string[]
  notice?: string
  cta: string
  cardCta: string
  images: { src: string; alt: string }[]
  seo: { title: string; description: string }
  /** H2 above the service list on the service page. */
  listHeading: string
  /** Contextual link to a related service page. */
  related: { slug: string; label: string }
}

export const services: Service[] = [
  {
    type: 'moving',
    slug: 'moving',
    name: 'Moving',
    shortName: 'Moving',
    icon: 'moving',
    eyebrow: 'Moving services',
    heroTitle: ['Moving, ', 'minus the stress.'],
    quickLinks: [
      { href: '/booking?service=moving&move=new-address', label: 'Small and single-item moves' },
      { href: '/booking?service=moving&move=same-building', label: 'Same-building condo moves' },
      { href: '/services/labour-only-moving', label: 'Labour only: we load your truck' },
      { href: '/services/office-moving', label: 'Office moves' },
      { href: '/services/junk-removal', label: 'Junk removal' },
    ],
    summary:
      'Toronto moving services for homes, condos, apartments and offices. From small and single-item moves to full relocations, we load, unload, wrap and protect your furniture, and take care of assembly and disassembly.',
    intro:
      "Whether you're moving a house, condo, apartment or office, we handle the heavy lifting. As condo movers and small movers in Toronto and Etobicoke, we wrap and protect your furniture, take it apart and put it back together, and move appliances and heavy items. Need movers without a truck? Our movers-only service covers loading and unloading. We also handle storage moves, furniture staging for real-estate brokerages and junk removal. We're based in High Park and serve Toronto and the GTA.",
    items: [
      'Residential, condo and apartment moves',
      'Small moves and single-item moves',
      'Same-building moves between units or floors',
      'Movers-only services, including loading and unloading',
      'Furniture wrapping and protection',
      'Furniture assembly and disassembly',
      'Storage moves and furniture staging',
      'Office moves and heavy-item moving',
      'Furniture and appliance moves',
      'Junk removal',
    ],
    notice: 'Furniture assembly and disassembly are included in our moving services.',
    cta: 'Request a Moving Quote',
    cardCta: 'Explore Moving',
    images: [
      { src: '/images/services/moving-team.jpg', alt: 'Two movers carefully carrying a wrapped armchair through a bright home' },
      { src: '/images/services/moving-boxes.jpg', alt: 'Packed moving boxes, a rolled rug and a floor lamp ready in an empty room' },
    ],
    seo: {
      title: 'Toronto Moving Services: Condo, Small & Office Movers',
      description:
        'Condo, apartment, small and office moves in Toronto, Etobicoke, Mississauga and the GTA. Movers-only loading, furniture assembly, staging and storage moves.',
    },
    listHeading: 'Our Toronto moving services',
    related: { slug: 'pick-up-delivery', label: 'Moving just one item? See furniture pickup and delivery' },
  },
  {
    type: 'delivery',
    slug: 'pick-up-delivery',
    name: 'Pick-up & Delivery',
    shortName: 'Delivery',
    icon: 'delivery',
    eyebrow: 'Pick-up & delivery',
    heroTitle: ['We pick it up. ', 'We bring it to you.'],
    quickLinks: [
      { href: '/booking?service=delivery', label: 'Single-item delivery' },
      { href: '/booking?service=delivery', label: 'Facebook Marketplace pickup' },
      { href: '/booking?service=delivery', label: 'IKEA and store pickups' },
    ],
    summary:
      "Furniture pickup and delivery across Toronto and the GTA. We collect Facebook Marketplace finds, IKEA and retail purchases, appliances and large, bulky items you can't easily move yourself, and handle corporate and event deliveries.",
    intro:
      "Bought something that won't fit in your car? The Convenient Concierge picks up furniture, appliances and other large or bulky items from Facebook Marketplace sellers, IKEA, big-box and curbside retail stores, and delivers them to your home or office across Toronto and the GTA. It's the simple way to get Facebook Marketplace delivery in Toronto without borrowing a truck. We're based in High Park and serve Toronto and the GTA.",
    items: [
      'Furniture pickup and delivery',
      'Facebook Marketplace purchases',
      'IKEA and retail store pickups',
      'Appliance pickup and delivery',
      'Corporate deliveries',
      'Event deliveries',
      'Large and bulky-item transportation',
      'Private deliveries',
      'Out-of-town deliveries',
      'Construction materials',
      'Garden centre pickups',
      'Donations pick-up and drop-off',
      'Penguin pick-ups',
      'Propane tanks',
    ],
    cta: 'Submit a Pickup / Delivery Request',
    cardCta: 'Explore Delivery',
    images: [
      { src: '/images/services/delivery-handoff.jpg', alt: 'A parcel being handed over at a front door' },
      { src: '/images/services/delivery-parcel.jpg', alt: 'A courier holding a sealed cardboard parcel' },
    ],
    seo: {
      title: 'Furniture Pickup & Delivery in Toronto',
      description:
        'Furniture pickup and delivery in Toronto, plus Facebook Marketplace delivery, IKEA and retail pickups, appliances, bulky items, and corporate and event deliveries.',
    },
    listHeading: 'Furniture pickup and delivery services',
    related: { slug: 'moving', label: 'Moving a whole home or condo? See our Toronto moving services' },
  },
  {
    type: 'tasks',
    slug: 'tasks-errands',
    name: 'Tasks & Errands',
    shortName: 'Tasks & Errands',
    icon: 'tasks',
    eyebrow: 'Tasks & errands concierge',
    heroTitle: ['Tasks & Errands Services in Toronto – ', 'Let Us Take Care of Your To-Do List'],
    summary:
      'From shopping and grocery runs to gift purchases and everyday errands, we take care of the tasks that fill up your day.',
    // Client-supplied wording: keep verbatim.
    heroLead:
      'Life gets busy, and sometimes there simply aren’t enough hours in the day. The Convenient Concierge provides reliable, personalized tasks and errands services throughout Toronto and the GTA. Whether you need shopping completed, items picked up, help around your home, or assistance with a special request, we’re here to make your day easier.',
    intro:
      'Searching for errand services Toronto residents can rely on? As a personal concierge Toronto households and businesses can call on, we handle grocery pickup and delivery, personal shopping, gift and card purchases, store pickups and donation drop-offs, including for out-of-town clients who need something taken care of locally.',
    items: [
      'Grocery shopping and personal shopping',
      'Gift and card purchases',
      'Errand running and store pickups',
      'Donation drop-offs',
      'Assistance for out-of-town clients',
      'Personalized errands for residential and corporate customers',
      'Shop & Ship',
    ],
    benefits: ['Convenience', 'Reliability', 'Personalized Service', 'Local Expertise'],
    cta: 'Tell Us What You Need',
    cardCta: 'Explore Tasks & Errands',
    images: [
      { src: '/images/services/errands-shopping.jpg', alt: 'A hand holding colourful shopping bags in a bright shopping arcade' },
      { src: '/images/services/errands-groceries.jpg', alt: 'A grocery cart moving down a well-stocked supermarket aisle' },
      { src: '/images/services/errands-gifts.jpg', alt: 'A stack of wrapped gifts tied with ribbon' },
    ],
    seo: {
      title: 'Tasks & Errands Services in Toronto',
      description:
        'Personal concierge services in Toronto: grocery pickup and delivery, personal shopping, gift and card purchases, store pickups and donation drop-offs.',
    },
    listHeading: 'Tasks and errands we handle in Toronto',
    related: { slug: 'pick-up-delivery', label: 'Need a large purchase collected? See Facebook Marketplace delivery' },
  },
]

/** Focused pages for the jobs customers search for most. Linked from the menu and the main service pages. */
export const moreServices: Service[] = [
  {
    type: 'moving',
    slug: 'labour-only-moving',
    name: 'Labour-Only Moving',
    shortName: 'Labour only',
    icon: 'labour',
    eyebrow: 'Movers without a truck',
    heroTitle: ['Labour-Only Movers ', 'in Toronto & the GTA'],
    ctaHref: '/booking?service=moving&move=load',
    // Client-supplied wording (2026-12): keep verbatim.
    summary:
      "Need movers without a truck? The Convenient Concierge provides the crew for the heavy lifting. Hire us to load or unload a rental truck, move between units in the same building, or move furniture around your home or office. If the job needs a truck or container, you arrange it. We're based in High Park and serve Toronto and the GTA.",
    hideList: true,
    items: ['Rental truck loading and unloading', 'Portable storage container loading', 'Same-building condo and apartment moves', 'In-home furniture moving', 'Labour-only office moves'],
    rates: {
      title: 'Labour-only moving rates',
      intro: 'A two-hour minimum applies to all labour-only moves, regardless of crew size. Rates are in CAD, plus HST. A truck is not included.',
      rows: [
        { crew: '2 movers', rate: '$100/hour', minimum: '$200 + HST' },
        { crew: '3 movers', rate: '$140/hour', minimum: '$280 + HST' },
        { crew: '4 movers', rate: '$180/hour', minimum: '$360 + HST' },
      ],
    },
    priceNote: 'From $100/hour + HST for two movers. Two-hour minimum. A truck is not included.',
    sections: [
      {
        heading: 'Rental truck loading and unloading',
        body: "Already rented a U-Haul or another moving truck? Book a crew to load it, unload it, or help at both ends. We can also load or unload a portable storage container you've arranged.",
      },
      {
        heading: 'Same-building condo and apartment moves',
        body: "Moving to another unit in the same building? We can move your furniture and boxes between units or floors. You don't need to rent a truck for an in-building move.",
      },
      {
        heading: 'In-home furniture moving and heavy lifting',
        body: "You don't need a full move to book a crew. We can carry a glider upstairs, move a bar fridge to the basement, shift a sofa into another room, or clear furniture before flooring work or a renovation.",
      },
      {
        heading: 'Labour-only office moves',
        body: 'Hire a crew to move desks, chairs, and office furniture between rooms or floors without booking a truck or a full office relocation.',
      },
      {
        heading: 'Book a labour-only moving crew',
        body: "Tell us your preferred date, where you need the crew, and what you'd like moved. If you're not sure whether to book two, three, or four movers, we can help you choose.",
      },
    ],
    cta: 'Request a Labour-Only Quote',
    cardCta: 'Explore Labour-Only Moving',
    images: [
      { src: '/images/services/moving-team.jpg', alt: 'Two movers carefully carrying a wrapped armchair through a bright home' },
      { src: '/images/services/moving-boxes.jpg', alt: 'Packed moving boxes, a rolled rug and a floor lamp ready in an empty room' },
    ],
    seo: {
      title: 'Toronto Labour-Only Movers',
      description:
        'Hire movers without a truck in Toronto and the GTA for rental truck loading, same-building moves, and furniture moving. From $100/hour + HST. Two-hour minimum.',
    },
    listHeading: 'What a labour-only crew can do',
    related: { slug: 'moving', label: 'Need a truck as well? See our full moving services' },
  },
  {
    type: 'moving',
    slug: 'office-moving',
    name: 'Office Moving',
    shortName: 'Office moves',
    icon: 'office',
    eyebrow: 'Office moving',
    heroTitle: ['Office moves, ', 'planned around your business.'],
    ctaHref: '/contact',
    summary:
      'Office relocations, room-to-room and floor-to-floor moves across Toronto and the GTA. We dismantle and reassemble workstations, coordinate building access and keep your team working.',
    intro:
      "Moving an office is about more than furniture. We plan the move with you, coordinate with your building, and take desks and workstations apart and put them back together so your team can get back to work. We're based in High Park and serve Toronto and the GTA.",
    items: [
      'Full office relocations',
      'Room-to-room and floor-to-floor moves',
      'Workstation dismantling and reassembly',
      'Desks, chairs, filing cabinets and boardroom furniture',
      'Building access, elevator and loading dock coordination',
      'Equipment reconnected as agreed',
    ],
    sections: [
      {
        heading: 'Start with a walkthrough',
        body: 'Every office is different. We walk through the space with you, note what is moving, check access at both ends and agree the timing before we quote.',
      },
      {
        heading: 'Building access, handled',
        body: 'We coordinate elevator bookings, loading docks and certificates of insurance with property management at both buildings, so the move runs on schedule.',
      },
      {
        heading: 'Equipment and IT',
        body: 'We disconnect, move and reconnect equipment as agreed with you. Your IT team or provider handles networks, servers and software.',
      },
    ],
    priceNote: 'Every office is different. We quote after a walkthrough.',
    articleKeyword: 'office',
    cta: 'Request an office walkthrough',
    cardCta: 'Explore Office Moving',
    images: [
      { src: '/images/services/moving-boxes.jpg', alt: 'Packed moving boxes ready to move' },
      { src: '/images/services/moving-team.jpg', alt: 'Two movers carefully carrying wrapped furniture' },
    ],
    seo: {
      title: 'Office Movers in Toronto',
      description:
        'Office relocations and floor-to-floor moves in Toronto and the GTA. Workstation dismantling and reassembly, and building access coordination. Book a walkthrough.',
    },
    listHeading: 'Our office moving services',
    related: { slug: 'labour-only-moving', label: 'Only need a crew to move furniture between floors? See labour-only moving' },
  },
  {
    type: 'junk',
    slug: 'junk-removal',
    name: 'Junk Removal',
    shortName: 'Junk removal',
    icon: 'junk',
    eyebrow: 'Junk removal',
    heroTitle: ['Junk removal, ', 'without the hassle.'],
    summary:
      'Furniture removal, downsizing and office clear-outs across Toronto and the GTA. Send photos and we quote a flat price up front.',
    intro:
      "Clearing out an old sofa, downsizing a home or emptying an office? Send us photos and a few details and we'll quote a flat price up front. We donate or recycle what we can. We're based in High Park and serve Toronto and the GTA.",
    items: [
      'Furniture removal',
      'Mattress and appliance removal',
      'Downsizing and estate clear-outs',
      'Office and storage clear-outs',
      'Items donated or recycled where possible',
    ],
    sections: [
      {
        heading: 'How it works',
        body: 'Tell us what needs to go, roughly how many items, where they are and how we get to them, and when you need it done. Photos help us quote accurately. We confirm a flat price before we book.',
      },
      {
        heading: 'Same-day and next-day pickups',
        body: 'Same-day and next-day removal is often possible, subject to availability.',
      },
      {
        heading: 'What we cannot take',
        body: 'We do not take hazardous waste, chemicals, paint, fuel or similar materials. If you have an unusual item, mention it in your request and we will confirm before booking.',
      },
    ],
    priceNote: 'A flat price quoted up front, based on your photos and details.',
    cta: 'Request a Junk Removal Quote',
    cardCta: 'Explore Junk Removal',
    images: [
      { src: '/images/services/moving-boxes.jpg', alt: 'Boxes and household items ready to be cleared' },
      { src: '/images/services/moving-team.jpg', alt: 'Two movers carrying furniture' },
    ],
    seo: {
      title: 'Junk Removal in Toronto',
      description:
        'Furniture removal, downsizing and office clear-outs in Toronto and the GTA. Flat price quoted up front. We donate or recycle what we can.',
    },
    listHeading: 'What we remove',
    related: { slug: 'moving', label: 'Moving as well? See our Toronto moving services' },
  },
]

export const allServices = [...services, ...moreServices]
/** One entry per bookable service type, in form order. */
export const bookableServices = serviceTypes.map((t) => allServices.find((s) => s.type === t)!)

export const getService = (slug: string) => allServices.find((s) => s.slug === slug)
export const serviceByType = (type: string) => bookableServices.find((s) => s.type === type)

export const organisations = [
  'Recipe Unlimited Corporation',
  'George Brown College',
  'The Bentway',
  'M&M Food Market',
  'Lerners LLP',
  'Code 8 Part 2 Productions Inc',
  'Ontario Science Centre',
  'Restaurant Associates Canada',
  'Kabin 247',
  'Gilmore Property Group',
  'The Christine Cowern Real Estate Team',
  'The World Winery Inc',
  'Glucksteinhome Inc',
  'Kate Duncan Design Inc',
  'Baxter Media',
  'Compass Group-Canada',
  'Robb & Company',
  'Mimi Pineau Design',
  'Kirki Press LTD',
  'Spoke Alliance Inc',
  'Sutton Group Quantum Realty Inc',
  'XO Bisous',
  'Achev',
  'Coolican & Company',
  'DJK Construction Management',
  'Maxi Mind Learning',
  'Nijma M Fine Jewelry Inc',
] as const

export const about = {
  intro:
    'We are your customer service specialists when it comes to delivery, tasks & errands, moving and completing errands you need done around your home or office.',
  story: [
    'Here at The Convenient Concierge we understand how busy life gets at home and work. We also understand, now more than ever, the importance of knowing and trusting the people around you.',
    "For this reason our professional, customer service-based concierges build strong relationships with our clients to ensure you know what you're getting each and every time. This allows us to better understand your specific needs and fulfill them to your exact expectations.",
    'We shop, move, or pick up & pay for, and deliver anything you need, and we get those items to you when you need them.',
  ],
  promise:
    'The Convenient Concierge promises to exceed your expectations at every turn, completing tasks promptly, saving you money and, ultimately, saving you the most valuable commodity of all: time.',
  anywhere:
    'We will go anywhere to get you the items you need for work or home. We will do anything you require. Just contact us and we will get it done.',
  clients: 'We serve both corporate and residential clients.',
}

export const trustPoints = [
  { icon: 'building', title: 'Residential & Corporate', text: 'Homes, condos, offices and events' },
  { icon: 'heart', title: 'Personalized Attention', text: 'Built around your exact needs' },
  { icon: 'clock', title: 'Convenience & Reliability', text: 'Handled promptly, every time' },
  { icon: 'pin', title: 'Toronto & Nearby', text: 'Toronto, Etobicoke, Mississauga & the GTA' },
] as const

export const navLinks = [
  { href: '/', label: 'Home' },
  { href: '/services', label: 'Services' },
  { href: '/about', label: 'About Us' },
  { href: '/testimonials', label: 'Testimonials' },
  { href: '/blog', label: 'Blogs' },
  { href: '/faq', label: 'FAQ' },
  { href: '/contact', label: 'Contact' },
] as const

// Verified FAQ content. Seeded into MongoDB by `npm run seed`; also used as the fallback when the database is unreachable.
export const defaultFaqs = [
  {
    question: 'What services does The Convenient Concierge provide?',
    answer:
      'We offer three types of service: Moving, Pick-up & Delivery, and Tasks & Errands. That covers everything from home, condo and office moves to marketplace pickups, corporate deliveries, grocery runs, gift purchases and everyday errands.',
  },
  {
    question: 'Do you serve both residential and corporate customers?',
    answer:
      'Yes. We work with residential clients and with businesses, including corporate, private and event deliveries and office furniture moves.',
  },
  {
    question: 'Which areas do you service?',
    answer: `We service ${serviceAreas.slice(0, -1).join(', ')} and ${serviceAreas.at(-1)}, plus the surrounding GTA. Out-of-town deliveries are also available. Get in touch with the details and we will let you know.`,
  },
  {
    question: 'Do you provide moving assistance for smaller moves?',
    answer:
      'Yes. Alongside home, condo, apartment and office moves we handle small moves, single-item moves, heavy items, furniture and appliances, and movers-only services for loading and unloading.',
  },
  {
    question: 'Can you collect marketplace purchases?',
    answer:
      'Yes. We pick up purchases from Facebook Marketplace, IKEA, big-box stores, curbside retail and more, and deliver them to you.',
  },
  {
    question: 'Can you assist with grocery shopping and errands?',
    answer:
      'Absolutely. We handle groceries, shopping at any store, gift and card purchases, shop & ship and other everyday errands, including for clients who are out of town.',
  },
  {
    question: 'Do you offer furniture assembly or disassembly?',
    answer:
      'Yes. Furniture assembly and disassembly are part of our moving services. Let us know which items need it when you request your quote.',
  },
  {
    question: 'How do I request a delivery or moving quote?',
    answer:
      'Use our booking request form and choose Moving, Pick-up & Delivery, or Tasks & Errands. For moves, the form includes a room-by-room inventory of what you are moving. You can also call 647-457-5252 or email info@theconvenientconcierge.ca.',
  },
  {
    question: 'Do you publish fixed service prices?',
    answer:
      'Labour-only moves have published hourly rates: see our Labour-Only Moving page. Junk removal is quoted at a flat price up front. Other requests vary, so send us the details and we will contact you with a quote.',
  },
]
