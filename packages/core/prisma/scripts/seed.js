/**
 * Seed RBAC. Role definitions are global; permissions are PER ÉTABLISSEMENT.
 *
 * - Upserts the 7 system roles (names/labels).
 * - For every école, ensures each role has its default permission set —
 *   but only when that (école, role) has NO permissions yet, so per-école
 *   customisations are preserved on re-run.
 *
 * Run with: npm run seed --workspace=@boti/core
 */
import { config as loadEnv } from 'dotenv';
loadEnv();

const { prisma } = await import('../../src/db/index.js');
const { DEFAULT_ROLE_PERMISSIONS, ROLE_LABELS } = await import(
  '../../src/services/rbac.service.js'
);

async function seed() {
  // 1. Global role definitions.
  const roles = {};
  for (const name of Object.keys(DEFAULT_ROLE_PERMISSIONS)) {
    roles[name] = await prisma.role.upsert({
      where: { name },
      update: { label: ROLE_LABELS[name] ?? name, isSystem: true },
      create: { name, label: ROLE_LABELS[name] ?? name, isSystem: true },
    });
  }

  // 2. Per-école default permissions.
  const schools = await prisma.school.findMany({ select: { id: true, name: true } });
  for (const school of schools) {
    let seeded = 0;
    for (const [name, permissions] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
      const existing = await prisma.rolePermission.count({
        where: { roleId: roles[name].id, schoolId: school.id },
      });
      if (existing > 0) continue; // keep customisations
      if (permissions.length > 0) {
        await prisma.rolePermission.createMany({
          data: permissions.map((permission) => ({
            roleId: roles[name].id,
            schoolId: school.id,
            permission,
          })),
          skipDuplicates: true,
        });
        seeded += permissions.length;
      }
    }
    console.log(`  ✓ ${school.name}: ${seeded} default permission(s) seeded`);
  }
  if (schools.length === 0) {
    console.log('  (no écoles yet — role definitions created; perms seed when écoles exist)');
  }
}

console.log('Seeding RBAC roles & per-école permissions...');
await seed();
console.log('Done.');
await prisma.$disconnect();
