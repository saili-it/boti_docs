/**
 * One-time fix: give every user that has NO établissement membership a
 * membership in their home école (User.schoolId) with their User.role.
 *
 * Safe to re-run (skips users that already have at least one membership).
 * Run with: npm run backfill:memberships --workspace=@boti/core
 */
import { config as loadEnv } from 'dotenv';
loadEnv();

const { prisma } = await import('../../src/index.js');

const users = await prisma.user.findMany({
  include: { _count: { select: { memberships: true } } },
});

let created = 0;
for (const u of users) {
  if (u._count.memberships > 0) continue;
  await prisma.userSchool.create({
    data: { userId: u.id, schoolId: u.schoolId, role: u.role },
  });
  created++;
  console.log(`  ✓ ${u.email} -> membership in home école as ${u.role}`);
}

console.log(`\nBackfill complete. Created ${created} membership(s).`);
await prisma.$disconnect();
