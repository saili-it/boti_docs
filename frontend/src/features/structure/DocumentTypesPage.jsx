import { z } from 'zod';
import ResourcePage from '@/components/resource/ResourcePage';
import { Badge } from '@/components/ui/badge';
import { documentTypesResource } from '@/lib/resources';

const CATEGORIES = [
  { value: 'inscription', label: 'Inscription (pièces à fournir)' },
  { value: 'sortie', label: 'Sortie (départ de l’élève)' },
];
const catLabel = (c) => (c === 'sortie' ? 'Sortie' : 'Inscription');

/**
 * L'OBLIGATION EST UN CHOIX À TROIS ÉTATS, PAS UNE CASE À COCHER.
 *
 * Une case « obligatoire » ne sait dire qu'une chose : tout le monde, ou
 * personne. Le certificat de radiation n'entre dans aucune des deux — il n'a de
 * sens que pour un élève qui quitte un autre établissement. Coché, il affichait
 * un dossier éternellement incomplet pour un enfant qui entre en PS ; décoché,
 * plus personne ne le réclamait à ceux qui doivent le fournir.
 *
 * Les trois états se rangent donc du moins au plus exigeant, et le troisième
 * n'est offert qu'aux pièces d'INSCRIPTION : un document de sortie est remis à
 * un élève qui part, sa provenance ne veut plus rien dire à ce moment-là.
 *
 * En base, l'état vit dans deux colonnes (`required` + `requiredIf`) — ce qui
 * évite de réécrire le sens d'un booléen déjà lu ailleurs. La conversion se
 * fait ici, à l'entrée et à la sortie du formulaire.
 */
const OBLIGATIONS = [
  { value: 'optional', label: 'Facultatif' },
  { value: 'always', label: 'Obligatoire pour tous' },
  {
    value: 'previous_school',
    label: 'Obligatoire seulement si l’élève vient d’un autre établissement',
    inscriptionSeulement: true,
  },
];

const toObligation = (r) => {
  if (!r.required) return 'optional';
  return r.requiredIf === 'previous_school' ? 'previous_school' : 'always';
};

const schema = z.object({
  name: z.string().min(1, 'Nom requis'),
  category: z.enum(['inscription', 'sortie']),
  obligation: z.enum(['optional', 'always', 'previous_school'], {
    errorMap: () => ({ message: 'Choisissez quand la pièce est obligatoire' }),
  }),
  order: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

const columns = [
  { key: 'name', label: 'Document', render: (r) => <span className="font-semibold">{r.name}</span> },
  {
    key: 'category',
    label: 'Catégorie',
    render: (r) => <Badge variant={r.category === 'sortie' ? 'warning' : 'secondary'}>{catLabel(r.category)}</Badge>,
  },
  {
    key: 'required',
    label: 'Obligatoire',
    // « Obligatoire » en aplat plein, « Optionnel » en gris : c'est la colonne
    // qui décide si un dossier peut être validé sans la pièce, et les deux
    // puces de même intensité obligeaient à lire chaque ligne.
    //
    // La pièce conditionnelle prend une troisième teinte plutôt que de se
    // ranger dans l'une des deux : elle n'est ni réclamée à tous, ni
    // facultative, et la confondre avec l'un des deux est précisément ce qui
    // rendait le certificat de radiation ingérable.
    render: (r) => {
      const o = toObligation(r);
      if (o === 'optional') return <Badge variant="muted">Optionnel</Badge>;
      if (o === 'always') return <Badge className="bg-slate-800 text-white">Obligatoire</Badge>;
      return (
        <Badge
          className="bg-amber-100 text-amber-900 hover:bg-amber-100"
          title="Réclamée uniquement aux élèves dont l’ancien établissement est renseigné."
        >
          Si venu d’ailleurs
        </Badge>
      );
    },
  },
  {
    key: 'order',
    label: 'Ordre',
    render: (r) => <span className="tabular-nums text-muted-foreground">{r.order ?? 0}</span>,
  },
  {
    key: 'isActive',
    label: 'Actif',
    render: (r) => (r.isActive === false
      ? <Badge variant="muted">Inactif</Badge>
      : <Badge className="bg-green-600 text-white">Actif</Badge>),
  },
];

const fields = [
  { name: 'name', label: 'Nom du document', type: 'text', required: true, placeholder: 'Acte de naissance, Certificat de radiation…' },
  { name: 'category', label: 'Catégorie', type: 'select', required: true, options: CATEGORIES },
  {
    name: 'obligation',
    label: 'Quand est-elle obligatoire ?',
    type: 'select',
    required: true,
    emptyLabel: '— choisir —',
    hint: 'Une pièce conditionnelle reste proposée à tous les dossiers ; elle n’est simplement réclamée qu’à ceux que la condition vise.',
    // La condition disparaît pour une pièce de SORTIE : un élève qui part n'a
    // pas de provenance qui compte. L'offrir laisserait choisir un réglage sans
    // effet, et un réglage sans effet finit par être cru.
    options: (values) =>
      OBLIGATIONS.filter((o) => !o.inscriptionSeulement || (values.category ?? 'inscription') === 'inscription')
        .map(({ value, label }) => ({ value, label })),
  },
  { name: 'order', label: 'Ordre d’affichage', type: 'number' },
  { name: 'isActive', label: 'Actif', type: 'checkbox' },
];

/** Paramètres — document types (inscription pièces + documents de sortie/départ). */
export default function DocumentTypesPage() {
  return (
    <ResourcePage
      title="Documents requis"
      description="Les pièces réclamées à l’inscription et les documents remis au départ. L’ordre fixe celui de la liste à cocher ; « obligatoire » empêche de valider un dossier sans la pièce — sauf pour une pièce conditionnelle, qui n’est réclamée qu’aux dossiers que sa condition vise."
      resource={documentTypesResource}
      schema={schema}
      columns={columns}
      fields={fields}
      searchable={(r) => `${r.name} ${r.category}`}
      writePerm="enrollment:write"
      emptyValues={{ name: '', category: 'inscription', obligation: 'always', order: 0, isActive: true }}
      toFormValues={(r) => ({
        id: r.id,
        name: r.name,
        category: r.category ?? 'inscription',
        obligation: toObligation(r),
        order: r.order ?? 0,
        isActive: r.isActive !== false,
      })}
      toPayload={(v) => ({
        name: v.name,
        category: v.category,
        required: v.obligation !== 'optional',
        // Une pièce de sortie ne porte jamais de condition : si la catégorie a
        // changé après le choix, c'est la catégorie qui tranche.
        requiredIf:
          v.obligation === 'previous_school' && v.category === 'inscription' ? 'previous_school' : null,
        order: Number(v.order) || 0,
        isActive: Boolean(v.isActive),
      })}
    />
  );
}
