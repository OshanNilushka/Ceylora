export interface ShowcaseDestination {
  id: number;
  name: string;
  district: string;
  province: string;
  category: 'Cultural & Historical' | 'Hill Country' | 'Beach' | 'Wildlife';
  bestTime: string;
  description: string;
  imageUrl: string;
  altText: string;
  highlight: string;
}

export interface ShowcaseHotel {
  id: number;
  name: string;
  location: string;
  district: string;
  pricePerNightLkr: number;
  rating: number;
  reviewCount: number;
  description: string;
  imageUrl: string;
  altText: string;
  amenities: string[];
}

export interface ShowcaseTour {
  id: number;
  title: string;
  region: string;
  duration: string;
  departsFrom: string;
  priceLkr: number;
  priceLabel: string;
  rating: number;
  maxGuests: number;
  description: string;
  highlights: string[];
  imageUrl: string;
  altText: string;
  keywords: string[];
}

export interface ShowcaseGuide {
  id: number;
  name: string;
  serviceArea: string;
  languages: string[];
  experience: string;
  dailyRateLkr: number;
  rating: number;
  bio: string;
  imageUrl: string;
  altText: string;
}

export interface ShowcaseReview {
  id: number;
  author: string;
  country: string;
  serviceType: 'Hotel Stay' | 'Guided Tour' | 'Local Guide';
  serviceName: string;
  rating: number;
  comment: string;
  dateLabel: string;
}

export const LKR_PER_USD = 300;

export const SHOWCASE_DESTINATIONS: ShowcaseDestination[] = [
  {
    id: 1,
    name: 'Sigiriya Rock Fortress',
    district: 'Matale',
    province: 'Central Province',
    category: 'Cultural & Historical',
    bestTime: 'Jan – Apr & Jul – Sep',
    description:
      'Ancient 5th-century rock citadel and UNESCO World Heritage site rising dramatically above emerald jungle canopy.',
    imageUrl: '/images/sigiriya.jpg',
    altText: 'Sigiriya Rock Fortress rising above misty jungle at sunrise in Matale, Sri Lanka',
    highlight: 'UNESCO Heritage',
  },
  {
    id: 2,
    name: 'Ella Nine Arches Bridge',
    district: 'Badulla',
    province: 'Uva Province',
    category: 'Hill Country',
    bestTime: 'Jan – May',
    description:
      'Iconic stone railway viaduct framed by lush terraced tea plantations, cloud forests, and scenic hill trails.',
    imageUrl: '/images/ella-nine-arches.jpg',
    altText: 'Blue hill-country train crossing Nine Arches Bridge in Ella surrounded by tea estates',
    highlight: 'Scenic Rail & Tea Hills',
  },
  {
    id: 3,
    name: 'Mirissa Coast & Coconut Tree Hill',
    district: 'Matara',
    province: 'Southern Province',
    category: 'Beach',
    bestTime: 'Nov – Apr',
    description:
      'Golden southern coastline famed for palm-fringed headlands, warm surf breaks, and seasonal blue whale watching.',
    imageUrl: '/images/mirissa-beach.jpg',
    altText: 'Coconut palm headland and turquoise waves at Mirissa Beach at sunset',
    highlight: 'Whale Watching & Surf',
  },
  {
    id: 4,
    name: 'Yala National Park',
    district: 'Hambantota',
    province: 'Southern Province',
    category: 'Wildlife',
    bestTime: 'Feb – Jul',
    description:
      'Sri Lanka’s premier wildlife sanctuary of coastal lagoons and dry-zone forests home to elephants and leopards.',
    imageUrl: '/images/yala-safari.jpg',
    altText: 'Wild Sri Lankan elephant walking beside a sunlit lagoon in Yala National Park',
    highlight: 'Big Game Safari',
  },
  {
    id: 5,
    name: 'Galle Dutch Fort',
    district: 'Galle',
    province: 'Southern Province',
    category: 'Cultural & Historical',
    bestTime: 'Dec – Apr',
    description:
      'Centuries-old coastal fortress with cobbled lanes, oceanfront ramparts, artisan cafés, and the historic lighthouse.',
    imageUrl: '/images/galle-fort.jpg',
    altText: 'Galle Dutch Fort coastal ramparts and white lighthouse at golden sunset',
    highlight: 'Coastal Heritage',
  },
];

export const SHOWCASE_HOTELS: ShowcaseHotel[] = [
  {
    id: 1,
    name: 'Ceylora Misty Ridge Eco-Resort',
    location: 'Ella, Badulla',
    district: 'Badulla',
    pricePerNightLkr: 38500,
    rating: 4.9,
    reviewCount: 142,
    description:
      'Teak-and-stone hillside villas with an infinity pool overlooking misty tea estates and valley sunrises.',
    imageUrl: '/images/boutique-hotel.jpg',
    altText: 'Luxury Sri Lankan eco-resort villas and turquoise infinity pool overlooking tea hills',
    amenities: ['Infinity Pool', 'Tea Valley View', 'Organic Breakfast', 'Free Wi-Fi'],
  },
  {
    id: 2,
    name: 'Fort Rampart Boutique Suites',
    location: 'Galle Fort, Galle',
    district: 'Galle',
    pricePerNightLkr: 44000,
    rating: 4.8,
    reviewCount: 98,
    description:
      'Restored colonial heritage manor steps away from the southern ocean ramparts and historic Galle Lighthouse.',
    imageUrl: '/images/galle-fort.jpg',
    altText: 'Historic Galle Fort ramparts and coastal sunset view near boutique hotel',
    amenities: ['Ocean Terrace', 'Heritage Courtyard', 'Airport Transfer', 'Fine Dining'],
  },
  {
    id: 3,
    name: 'Palm Cove Ocean Retreat',
    location: 'Mirissa, Matara',
    district: 'Matara',
    pricePerNightLkr: 29500,
    rating: 4.7,
    reviewCount: 116,
    description:
      'Beachfront tropical retreat nestled beneath swaying coconut palms with direct access to golden sands.',
    imageUrl: '/images/mirissa-beach.jpg',
    altText: 'Palm-fringed beachfront sunset at Mirissa southern coast',
    amenities: ['Beachfront', 'Surf Board Hire', 'Sunset Deck', 'Whale Tour Desk'],
  },
];

export const SHOWCASE_TOURS: ShowcaseTour[] = [
  {
    id: 1,
    title: 'Sigiriya and Pidurangala Rock TOUR',
    region: 'Matale & Cultural Triangle',
    duration: '10 to 12 hours',
    departsFrom: 'Colombo, Sri Lanka',
    priceLkr: 15500,
    priceLabel: 'From LKR 15,500',
    rating: 4.9,
    maxGuests: 8,
    description:
      'Climb Sigiriya Rock Fortress and Pidurangala at sunrise with panoramic jungle views and a licensed local guide.',
    highlights: ['Sunrise summit hike', 'UNESCO palace water gardens', 'Authentic Sri Lankan lunch'],
    imageUrl: '/images/sigiriya.jpg',
    altText: 'Sigiriya Rock Fortress rising above misty jungle canopy at sunrise',
    keywords: ['sigiriya', 'pidurangala', 'matale', 'rock', 'fortress', 'heritage', 'colombo'],
  },
  {
    id: 2,
    title: 'Sigiriya Rock Fortress & Dambulla Cave Tour',
    region: 'Sigiriya & Dambulla',
    duration: '9 to 12 hours',
    departsFrom: 'Sigiriya, Sri Lanka',
    priceLkr: 16800,
    priceLabel: 'From LKR 16,800',
    rating: 4.8,
    maxGuests: 10,
    description:
      'Explore the UNESCO Lion Rock palace ruins followed by the ancient painted cave sanctuaries of Dambulla.',
    highlights: ['Lion Gate & fresco gallery', 'Dambulla Golden Temple caves', 'Spice garden walk'],
    imageUrl: '/images/hero-sri-lanka.jpg',
    altText: 'Golden hour panoramic view over Sri Lankan emerald hills and coast',
    keywords: ['sigiriya', 'dambulla', 'cave', 'temple', 'cultural', 'unesco'],
  },
  {
    id: 3,
    title: 'Ella Nine Arches & Tea Estate Rail TOUR',
    region: 'Kandy to Ella',
    duration: '2 Days / 1 Night',
    departsFrom: 'Kandy, Sri Lanka',
    priceLkr: 28500,
    priceLabel: 'From LKR 28,500',
    rating: 4.9,
    maxGuests: 6,
    description:
      'Ride the iconic blue train through misty tea hills, cross Nine Arches Bridge, and taste pure Ceylon tea.',
    highlights: ['Scenic reserved rail seats', 'Nine Arches Bridge walk', 'Ceylon tea tasting'],
    imageUrl: '/images/ella-nine-arches.jpg',
    altText: 'Scenic blue train crossing Ella Nine Arches Bridge in tea hills',
    keywords: ['ella', 'nine arches', 'train', 'tea', 'kandy', 'hill country'],
  },
  {
    id: 4,
    title: 'Yala Golden Hour Wildlife Safari TOUR',
    region: 'Hambantota',
    duration: '8 to 10 hours',
    departsFrom: 'Tissamaharama, Sri Lanka',
    priceLkr: 24500,
    priceLabel: 'From LKR 24,500',
    rating: 4.9,
    maxGuests: 6,
    description:
      'Guided 4x4 game drives tracking wild Sri Lankan elephants, coastal lagoons, peacocks, and elusive leopards.',
    highlights: ['Private 4x4 safari jeep', 'Experienced naturalist tracker', 'Coastal lagoon stop'],
    imageUrl: '/images/yala-safari.jpg',
    altText: 'Wild elephant beside a sunlit lagoon in Yala National Park',
    keywords: ['yala', 'safari', 'elephant', 'leopard', 'wildlife', 'hambantota'],
  },
  {
    id: 5,
    title: 'Galle Fort & Mirissa Sunset Coast TOUR',
    region: 'Galle & Mirissa',
    duration: '8 to 10 hours',
    departsFrom: 'Galle, Sri Lanka',
    priceLkr: 19000,
    priceLabel: 'From LKR 19,000',
    rating: 4.8,
    maxGuests: 8,
    description:
      'Walk Galle Dutch Fort’s colonial ramparts and lighthouse before catching sunset over Coconut Tree Hill in Mirissa.',
    highlights: ['Galle Lighthouse & ramparts', 'Artisan street walk', 'Mirissa sunset viewpoint'],
    imageUrl: '/images/galle-fort.jpg',
    altText: 'Galle Dutch Fort and lighthouse overlooking turquoise ocean at sunset',
    keywords: ['galle', 'fort', 'mirissa', 'beach', 'sunset', 'south', 'coast'],
  },
];

export const SHOWCASE_GUIDES: ShowcaseGuide[] = [
  {
    id: 1,
    name: 'Kasun Perera',
    serviceArea: 'Kandy, Nuwara Eliya & Ella',
    languages: ['English', 'Sinhala', 'German'],
    experience: '8 years · National Tourist Guide',
    dailyRateLkr: 14500,
    rating: 4.9,
    bio: 'Specialist in Sri Lankan hill-country hikes, Ceylon tea heritage, and scenic railway itineraries.',
    imageUrl: '/images/local-guide-tour.jpg',
    altText: 'Sri Lankan local tour guide leading travellers along a misty tea plantation trail',
  },
  {
    id: 2,
    name: 'Nimali Fernando',
    serviceArea: 'Galle, Mirissa & Yala',
    languages: ['English', 'Sinhala', 'French'],
    experience: '6 years · Coastal & Wildlife Specialist',
    dailyRateLkr: 16000,
    rating: 4.9,
    bio: 'Passionate wildlife tracker and southern heritage storyteller offering personalized coastal and safari tours.',
    imageUrl: '/images/yala-safari.jpg',
    altText: 'Wildlife safari landscape in Yala National Park, southern Sri Lanka',
  },
];

export const SHOWCASE_REVIEWS: ShowcaseReview[] = [
  {
    id: 1,
    author: 'Elena M.',
    country: 'Germany',
    serviceType: 'Guided Tour',
    serviceName: 'Sigiriya and Pidurangala Rock TOUR',
    rating: 5,
    comment:
      'Having destinations, verified guides, and booking confirmations in one place made our two-week Sri Lanka trip effortless.',
    dateLabel: 'Verified Booking · Recent',
  },
  {
    id: 2,
    author: 'Dilshan R.',
    country: 'Colombo, Sri Lanka',
    serviceType: 'Hotel Stay',
    serviceName: 'Ceylora Misty Ridge Eco-Resort',
    rating: 5,
    comment:
      'Booked a weekend hill-country getaway in Ella. The owner confirmed quickly and the infinity pool view over the tea valley was unforgettable.',
    dateLabel: 'Verified Booking · Recent',
  },
  {
    id: 3,
    author: 'Sophie & Liam',
    country: 'United Kingdom',
    serviceType: 'Local Guide',
    serviceName: 'Kasun Perera · Hill Country Guide',
    rating: 5,
    comment:
      'Kasun knew the quietest tea trails and best Nine Arches viewpoints. Booking a licensed local guide directly through Ceylora felt completely transparent.',
    dateLabel: 'Verified Booking · Recent',
  },
];
