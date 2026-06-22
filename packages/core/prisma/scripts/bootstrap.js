/**
 * Bootstrap a usable starting point so the API can be exercised immediately:
 *   - a Group
 *   - a School (établissement) under it
 *   - an admin User (so you can log in)
 *   - a few Levels + a current AcademicYear (so classes can be created)
 *
 * Idempotent: re-running updates the admin password and leaves existing rows.
 * Run with: npm run bootstrap --workspace=@boti/core
 *
 * Configure via env (optional):
 *   ADMIN_EMAIL (default admin@boti.test)
 *   ADMIN_PASSWORD (default password123)
 */
import { config as loadEnv } from 'dotenv';
loadEnv();

const { prisma, hashPassword } = await import('../../src/index.js');

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@boti.test';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'password123';

async function bootstrap() {
  // Ensure roles exist (admin role must be present before assigning it).
  const adminRole = await prisma.role.findUnique({ where: { name: 'admin' } });
  if (!adminRole) {
    throw new Error(
      'No "admin" role found. Run `npm run seed --workspace=@boti/core` first.'
    );
  }

  // 1. Group
  const group = await prisma.group.upsert({
    where: { code: 'BOOT' },
    update: {},
    create: { name: 'Demo Groupe Scolaire', code: 'BOOT' },
  });

  // 2. Two schools (find-or-create) so établissement switching is testable.
  async function findOrCreateSchool(name) {
    let s = await prisma.school.findFirst({ where: { groupId: group.id, name } });
    if (!s) s = await prisma.school.create({ data: { groupId: group.id, name } });
    return s;
  }
  const school = await findOrCreateSchool('Demo École Centre');
  const school2 = await findOrCreateSchool('Demo École Nord');

  // 3. Admin user (home école = the first one)
  const password = await hashPassword(ADMIN_PASSWORD);
  const admin = await prisma.user.upsert({
    where: { email: ADMIN_EMAIL },
    update: { password, role: 'admin', isActive: true, schoolId: school.id },
    create: {
      schoolId: school.id,
      email: ADMIN_EMAIL,
      password,
      firstName: 'Admin',
      lastName: 'User',
      role: 'admin',
    },
  });

  // 3b. Admin is a member of BOTH écoles (admin role in each) → can switch.
  for (const s of [school, school2]) {
    await prisma.userSchool.upsert({
      where: { userId_schoolId: { userId: admin.id, schoolId: s.id } },
      update: { role: 'admin' },
      create: { userId: admin.id, schoolId: s.id, role: 'admin' },
    });
  }

  // 4. A few Levels (skip if any exist)
  const levelCount = await prisma.level.count();
  if (levelCount === 0) {
    await prisma.level.createMany({
      data: [
        { cycle: 'Primaire', labelFr: 'CP', order: 1 },
        { cycle: 'Primaire', labelFr: 'CE1', order: 2 },
        { cycle: 'Primaire', labelFr: 'CE2', order: 3 },
      ],
    });
  }

  // 5. A current AcademicYear for the school (find-or-create by label)
  let year = await prisma.academicYear.findFirst({
    where: { schoolId: school.id, label: '2025/2026' },
  });
  if (!year) {
    year = await prisma.academicYear.create({
      data: {
        schoolId: school.id,
        label: '2025/2026',
        startDate: new Date('2025-09-01'),
        endDate: new Date('2026-06-30'),
        isCurrent: true,
      },
    });
  }

  const firstLevel = await prisma.level.findFirst({ orderBy: { order: 'asc' } });

  console.log('Bootstrap complete:\n');
  console.log('  Login with:');
  console.log(`    email:    ${ADMIN_EMAIL}`);
  console.log(`    password: ${ADMIN_PASSWORD}\n`);
  console.log('  Admin is a member of 2 écoles (switchable):');
  console.log(`    schoolId (Centre): ${school.id}`);
  console.log(`    schoolId (Nord):   ${school2.id}\n`);
  console.log('  Useful ids (for Postman variables):');
  console.log(`    groupId:          ${group.id}`);
  console.log(`    schoolId:         ${school.id}`);
  console.log(`    academicYearId:   ${year.id}`);
  console.log(`    levelId:          ${firstLevel?.id ?? '(none)'}`);
  console.log(`    adminUserId:      ${admin.id}`);
}

await bootstrap();
await prisma.$disconnect();
