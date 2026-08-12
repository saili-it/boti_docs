-- Réparer les traces signées « Inconnu ».
--
-- Le jeton ne porte que « sub », « schoolId » et « role » : les services qui
-- voulaient écrire « saisi par … » lisaient un nom qui n y était pas, et
-- retombaient sur le repli. Quinze feuilles d appel portaient donc « Inconnu »
-- à la place d un nom.
--
-- Le libellé est un INSTANTANÉ — c est tout son intérêt : il survit à la
-- suppression du compte. Mais ici l identifiant est encore là, et le compte
-- aussi : l information n est pas perdue, seulement mal recopiée. On la
-- recopie donc correctement, une fois.
--
-- Les lignes dont le compte a réellement disparu gardent « Inconnu » : c est
-- alors la vérité, et l inventer serait pire que l avouer.
--
-- Rejouable : ne touche que ce qui vaut exactement « Inconnu ».

UPDATE "roll_calls" rc
SET "takenByLabel" = COALESCE(
  NULLIF(TRIM(CONCAT(e."lastName", ' ', e."firstName")), ''),
  SPLIT_PART(u."email", '@', 1),
  'Inconnu'
)
FROM "users" u
LEFT JOIN "employees" e ON e."id" = u."employeeId"
WHERE rc."takenById" = u."id"
  AND rc."takenByLabel" = 'Inconnu';

UPDATE "attendance_entries" ae
SET "justifiedByLabel" = COALESCE(
  NULLIF(TRIM(CONCAT(e."lastName", ' ', e."firstName")), ''),
  SPLIT_PART(u."email", '@', 1),
  'Inconnu'
)
FROM "users" u
LEFT JOIN "employees" e ON e."id" = u."employeeId"
WHERE ae."justifiedById" = u."id"
  AND ae."justifiedByLabel" = 'Inconnu';

UPDATE "justification_requests" jr
SET "submittedByLabel" = COALESCE(
  NULLIF(TRIM(CONCAT(e."lastName", ' ', e."firstName")), ''),
  SPLIT_PART(u."email", '@', 1),
  'Inconnu'
)
FROM "users" u
LEFT JOIN "employees" e ON e."id" = u."employeeId"
WHERE jr."submittedById" = u."id"
  AND jr."submittedByLabel" = 'Inconnu';

UPDATE "justification_requests" jr
SET "decidedByLabel" = COALESCE(
  NULLIF(TRIM(CONCAT(e."lastName", ' ', e."firstName")), ''),
  SPLIT_PART(u."email", '@', 1),
  'Inconnu'
)
FROM "users" u
LEFT JOIN "employees" e ON e."id" = u."employeeId"
WHERE jr."decidedById" = u."id"
  AND jr."decidedByLabel" = 'Inconnu';
