import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting comprehensive Med Bazar Neon database seed...');

  // 1. Categories
  const categoriesData = [
    { id: 'cat_pain', name: 'Pain Relief', description: 'Painkillers, anti-inflammatory and fever reducers' },
    { id: 'cat_diabetes', name: 'Diabetes Care', description: 'Insulin, blood sugar control and test strips' },
    { id: 'cat_vitamins', name: 'Vitamins', description: 'Daily wellness, multivitamins and mineral supplements' },
    { id: 'cat_personal', name: 'Personal Care', description: 'Skin health, hygiene, antiseptics and wellness' },
    { id: 'cat_baby', name: 'Baby Care', description: 'Gentle pediatric care, baby wipes, and nutrition' },
    { id: 'cat_antibiotics', name: 'Antibiotics', description: 'Bacterial infection treatment & Schedule H medications' },
    { id: 'cat_cardiac', name: 'Cardiovascular', description: 'Hypertension, cholesterol and cardiac health' },
    { id: 'cat_anti', name: 'Antibiotics & Anti-Infectives', description: 'Prescription antibiotics and anti-bacterial therapies.' },
    { id: 'cat_chronic', name: 'Chronic Care & Diabetes', description: 'Oral hypoglycemics, statins, and blood pressure regulators.' },
    { id: 'cat_gastro', name: 'Gastrointestinal Care', description: 'Antacids, PPIs, anti-emetics, and digestive aids.' },
  ];

  for (const cat of categoriesData) {
    await prisma.category.upsert({
      where: { id: cat.id },
      update: { name: cat.name, description: cat.description },
      create: cat,
    });
  }
  console.log('✅ Categories seeded.');

  // 2. Multi-Tenant Organizations (Pharmacies)
  const pharmaciesData = [
    {
      id: 'pharm_1',
      name: 'Apothecary Healthcare',
      legalName: 'Apothecary Healthcare Private Limited',
      licenseNumber: '20B/MH-PUN-104928',
      gstNumber: '27AABCA1234F1Z8',
      phone: '+91 98230 11223',
      email: 'contact@apothecary.com',
      ownerName: 'Dr. Suresh Mehta',
      ownerEmail: 'suresh.mehta@apothecary.com',
      ownerPhone: '+91 98230 11223',
      address: 'Shop 12-14, Central Plaza, Station Road',
      city: 'Pune',
      state: 'Maharashtra',
      pincode: '411001',
      status: 'ACTIVE' as const,
    },
    {
      id: 'pharm_2',
      name: 'MediCure Pharmacy',
      legalName: 'MediCure Retail Pharma Ltd',
      licenseNumber: '20B/MH-PUN-409212',
      gstNumber: '27AABCM5678G2Z1',
      phone: '+91 94220 55443',
      email: 'info@medicure.com',
      ownerName: 'Dr. Rajiv Nair',
      ownerEmail: 'rajiv.nair@medicure.com',
      ownerPhone: '+91 94220 55443',
      address: 'Paud Road, Opp Metro Pillar 12',
      city: 'Pune',
      state: 'Maharashtra',
      pincode: '411038',
      status: 'ACTIVE' as const,
    },
    {
      id: 'pharm_3',
      name: 'Wellness Chemist Network',
      legalName: 'Wellness Chemists LLP',
      licenseNumber: '20B/MH-MUM-883921',
      gstNumber: '27AABCW9876H3Z4',
      phone: '+91 98900 12345',
      email: 'support@wellnesschemist.com',
      ownerName: 'Vikram Seth',
      ownerEmail: 'vikram.seth@wellnesschemist.com',
      ownerPhone: '+91 98900 12345',
      address: 'Hill Road, Near Bandra Station',
      city: 'Mumbai',
      state: 'Maharashtra',
      pincode: '400050',
      status: 'ACTIVE' as const,
    },
    {
      id: 'pharm_4',
      name: 'LifeCare Meds & Diagnostics',
      legalName: 'LifeCare Healthcare Enterprises',
      licenseNumber: '20B/MH-NAS-332190',
      gstNumber: '27AABCL3344J5Z9',
      phone: '+91 98555 77889',
      email: 'admin@lifecaremeds.in',
      ownerName: 'Anil Agarwal',
      ownerEmail: 'anil.agarwal@lifecaremeds.in',
      ownerPhone: '+91 98555 77889',
      address: 'College Road, Near City Mall',
      city: 'Nashik',
      state: 'Maharashtra',
      pincode: '422005',
      status: 'PENDING' as const,
    },
    {
      id: 'pharm_5',
      name: 'Royal Care Druggists',
      legalName: 'Royal Chemist & Surgical Agencies',
      licenseNumber: '20B/MH-NAG-991204',
      gstNumber: '27AABCR6677K6Z2',
      phone: '+91 98111 22334',
      email: 'support@royalcarepharma.in',
      ownerName: 'Sunita Rao',
      ownerEmail: 'sunita.rao@royalcarepharma.in',
      ownerPhone: '+91 98111 22334',
      address: 'Reshim Bagh Square, Great Nag Road',
      city: 'Nagpur',
      state: 'Maharashtra',
      pincode: '440024',
      status: 'ACTIVE' as const,
    },
  ];

  for (const org of pharmaciesData) {
    await prisma.organization.upsert({
      where: { id: org.id },
      update: org,
      create: org,
    });
  }
  console.log('✅ Organizations (5 Pharmacies) seeded.');

  // 3. Branches
  const branchesData = [
    {
      id: 'branch_1',
      organizationId: 'pharm_1',
      name: 'Apothecary Main Branch - Pune Station',
      address: 'Shop 12-14, Central Plaza, Station Road',
      city: 'Pune',
      state: 'Maharashtra',
      pincode: '411001',
      phone: '+91 98230 11223',
      operatingHours: '24 Hours Open',
      status: 'ACTIVE' as const,
    },
    {
      id: 'branch_2',
      organizationId: 'pharm_1',
      name: 'Apothecary Wagholi Branch',
      address: 'Bakori Road, Near Lexicon International School',
      city: 'Pune',
      state: 'Maharashtra',
      pincode: '412207',
      phone: '+91 98230 99881',
      operatingHours: '09:00 AM - 10:00 PM',
      status: 'ACTIVE' as const,
    },
    {
      id: 'branch_3',
      organizationId: 'pharm_2',
      name: 'MediCure Kothrud Branch',
      address: 'Paud Road, Opp Metro Pillar 12',
      city: 'Pune',
      state: 'Maharashtra',
      pincode: '411038',
      phone: '+91 94220 55443',
      operatingHours: '24 Hours Open',
      status: 'ACTIVE' as const,
    },
    {
      id: 'branch_4',
      organizationId: 'pharm_3',
      name: 'Wellness Chemist - Bandra West',
      address: 'Hill Road, Near Bandra Station',
      city: 'Mumbai',
      state: 'Maharashtra',
      pincode: '400050',
      phone: '+91 98900 12345',
      operatingHours: '08:30 AM - 11:30 PM',
      status: 'ACTIVE' as const,
    },
  ];

  for (const br of branchesData) {
    await prisma.branch.upsert({
      where: { id: br.id },
      update: br,
      create: br,
    });
  }
  console.log('✅ Branches (4 Branches) seeded.');

  // 4. Global Medicines (all 8 primary catalog items)
  const medicinesData = [
    {
      id: 'med_1',
      name: 'Paracetamol 650mg (Dolo 650)',
      genericName: 'Paracetamol / Acetaminophen',
      brand: 'Micro Labs',
      composition: 'Paracetamol 650 mg',
      dosageForm: 'TABLET' as const,
      strength: '650mg',
      categoryId: 'cat_pain',
      prescriptionRequired: false,
      barcode: '8901234567890',
      manufacturer: 'Micro Labs Ltd',
      status: 'ACTIVE' as const,
    },
    {
      id: 'med_2',
      name: 'Amoxicillin & Potassium Clavulanate 625mg (Augmentin)',
      genericName: 'Amoxicillin + Clavulanic Acid',
      brand: 'GSK',
      composition: 'Amoxicillin 500mg + Clavulanic Acid 125mg',
      dosageForm: 'TABLET' as const,
      strength: '625mg',
      categoryId: 'cat_antibiotics',
      prescriptionRequired: true,
      barcode: '8901234567891',
      manufacturer: 'GlaxoSmithKline Pharmaceuticals',
      status: 'ACTIVE' as const,
    },
    {
      id: 'med_3',
      name: 'Metformin HCl 500mg (Glycomet 500 SR)',
      genericName: 'Metformin Hydrochloride Prolonged Release',
      brand: 'USV Ltd',
      composition: 'Metformin Hydrochloride 500 mg',
      dosageForm: 'TABLET' as const,
      strength: '500mg',
      categoryId: 'cat_diabetes',
      prescriptionRequired: true,
      barcode: '8901234567892',
      manufacturer: 'USV Private Ltd',
      status: 'ACTIVE' as const,
    },
    {
      id: 'med_4',
      name: 'Amlodipine 5mg (Amlong)',
      genericName: 'Amlodipine Besylate',
      brand: 'Micro Labs',
      composition: 'Amlodipine 5 mg',
      dosageForm: 'TABLET' as const,
      strength: '5mg',
      categoryId: 'cat_cardiac',
      prescriptionRequired: true,
      barcode: '8901234567893',
      manufacturer: 'Micro Labs Ltd',
      status: 'ACTIVE' as const,
    },
    {
      id: 'med_5',
      name: 'Multivitamin & Zinc Capsules (Becosules Z)',
      genericName: 'Vitamin B-Complex with Vitamin C & Zinc',
      brand: 'Pfizer',
      composition: 'B-Complex + Vitamin C 50mg + Zinc Sulphate 41.4mg',
      dosageForm: 'CAPSULE' as const,
      strength: 'Standard Adult Formulation',
      categoryId: 'cat_vitamins',
      prescriptionRequired: false,
      barcode: '8901234567894',
      manufacturer: 'Pfizer India Ltd',
      status: 'ACTIVE' as const,
    },
    {
      id: 'med_6',
      name: 'Dettol Antiseptic Disinfectant Liquid 250ml',
      genericName: 'Chloroxylenol Antiseptic Solution',
      brand: 'Reckitt',
      composition: 'Chloroxylenol 4.8% w/v, Terpineol, Ethanol',
      dosageForm: 'OTHER' as const,
      strength: '250ml Bottle',
      categoryId: 'cat_personal',
      prescriptionRequired: false,
      barcode: '8901234567895',
      manufacturer: 'Reckitt Benckiser India',
      status: 'ACTIVE' as const,
    },
    {
      id: 'med_7',
      name: 'Sebamed Gentle Baby Cleansing Wash 200ml',
      genericName: 'pH 5.5 Gentle Sugar-based Syndet',
      brand: 'Sebapharma',
      composition: 'pH 5.5 Syndet with Allantoin & Bisabolol',
      dosageForm: 'OTHER' as const,
      strength: '200ml Pump',
      categoryId: 'cat_baby',
      prescriptionRequired: false,
      barcode: '8901234567896',
      manufacturer: 'Sebapharma Germany (Imported)',
      status: 'ACTIVE' as const,
    },
    {
      id: 'med_8',
      name: 'Pantoprazole Gastro-Resistant 40mg (Pan 40)',
      genericName: 'Pantoprazole Sodium',
      brand: 'Alkem Laboratories',
      composition: 'Pantoprazole Sodium equivalent to Pantoprazole 40mg',
      dosageForm: 'TABLET' as const,
      strength: '40mg',
      categoryId: 'cat_pain',
      prescriptionRequired: true,
      barcode: '8901234567897',
      manufacturer: 'Alkem Laboratories Ltd',
      status: 'ACTIVE' as const,
    },
  ];

  for (const med of medicinesData) {
    await prisma.medicine.upsert({
      where: { id: med.id },
      update: med,
      create: med,
    });
  }
  console.log('✅ Global Medicines (8 Medicines) seeded.');

  // 5. Inventory & Stock across Branches
  const inventoryData = [
    {
      id: 'inv_1',
      organizationId: 'pharm_1',
      branchId: 'branch_1',
      medicineId: 'med_1',
      quantity: 140,
      reorderLevel: 30,
      sellingPrice: 32.50,
      mrp: 35.00,
      status: 'IN_STOCK' as const,
      batchNumber: 'BT-DOLO-01',
      expiryDate: new Date('2028-12-31'),
    },
    {
      id: 'inv_1_b2',
      organizationId: 'pharm_1',
      branchId: 'branch_2',
      medicineId: 'med_1',
      quantity: 65,
      reorderLevel: 20,
      sellingPrice: 32.00,
      mrp: 35.00,
      status: 'IN_STOCK' as const,
      batchNumber: 'BT-DOLO-02',
      expiryDate: new Date('2028-09-30'),
    },
    {
      id: 'inv_1_b3',
      organizationId: 'pharm_2',
      branchId: 'branch_3',
      medicineId: 'med_1',
      quantity: 80,
      reorderLevel: 25,
      sellingPrice: 31.50,
      mrp: 35.00,
      status: 'IN_STOCK' as const,
      batchNumber: 'BT-DOLO-03',
      expiryDate: new Date('2028-06-30'),
    },
    {
      id: 'inv_2',
      organizationId: 'pharm_1',
      branchId: 'branch_1',
      medicineId: 'med_2',
      quantity: 14,
      reorderLevel: 20,
      sellingPrice: 204.00,
      mrp: 228.00,
      status: 'LOW_STOCK' as const,
      batchNumber: 'BT-AUG-01',
      expiryDate: new Date('2027-10-31'),
    },
    {
      id: 'inv_2_b3',
      organizationId: 'pharm_2',
      branchId: 'branch_3',
      medicineId: 'med_2',
      quantity: 45,
      reorderLevel: 15,
      sellingPrice: 208.00,
      mrp: 228.00,
      status: 'IN_STOCK' as const,
      batchNumber: 'BT-AUG-02',
      expiryDate: new Date('2027-11-30'),
    },
    {
      id: 'inv_3',
      organizationId: 'pharm_1',
      branchId: 'branch_1',
      medicineId: 'med_3',
      quantity: 90,
      reorderLevel: 25,
      sellingPrice: 46.00,
      mrp: 52.00,
      status: 'IN_STOCK' as const,
      batchNumber: 'BT-GLY-01',
      expiryDate: new Date('2028-04-30'),
    },
    {
      id: 'inv_3_b2',
      organizationId: 'pharm_1',
      branchId: 'branch_2',
      medicineId: 'med_3',
      quantity: 35,
      reorderLevel: 15,
      sellingPrice: 47.00,
      mrp: 52.00,
      status: 'IN_STOCK' as const,
      batchNumber: 'BT-GLY-02',
      expiryDate: new Date('2028-05-31'),
    },
    {
      id: 'inv_4',
      organizationId: 'pharm_1',
      branchId: 'branch_1',
      medicineId: 'med_4',
      quantity: 55,
      reorderLevel: 20,
      sellingPrice: 38.00,
      mrp: 44.00,
      status: 'IN_STOCK' as const,
      batchNumber: 'BT-AML-01',
      expiryDate: new Date('2028-08-31'),
    },
    {
      id: 'inv_5',
      organizationId: 'pharm_1',
      branchId: 'branch_1',
      medicineId: 'med_5',
      quantity: 110,
      reorderLevel: 30,
      sellingPrice: 45.00,
      mrp: 50.00,
      status: 'IN_STOCK' as const,
      batchNumber: 'BT-BEC-01',
      expiryDate: new Date('2029-01-31'),
    },
    {
      id: 'inv_5_b3',
      organizationId: 'pharm_2',
      branchId: 'branch_3',
      medicineId: 'med_5',
      quantity: 75,
      reorderLevel: 25,
      sellingPrice: 44.00,
      mrp: 50.00,
      status: 'IN_STOCK' as const,
      batchNumber: 'BT-BEC-02',
      expiryDate: new Date('2029-02-28'),
    },
    {
      id: 'inv_6',
      organizationId: 'pharm_1',
      branchId: 'branch_1',
      medicineId: 'med_6',
      quantity: 40,
      reorderLevel: 10,
      sellingPrice: 135.00,
      mrp: 145.00,
      status: 'IN_STOCK' as const,
      batchNumber: 'BT-DET-01',
      expiryDate: new Date('2029-12-31'),
    },
    {
      id: 'inv_7',
      organizationId: 'pharm_1',
      branchId: 'branch_1',
      medicineId: 'med_7',
      quantity: 25,
      reorderLevel: 8,
      sellingPrice: 440.00,
      mrp: 480.00,
      status: 'IN_STOCK' as const,
      batchNumber: 'BT-SEB-01',
      expiryDate: new Date('2028-11-30'),
    },
    {
      id: 'inv_8',
      organizationId: 'pharm_1',
      branchId: 'branch_1',
      medicineId: 'med_8',
      quantity: 85,
      reorderLevel: 25,
      sellingPrice: 142.00,
      mrp: 155.00,
      status: 'IN_STOCK' as const,
      batchNumber: 'BT-PAN-01',
      expiryDate: new Date('2028-07-31'),
    },
    {
      id: 'inv_8_b3',
      organizationId: 'pharm_2',
      branchId: 'branch_3',
      medicineId: 'med_8',
      quantity: 60,
      reorderLevel: 20,
      sellingPrice: 140.00,
      mrp: 155.00,
      status: 'IN_STOCK' as const,
      batchNumber: 'BT-PAN-02',
      expiryDate: new Date('2028-10-31'),
    },
  ];

  for (const inv of inventoryData) {
    const createdInv = await prisma.inventory.upsert({
      where: {
        branchId_medicineId: { branchId: inv.branchId, medicineId: inv.medicineId },
      },
      update: {
        quantity: inv.quantity,
        reorderLevel: inv.reorderLevel,
        sellingPrice: inv.sellingPrice,
        mrp: inv.mrp,
        status: inv.status,
      },
      create: {
        id: inv.id,
        organizationId: inv.organizationId,
        branchId: inv.branchId,
        medicineId: inv.medicineId,
        quantity: inv.quantity,
        reorderLevel: inv.reorderLevel,
        sellingPrice: inv.sellingPrice,
        mrp: inv.mrp,
        status: inv.status,
      },
    });

    // Create a batch if not present
    await prisma.inventoryBatch.upsert({
      where: { id: `batch_${inv.id}` },
      update: { quantity: inv.quantity },
      create: {
        id: `batch_${inv.id}`,
        inventoryId: createdInv.id,
        batchNumber: inv.batchNumber,
        expiryDate: inv.expiryDate,
        quantity: inv.quantity,
        purchasePrice: Math.round(inv.sellingPrice * 0.75 * 100) / 100,
      },
    });
  }
  console.log('✅ Branch Inventory (14 inventory items with batches) seeded.');

  // 6. Suppliers
  const suppliersData = [
    { id: 'supp_1', organizationId: 'pharm_1', name: 'Cipla Ltd', phone: '+91 22 2482 6000', email: 'orders@cipla.com', contactPerson: 'Arun Kulkarni' },
    { id: 'supp_2', organizationId: 'pharm_1', name: 'Sun Pharma Distributors', phone: '+91 22 4324 4324', email: 'supply@sunpharma.com', contactPerson: 'Ravi Deshmukh' },
    { id: 'supp_3', organizationId: 'pharm_1', name: 'Abbott Healthcare', phone: '+91 22 3816 2000', email: 'care@abbott.in', contactPerson: 'Priya Nair' },
    { id: 'supp_4', organizationId: 'pharm_2', name: 'Zydus Lifesciences', phone: '+91 79 7180 0000', email: 'dist@zyduslife.com', contactPerson: 'Manish Shah' },
  ];

  for (const s of suppliersData) {
    await prisma.supplier.upsert({
      where: { id: s.id },
      update: s,
      create: s,
    });
  }
  console.log('✅ Suppliers seeded.');

  // 7. Users & Roles
  const staffDemoHash = await bcrypt.hash(process.env.SEED_STAFF_PASSWORD || 'DemoPassword@2026', 10);
  const customerDemoHash = await bcrypt.hash(process.env.SEED_CUSTOMER_PASSWORD || 'Customer@123', 10);

  const usersData = [
    { id: 'usr_admin_1', email: 'admin@medbazar.com', name: 'Neha Kapoor (Platform Admin)', role: 'PLATFORM_ADMIN' as const, phone: '+91 99999 00001', passwordHash: staffDemoHash },
    { id: 'usr_owner_1', email: 'suresh.mehta@apothecary.com', name: 'Dr. Suresh Mehta', role: 'PHARMACY_OWNER' as const, phone: '+91 98230 11223', passwordHash: staffDemoHash },
    { id: 'usr_owner_2', email: 'anita.joshi@medicure.com', name: 'Dr. Anita Joshi', role: 'PHARMACY_OWNER' as const, phone: '+91 98222 33445', passwordHash: staffDemoHash },
    { id: 'usr_owner_3', email: 'rajiv.nair@medicure.com', name: 'Dr. Rajiv Nair', role: 'PHARMACY_OWNER' as const, phone: '+91 94220 55443', passwordHash: staffDemoHash },
    { id: 'usr_mgr_1', email: 'vikram.s@apothecary.com', name: 'Vikram Singhania', role: 'BRANCH_MANAGER' as const, phone: '+91 98230 77665', passwordHash: staffDemoHash },
    { id: 'usr_pharm_1', email: 'amit.d@apothecary.com', name: 'Amit Deshmukh (Pharmacist)', role: 'PHARMACIST' as const, phone: '+91 98230 44556', passwordHash: staffDemoHash },
    { id: 'usr_cash_1', email: 'kiran.k@apothecary.com', name: 'Kiran Kulkarni (Cashier)', role: 'CASHIER' as const, phone: '+91 98230 99887', passwordHash: staffDemoHash },
    { id: 'usr_deliv_1', email: 'ramesh.p@apothecary.com', name: 'Ramesh Pawar (Delivery Staff)', role: 'DELIVERY_STAFF' as const, phone: '+91 98230 33221', passwordHash: staffDemoHash },
    { id: 'usr_cust_1', email: 'rajesh.sharma@example.com', name: 'Rajesh Sharma', role: 'CUSTOMER' as const, phone: '+91 98765 43210', passwordHash: customerDemoHash },
    { id: 'usr_cust_2', email: 'priya.v@example.com', name: 'Priya Verma', role: 'CUSTOMER' as const, phone: '+91 97654 32109', passwordHash: customerDemoHash },
  ];

  for (const u of usersData) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: { name: u.name, role: u.role, phone: u.phone, passwordHash: u.passwordHash },
      create: { ...u, status: 'ACTIVE' },
    });
  }
  console.log('✅ Demo Users & Staff accounts seeded.');

  // 8. Organization Memberships
  const memberships = [
    { orgId: 'pharm_1', userId: 'usr_owner_1', branchId: 'branch_1', role: 'PHARMACY_OWNER' as const },
    { orgId: 'pharm_1', userId: 'usr_mgr_1', branchId: 'branch_1', role: 'BRANCH_MANAGER' as const },
    { orgId: 'pharm_1', userId: 'usr_pharm_1', branchId: 'branch_1', role: 'PHARMACIST' as const },
    { orgId: 'pharm_1', userId: 'usr_cash_1', branchId: 'branch_1', role: 'CASHIER' as const },
    { orgId: 'pharm_1', userId: 'usr_deliv_1', branchId: 'branch_1', role: 'DELIVERY_STAFF' as const },
    { orgId: 'pharm_2', userId: 'usr_owner_2', branchId: 'branch_3', role: 'PHARMACY_OWNER' as const },
    { orgId: 'pharm_2', userId: 'usr_owner_3', branchId: 'branch_3', role: 'PHARMACY_OWNER' as const },
  ];

  for (const m of memberships) {
    await prisma.organizationMember.upsert({
      where: { organizationId_userId: { organizationId: m.orgId, userId: m.userId } },
      update: { role: m.role, branchId: m.branchId },
      create: { organizationId: m.orgId, userId: m.userId, branchId: m.branchId, role: m.role, status: 'ACTIVE' },
    });
  }
  console.log('✅ Organization Memberships seeded.');

  // 9. Customer Profiles & Addresses
  await prisma.customerProfile.upsert({
    where: { userId: 'usr_cust_1' },
    update: {},
    create: {
      id: 'cp_cust_1',
      userId: 'usr_cust_1',
      addresses: {
        create: [
          {
            id: 'addr_1',
            type: 'HOME',
            addressLine: 'Flat 402, Sunshine Heights, Kalyani Nagar',
            city: 'Pune',
            state: 'Maharashtra',
            pincode: '411006',
            isDefault: true,
          },
        ],
      },
    },
  });

  // 10. Sample Order
  const existingOrder = await prisma.order.findFirst({ where: { orderNumber: 'MB-2026-8801' } });
  if (!existingOrder) {
    await prisma.order.create({
      data: {
        id: 'ord_101',
        orderNumber: 'MB-2026-8801',
        organizationId: 'pharm_1',
        branchId: 'branch_1',
        customerId: 'usr_cust_1',
        orderType: 'ONLINE',
        status: 'PRESCRIPTION_REVIEW',
        paymentStatus: 'PAID',
        paymentMethod: 'ONLINE',
        subtotal: 269.00,
        discount: 15.00,
        deliveryFee: 40.00,
        total: 294.00,
        deliveryAddress: 'Flat 402, Sunshine Heights, Kalyani Nagar, Pune 411006',
        items: {
          create: [
            {
              id: 'oi_1',
              medicineId: 'med_2',
              medicineName: 'Amoxicillin & Potassium Clavulanate 625mg (Augmentin)',
              quantity: 1,
              unitPrice: 204.00,
              total: 204.00,
              prescriptionRequired: true,
            },
            {
              id: 'oi_2',
              medicineId: 'med_1',
              medicineName: 'Paracetamol 650mg (Dolo 650)',
              quantity: 2,
              unitPrice: 32.50,
              total: 65.00,
              prescriptionRequired: false,
            },
          ],
        },
      },
    });
  }

  console.log('🎉 Full dataset seeded into Neon PostgreSQL database successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Error during seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
