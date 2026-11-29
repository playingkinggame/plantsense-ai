import { Badge, Card, CardTitle, EmptyState, ErrorBox, PageHeader, Spinner, fmtTime } from "../components/ui";
import UploadWizard from "../features/UploadWizard";
import { useAsync } from "../hooks/useAsync";
import { api } from "../services/api";

export default function DatasetManager() {
  const ds = useAsync(api.datasets, []);
  return (
    <>
      <PageHeader title="Dataset Manager" subtitle="Uploaded and generated datasets. Only labelled, validated datasets can train a model." />
      <Card className="mb-6">
        <CardTitle>Datasets</CardTitle>
        {ds.error ? <ErrorBox error={ds.error} onRetry={ds.reload} /> : ds.loading ? <Spinner /> : !ds.data?.length ? <EmptyState title="No datasets yet" text="Upload a file below, or train the demo model in the ML Laboratory to generate a synthetic dataset." /> : (
          <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="text-xs text-slate-500"><th className="py-1">ID</th><th>Name</th><th>Source</th><th>Rows</th><th>Status</th><th>Created</th></tr></thead>
            <tbody>{ds.data.map((d) => <tr key={d.id} className="border-t border-forest-100 dark:border-forest-800"><td className="py-2">{d.id}</td><td>{d.name}</td><td>{d.is_synthetic ? <Badge tone="amber">SYNTHETIC</Badge> : <Badge>{d.source}</Badge>}</td><td>{d.row_count}</td><td>{d.status ?? "—"}</td><td className="text-xs">{fmtTime(d.created_at)}</td></tr>)}</tbody></table></div>)}
      </Card>
      <UploadWizard onChanged={ds.reload} />
    </>
  );
}
