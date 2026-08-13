/** Le dossier employé répond-il ? Photo + pièces, déposées puis relues. */
const BASE = 'http://localhost:3003/api';
let T = null;
const brut = async (p, o = {}) => {
  const h = { ...(T ? { Authorization: 'Bearer ' + T } : {}) };
  if (!(o.body instanceof FormData)) h['Content-Type'] = 'application/json';
  const r = await fetch(BASE + p, { ...o, headers: { ...h, ...(o.headers || {}) } });
  const ct = r.headers.get('content-type') || '';
  return {
    s: r.status,
    b: ct.includes('json') ? await r.json().catch(() => ({})) : {},
    taille: ct.includes('json') ? null : (await r.arrayBuffer()).byteLength,
    ct,
  };
};
const call = async (p, o) => (await brut(p, o)).b;

T = (await call('/auth/login', {
  method: 'POST', body: JSON.stringify({ email: 'admin@boti.test', password: 'admin123' }),
})).token;
const ecole = (await call('/schools')).schools.find((s) => s.name.includes('Centre'));
T = (await call('/auth/select-school', { method: 'POST', body: JSON.stringify({ schoolId: ecole.id }) })).token;

// Un employé jetable, sur un vrai poste enseignant.
const poste = (await call('/postes')).postes.find((p) => p.label === 'Professeur');
const emp = (await call('/employees', {
  method: 'POST',
  body: JSON.stringify({
    firstName: 'ZZ-SONDE', lastName: 'DOSSIER', gender: 'F',
    posteId: poste.id, hireDate: '2026-09-01',
  }),
})).employee;
console.log(`employé : ${emp.firstName} ${emp.lastName} — poste ${emp.posteLabel} — type ${emp.type}`);

/* ----------------------------------------------------------------- photo -- */
// Un PNG 1×1 valide, le plus petit fichier image qui existe.
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);
const fdPhoto = new FormData();
fdPhoto.append('file', new Blob([png], { type: 'image/png' }), 'photo.png');
const up = await brut(`/employees/${emp.id}/photo`, { method: 'POST', body: fdPhoto });
console.log(`1. déposer la photo → ${up.s} clé=${up.b.employee?.photo ?? '—'}`);

const relue = await brut(`/files/employee/${emp.id}/photo`);
console.log(`2. relire la photo → ${relue.s} ${relue.taille} octets (${relue.ct})`);

/* ---------------------------------------------------------------- pièces -- */
const deposer = async (label, nom, contenu, type) => {
  const fd = new FormData();
  fd.append('label', label);            // le libellé AVANT le fichier
  fd.append('file', new Blob([contenu], { type }), nom);
  return brut(`/employees/${emp.id}/documents`, { method: 'POST', body: fd });
};

const cv = await deposer('CV', 'cv-sonde.pdf', Buffer.from('%PDF-1.4 sonde'), 'application/pdf');
console.log(`3. déposer un CV → ${cv.s} « ${cv.b.document?.label} » (${cv.b.document?.fileName}, ${cv.b.document?.size} o) par ${cv.b.document?.uploadedByLabel ?? '—'}`);

const cin = await deposer('CIN', 'cin.png', png, 'image/png');
console.log(`4. déposer une CIN → ${cin.s} « ${cin.b.document?.label} »`);

const sansLabel = await deposer('', 'x.pdf', Buffer.from('x'), 'application/pdf');
console.log(`5. sans libellé → ${sansLabel.s} (attendu 400) ${sansLabel.b.message ?? ''}`);

const liste = await call(`/employees/${emp.id}/documents`);
console.log(`6. la liste → ${liste.documents?.length} pièces : ${(liste.documents ?? []).map((d) => d.label).join(', ')}`);

const fichier = await brut(`/files/employee-document/${cv.b.document.id}`);
console.log(`7. ouvrir le CV → ${fichier.s} ${fichier.taille} octets (${fichier.ct})`);

const supp = await brut(`/employees/${emp.id}/documents/${cin.b.document.id}`, { method: 'DELETE' });
const apres = await call(`/employees/${emp.id}/documents`);
console.log(`8. retirer la CIN → ${supp.s} ; reste ${apres.documents?.length} pièce(s)`);

const orphelin = await brut(`/files/employee-document/${cin.b.document.id}`);
console.log(`9. la pièce retirée ne s'ouvre plus → ${orphelin.s} (attendu 404)`);

/* ---------------------------------------------------------------- ménage -- */
await brut(`/employees/${emp.id}`, { method: 'DELETE', body: JSON.stringify({ reason: 'sonde' }) });
const reste = ((await call('/employees')).employees ?? []).filter((e) => e.firstName?.includes('ZZ-SONDE'));
console.log(`\nménage : ${reste.length} employé de sonde restant`);
