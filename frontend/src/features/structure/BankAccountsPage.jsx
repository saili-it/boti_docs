import ResourcePage from '@/components/resource/ResourcePage';
import { bankAccountsResource, schoolsResource } from '@/lib/resources';
import { bankAccountSchema as schema } from './structure.schemas';

const columns = [
  { key: 'school', label: 'Établissement', render: (r) => r.school?.name ?? '—' },
  { key: 'banque', label: 'Banque' },
  { key: 'agence', label: 'Agence', render: (r) => r.agence || '—' },
  { key: 'rib', label: 'RIB' },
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
      description="Les comptes bancaires des établissements du groupe. Chaque compte est lié à un établissement."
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
