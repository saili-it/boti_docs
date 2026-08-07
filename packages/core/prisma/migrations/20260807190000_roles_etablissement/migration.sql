-- Les rôles RÉELS de l'établissement.
--
-- Le produit n'en connaissait que sept, nommés en anglais (« Accountant »,
-- « Teacher »), là où l'école en distingue dix-neuf : un responsable financier
-- n'est pas un caissier, un censeur n'est pas un surveillant général, et
-- l'admission n'est ni l'un ni l'autre. Les faire tenir dans sept cases
-- obligeait à donner à quelqu'un des droits qui ne sont pas les siens.
--
-- Les sept slugs d'origine sont CONSERVÉS : users.role les stocke en clair et
-- du code s'y réfère (ROLES.ADMIN au démarrage, ROLES.PARENT par défaut à la
-- création d'un compte). Seuls leurs libellés changent, et treize fonctions
-- s'ajoutent.
--
-- Le rôle « parent » reste bien qu'absent de la liste de l'école : c'est le
-- rôle par défaut de tout compte créé, et le retirer casserait la création
-- d'utilisateurs. Il n'ouvre rien d'autre que sa propre fiche.

INSERT INTO "roles" ("id", "name", "label", "isSystem", "createdAt", "updatedAt")
SELECT v.id, v.name, v.label, v.system, now(), now()
FROM (VALUES
  ('role_admin', 'admin', 'Administrateur', true),
  ('role_direction', 'direction', 'Direction Générale', true),
  ('role_teacher', 'teacher', 'Professeur', true),
  ('role_encadrant', 'encadrant', 'Encadrant pédagogique', true),
  ('role_accountant', 'accountant', 'Agent Financier (caissier)', true),
  ('role_transport', 'transport', 'Agent de transport', true),
  ('role_parent', 'parent', 'Parent', true),
  ('role_responsable_financier', 'responsable_financier', 'Responsable financier', true),
  ('role_assistant_financier_pedago', 'assistant_financier_pedago', 'Assistant Financier & Pédagogique', true),
  ('role_responsable_pedagogique', 'responsable_pedagogique', 'Responsable Pédagogique', true),
  ('role_assistant', 'assistant', 'Assistant', true),
  ('role_educatrice', 'educatrice', 'Educatrice', true),
  ('role_assistant_rh', 'assistant_rh', 'Assistant(e) RH', true),
  ('role_communication', 'communication', 'Communication', true),
  ('role_surveillant_general', 'surveillant_general', 'Surveillant général', true),
  ('role_censeur', 'censeur', 'Censeur', true),
  ('role_agent_sortie', 'agent_sortie', 'Agent de sortie', true),
  ('role_responsable_it', 'responsable_it', 'Responsable IT', true),
  ('role_responsable_etage', 'responsable_etage', 'Resp-étage', true),
  ('role_admission', 'admission', 'Admission', true)
) AS v(id, name, label, system)
ON CONFLICT ("name") DO UPDATE SET "label" = EXCLUDED."label", "updatedAt" = now();

-- Les droits d'amorçage des nouvelles fonctions, sur CHAQUE établissement.
-- Rien n'est semé pour les sept rôles d'origine : leurs permissions ont pu être
-- ajustées à la main depuis, et les réécrire effacerait ce réglage.
INSERT INTO "role_permissions" ("id", "roleId", "schoolId", "permission")
SELECT
  'seed_' || substr(md5(r."id" || s."id" || v.permission), 1, 24),
  r."id", s."id", v.permission
FROM (VALUES
  ('responsable_financier', 'student:read'),
  ('responsable_financier', 'level:read'),
  ('responsable_financier', 'academicYear:read'),
  ('responsable_financier', 'bankAccount:read'),
  ('responsable_financier', 'bankAccount:write'),
  ('responsable_financier', 'finance:read'),
  ('responsable_financier', 'finance:write'),
  ('responsable_financier', 'finance:discountAdmin'),
  ('responsable_financier', 'finance:avoir'),
  ('responsable_financier', 'finance:validate'),
  ('assistant_financier_pedago', 'student:read'),
  ('assistant_financier_pedago', 'class:read'),
  ('assistant_financier_pedago', 'preinscription:read'),
  ('assistant_financier_pedago', 'preinscription:write'),
  ('assistant_financier_pedago', 'enrollment:read'),
  ('assistant_financier_pedago', 'finance:read'),
  ('assistant_financier_pedago', 'finance:write'),
  ('responsable_pedagogique', 'employee:read'),
  ('responsable_pedagogique', 'level:read'),
  ('responsable_pedagogique', 'academicYear:read'),
  ('responsable_pedagogique', 'student:read'),
  ('responsable_pedagogique', 'student:write'),
  ('responsable_pedagogique', 'class:read'),
  ('responsable_pedagogique', 'class:write'),
  ('responsable_pedagogique', 'class:delete'),
  ('responsable_pedagogique', 'enrollment:read'),
  ('responsable_pedagogique', 'enrollment:write'),
  ('responsable_pedagogique', 'evaluation:read'),
  ('responsable_pedagogique', 'evaluation:write'),
  ('responsable_pedagogique', 'attendance:read'),
  ('responsable_pedagogique', 'attendance:write'),
  ('assistant', 'student:read'),
  ('assistant', 'class:read'),
  ('assistant', 'preinscription:read'),
  ('assistant', 'preinscription:write'),
  ('assistant', 'enrollment:read'),
  ('educatrice', 'student:read'),
  ('educatrice', 'class:read'),
  ('educatrice', 'attendance:read'),
  ('educatrice', 'attendance:write'),
  ('assistant_rh', 'employee:read'),
  ('assistant_rh', 'employee:write'),
  ('assistant_rh', 'user:read'),
  ('communication', 'student:read'),
  ('communication', 'class:read'),
  ('communication', 'preinscription:read'),
  ('surveillant_general', 'student:read'),
  ('surveillant_general', 'class:read'),
  ('surveillant_general', 'enrollment:read'),
  ('surveillant_general', 'attendance:read'),
  ('surveillant_general', 'attendance:write'),
  ('censeur', 'level:read'),
  ('censeur', 'academicYear:read'),
  ('censeur', 'student:read'),
  ('censeur', 'student:write'),
  ('censeur', 'class:read'),
  ('censeur', 'class:write'),
  ('censeur', 'evaluation:read'),
  ('censeur', 'evaluation:write'),
  ('censeur', 'attendance:read'),
  ('censeur', 'attendance:write'),
  ('agent_sortie', 'student:read'),
  ('agent_sortie', 'class:read'),
  ('agent_sortie', 'attendance:read'),
  ('responsable_it', 'role:read'),
  ('responsable_it', 'role:write'),
  ('responsable_it', 'user:read'),
  ('responsable_it', 'user:write'),
  ('responsable_it', 'school:read'),
  ('responsable_it', 'site:read'),
  ('responsable_it', 'site:write'),
  ('responsable_it', 'room:read'),
  ('responsable_it', 'room:write'),
  ('responsable_it', 'level:read'),
  ('responsable_it', 'academicYear:read'),
  ('responsable_etage', 'student:read'),
  ('responsable_etage', 'class:read'),
  ('responsable_etage', 'attendance:read'),
  ('responsable_etage', 'attendance:write'),
  ('admission', 'level:read'),
  ('admission', 'academicYear:read'),
  ('admission', 'preinscription:read'),
  ('admission', 'preinscription:write'),
  ('admission', 'student:read'),
  ('admission', 'student:write'),
  ('admission', 'enrollment:read'),
  ('admission', 'enrollment:write'),
  ('admission', 'class:read'),
  ('admission', 'finance:read')
) AS v(role_name, permission)
JOIN "roles" r ON r."name" = v.role_name
CROSS JOIN "schools" s
ON CONFLICT DO NOTHING;
