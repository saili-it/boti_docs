-- Une matière ACTIVE se contrôle : le drapeau « evaluee » disparaît.
--
-- Il a vécu quelques heures et disait ce que les deux interrupteurs de coefficient
-- disaient déjà : une matière qui pèse dans la moyenne — interne, Massar, ou les
-- deux — doit bien être notée, et appelle donc ses propres épreuves.
--
-- Deux sources pour une même décision finissent toujours par se contredire, et
-- c est alors la moins visible qui gagne. Ici la moins visible aurait été
-- « evaluee », qu aucun écran n exposait : l école aurait activé sa matière dans
-- la programmation et n aurait jamais compris pourquoi elle n obtenait aucun
-- créneau au planning.
--
-- Aucune donnée perdue : la colonne était partout à sa valeur par défaut, et le
-- planning lit désormais les interrupteurs que l écran montre déjà.

ALTER TABLE "programmation_matieres" DROP COLUMN "evaluee";
