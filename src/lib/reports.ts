import { query } from "./db";

type Finding = { text: string; source: string };
type ReportInput = { report: string; findings: Finding[]; dollars: number };
type Report = ReportInput & { createdAt: Date };

export async function saveReport(
  requestId: string,
  value: ReportInput,
): Promise<boolean> {
  // Select the parent inside the write so a missing ticket never stores an orphan.
  const rows = await query(
    "insert into reports (id, request_id, report, findings, dollars) select $1, id, $3, $4::jsonb, $5 from requests where id::text = $2 for key share returning id",
    [
      crypto.randomUUID(),
      requestId,
      value.report,
      JSON.stringify(value.findings),
      value.dollars,
    ],
  );
  return rows.length > 0;
}

export async function latestReport(
  requestId: string,
): Promise<Report | undefined> {
  const [report] = await query<Report>(
    'select report, findings, dollars, created_at as "createdAt" from reports where request_id::text = $1 order by created_at desc, seq desc limit 1',
    [requestId],
  );
  return report;
}
