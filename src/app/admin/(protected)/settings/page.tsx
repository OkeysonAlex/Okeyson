import type { Metadata } from "next";
import { Card } from "@/components/ui";
import { listAdmins, requireAdmin } from "@/server/auth";
import { formatMoney } from "@/server/domain";
import { getSettings, listClasses, listItemTypes } from "@/server/settings";
import { AdminsSection, ClassesSection, GeneralForm, ItemTypesSection } from "./SettingsForms";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const me = await requireAdmin();
  const [settings, classes, itemTypes, admins] = await Promise.all([
    getSettings(),
    listClasses({ includeInactive: true }),
    listItemTypes({ includeInactive: true }),
    listAdmins(),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">Settings</h1>
      <Card title="General">
        <GeneralForm currentTerm={settings.currentTerm} currency={settings.currency} />
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Classes and fees">
          <ClassesSection
            rows={classes.map((c) => ({
              id: c.id,
              name: c.name,
              active: c.active,
              fee: formatMoney(c.feePerTerm, settings.currency),
              feeInput: (c.feePerTerm / 100).toFixed(2),
            }))}
          />
        </Card>
        <Card title="Item types">
          <ItemTypesSection rows={itemTypes.map((t) => ({ id: t.id, name: t.name, active: t.active }))} />
        </Card>
      </div>
      <Card title="Admins">
        <AdminsSection admins={admins.map((a) => ({ id: a.id, name: a.name, email: a.email, active: a.active, isMe: a.id === me.id }))} />
      </Card>
    </div>
  );
}
