# Multi-tenancy — Platform Owner / Group Admin / Établissement (PLAN)

> Restructures the system into a proper multi-tenant SaaS. The **group scolaire is
> the tenant**. Three levels of actor. Plan for review — not yet built.

---

## 1. The three actors

```
PLATFORM OWNER  (you — the solution provider)         ← NOT linked to any group
  │  provisions tenants: creates groups + their first group-admin
  ▼
GROUP ADMIN  (your customer — owns one groupe scolaire) ← linked to ONE group
  │  navigates between THEIR group's établissements; manages users/roles/sites there
  ▼
ÉTABLISSEMENT STAFF  (direction, teachers, encadrants…) ← linked to établissement(s)
     operates the daily work: élèves, notes, EDT, inscriptions, transport, pointage…
```

| Actor | Scope | Manages |
|---|---|---|
| **Platform owner** | the whole platform (all tenants) | groups (tenants), platform settings, owner staff |
| **Group admin** | ONE group + all its établissements | the group's établissements, sites, users, roles, banks |
| **Étab. staff** | their établissement(s) | élèves, inscriptions, classes, notes, EDT, transport… |

**Key principle:** *no établissement ≠ no platform.* The platform-owner console and the
group-admin console exist independently of whether any établissement has been created.

---

## 2. The tenant boundary — how each actor is "linked"

This is the crux ("how is a group admin linked to their group?"). We store the link:

- **Platform owner** → a **separate concept** (decided): a `PlatformOwner` table (or a
  user with no `groupId` and an owner flag). Belongs to **no** group. Sees everything.
- **Group admin** → **`User.groupId`** points at their one group (the tenant wall). Every
  query they make is auto-filtered to `their groupId`. One admin = one group.
- **Étab. staff** → existing `UserSchool` memberships (per-école role) — unchanged.

So a user can be in exactly one of three states:
```
PlatformOwner row exists           → platform owner   (no group, no école needed)
User.groupId set, role 'admin'     → group admin      (scoped to that group)
User.groupId null, has memberships → établissement staff
```

---

## 3. Data model changes

### New: `PlatformOwner` (separate concept, per your decision)
```
PlatformOwner
  id, email (unique), password (hashed), firstName, lastName
  isActive, createdAt, updatedAt
```
Completely separate from tenant `User`s. These are YOUR staff. They authenticate
through a parallel path (or the same login that checks this table first).

### Changed: `User` — add the tenant link
```
User {
  ...existing...
  groupId String?   // NEW — the group (tenant) a group-admin belongs to. NULL for
                    //       plain établissement staff (they're reached via memberships).
  group   Group? @relation(...)
}
```

### Changed: `Group` — gains a tenant identity + back-relation
```
Group {
  ...existing...
  users User[]      // the group-admin(s) of this tenant
}
```

No change to Établissement/Site/Élève/etc. — they're already under a group via
`School.groupId`. Tenant isolation is enforced by **filtering on the group** in queries.

---

## 4. What each actor sees (authorization)

| Query | Platform owner | Group admin | Étab staff |
|---|---|---|---|
| Groups | ALL | only their own group | — |
| Établissements | ALL (any group) | only their group's | only ones they're a member of |
| Users | ALL | only their group's users | — |
| Élèves/Notes/… | (via an établissement) | (enters an établissement) | their établissement |

Enforcement:
- **Platform owner:** bypasses all scoping (like today's platform admin).
- **Group admin:** every `list`/`get`/`create` for groups/écoles/sites/users is filtered to
  `ctx.groupId`. Creating an établissement forces `groupId = ctx.groupId`. They **cannot**
  read or touch another group's data.
- **Étab staff:** unchanged (membership-scoped).

This replaces today's single global `admin` that sees *all* schools across *all* groups —
that conflated platform-owner and group-admin into one. We split them.

---

## 5. Auth / token changes

The JWT gains the actor's tenant context:
```
platform owner:  { sub, kind: 'owner' }
group admin:     { sub, kind: 'group_admin', groupId }   (+ schoolId/role when in an école)
étab staff:      { sub, schoolId, role }                  (as today)
```
`authorize()`:
- `kind: 'owner'` → bypass everything (platform-wide).
- `kind: 'group_admin'` → allowed within `groupId`; group/école/site/user services filter by it.
- else → per-école permission check (today's behaviour).

---

## 6. Provisioning flow (platform owner creates tenants — decided)

```
1. Platform owner logs into the OWNER console.
2. Creates a Group (tenant)               → new groupe scolaire
3. Creates its first GROUP ADMIN user      → User { groupId, role 'admin', email, pwd }
4. Hands credentials to the customer.
   ──► The group admin logs in, lands in THEIR group, creates établissements, users, etc.
```

---

## 7. UI structure

Two consoles, plus the établissement workspace:

```
OWNER CONSOLE            (platform owner only)
  ├─ Groups (tenants)    create/manage groupes scolaires
  ├─ Group admins        provision the first admin per group
  └─ Platform settings

GROUP CONSOLE            (group admin — scoped to their group)
  ├─ Établissements      (of their group)
  ├─ Sites
  ├─ Users & Roles
  └─ Comptes bancaires
        │  pick an établissement ▼
ÉTABLISSEMENT WORKSPACE  (scoped to the chosen école)
  ├─ Élèves, Inscriptions, Réinscription, Affectation
  ├─ Classes, Niveaux, Années
  ├─ Notes, Évaluations, EDT         (future modules)
  └─ Teachers, Pointage, Salaires, Transport (future)
```

The current flat "Settings (groups/étabs/sites/users) + operational pages" sidebar gets
split along these lines.

---

## 8. Migration from today

- Today's global `admin` (admin@boti.test) → becomes a **PlatformOwner** (you), OR a group
  admin of a seed group — decide during build.
- Existing `School.groupId` already gives us the group→école link; we add `User.groupId`
  for the admin→group link and filter everything by it.
- The "platform admin bypass" already built becomes the **platform-owner** path; we add the
  **group-admin** scoping layer beneath it.

---

## 9. Decisions (locked)

1. **Platform owner login is SEPARATE.** Owner authenticates via its own route
   (`/api/platform/login`) against the `PlatformOwner` table, issuing an owner token
   (`kind: 'owner'`). Tenant users keep `/api/auth/login`. Two distinct doors: the owner
   console and the customer app.
2. **Group admin = `User.groupId` + role 'admin'.** Multiple admins per group is fine —
   they share that `groupId`.
3. **A group admin CAN create more group admins** for their own group (User with the same
   `groupId`, role 'admin'). They cannot touch other groups.
4. **Seed/migration:** turn the current `admin@boti.test` into a `PlatformOwner`; create a
   demo group + a group-admin user to test tenant scoping.
```
