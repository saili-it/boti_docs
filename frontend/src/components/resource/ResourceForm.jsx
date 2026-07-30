import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';

/**
 * Generic create/edit form rendered in a dialog.
 *
 * fields: [{ name, label, type, options?, required?, placeholder?, hint?, emptyLabel? }]
 *   type:       'text' | 'number' | 'date' | 'checkbox' | 'select'
 *   options:    for a select — an array, or a function of the CURRENT form values
 *               when the choices depend on another field (e.g. the services a
 *               remise may target depend on its tier and recurrence)
 *   emptyLabel: label of a select's empty choice, when "— sélectionner —" reads
 *               wrong (e.g. "Toute la facture" for an optional target)
 *   hint:       a line of explanation under the input
 */
export default function ResourceForm({
  open,
  onClose,
  title,
  fields,
  schema,
  initialValues = {},
  onSubmit,
  submitting,
  serverError,
}) {
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: initialValues,
  });

  // Only read by fields whose `options` is a function — watching everything keeps
  // those choices in step as the user changes the fields they depend on.
  const values = watch();

  // Auto-focus the first text-like field when the dialog opens.
  const firstFocusable = fields.find((f) =>
    !['checkbox', 'select'].includes(f.type)
  )?.name;

  return (
    <Dialog open={open} onClose={onClose}>
      <DialogHeader title={title} />
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {fields.map((f) => (
          <div key={f.name} className="space-y-1.5">
            {f.type !== 'checkbox' && (
              <Label htmlFor={f.name}>
                {f.label}
                {f.required && <span className="text-destructive"> *</span>}
              </Label>
            )}

            {f.type === 'select' ? (
              <Select id={f.name} {...register(f.name)}>
                <option value="">{f.emptyLabel ?? '— sélectionner —'}</option>
                {(typeof f.options === 'function' ? f.options(values) : f.options ?? []).map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            ) : f.type === 'checkbox' ? (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" {...register(f.name)} className="h-4 w-4" />
                {f.label}
              </label>
            ) : (
              <Input
                id={f.name}
                type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'}
                placeholder={f.placeholder}
                autoFocus={f.name === firstFocusable}
                {...register(f.name, f.type === 'number' ? { valueAsNumber: true } : {})}
              />
            )}

            {f.hint && !errors[f.name] && (
              <p className="text-xs text-muted-foreground">{f.hint}</p>
            )}
            {errors[f.name] && (
              <p className="text-xs text-destructive">{errors[f.name].message}</p>
            )}
          </div>
        ))}

        {serverError && <p className="text-sm text-destructive">{serverError}</p>}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
