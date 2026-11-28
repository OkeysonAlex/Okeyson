const styles: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  APPROVED: "bg-green-100 text-green-800",
  REJECTED: "bg-slate-200 text-slate-700",
  PAID: "bg-green-100 text-green-800",
  PART_PAID: "bg-amber-100 text-amber-800",
  UNPAID: "bg-red-100 text-red-800",
};

const labels: Record<string, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  PAID: "Paid",
  PART_PAID: "Part-paid",
  UNPAID: "Unpaid",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${styles[status] ?? "bg-slate-100"}`}>
      {labels[status] ?? status}
    </span>
  );
}
