'use client';
import { useEffect, useState, type FormEvent } from 'react';
import type { AdminServiceLineDto, CategoryDto } from '@shared/category';
import type { ServiceDto, ServiceUsageDto } from '@shared/service';
import { Button, Input, Modal, Select, Switch } from '@/components/ui';
import { apiErrorMessage } from '@/lib/errors/api-error-message';
import {
  TAXONOMY_ERROR_COPY,
  createCategory,
  createService,
  createServiceLine,
  deleteCategory,
  deleteService,
  deleteServiceLine,
  getServiceUsage,
  updateCategory,
  updateService,
  updateServiceLine,
} from '@/lib/api/taxonomy';
import { ReplacementSelect, ServiceUsageSummary, defaultReplacement } from './ServiceImpact';

export type TaxonomyEdit =
  | { kind: 'line'; record: AdminServiceLineDto | null }
  | { kind: 'category'; record: CategoryDto | null; serviceLineId: string }
  | { kind: 'service'; record: ServiceDto | null; categoryId: string; categoryName: string };

export type TaxonomySaved =
  | { kind: 'line'; dto: AdminServiceLineDto }
  | { kind: 'category'; dto: CategoryDto }
  | { kind: 'service'; dto: ServiceDto };

const NOUN = { line: 'service line', category: 'category', service: 'service' } as const;
const NAME_MAX = 100;

// The form, then (for a service in use) a step asking what happens to the people using it.
type Step = 'form' | 'move' | 'delete';

/**
 * One modal for creating, editing and deleting any level of the taxonomy. Delete lives here (not
 * on each row) so a row has one action, and it asks for a second tap before calling the API.
 * Moving or deleting a service someone uses first shows who, and asks what to do with them:
 * move them along (moves only), or switch them to a replacement service.
 */
export function TaxonomyEditor({
  edit,
  lines,
  categories,
  onClose,
  onSaved,
  onDeleted,
}: {
  edit: TaxonomyEdit;
  lines: AdminServiceLineDto[];
  /** Every category with its services: the service form's category and replacement pickers. */
  categories: CategoryDto[];
  onClose: () => void;
  onSaved: (saved: TaxonomySaved) => void;
  onDeleted: (kind: TaxonomyEdit['kind'], id: string) => void;
}) {
  const record = edit.record;
  const isNew = record === null;
  const noun = NOUN[edit.kind];

  const [name, setName] = useState(record?.name ?? '');
  const [sortOrder, setSortOrder] = useState(record ? String(record.sortOrder) : '');
  const [isActive, setIsActive] = useState(record?.isActive ?? true);
  const [serviceLineId, setServiceLineId] = useState(
    edit.kind === 'category' ? (edit.record?.serviceLineId ?? edit.serviceLineId) : ''
  );
  const [imageUrl, setImageUrl] = useState(edit.kind === 'category' ? (edit.record?.imageUrl ?? '') : '');
  const [isCustom, setIsCustom] = useState(edit.kind === 'service' ? (edit.record?.isCustom ?? false) : false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fieldError, setFieldError] = useState<{ name?: string; sortOrder?: string; imageUrl?: string }>({});
  const [step, setStep] = useState<Step>('form');
  const serviceRecord = edit.kind === 'service' ? edit.record : null;
  const [categoryId, setCategoryId] = useState(edit.kind === 'service' ? edit.categoryId : '');
  const [usage, setUsage] = useState<ServiceUsageDto | null>(null);
  const [usageError, setUsageError] = useState('');
  const [moveMembers, setMoveMembers] = useState(true);
  const [replacementId, setReplacementId] = useState('');
  const [replacementError, setReplacementError] = useState('');

  // An existing service: load who uses it up front, so a move or delete can show it straight away.
  useEffect(() => {
    if (!serviceRecord) return;
    let live = true;
    getServiceUsage(serviceRecord.id)
      .then((u) => live && setUsage(u))
      .catch((err: unknown) => {
        if (live) setUsageError(apiErrorMessage(err, 'Couldn’t check who uses this service.', TAXONOMY_ERROR_COPY));
      });
    return () => {
      live = false;
    };
  }, [serviceRecord]);

  const moving = !!serviceRecord && categoryId !== serviceRecord.categoryId;
  const targetCategory = categories.find((c) => c.id === categoryId);

  const protectedLine = edit.kind === 'line' && !!edit.record?.isProtected;
  // Deletes the backend would refuse because something still sits underneath.
  const blockedReason =
    edit.kind === 'line' && edit.record
      ? edit.record.isProtected
        ? 'New categories default to “Other”, so it can’t be deleted.'
        : edit.record.categoryCount > 0
          ? `Move or delete its ${edit.record.categoryCount} ${edit.record.categoryCount === 1 ? 'category' : 'categories'} first, or turn it off instead.`
          : null
      : edit.kind === 'category' && edit.record && edit.record.services.length > 0
        ? `Delete its ${edit.record.services.length} ${edit.record.services.length === 1 ? 'service' : 'services'} first, or turn it off instead.`
        : null;

  function validate(): boolean {
    const next: typeof fieldError = {};
    const trimmed = name.trim();
    if (!trimmed) next.name = 'Enter a name.';
    else if (trimmed.length > NAME_MAX) next.name = `Keep it under ${NAME_MAX} characters.`;
    if (!isNew) {
      const n = Number(sortOrder);
      if (!Number.isInteger(n) || n < 1 || n > 32767) next.sortOrder = 'Use a whole number, 1 or more.';
    }
    if (edit.kind === 'category' && imageUrl.trim() && !/^https?:\/\/\S+$/i.test(imageUrl.trim())) {
      next.imageUrl = 'Use a full http(s) link, or leave it empty.';
    }
    setFieldError(next);
    return Object.keys(next).length === 0;
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (busy || !validate()) return;
    if (step === 'form' && moving) {
      // Know who's affected before moving; ask only when someone is.
      if (!usage) {
        setError(usageError || 'Still checking who uses this service. Try again in a moment.');
        return;
      }
      if (usage.inUse || usage.consultationCount > 0) {
        setReplacementId(defaultReplacement(categories, serviceRecord.categoryId, serviceRecord.id));
        setMoveMembers(true);
        setReplacementError('');
        setStep('move');
        return;
      }
    }
    if (step === 'move' && !moveMembers && !replacementId) {
      setReplacementError('Choose the service to switch them to.');
      return;
    }
    setBusy(true);
    setError('');
    const trimmed = name.trim();
    const order = Number(sortOrder);
    try {
      if (edit.kind === 'line') {
        const dto = edit.record
          ? await updateServiceLine(edit.record.id, {
              ...(protectedLine ? {} : { name: trimmed }),
              sortOrder: order,
              isActive,
            })
          : await createServiceLine({ name: trimmed });
        onSaved({ kind: 'line', dto });
      } else if (edit.kind === 'category') {
        const url = imageUrl.trim();
        const dto = edit.record
          ? await updateCategory(edit.record.id, {
              name: trimmed,
              serviceLineId,
              sortOrder: order,
              isActive,
              // The API has no "clear" for imageUrl; only send it when there's a value.
              ...(url ? { imageUrl: url } : {}),
            })
          : await createCategory({ name: trimmed, serviceLineId, ...(url ? { imageUrl: url } : {}) });
        onSaved({ kind: 'category', dto });
      } else {
        const dto = edit.record
          ? await updateService(edit.record.id, {
              name: trimmed,
              isCustom,
              isActive,
              // A move lands at the end of the new category unless the admin changed the position.
              ...(moving && order === edit.record.sortOrder ? {} : { sortOrder: order }),
              ...(moving ? { categoryId } : {}),
              ...(moving && !moveMembers ? { reassignToServiceId: replacementId } : {}),
            })
          : await createService(edit.categoryId, { name: trimmed, isCustom });
        onSaved({ kind: 'service', dto });
      }
    } catch (err) {
      setError(apiErrorMessage(err, `Could not save this ${noun}. Please try again.`, TAXONOMY_ERROR_COPY));
      setBusy(false);
    }
  }

  async function remove() {
    if (!record || busy) return;
    const needsReplacement = edit.kind === 'service' && !!usage?.inUse;
    if (needsReplacement && !replacementId) {
      setReplacementError('Choose the service to switch them to.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (edit.kind === 'line') await deleteServiceLine(record.id);
      else if (edit.kind === 'category') await deleteCategory(record.id);
      else await deleteService(record.id, needsReplacement ? replacementId : undefined);
      onDeleted(edit.kind, record.id);
    } catch (err) {
      setError(apiErrorMessage(err, `Could not delete this ${noun}. Please try again.`, TAXONOMY_ERROR_COPY));
      setBusy(false);
    }
  }

  function startDelete() {
    setError('');
    setReplacementError('');
    if (serviceRecord) setReplacementId(defaultReplacement(categories, serviceRecord.categoryId, serviceRecord.id));
    setStep('delete');
  }

  const title = isNew
    ? edit.kind === 'service'
      ? `Add a service to ${edit.categoryName}`
      : `Add a ${noun}`
    : step === 'move'
      ? `Move “${record?.name}”`
      : step === 'delete'
        ? `Delete “${record?.name}”`
        : `Edit ${noun}`;

  const fromCategory = serviceRecord ? categories.find((c) => c.id === serviceRecord.categoryId) : undefined;
  const pathOf = (c: CategoryDto | undefined) => (c ? `${c.serviceLineName} · ${c.name}` : '');

  return (
    <Modal open onClose={() => !busy && onClose()} title={title}>
      <form onSubmit={save} noValidate className="flex flex-col gap-5">
        {step === 'form' && (
          <>
            <Input
              id="taxonomy-name"
              label="Name"
              markRequired
              autoFocus
              maxLength={NAME_MAX}
              value={name}
              disabled={protectedLine}
              onChange={(e) => setName(e.target.value)}
              error={fieldError.name}
              hint={protectedLine ? 'The default line for new categories keeps its name.' : undefined}
            />

            {edit.kind === 'category' && (
              <>
                <Select
                  id="taxonomy-line"
                  label="Service line"
                  value={serviceLineId}
                  onChange={(e) => setServiceLineId(e.target.value)}
                >
                  {lines.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                      {l.isActive ? '' : ' (off)'}
                    </option>
                  ))}
                </Select>
                {edit.record && serviceLineId !== edit.record.serviceLineId && (
                  <p className="-mt-3 text-xs text-ink-3">
                    Its {edit.record.services.length === 1 ? 'service' : 'services'}, and every member who offers them,
                    move with it.
                  </p>
                )}
                <Input
                  id="taxonomy-image"
                  label="Image link (optional)"
                  type="url"
                  inputMode="url"
                  placeholder="https://"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  error={fieldError.imageUrl}
                  hint="Decorative art for the home page’s category strip."
                />
              </>
            )}

            {edit.kind === 'service' && edit.record && (
              <Select
                id="taxonomy-category"
                label="Category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                {lines.map((l) => {
                  const inLine = categories
                    .filter((c) => c.serviceLineId === l.id)
                    .sort((a, b) => a.sortOrder - b.sortOrder);
                  return inLine.length ? (
                    <optgroup key={l.id} label={l.name}>
                      {inLine.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                          {c.isActive ? '' : ' (off)'}
                        </option>
                      ))}
                    </optgroup>
                  ) : null;
                })}
              </Select>
            )}

            {edit.kind === 'service' && (
              <ToggleRow
                label="“Other (please specify)” option"
                description="Picking it asks the person to type their own service name."
                checked={isCustom}
                onChange={setIsCustom}
              />
            )}

            {!isNew && (
              <>
                <Input
                  id="taxonomy-order"
                  label="Position"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  error={fieldError.sortOrder}
                  hint={moving ? 'Leave as is to put it last in the new category.' : 'Lower numbers come first.'}
                />
                <ToggleRow
                  label="Shown to users"
                  description={
                    edit.kind === 'line'
                      ? 'Off hides this line and every category in it from pickers and filters.'
                      : 'Off hides it from pickers and filters. Existing profiles and articles keep it.'
                  }
                  checked={isActive}
                  onChange={setIsActive}
                />
              </>
            )}
          </>
        )}

        {step === 'move' && usage && serviceRecord && (
          <>
            <p className="text-sm text-ink-2">
              From <span className="font-medium text-ink">{pathOf(fromCategory)}</span> to{' '}
              <span className="font-medium text-ink">{pathOf(targetCategory)}</span>.
            </p>
            <ServiceUsageSummary usage={usage} />
            <fieldset className="flex flex-col gap-3">
              <legend className="mb-2 text-sm font-medium text-ink">What happens to them?</legend>
              <Choice
                name="move-mode"
                checked={moveMembers}
                onChange={() => setMoveMembers(true)}
                title="Move them with the service"
                description={`They keep “${serviceRecord.name}”, now under ${pathOf(targetCategory)}.`}
              />
              <Choice
                name="move-mode"
                checked={!moveMembers}
                onChange={() => setMoveMembers(false)}
                title="Keep them here — switch them to another service"
                description="Everyone above gets the service you pick instead. The moved service starts with no one on it."
              />
            </fieldset>
            {!moveMembers && (
              <ReplacementSelect
                categories={categories}
                excludeId={serviceRecord.id}
                value={replacementId}
                onChange={(id) => {
                  setReplacementId(id);
                  setReplacementError('');
                }}
                label="Switch them to"
                error={replacementError}
              />
            )}
          </>
        )}

        {step === 'delete' && (
          <>
            {edit.kind === 'service' && !usage && !usageError && (
              <p className="text-sm text-ink-3">Checking who uses this service…</p>
            )}
            {edit.kind === 'service' && usage && serviceRecord && <ServiceUsageSummary usage={usage} />}
            {edit.kind === 'service' && usage?.inUse && serviceRecord ? (
              <>
                <p className="text-sm text-ink-2">
                  They need a proper service before this one can go. Pick the service to switch everyone to; then “
                  {record?.name}” is deleted.
                </p>
                <ReplacementSelect
                  categories={categories}
                  excludeId={serviceRecord.id}
                  value={replacementId}
                  onChange={(id) => {
                    setReplacementId(id);
                    setReplacementError('');
                  }}
                  label="Switch them to"
                  error={replacementError}
                />
              </>
            ) : (
              (edit.kind !== 'service' || usage) && (
                <p className="text-sm text-ink">Delete “{record?.name}”? This can’t be undone.</p>
              )
            )}
          </>
        )}

        {(error || (step !== 'form' && usageError)) && (
          <p role="alert" className="text-sm text-error">
            {error || usageError}
          </p>
        )}

        {step === 'form' ? (
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
            {!isNew && (
              <div className="sm:mr-auto">
                <Button
                  variant="ghost"
                  className="w-full text-error sm:w-auto"
                  disabled={busy || !!blockedReason}
                  onClick={startDelete}
                >
                  Delete
                </Button>
                {blockedReason && <p className="mt-1 text-xs text-ink-3 sm:max-w-[16rem]">{blockedReason}</p>}
              </div>
            )}
            <Button variant="secondary" disabled={busy} onClick={onClose} className={isNew ? 'sm:ml-auto' : ''}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? 'Saving…' : isNew ? `Add ${noun}` : 'Save changes'}
            </Button>
          </div>
        ) : (
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setError('');
                setStep('form');
              }}
            >
              Back
            </Button>
            {step === 'move' ? (
              <Button type="submit" disabled={busy}>
                {busy ? 'Moving…' : moveMembers ? 'Move service and members' : 'Switch members and move'}
              </Button>
            ) : (
              <Button
                disabled={busy || (edit.kind === 'service' && !usage)}
                onClick={remove}
                className="bg-error hover:bg-error/90"
              >
                {busy ? 'Deleting…' : usage?.inUse ? 'Switch members and delete' : `Delete ${noun}`}
              </Button>
            )}
          </div>
        )}
      </form>
    </Modal>
  );
}

function Choice({
  name,
  checked,
  onChange,
  title,
  description,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  title: string;
  description: string;
}) {
  return (
    <label
      className={`flex min-h-[44px] cursor-pointer items-start gap-3 rounded-input border p-3.5 transition-colors ${
        checked ? 'border-ink bg-bg-card' : 'border-line hover:border-line-2'
      }`}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} className="mt-1 accent-ink" />
      <span>
        <span className="block text-sm font-medium text-ink">{title}</span>
        <span className="mt-0.5 block text-xs text-ink-3">{description}</span>
      </span>
    </label>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className="text-sm font-medium text-ink">{label}</p>
        <p className="mt-0.5 text-xs text-ink-3">{description}</p>
      </div>
      <Switch checked={checked} onChange={onChange} label={label} />
    </div>
  );
}
