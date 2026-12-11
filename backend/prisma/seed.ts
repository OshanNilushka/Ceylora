import bcrypt from 'bcryptjs';
import {
  AccountStatus,
  ApprovalStatus,
  BookingStatus,
  ModerationStatus,
  PrismaClient,
  PublishStatus,
  RoleName,
  ServiceType,
} from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  // 1. Seed all 4 RBAC roles
  const roleNames: RoleName[] = [
    RoleName.CUSTOMER,
    RoleName.HOTEL_OWNER,
    RoleName.GUIDE,
    RoleName.ADMIN,
  ];

  const roleMap = new Map<RoleName, number>();
  for (const roleName of roleNames) {
    const record = await prisma.role.upsert({
      where: { roleName },
      update: {},
      create: { roleName },
    });
    roleMap.set(roleName, record.roleId);
  }

  // 2. Seed secure demo accounts (Admin is created only via secure seed/admin process)
  const demoUsers = [
    {
      email: 'admin@ceylora.lk',
      fullName: 'Ceylora Platform Admin',
      phone: '+94 11 234 5678',
      password: 'Admin123!',
      role: RoleName.ADMIN,
    },
    {
      email: 'owner@ceylora.lk',
      fullName: 'Saman Jayasinghe',
      phone: '+94 77 441 2200',
      password: 'Owner123!',
      role: RoleName.HOTEL_OWNER,
    },
    {
      email: 'guide@ceylora.lk',
      fullName: 'Kasun Perera',
      phone: '+94 71 882 3311',
      password: 'Guide123!',
      role: RoleName.GUIDE,
    },
    {
      email: 'tourist@ceylora.lk',
      fullName: 'Elena Muller',
      phone: '+49 170 554 9021',
      password: 'Tourist123!',
      role: RoleName.CUSTOMER,
    },
  ];

  const userMap = new Map<string, number>();
  for (const u of demoUsers) {
    const existing = await prisma.user.findUnique({ where: { email: u.email } });
    if (existing) {
      userMap.set(u.email, existing.userId);
    } else {
      const passwordHash = await bcrypt.hash(u.password, 10);
      const created = await prisma.user.create({
        data: {
          email: u.email,
          fullName: u.fullName,
          phone: u.phone,
          passwordHash,
          roleId: roleMap.get(u.role)!,
          accountStatus: AccountStatus.ACTIVE,
        },
      });
      userMap.set(u.email, created.userId);
    }
  }

  // 3. Seed Published Sri Lankan Destinations & Images
  const sampleDestinations = [
    {
      name: 'Sigiriya Rock Fortress',
      description:
        'Ancient rock fortress and UNESCO World Heritage site rising above the central plains of Sri Lanka.',
      district: 'Matale',
      category: 'Cultural & Historical',
      latitude: 7.957033,
      longitude: 80.760257,
      imageUrl: '/images/sigiriya.jpg',
      altText: 'Sigiriya Rock Fortress rising above misty jungle at sunrise in Matale, Sri Lanka',
    },
    {
      name: 'Ella Nine Arches Bridge',
      description:
        'Iconic hill-country viaduct surrounded by tea plantations, cloud forests, and scenic hiking trails.',
      district: 'Badulla',
      category: 'Hill Country',
      latitude: 6.876816,
      longitude: 81.060849,
      imageUrl: '/images/ella-nine-arches.jpg',
      altText: 'Blue hill-country train crossing Nine Arches Bridge in Ella surrounded by tea estates',
    },
    {
      name: 'Mirissa Coast',
      description:
        'Southern coastal destination known for golden beaches, surfing breaks, and seasonal whale watching.',
      district: 'Matara',
      category: 'Beach',
      latitude: 5.948262,
      longitude: 80.471587,
      imageUrl: '/images/mirissa-beach.jpg',
      altText: 'Coconut palm headland and turquoise waves at Mirissa Beach at sunset',
    },
    {
      name: 'Yala National Park',
      description:
        'Renowned wildlife sanctuary in south-eastern Sri Lanka home to leopards, elephants, and coastal lagoons.',
      district: 'Hambantota',
      category: 'Wildlife',
      latitude: 6.372829,
      longitude: 81.516913,
      imageUrl: '/images/yala-safari.jpg',
      altText: 'Wild Sri Lankan elephant walking beside a sunlit lagoon in Yala National Park',
    },
    {
      name: 'Galle Dutch Fort',
      description:
        'Historic UNESCO-listed coastal fortress featuring colonial ramparts, boutique lanes, and ocean sunsets.',
      district: 'Galle',
      category: 'Cultural & Historical',
      latitude: 6.026727,
      longitude: 80.217638,
      imageUrl: '/images/galle-fort.jpg',
      altText: 'Galle Dutch Fort coastal ramparts and white lighthouse at golden sunset',
    },
  ];

  const destMap = new Map<string, number>();
  for (const item of sampleDestinations) {
    let existing = await prisma.destination.findFirst({
      where: { name: item.name },
      include: { images: true },
    });

    if (!existing) {
      existing = await prisma.destination.create({
        data: {
          name: item.name,
          description: item.description,
          district: item.district,
          category: item.category,
          latitude: item.latitude,
          longitude: item.longitude,
          status: PublishStatus.PUBLISHED,
          images: {
            create: {
              imageUrl: item.imageUrl,
              altText: item.altText,
            },
          },
        },
        include: { images: true },
      });
    } else if (existing.images.length === 0) {
      await prisma.destinationImage.create({
        data: {
          destinationId: existing.destinationId,
          imageUrl: item.imageUrl,
          altText: item.altText,
        },
      });
    }

    destMap.set(item.name, existing.destinationId);
  }

  // 4. Seed Sample Hotels & Rooms (2 APPROVED + 1 PENDING for Admin Approval Queue)
  const ownerId = userMap.get('owner@ceylora.lk')!;
  const ellaDestId = destMap.get('Ella Nine Arches Bridge')!;
  const galleDestId = destMap.get('Galle Dutch Fort')!;
  const mirissaDestId = destMap.get('Mirissa Coast')!;

  let ellaHotel = await prisma.hotel.findFirst({
    where: { name: 'Ceylora Misty Ridge Eco-Resort' },
    include: { rooms: true },
  });

  if (!ellaHotel) {
    ellaHotel = await prisma.hotel.create({
      data: {
        ownerUserId: ownerId,
        destinationId: ellaDestId,
        name: 'Ceylora Misty Ridge Eco-Resort',
        description:
          'Teak-and-stone hillside villas in Ella with a turquoise infinity pool overlooking misty tea estates.',
        address: 'Nine Arches View Road, Ella, Badulla',
        approvalStatus: ApprovalStatus.APPROVED,
        rooms: {
          create: [
            {
              roomType: 'Deluxe Tea Valley Villa',
              capacity: 2,
              pricePerNight: 38500,
              facilities: ['Infinity Pool', 'Tea Valley View', 'Organic Breakfast', 'Free Wi-Fi'],
              activeStatus: true,
            },
            {
              roomType: 'Family Cloud Forest Suite',
              capacity: 4,
              pricePerNight: 56000,
              facilities: ['Private Balcony', 'Breakfast Included', 'Airport Shuttle', 'Free Wi-Fi'],
              activeStatus: true,
            },
          ],
        },
      },
      include: { rooms: true },
    });
  }

  const galleHotelExists = await prisma.hotel.findFirst({
    where: { name: 'Fort Rampart Boutique Suites' },
  });
  if (!galleHotelExists) {
    await prisma.hotel.create({
      data: {
        ownerUserId: ownerId,
        destinationId: galleDestId,
        name: 'Fort Rampart Boutique Suites',
        description:
          'Restored colonial heritage manor inside Galle Dutch Fort steps from the ocean ramparts and lighthouse.',
        address: 'Church Street, Galle Dutch Fort, Galle',
        approvalStatus: ApprovalStatus.APPROVED,
        rooms: {
          create: [
            {
              roomType: 'Heritage Ocean Courtyard Suite',
              capacity: 3,
              pricePerNight: 44000,
              facilities: ['Ocean Terrace', 'Heritage Courtyard', 'Fine Dining', 'Free Wi-Fi'],
              activeStatus: true,
            },
          ],
        },
      },
    });
  }

  const mirissaPendingExists = await prisma.hotel.findFirst({
    where: { name: 'Palm Cove Ocean Retreat' },
  });
  if (!mirissaPendingExists) {
    await prisma.hotel.create({
      data: {
        ownerUserId: ownerId,
        destinationId: mirissaDestId,
        name: 'Palm Cove Ocean Retreat',
        description:
          'Beachfront tropical cabanas nestled under swaying coconut palms along Mirissa’s golden coast.',
        address: 'Bandaramulla Beach Road, Mirissa, Matara',
        approvalStatus: ApprovalStatus.PENDING,
        rooms: {
          create: [
            {
              roomType: 'Beachfront Palm Cabana',
              capacity: 2,
              pricePerNight: 29500,
              facilities: ['Beachfront', 'Sunset Deck', 'Surf Board Hire'],
              activeStatus: true,
            },
          ],
        },
      },
    });
  }

  // 5. Seed Approved Local Tour Guide & Tour Packages
  const guideUserId = userMap.get('guide@ceylora.lk')!;
  let guideProfile = await prisma.guide.findUnique({ where: { userId: guideUserId } });
  if (!guideProfile) {
    guideProfile = await prisma.guide.create({
      data: {
        userId: guideUserId,
        bio: 'Certified Sri Lankan national tour guide specializing in hill-country hikes, Ceylon tea heritage, and UNESCO cultural sites.',
        languages: ['English', 'Sinhala', 'German'],
        experience: '8 years · National Tourist Guide',
        serviceArea: 'Kandy, Ella & Cultural Triangle',
        dailyRate: 14500,
        profileImage: '/images/local-guide-tour.jpg',
        approvalStatus: ApprovalStatus.APPROVED,
      },
    });
  }

  const sigiriyaDestId = destMap.get('Sigiriya Rock Fortress')!;
  const yalaDestId = destMap.get('Yala National Park')!;

  const tourSeeds = [
    {
      title: 'Sigiriya and Pidurangala Rock TOUR',
      destinationId: sigiriyaDestId,
      description:
        'Climb Sigiriya Rock Fortress and Pidurangala at sunrise with panoramic jungle views and a licensed local guide.',
      duration: '10 to 12 hours',
      price: 15500,
      capacity: 8,
      meetingDetails: 'Colombo Fort / Sigiriya Entrance Gate',
      status: ApprovalStatus.APPROVED,
    },
    {
      title: 'Ella Nine Arches & Tea Estate Rail TOUR',
      destinationId: ellaDestId,
      description:
        'Scenic blue train journey through misty tea hills, Nine Arches Bridge walk, and pure Ceylon tea tasting.',
      duration: '2 Days / 1 Night',
      price: 28500,
      capacity: 6,
      meetingDetails: 'Kandy Railway Station',
      status: ApprovalStatus.APPROVED,
    },
    {
      title: 'Yala Golden Hour Wildlife Safari TOUR',
      destinationId: yalaDestId,
      description:
        'Guided 4x4 safari tracking wild Sri Lankan elephants, coastal lagoons, and elusive leopards.',
      duration: 'Full Day (4x4 Jeep)',
      price: 24500,
      capacity: 6,
      meetingDetails: 'Tissamaharama Town Centre',
      status: ApprovalStatus.PENDING,
    },
  ];

  for (const t of tourSeeds) {
    const exists = await prisma.tourPackage.findFirst({ where: { title: t.title } });
    if (!exists) {
      await prisma.tourPackage.create({
        data: {
          guideId: guideProfile.guideId,
          ...t,
        },
      });
    }
  }

  // 6. Seed 1 Sample Pending Hotel Booking & 1 Completed Tour Booking for Demo Customer
  const customerId = userMap.get('tourist@ceylora.lk')!;
  const firstRoom = ellaHotel.rooms[0];

  if (firstRoom) {
    const demoHotelRef = 'CEY-HTL-DEMO01';
    const existingBooking = await prisma.hotelBooking.findUnique({
      where: { bookingReference: demoHotelRef },
    });
    if (!existingBooking) {
      await prisma.hotelBooking.create({
        data: {
          bookingReference: demoHotelRef,
          customerId,
          roomId: firstRoom.roomId,
          checkIn: new Date('2026-12-20'),
          checkOut: new Date('2026-12-22'),
          guests: 2,
          totalAmount: 77000,
          status: BookingStatus.PENDING,
        },
      });
      await prisma.bookingStatusHistory.create({
        data: {
          bookingReference: demoHotelRef,
          serviceType: ServiceType.HOTEL,
          previousStatus: null,
          newStatus: BookingStatus.PENDING,
          changedByUserId: customerId,
          note: 'Initial demonstration booking in Ella',
        },
      });
    }
  }

  const sigiriyaTour = await prisma.tourPackage.findFirst({
    where: { title: 'Sigiriya and Pidurangala Rock TOUR' },
  });
  if (sigiriyaTour) {
    const demoTourRef = 'CEY-TUR-DEMO02';
    const existingTourBooking = await prisma.tourBooking.findUnique({
      where: { bookingReference: demoTourRef },
    });
    if (!existingTourBooking) {
      await prisma.tourBooking.create({
        data: {
          bookingReference: demoTourRef,
          customerId,
          tourId: sigiriyaTour.tourId,
          tourDate: new Date('2026-11-15'),
          guestCount: 2,
          totalAmount: 31000,
          status: BookingStatus.COMPLETED,
        },
      });
    }
  }

  // 7. Seed initial APPROVED reviews (keeps CEY-TUR-DEMO02 unreviewed for live demo review submission)
  const ellaTour = await prisma.tourPackage.findFirst({
    where: { title: 'Ella Nine Arches & Tea Estate Rail TOUR' },
  });

  const seededReviews = [
    {
      bookingReference: 'CEY-HTL-SEED-REV1',
      serviceType: ServiceType.HOTEL,
      serviceId: ellaHotel.hotelId,
      rating: 5,
      comment:
        'Unforgettable hillside stay in Ella! The infinity pool overlooking misty tea valleys and warm Sri Lankan hospitality made our trip special.',
    },
    ...(ellaTour
      ? [
          {
            bookingReference: 'CEY-TUR-SEED-REV2',
            serviceType: ServiceType.TOUR,
            serviceId: ellaTour.tourId,
            rating: 5,
            comment:
              'The blue train ride to Ella and walk across Nine Arches Bridge was seamlessly organised from start to finish.',
          },
        ]
      : []),
    {
      bookingReference: 'CEY-GDE-SEED-REV3',
      serviceType: ServiceType.GUIDE,
      serviceId: guideProfile.guideId,
      rating: 5,
      comment:
        'Kasun shared deep local history, quiet tea trails, and the best sunrise viewpoints. Booking directly on Ceylora felt completely trustworthy.',
    },
  ];

  for (const rev of seededReviews) {
    await prisma.review.upsert({
      where: { bookingReference: rev.bookingReference },
      update: {},
      create: {
        customerId,
        serviceType: rev.serviceType,
        serviceId: rev.serviceId,
        bookingReference: rev.bookingReference,
        rating: rev.rating,
        comment: rev.comment,
        moderationStatus: ModerationStatus.APPROVED,
      },
    });
  }

  console.log('Ceylora RBAC seed completed successfully.');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
