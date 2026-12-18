"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Info, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError, errorMessage } from "@/lib/api";
import type { Contract, ContractStatus, Party } from "@/lib/types";
import { toInputDate } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { Card } from "@/components/ui/States";
import { Modal } from "@/components/ui/Modal";

interface FormState {
  title: string;
  description: string;
  parties: Party[];
  startDate: string;
  endDate: string;
  status: ContractStatus;
  note: string;
}

const emptyParty = (): Party => ({ name: "", email: "", role: "" });

const fromContract = (c?: Contract): FormState => ({
  title: c?.title || "",
  description: c?.description || "",
  parties: c?.parties?.length ? c.parties.map((p) => ({ name: p.name, email: p.email || "", role: p.role || "" })) : [emptyParty(), emptyParty()],
  startDate: toInputDate(c?.startDate),
  endDate: toInputDate(c?.endDate),
  status: c?.status || "Draft",
  note: "",
});

// same rules as the api, so users get quick feedback
function validate(f: FormState) {
  const e: Record<string, string> = {};
  if (f.title.trim().length < 3) e.title = "Title must be at least 3 characters";
  const filled = f.parties.filter((p) => p.name.trim());
  if (!filled.length) e.parties = "Add at least one party";
  f.parties.forEach((p, i) => {
    if (!p.name.trim() && (p.email || p.role)) e[`parties.${i}.name`] = "Name is required";
    if (p.email && !/^\S+@\S+\.\S+$/.test(p.email)) e[`parties.${i}.email`] = "Invalid email";
  });
  if (f.startDate && f.endDate && f.endDate < f.startDate) e.endDate = "End date must be on or after start date";
  if (f.status === "Active") {
    if (!f.startDate) e.startDate = "Needed for an active contract";
    if (!f.endDate) e.endDate = e.endDate || "Needed for an active contract";
    if (filled.length < 2) e.parties = "An active contract needs at least two parties";
  }
  return e;
}

const toBody = (f: FormState) => ({
  title: f.title.trim(),
  description: f.description.trim(),
  parties: f.parties
    .filter((p) => p.name.trim())
    .map((p) => ({ name: p.name.trim(), email: p.email?.trim() || "", role: p.role?.trim() || undefined })),
  startDate: f.startDate || null,
  endDate: f.endDate || null,
});

export function ContractForm({ contract }: { contract?: Contract }) {
  const router = useRouter();
  const isEdit = Boolean(contract);
  const [form, setForm] = useState<FormState>(() => fromContract(contract));
  const [version, setVersion] = useState(contract?.version || 1);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState(false);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: "" }));
  };

  const setParty = (i: number, key: keyof Party, value: string) => {
    setForm((f) => ({ ...f, parties: f.parties.map((p, idx) => (idx === i ? { ...p, [key]: value } : p)) }));
    setErrors((e) => ({ ...e, [`parties.${i}.${key}`]: "", parties: "" }));
  };

  const save = async (useVersion = version) => {
    setSaving(true);
    try {
      if (isEdit && contract) {
        const { data } = await api.patch<Contract>(`/contracts/${contract.id}`, {
          ...toBody(form),
          version: useVersion,
          note: form.note.trim() || undefined,
        });
        toast.success(data.version > useVersion ? `Saved as version ${data.version}` : "No changes to save");
        router.push(`/contracts/${contract.id}`);
      } else {
        const { data } = await api.post<Contract>("/contracts", { ...toBody(form), status: form.status });
        toast.success("Contract created");
        router.push(`/contracts/${data.id}`);
      }
    } catch (err) {
      setSaving(false);
      if (err instanceof ApiError && err.status === 409) return setConflict(true);
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) {
        setErrors(err.fieldErrors);
        toast.error("Please fix the highlighted fields");
        return;
      }
      toast.error(errorMessage(err));
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length) {
      toast.error("Please fix the highlighted fields");
      return;
    }
    save();
  };

  // keep my edits but save them on top of the newest version
  const overwrite = async () => {
    if (!contract) return;
    try {
      const { data } = await api.get<Contract>(`/contracts/${contract.id}`);
      setVersion(data.version);
      setConflict(false);
      save(data.version);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const discard = async () => {
    if (!contract) return;
    try {
      const { data } = await api.get<Contract>(`/contracts/${contract.id}`);
      setForm(fromContract(data));
      setVersion(data.version);
      setErrors({});
      setConflict(false);
      toast.info(`Loaded latest version (v${data.version})`);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <Card className="p-5 sm:p-6">
        <h2 className="text-base font-semibold text-slate-900">Basic details</h2>
        <p className="mt-0.5 text-sm text-slate-500">What is this contract about?</p>
        <div className="mt-5 grid gap-5">
          <Field label="Title" required error={errors.title}>
            <Input value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Master Services Agreement – Acme" maxLength={200} error={errors.title} autoFocus={!isEdit} />
          </Field>
          <Field label="Description" error={errors.description} hint={`${form.description.length}/10000`}>
            <Textarea value={form.description} onChange={(e) => set("description", e.target.value)} rows={6} maxLength={10000} placeholder="Scope, key terms, payment details…" error={errors.description} />
          </Field>
          <div className="grid gap-5 sm:grid-cols-3">
            <Field label="Start date" error={errors.startDate}>
              <Input type="date" value={form.startDate} onChange={(e) => set("startDate", e.target.value)} error={errors.startDate} />
            </Field>
            <Field label="End date" error={errors.endDate}>
              <Input type="date" value={form.endDate} min={form.startDate || undefined} onChange={(e) => set("endDate", e.target.value)} error={errors.endDate} />
            </Field>
            {!isEdit && (
              <Field label="Status" hint="You can move it forward later">
                <Select value={form.status} onChange={(e) => set("status", e.target.value as ContractStatus)}>
                  <option value="Draft">Draft</option>
                  <option value="Active">Active</option>
                </Select>
              </Field>
            )}
          </div>
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Users className="size-4.5 text-slate-400" /> Parties involved
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">People who share an email here can view this contract.</p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={<Plus className="size-4" />}
            onClick={() => setForm((f) => ({ ...f, parties: [...f.parties, emptyParty()] }))}
            disabled={form.parties.length >= 20}
          >
            Add party
          </Button>
        </div>
        {errors.parties && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{errors.parties}</p>}
        <div className="mt-5 space-y-3">
          {form.parties.map((p, i) => (
            <div key={i} className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50/50 p-3 sm:grid-cols-[1fr_1fr_10rem_auto] sm:items-start">
              <Field error={errors[`parties.${i}.name`]}>
                <Input value={p.name} onChange={(e) => setParty(i, "name", e.target.value)} placeholder="Name or company" aria-label={`Party ${i + 1} name`} error={errors[`parties.${i}.name`]} />
              </Field>
              <Field error={errors[`parties.${i}.email`]}>
                <Input type="email" value={p.email} onChange={(e) => setParty(i, "email", e.target.value)} placeholder="Email (optional)" aria-label={`Party ${i + 1} email`} error={errors[`parties.${i}.email`]} />
              </Field>
              <Input value={p.role} onChange={(e) => setParty(i, "role", e.target.value)} placeholder="Role e.g. Vendor" aria-label={`Party ${i + 1} role`} />
              <button
                type="button"
                onClick={() => setForm((f) => ({ ...f, parties: f.parties.filter((_, idx) => idx !== i) }))}
                disabled={form.parties.length <= 1}
                className="flex h-10 items-center justify-center rounded-lg px-2 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:pointer-events-none disabled:opacity-30"
                aria-label={`Remove party ${i + 1}`}
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
        </div>
      </Card>

      {isEdit && (
        <Card className="p-5 sm:p-6">
          <Field label="What changed?" hint="Optional. Saved with this version so others know why it was edited.">
            <Input value={form.note} onChange={(e) => set("note", e.target.value)} placeholder="e.g. Updated payment terms" maxLength={300} />
          </Field>
          <p className="mt-4 flex items-center gap-2 text-xs text-slate-500">
            <Info className="size-3.5" /> You are editing version {version}. Saving creates version {version + 1}.
          </p>
        </Card>
      )}

      <div className="sticky bottom-0 -mx-4 flex justify-end gap-2 border-t border-slate-200 bg-slate-50/90 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border sm:bg-white">
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" loading={saving}>
          {isEdit ? "Save changes" : "Create contract"}
        </Button>
      </div>

      <Modal
        open={conflict}
        onClose={() => setConflict(false)}
        title="Someone else changed this contract"
        description="While you were editing, another person saved a newer version."
        footer={
          <>
            <Button variant="secondary" onClick={discard}>
              Discard mine, load latest
            </Button>
            <Button onClick={overwrite}>Save mine on top</Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          You can load their latest version (your edits will be lost), or save your edits on top of it. Both versions are kept in the
          history either way.
        </p>
      </Modal>
    </form>
  );
}
