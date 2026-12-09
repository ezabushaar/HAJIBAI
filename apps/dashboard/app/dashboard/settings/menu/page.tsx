import type { Metadata } from "next";
import { addService, removeService, saveService } from "@/app/actions/menu";
import { FormError, SavedNote } from "@/components/notice";
import { Section } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { btnQuiet, btnSmall, input, label, panel } from "@/components/ui";
import { canManage, requireOrg } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Services and prices" };

// The services or menu the receptionist can quote. Prices are said exactly as written here.
export default async function Menu({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const sp = await searchParams;
  const { supabase, org } = await requireOrg();
  const canEdit = canManage(org.role);
  const { data: services } = await supabase
    .from("services")
    .select("id, name, price, description, active")
    .order("position")
    .order("name");

  return (
    <div className="space-y-10">
      {sp.error || sp.saved ? (
        <div className="space-y-2">
          <FormError code={sp.error} />
          <SavedNote code={sp.saved} />
        </div>
      ) : null}
      <Section
        id="services"
        title="Services and prices"
        intro="What callers can ask the price of. The receptionist reads a price exactly as you write it here and never adds up a total. Leave the price empty if it depends."
      >
        {services?.length ? (
          <ul className={`${panel} divide-y divide-neutral-200 text-sm`}>
            {services.map((s) =>
              canEdit ? (
                <li key={s.id} className="px-4 py-3">
                  <form action={saveService} className="flex flex-wrap items-end gap-3">
                    <input type="hidden" name="id" value={s.id} />
                    <div className="min-w-0 flex-1 basis-48">
                      <label htmlFor={`name-${s.id}`} className="sr-only">Service</label>
                      <input id={`name-${s.id}`} name="name" dir="auto" required maxLength={120} defaultValue={s.name} className={input} />
                    </div>
                    <div className="w-32">
                      <label htmlFor={`price-${s.id}`} className="sr-only">Price</label>
                      <input id={`price-${s.id}`} name="price" dir="auto" maxLength={60} defaultValue={s.price} placeholder="Price" className={input} />
                    </div>
                    <div className="min-w-0 flex-1 basis-64">
                      <label htmlFor={`about-${s.id}`} className="sr-only">Description</label>
                      <input id={`about-${s.id}`} name="description" dir="auto" maxLength={300} defaultValue={s.description} placeholder="Description, optional" className={input} />
                    </div>
                    <label className="flex items-center gap-2 text-xs text-slate">
                      <input type="checkbox" name="active" defaultChecked={s.active} className="h-4 w-4 accent-carbon" />
                      Offered
                    </label>
                    <SubmitButton className={btnSmall} pendingText="Saving...">Save</SubmitButton>
                    <button formAction={removeService} className={btnSmall}>Remove</button>
                  </form>
                </li>
              ) : (
                <li key={s.id} className="flex items-baseline justify-between gap-3 px-4 py-3">
                  <span className="min-w-0">
                    <span className="block font-medium" dir="auto">{s.name}{s.active ? "" : " (not offered)"}</span>
                    {s.description ? <span className="block text-neutral-600" dir="auto">{s.description}</span> : null}
                  </span>
                  <span className="font-mono tabular-nums" dir="auto">{s.price || "Not listed"}</span>
                </li>
              ),
            )}
          </ul>
        ) : (
          <p className="text-sm text-neutral-600">
            No services yet. Without them, the receptionist says it is not sure of prices and offers to take a message.
          </p>
        )}
        {canEdit ? (
          <form action={addService} className="mt-4 flex flex-wrap items-end gap-3">
            <div className="min-w-0 flex-1 basis-48">
              <label htmlFor="new-name" className={label}>Service</label>
              <input id="new-name" name="name" dir="auto" required maxLength={120} placeholder="Haircut" className={`${input} mt-1`} />
            </div>
            <div className="w-32">
              <label htmlFor="new-price" className={label}>Price</label>
              <input id="new-price" name="price" dir="auto" maxLength={60} placeholder="$25" className={`${input} mt-1`} />
            </div>
            <div className="min-w-0 flex-1 basis-64">
              <label htmlFor="new-about" className={label}>Description, optional</label>
              <input id="new-about" name="description" dir="auto" maxLength={300} placeholder="Includes a wash" className={`${input} mt-1`} />
            </div>
            <SubmitButton className={btnQuiet} pendingText="Adding...">Add service</SubmitButton>
          </form>
        ) : null}
      </Section>
    </div>
  );
}
