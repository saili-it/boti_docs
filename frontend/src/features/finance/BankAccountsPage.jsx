import ResourcePage from '@/components/resource/ResourcePage';
import { bankAccountsResource, schoolsResource } from '@/lib/resources';
import { bankAccountSchema as schema } from './finance.schemas';

/**
 * Un RIB marocain fait 24 chiffres d'affilée.
 *
 * Recopié sur un ordre de virement, il se lit chiffre par chiffre : le
 * présenter en blocs de quatre est la différence entre une lecture sûre et un
 * virement parti au mauvais compte. Le découpage n'a lieu QUE sur les 24
 * chiffres attendus — un RIB saisi autrement (espaces, format étranger) est
 * rendu tel qu'il a été enregistré plutôt que recomposé de travers.
 */
const formatRib = (rib) => {
  const brut = String(rib ?? '').trim();
  if (!/^\d{24}$/.test(brut)) return brut || '—';
  return brut.replace(/(\d{4})(?=\d)/g, '$1 ');
};

const columns = [
  { key: 'school', label: 'Établissement', render: (r) => r.school?.name ?? '—' },
  {
    key: 'banque',
    label: 'Banque',
    // La banque et son agence sont UNE information — « BMCE, agence Maârif ».
    // Deux colonnes pour cela poussaient le RIB, qui est le vrai contenu de la
    // ligne, à l'extrémité droite de l'écran.
    render: (r) => (
      <div className="min-w-0">
        <div className="truncate font-semibold">{r.banque}</div>
        {r.agence && <div className="truncate text-xs text-muted-foreground">{r.agence}</div>}
      </div>
    ),
  },
  {
    key: 'rib',
    label: 'RIB',
    render: (r) => (
      <span className="whitespace-nowrap font-mono text-sm tabular-nums tracking-wide">
        {formatRib(r.rib)}
      </span>
    ),
  },
];

export default function BankAccountsPage() {
  const { data: schools } = schoolsResource.useList();

  const fields = [
    {
      name: 'schoolId',
      label: 'Établissement',
      type: 'select',
      required: true,
      options: (schools || []).map((s) => ({ value: s.id, label: s.name })),
    },
    { name: 'banque', label: 'Banque', type: 'text', required: true },
    { name: 'agence', label: 'Agence', type: 'text' },
    { name: 'rib', label: 'RIB', type: 'text', required: true },
  ];

  return (
    <ResourcePage
      title="Comptes bancaires"
      description="Les comptes bancaires des établissements du groupe. Chaque compte est lié à un établissement, et c'est son RIB qui figure sur les documents remis aux parents."
      resource={bankAccountsResource}
      schema={schema}
      columns={columns}
      fields={fields}
      searchable={(r) => `${r.banque} ${r.agence ?? ''} ${r.rib} ${r.school?.name ?? ''}`}
      writePerm="bankAccount:write"
      emptyValues={{ schoolId: '', banque: '', agence: '', rib: '' }}
      toFormValues={(r) => ({
        id: r.id,
        schoolId: r.school?.id ?? r.schoolId ?? '',
        banque: r.banque,
        agence: r.agence ?? '',
        rib: r.rib,
      })}
      toPayload={(v) => ({
        schoolId: v.schoolId,
        banque: v.banque,
        agence: v.agence || null,
        rib: v.rib,
      })}
    />
  );
}
