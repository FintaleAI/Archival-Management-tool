/**
 * Prisma seed script
 * Run via:  npx prisma db seed
 * Or:       node prisma/seed.js
 */

const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // ─── Departments ────────────────────────────────────────────────────────────
  const departments = [
    { name: 'Finance',     code: 'FIN',  description: 'Finance and Accounts Department' },
    { name: 'HR',          code: 'HR',   description: 'Human Resources Department' },
    { name: 'Operations',  code: 'OPS',  description: 'Operations Department' },
    { name: 'Procurement', code: 'PROC', description: 'Procurement and Supply Chain Department' },
  ];

  for (const dept of departments) {
    await prisma.department.upsert({
      where:  { code: dept.code },
      update: {},
      create: dept,
    });
  }
  console.log(`  ✓ ${departments.length} departments seeded`);

  // ─── Super Admin ────────────────────────────────────────────────────────────
  const adminExists = await prisma.user.findUnique({ where: { username: 'admin' } });
  if (!adminExists) {
    const hash = await bcrypt.hash('Admin@123', 10);
    await prisma.user.create({
      data: {
        username:     'admin',
        email:        'admin@archival.com',
        passwordHash: hash,
        fullName:     'Super Administrator',
        role:         'super_admin',
        isActive:     true,
      },
    });
    console.log('  ✓ Default super_admin created: admin / Admin@123');
  } else {
    console.log('  ✓ super_admin already exists — skipped');
  }

  // ─── Finance Archive Config ──────────────────────────────────────────────────
  const finDept = await prisma.department.findUnique({ where: { code: 'FIN' } });

  if (finDept) {
    const configCount = await prisma.deptArchiveConfig.count({
      where: { departmentId: finDept.id },
    });

    if (configCount === 0) {
      const fields = [
        { fieldKey: 'financial_year',   fieldLabel: 'Financial Year',   fieldType: 'text',   isRequired: true,  displayOrder: 1 },
        { fieldKey: 'voucher_number',   fieldLabel: 'Voucher Number',   fieldType: 'text',   isRequired: false, displayOrder: 2 },
        { fieldKey: 'vendor_name',      fieldLabel: 'Vendor Name',      fieldType: 'text',   isRequired: false, displayOrder: 3 },
        { fieldKey: 'amount',           fieldLabel: 'Amount (INR)',      fieldType: 'number', isRequired: false, displayOrder: 4 },
        { fieldKey: 'transaction_date', fieldLabel: 'Transaction Date', fieldType: 'date',   isRequired: false, displayOrder: 5 },
        { fieldKey: 'document_type',    fieldLabel: 'Document Type',    fieldType: 'text',   isRequired: false, displayOrder: 6 },
      ];

      await prisma.deptArchiveConfig.createMany({
        data: fields.map(f => ({ ...f, departmentId: finDept.id })),
        skipDuplicates: true,
      });
      console.log(`  ✓ Finance archive config seeded (${fields.length} fields)`);
    } else {
      console.log('  ✓ Finance archive config already exists — skipped');
    }

    // ─── Finance Search Columns ────────────────────────────────────────────────
    // Always delete + re-insert to keep labels and display order in sync
    await prisma.deptSearchColumn.deleteMany({ where: { departmentId: finDept.id } });

    const cols = [
      { fieldKey: 'voucher_number',   fieldLabel: 'Voucher Number',  displayOrder: 1  },
      { fieldKey: 'cost_center',      fieldLabel: 'Organisation',    displayOrder: 2  },
      { fieldKey: 'transaction_date', fieldLabel: 'Voucher Date',    displayOrder: 3  },
      { fieldKey: 'vendor_code',      fieldLabel: 'Vendor Code',     displayOrder: 4  },
      { fieldKey: 'vendor_name',      fieldLabel: 'Vendor Name',     displayOrder: 5  },
      { fieldKey: 'po_number',        fieldLabel: 'PO Number',       displayOrder: 6  },
      { fieldKey: 'grn_number',       fieldLabel: 'GRN Number',      displayOrder: 7  },
      { fieldKey: 'invoice_date',     fieldLabel: 'Invoice Date',    displayOrder: 8  },
      { fieldKey: 'invoice_number',   fieldLabel: 'Invoice Number',  displayOrder: 9  },
      { fieldKey: 'amount',           fieldLabel: 'Invoice Amount',  displayOrder: 10 },
    ];

    await prisma.deptSearchColumn.createMany({
      data: cols.map(c => ({ ...c, departmentId: finDept.id, isActive: true })),
      skipDuplicates: true,
    });
    console.log(`  ✓ Finance search columns seeded (${cols.length} columns)`);

    // ─── Finance Predefined Remarks ───────────────────────────────────────────
    const remarkCount = await prisma.predefinedRemark.count({
      where: { departmentId: finDept.id, isActive: true },
    });

    if (remarkCount < 6) {
      // Deactivate any stale global or Finance remarks before re-seeding
      await prisma.predefinedRemark.updateMany({
        where: { OR: [{ departmentId: null }, { departmentId: finDept.id }] },
        data:  { isActive: false },
      });

      const remarks = [
        'Amount mismatch',
        'Incorrect Voucher Booking',
        'Incorrect GRN Number',
        'Amount mismatch due to GST',
        'Vendor Name Mismatch',
        'Incorrect GRN Amount',
      ];

      await prisma.predefinedRemark.createMany({
        data: remarks.map((r, i) => ({
          departmentId: finDept.id,
          remarkText:   r,
          displayOrder: i + 1,
          isActive:     true,
        })),
      });
      console.log(`  ✓ Finance predefined remarks seeded (${remarks.length} remarks)`);
    } else {
      console.log('  ✓ Finance predefined remarks already exist — skipped');
    }
  }

  console.log('Seeding complete.');
}

main()
  .catch(err => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
