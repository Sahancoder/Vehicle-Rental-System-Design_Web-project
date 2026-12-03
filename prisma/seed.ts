import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

function addDays(base: Date, days: number): Date {
  const d = new Date(base);
  d.setUTCDate(d.getUTCDate() + days);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

async function main() {
  const adminEmail = (process.env.DEMO_ADMIN_EMAIL || 'admin@drivego.lk').toLowerCase();
  const adminPassword = process.env.DEMO_ADMIN_PASSWORD || 'AdminDG!Local2026';
  const customerEmail = (process.env.DEMO_CUSTOMER_EMAIL || 'kasun.perera@example.lk').toLowerCase();
  const customerPassword = process.env.DEMO_CUSTOMER_PASSWORD || 'CustDG!Local2026';

  const adminHash = await bcrypt.hash(adminPassword, 10);
  const customerHash = await bcrypt.hash(customerPassword, 10);

  console.log('Seeding DriveGo demonstration data...');

  // 1. Users
  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: { fullName: 'DriveGo Fleet Administrator', passwordHash: adminHash, role: 'ADMIN', status: 'ACTIVE' },
    create: {
      fullName: 'DriveGo Fleet Administrator',
      email: adminEmail,
      phone: '+94 11 245 8900',
      passwordHash: adminHash,
      role: 'ADMIN',
      status: 'ACTIVE',
    },
  });

  const customerData = [
    { fullName: 'Kasun Perera', email: customerEmail, phone: '+94 77 412 8890' },
    { fullName: 'Nimali Silva', email: 'nimali.silva@example.lk', phone: '+94 71 234 5567' },
    { fullName: 'Tharindu Fernando', email: 'tharindu.fernando@example.lk', phone: '+94 76 890 1122' },
    { fullName: 'Amaya Jayasinghe', email: 'amaya.jayasinghe@example.lk', phone: '+94 77 998 3344' },
  ];

  const customers = [];
  for (const c of customerData) {
    const user = await prisma.user.upsert({
      where: { email: c.email },
      update: { fullName: c.fullName, phone: c.phone, passwordHash: customerHash, role: 'CUSTOMER', status: 'ACTIVE' },
      create: {
        fullName: c.fullName,
        email: c.email,
        phone: c.phone,
        passwordHash: customerHash,
        role: 'CUSTOMER',
        status: 'ACTIVE',
      },
    });
    customers.push(user);
  }

  // 2. Vehicle Categories
  const categoryDefinitions = [
    { name: 'Compact & Hatchback', description: 'Fuel-efficient city hatchbacks ideal for urban commutes and short island trips.' },
    { name: 'Hybrid & Sedan', description: 'Comfortable hybrid and executive sedans suited for highway and business travel.' },
    { name: 'SUV & Crossover', description: 'Elevated ground clearance vehicles built for hill country and adventure routes.' },
    { name: 'Vans & Group Travel', description: 'Spacious multi-passenger vans for family tours, airport transfers, and excursions.' },
  ];

  const categoryMap = new Map<string, string>();
  for (const cat of categoryDefinitions) {
    const record = await prisma.vehicleCategory.upsert({
      where: { name: cat.name },
      update: { description: cat.description },
      create: cat,
    });
    categoryMap.set(cat.name, record.id);
  }

  // 3. 12 Sri Lankan Market Vehicles (rates in LKR cents: e.g. 1250000 = LKR 12,500.00/day)
  const vehiclesSeed = [
    {
      registrationNumber: 'CAB-4521',
      brand: 'Toyota',
      model: 'Prius',
      year: 2020,
      category: 'Hybrid & Sedan',
      transmission: 'AUTOMATIC',
      fuelType: 'HYBRID',
      seatingCapacity: 5,
      dailyRate: 1350000,
      securityDeposit: 2500000,
      imageUrl: '/images/toyota-prius.jpg',
      status: 'ACTIVE',
      description: 'Reliable Toyota Prius hybrid sedan offering smooth city driving and superior fuel economy across Sri Lanka.',
    },
    {
      registrationNumber: 'CBE-7812',
      brand: 'Toyota',
      model: 'Aqua',
      year: 2019,
      category: 'Compact & Hatchback',
      transmission: 'AUTOMATIC',
      fuelType: 'HYBRID',
      seatingCapacity: 5,
      dailyRate: 1050000,
      securityDeposit: 2000000,
      imageUrl: '/images/toyota-aqua.jpg',
      status: 'ACTIVE',
      description: 'Agile Toyota Aqua hybrid hatchback with compact parking dimensions and low fuel consumption.',
    },
    {
      registrationNumber: 'CBF-2034',
      brand: 'Toyota',
      model: 'Corolla',
      year: 2021,
      category: 'Hybrid & Sedan',
      transmission: 'AUTOMATIC',
      fuelType: 'PETROL',
      seatingCapacity: 5,
      dailyRate: 1450000,
      securityDeposit: 2500000,
      imageUrl: '/images/toyota-corolla.jpg',
      status: 'ACTIVE',
      description: 'Executive Toyota Corolla sedan featuring generous legroom, dual-zone climate control, and refined highway poise.',
    },
    {
      registrationNumber: 'CBI-9104',
      brand: 'Honda',
      model: 'Civic',
      year: 2021,
      category: 'Hybrid & Sedan',
      transmission: 'AUTOMATIC',
      fuelType: 'PETROL',
      seatingCapacity: 5,
      dailyRate: 1650000,
      securityDeposit: 3000000,
      imageUrl: '/images/honda-civic.jpg',
      status: 'ACTIVE',
      description: 'Sporty Honda Civic turbo sedan with responsive handling, Apple CarPlay, and premium cabin finishes.',
    },
    {
      registrationNumber: 'CBH-3318',
      brand: 'Suzuki',
      model: 'Swift',
      year: 2020,
      category: 'Compact & Hatchback',
      transmission: 'AUTOMATIC',
      fuelType: 'PETROL',
      seatingCapacity: 5,
      dailyRate: 950000,
      securityDeposit: 1800000,
      imageUrl: '/images/suzuki-swift.jpg',
      status: 'ACTIVE',
      description: 'Nimble Suzuki Swift hatchback designed for effortless Colombo traffic navigation and weekend coastal getaways.',
    },
    {
      registrationNumber: 'CBK-5501',
      brand: 'Toyota',
      model: 'Prado',
      year: 2022,
      category: 'SUV & Crossover',
      transmission: 'AUTOMATIC',
      fuelType: 'DIESEL',
      seatingCapacity: 7,
      dailyRate: 3200000,
      securityDeposit: 5000000,
      imageUrl: '/images/toyota-prado.jpg',
      status: 'ACTIVE',
      description: 'Flagship Toyota Land Cruiser Prado 4x4 SUV engineered for Nuwara Eliya, Ella, and luxury VIP travel.',
    },
    {
      registrationNumber: 'CBG-6610',
      brand: 'Mitsubishi',
      model: 'Montero',
      year: 2019,
      category: 'SUV & Crossover',
      transmission: 'AUTOMATIC',
      fuelType: 'DIESEL',
      seatingCapacity: 7,
      dailyRate: 2800000,
      securityDeposit: 4500000,
      imageUrl: '/images/mitsubishi-montero.jpg',
      status: 'ACTIVE',
      description: 'Rugged Mitsubishi Montero 7-seater SUV with commanding road presence and confident all-terrain capability.',
    },
    {
      registrationNumber: 'PD-4490',
      brand: 'Toyota',
      model: 'Hiace',
      year: 2021,
      category: 'Vans & Group Travel',
      transmission: 'AUTOMATIC',
      fuelType: 'DIESEL',
      seatingCapacity: 14,
      dailyRate: 2400000,
      securityDeposit: 4000000,
      imageUrl: '/images/toyota-hiace.jpg',
      status: 'ACTIVE',
      description: 'High-roof Toyota Hiace commuter van with dual A/C and generous luggage space for island-wide group tours.',
    },
    {
      registrationNumber: 'PE-8821',
      brand: 'Nissan',
      model: 'Caravan',
      year: 2020,
      category: 'Vans & Group Travel',
      transmission: 'MANUAL',
      fuelType: 'DIESEL',
      seatingCapacity: 12,
      dailyRate: 2150000,
      securityDeposit: 3500000,
      imageUrl: '/images/nissan-caravan.jpg',
      status: 'ACTIVE',
      description: 'Dependable Nissan Caravan passenger van offering comfortable seating for corporate teams and family trips.',
    },
    {
      registrationNumber: 'CBL-1209',
      brand: 'Honda',
      model: 'Vezel',
      year: 2021,
      category: 'SUV & Crossover',
      transmission: 'AUTOMATIC',
      fuelType: 'HYBRID',
      seatingCapacity: 5,
      dailyRate: 1750000,
      securityDeposit: 3000000,
      imageUrl: '/images/honda-vezel.jpg',
      status: 'ACTIVE',
      description: 'Stylish Honda Vezel hybrid crossover blending SUV versatility with smooth urban efficiency.',
    },
    {
      registrationNumber: 'CBD-9045',
      brand: 'Suzuki',
      model: 'Wagon R',
      year: 2019,
      category: 'Compact & Hatchback',
      transmission: 'AUTOMATIC',
      fuelType: 'HYBRID',
      seatingCapacity: 4,
      dailyRate: 850000,
      securityDeposit: 1500000,
      imageUrl: '/images/suzuki-wagon-r.jpg',
      status: 'ACTIVE',
      description: 'Economical Suzuki Wagon R mild-hybrid kei car with surprisingly spacious headroom and easy maneuverability.',
    },
    {
      registrationNumber: 'CBM-7733',
      brand: 'Toyota',
      model: 'Yaris',
      year: 2022,
      category: 'Compact & Hatchback',
      transmission: 'AUTOMATIC',
      fuelType: 'PETROL',
      seatingCapacity: 5,
      dailyRate: 1150000,
      securityDeposit: 2000000,
      imageUrl: '/images/toyota-yaris.jpg',
      status: 'MAINTENANCE',
      description: 'Modern Toyota Yaris hatchback with advanced safety features and smooth CVT transmission.',
    },
  ];

  const vehicleMap = new Map<string, { id: string; dailyRate: number; securityDeposit: number }>();
  for (const v of vehiclesSeed) {
    const categoryId = categoryMap.get(v.category)!;
    const record = await prisma.vehicle.upsert({
      where: { registrationNumber: v.registrationNumber },
      update: {
        categoryId,
        brand: v.brand,
        model: v.model,
        year: v.year,
        description: v.description,
        transmission: v.transmission,
        fuelType: v.fuelType,
        seatingCapacity: v.seatingCapacity,
        dailyRate: v.dailyRate,
        securityDeposit: v.securityDeposit,
        imageUrl: v.imageUrl,
        status: v.status,
      },
      create: {
        categoryId,
        registrationNumber: v.registrationNumber,
        brand: v.brand,
        model: v.model,
        year: v.year,
        description: v.description,
        transmission: v.transmission,
        fuelType: v.fuelType,
        seatingCapacity: v.seatingCapacity,
        dailyRate: v.dailyRate,
        securityDeposit: v.securityDeposit,
        imageUrl: v.imageUrl,
        status: v.status,
      },
    });
    vehicleMap.set(v.registrationNumber, {
      id: record.id,
      dailyRate: record.dailyRate,
      securityDeposit: record.securityDeposit,
    });
  }

  // 4. Maintenance records
  const yaris = vehicleMap.get('CBM-7733')!;
  const montero = vehicleMap.get('CBG-6610')!;
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const existingMaint = await prisma.maintenance.count();
  if (existingMaint === 0) {
    await prisma.maintenance.createMany({
      data: [
        {
          vehicleId: yaris.id,
          startDate: addDays(today, -1),
          endDate: addDays(today, 4),
          reason: 'Scheduled 40,000km engine service and brake pad replacement',
          status: 'IN_PROGRESS',
        },
        {
          vehicleId: montero.id,
          startDate: addDays(today, 18),
          endDate: addDays(today, 21),
          reason: 'Suspension alignment and tire rotation',
          status: 'SCHEDULED',
        },
      ],
    });
  }

  // 5. Bookings & Payments (repeatable by bookingReference)
  const prius = vehicleMap.get('CAB-4521')!;
  const prado = vehicleMap.get('CBK-5501')!;
  const vezel = vehicleMap.get('CBL-1209')!;
  const hiace = vehicleMap.get('PD-4490')!;

  const bookingsSeed = [
    {
      bookingReference: 'DG-2026-1001',
      customerId: customers[0].id,
      vehicleId: prius.id,
      pickupDate: addDays(today, -15),
      returnDate: addDays(today, -11),
      rentalDays: 4,
      pickupLocation: 'Colombo City Office (Colombo 03)',
      returnLocation: 'Colombo City Office (Colombo 03)',
      dailyRateSnapshot: prius.dailyRate,
      rentalCharge: prius.dailyRate * 4,
      serviceFee: Math.round(prius.dailyRate * 4 * 0.05),
      discount: 0,
      deposit: prius.securityDeposit,
      totalAmount: prius.dailyRate * 4 + Math.round(prius.dailyRate * 4 * 0.05) + prius.securityDeposit,
      bookingStatus: 'COMPLETED',
      paymentStatus: 'PAID',
      paymentRef: 'PAY-2026-1001',
      paymentMethod: 'ONLINE_DEMO',
    },
    {
      bookingReference: 'DG-2026-1002',
      customerId: customers[1].id,
      vehicleId: prado.id,
      pickupDate: addDays(today, -1),
      returnDate: addDays(today, 3),
      rentalDays: 4,
      pickupLocation: 'Bandaranaike International Airport (Katunayake)',
      returnLocation: 'Kandy City Centre',
      dailyRateSnapshot: prado.dailyRate,
      rentalCharge: prado.dailyRate * 4,
      serviceFee: Math.round(prado.dailyRate * 4 * 0.05),
      discount: 0,
      deposit: prado.securityDeposit,
      totalAmount: prado.dailyRate * 4 + Math.round(prado.dailyRate * 4 * 0.05) + prado.securityDeposit,
      bookingStatus: 'ACTIVE',
      paymentStatus: 'PAID',
      paymentRef: 'PAY-2026-1002',
      paymentMethod: 'BANK_TRANSFER_DEMO',
    },
    {
      bookingReference: 'DG-2026-1003',
      customerId: customers[0].id,
      vehicleId: vezel.id,
      pickupDate: addDays(today, 6),
      returnDate: addDays(today, 10),
      rentalDays: 4,
      pickupLocation: 'Belihuloya (SUSL Junction)',
      returnLocation: 'Colombo City Office (Colombo 03)',
      dailyRateSnapshot: vezel.dailyRate,
      rentalCharge: vezel.dailyRate * 4,
      serviceFee: Math.round(vezel.dailyRate * 4 * 0.05),
      discount: 0,
      deposit: vezel.securityDeposit,
      totalAmount: vezel.dailyRate * 4 + Math.round(vezel.dailyRate * 4 * 0.05) + vezel.securityDeposit,
      bookingStatus: 'CONFIRMED',
      paymentStatus: 'PAID',
      paymentRef: 'PAY-2026-1003',
      paymentMethod: 'ONLINE_DEMO',
    },
    {
      bookingReference: 'DG-2026-1004',
      customerId: customers[2].id,
      vehicleId: hiace.id,
      pickupDate: addDays(today, 12),
      returnDate: addDays(today, 15),
      rentalDays: 3,
      pickupLocation: 'Galle Fort Branch',
      returnLocation: 'Galle Fort Branch',
      dailyRateSnapshot: hiace.dailyRate,
      rentalCharge: hiace.dailyRate * 3,
      serviceFee: Math.round(hiace.dailyRate * 3 * 0.05),
      discount: 0,
      deposit: hiace.securityDeposit,
      totalAmount: hiace.dailyRate * 3 + Math.round(hiace.dailyRate * 3 * 0.05) + hiace.securityDeposit,
      bookingStatus: 'PENDING_PAYMENT',
      paymentStatus: 'PENDING',
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      paymentRef: null,
      paymentMethod: null,
    },
  ];

  for (const b of bookingsSeed) {
    const booking = await prisma.booking.upsert({
      where: { bookingReference: b.bookingReference },
      update: {},
      create: {
        bookingReference: b.bookingReference,
        customerId: b.customerId,
        vehicleId: b.vehicleId,
        pickupDate: b.pickupDate,
        returnDate: b.returnDate,
        rentalDays: b.rentalDays,
        pickupLocation: b.pickupLocation,
        returnLocation: b.returnLocation,
        dailyRateSnapshot: b.dailyRateSnapshot,
        rentalCharge: b.rentalCharge,
        serviceFee: b.serviceFee,
        discount: b.discount,
        deposit: b.deposit,
        totalAmount: b.totalAmount,
        bookingStatus: b.bookingStatus,
        paymentStatus: b.paymentStatus,
        expiresAt: b.expiresAt ?? null,
      },
    });

    if (b.paymentRef && b.paymentMethod) {
      await prisma.payment.upsert({
        where: { paymentReference: b.paymentRef },
        update: {},
        create: {
          bookingId: booking.id,
          paymentReference: b.paymentRef,
          amount: b.totalAmount,
          method: b.paymentMethod,
          status: 'PAID',
          isDemoPayment: true,
          notes: 'Seeded demonstration payment record',
        },
      });
    }
  }

  // 6. Audit logs
  const existingLogs = await prisma.auditLog.count();
  if (existingLogs === 0) {
    await prisma.auditLog.createMany({
      data: [
        {
          userId: admin.id,
          action: 'SYSTEM_SEED',
          entityType: 'System',
          entityId: 'seed-v1',
          metadata: JSON.stringify({ vehicles: vehiclesSeed.length, customers: customers.length }),
        },
        {
          userId: admin.id,
          action: 'MAINTENANCE_SCHEDULED',
          entityType: 'Vehicle',
          entityId: yaris.id,
          metadata: JSON.stringify({ registrationNumber: 'CBM-7733' }),
        },
      ],
    });
  }

  console.log('[OK] DriveGo demonstration database seeded successfully.');
}

main()
  .catch((err) => {
    console.error('[ERROR] Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
