import { Suspense } from "react";
import { PageFallback } from "@/components/page-fallback";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Timeline } from "@/components/proposal-status";
import { Card, CardTitle, Notice, PageHeader, buttonClass } from "@/components/ui";
import { REVIEWERS, ROLE_LABEL, STAGE_LABEL, fmtDate, fmtDateTime, addDays, SLA_DAYS } from "@/lib/db";
import { sendReminder } from "@/lib/actions";
import {
  categoryFor,
  deadlineOf,
  getEmployee,
  getProposal,
  inApproval,
  isOverdue,
  lateDays,
  overdueReviewers,
  recommendationFor,
  reviewProgress,
  reviewSentAt,
  slaText,
} from "@/lib/queries";
import { requireRole } from "@/lib/session";

export const metadata = { title: "Rincian status persetujuan · AURA Talent" };

async function PersetujuanDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("hr");
  const { id } = await params;
  const p = getProposal(id);
  if (!p) notFound();

  const approval = inApproval(p);
  const last = p.log[p.log.length - 1];
  const reviewing = p.stage === "review";
  const progress = reviewProgress(p);
  const late = overdueReviewers(p);
  const lateNames = late.map((r) => ROLE_LABEL[r]).join(", ");
  const firstCandidate = p.candidates[0] ? getEmployee(p.candidates[0].badge) : undefined;

  return (
    <>
      <PageHeader
        title="Rincian status persetujuan"
        subtitle={`${p.id} · ${p.title} · Pengusul HR · ${p.candidates.length} kandidat`}
        back={
          <Link href="/hr/persetujuan" className="hover:underline">
            ← Daftar status usulan
          </Link>
        }
      />

      {p.stage === "draft" ? (
        <Notice tone="warn" title="Draf usulan belum dikirim" className="mb-6">
          Usulan harus memuat 2–5 kandidat sebelum dikirim ke peninjau.{" "}
          <Link href={`/hr/pencalonan`} className="font-semibold underline">
            Buka formulir pencalonan
          </Link>
        </Notice>
      ) : (
        <Notice
          className="mb-6"
          tone={approval && isOverdue(p) ? "danger" : "brand"}
          title={
            reviewing
              ? `Dalam peninjauan · ${progress.sent.length} dari ${progress.total} catatan terkirim`
              : p.stage === "selesai"
                ? "Persetujuan akhir selesai"
                : p.stage === "ditolak"
                  ? "Usulan ditolak PIHC"
                  : `Menunggu keputusan ${STAGE_LABEL[p.stage]}${p.held ? " · Ditahan menunggu wawancara" : ""}`
          }
        >
          {reviewing ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <span>
                Dikirim ke {progress.total} peninjau sekaligus pada {fmtDateTime(p.log.find((l) => l.stage === "hr")?.at ?? p.submittedAt)} · Batas
                catatan {fmtDate(deadlineOf(p))}
                {late.length > 0 ? (
                  <>
                    {" · "}
                    <strong className="text-danger">
                      {lateNames} terlambat {lateDays(p)} hari
                    </strong>
                  </>
                ) : null}
                <span className="sr-only"> (SLA {SLA_DAYS} hari, {addDays(p.enteredAt, SLA_DAYS)})</span>
              </span>
              {late.length > 0 ? (
                <form action={sendReminder}>
                  <input type="hidden" name="proposalId" value={p.id} />
                  <button type="submit" className={buttonClass("secondary")}>
                    Kirim pengingat ke {lateNames}
                  </button>
                </form>
              ) : null}
            </div>
          ) : approval ? (
            <>
              Masuk tahap ini {fmtDate(p.enteredAt)}
              {last ? ` · Terakhir: ${last.action} ${fmtDateTime(last.at)}` : ""} · Batas keputusan: {fmtDate(deadlineOf(p))} ·{" "}
              <strong>{slaText(p)}</strong>
            </>
          ) : p.stage === "ditolak" ? (
            `Penolakan ${last ? fmtDateTime(last.at) : ""}${last?.note ? ` · Alasan: ${last.note}` : ""}`
          ) : (
            "Seluruh tahapan persetujuan telah selesai."
          )}
        </Notice>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.7fr_1fr]">
        <Card>
          <CardTitle>Tahapan persetujuan</CardTitle>
          <Timeline proposal={p} />
        </Card>

        <div className="space-y-6">
          <Card>
            <CardTitle>Kandidat dalam usulan</CardTitle>
            <ul className="space-y-4">
              {p.candidates.map((c) => {
                const e = getEmployee(c.badge);
                const r = recommendationFor(p.vacancyId, c.badge);
                const cat = categoryFor(p.vacancyId, c.badge);
                return (
                  <li key={c.badge}>
                    <p className="text-[1.3rem] font-semibold">
                      {e?.name}
                      {r ? ` · ${r.score} / 100` : ""}
                    </p>
                    <p className="text-[1.05rem] text-ok">{cat} · Syarat wajib memenuhi</p>
                    <p className="text-sm text-muted">
                      {c.source}
                      {c.alternative ? " · Partial Match · Alternatif HR" : ""}
                    </p>
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card>
            <CardTitle>
              Catatan peninjau ({progress.sent.length} dari {progress.total})
            </CardTitle>
            {firstCandidate ? <p className="mb-3 text-base text-muted">Ringkasan untuk {firstCandidate.name}</p> : null}
            {progress.sent.length === 0 ? (
              <p className="text-[1.1rem] text-muted">Belum ada catatan dari peninjau.</p>
            ) : null}
            <ul className="divide-y divide-line text-[1.1rem]">
              {REVIEWERS.map((r) => {
                const sent = reviewSentAt(p, r);
                const text = p.notes.find((n) => n.by === r && n.badge === p.candidates[0]?.badge)?.text;
                if (!sent && !reviewing) return null;
                return (
                  <li key={r} className="grid grid-cols-[6rem_1fr] gap-3 py-2">
                    <span className="font-semibold">{ROLE_LABEL[r]}</span>
                    <span className={sent ? "" : "text-muted"}>{sent ? (text ?? "Catatan terkirim.") : "Belum dikirim"}</span>
                  </li>
                );
              })}
            </ul>
            {p.stage === "dirut" || approval ? (
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href={`/hr/wawancara?usulan=${p.id}`} className={buttonClass("soft", "!px-4 !py-2 !text-base")}>
                  Jadwalkan wawancara
                </Link>
              </div>
            ) : null}
          </Card>
        </div>
      </div>
    </>
  );
}

export default function Page(props: Parameters<typeof PersetujuanDetail>[0]) {
  return (
    <Suspense fallback={<PageFallback title="Rincian status persetujuan" />}>
      <PersetujuanDetail {...props} />
    </Suspense>
  );
}
