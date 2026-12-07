import {
  APPROVAL_STAGES,
  REVIEWERS,
  ROLE_LABEL,
  STAGE_TASK,
  fmtDate,
  fmtDateTime,
  type Proposal,
  type Stage,
} from "@/lib/db";
import { deadlineOf, isOverdue, reviewProgress, reviewSentAt, slaText } from "@/lib/queries";
import { cn } from "./ui";

type StepState = "done" | "current" | "next";

export function stepState(p: Proposal, stage: Stage): StepState {
  if (p.stage === "selesai" || p.stage === "ditolak") return "done";
  if (p.stage === "draft") return "next";
  const cur = APPROVAL_STAGES.indexOf(p.stage);
  const idx = APPROVAL_STAGES.indexOf(stage);
  return idx < cur ? "done" : idx === cur ? "current" : "next";
}

const STATE_TEXT: Record<StepState, string> = {
  done: "Selesai diproses",
  current: "Sedang diproses",
  next: "Belum dimulai",
};

const chip = (st: StepState) =>
  cn(
    "rounded-md border px-3 py-1 text-base font-semibold",
    st === "done" && "border-ok/40 bg-ok/10 text-ok",
    st === "current" && "border-brand bg-brand-soft text-brand",
    st === "next" && "border-line bg-white text-ink",
  );

/** Compact read-only view for Karyawan and Atasan (no other candidates' data, no reviewer progress). */
export function CompactSteps({ proposal }: { proposal: Proposal }) {
  const finished = proposal.stage === "selesai" || proposal.stage === "ditolak";
  // Read-only timeline of the stages only: no Approver notes and no result.
  const review = stepState(proposal, "review");
  const dirut = stepState(proposal, "dirut");
  const pihc = stepState(proposal, "pihc");
  const rows: Array<{ key: string; label: string; text: string; st: StepState }> = [
    { key: "hr", label: "HR", text: "Usulan dikirim ke peninjau", st: "done" },
    {
      key: "review",
      label: "Peninjauan paralel",
      text: "Ditinjau bersamaan oleh VP SDM, SVP SDM, dan Direksi 1–3",
      st: review,
    },
  ];
  if (dirut !== "next") rows.push({ key: "dirut", label: "Direktur Utama", text: STATE_TEXT[dirut], st: dirut });
  if (pihc !== "next") rows.push({ key: "pihc", label: "PIHC", text: STATE_TEXT[pihc], st: pihc });

  return (
    <div>
      <ul className="space-y-2">
        {rows
          .filter((r) => proposal.stage !== "draft" || r.key === "hr")
          .map((r) => (
            <li
              key={r.key}
              className={cn(
                "grid grid-cols-[11rem_1fr] rounded-lg px-4 py-3 text-[1.15rem]",
                r.st === "current" && "bg-brand-soft",
              )}
            >
              <span className={cn("font-semibold", r.key === "hr" ? "text-ok" : "text-brand")}>{r.label}</span>
              <span className={r.key === "hr" ? "text-ok" : r.st === "current" ? "text-brand" : "text-muted"}>{r.text}</span>
            </li>
          ))}
      </ul>
      {!finished ? (
        <div className="mt-4 flex flex-wrap items-center gap-2 px-1" aria-label="Alur persetujuan">
          <span className={chip("done")}>HR ✓</span>
          <span aria-hidden>→</span>
          <span className="flex flex-wrap gap-2 rounded-lg border border-dashed border-brand p-1.5">
            {REVIEWERS.map((r) => (
              <span key={r} className={chip(review)}>
                {ROLE_LABEL[r]}
              </span>
            ))}
          </span>
          <span aria-hidden>→</span>
          <span className={chip(dirut)}>Direktur Utama</span>
          <span aria-hidden>→</span>
          <span className={chip(pihc)}>PIHC</span>
        </div>
      ) : null}
    </div>
  );
}

/** Numbered timeline used by HR (W-35), with the parallel reviewers listed under step 02. */
export function Timeline({ proposal }: { proposal: Proposal }) {
  const logOf = (stage: string) => [...proposal.log].reverse().find((l) => l.stage === stage);
  const hrEntry = logOf("hr");
  const rejected = proposal.stage === "ditolak";
  const { sent } = reviewProgress(proposal);
  const late = isOverdue(proposal) && proposal.stage === "review";

  const heading = (st: StepState, text: string) => (
    <p className={cn("text-[1.3rem] font-semibold", st === "done" ? "text-ok" : st === "current" ? "text-brand" : "text-muted")}>
      {text}
    </p>
  );
  const num = (n: number, st: StepState) => (
    <span className={cn("text-[1.35rem] font-semibold", st === "done" ? "text-ok" : st === "current" ? "text-brand" : "text-muted")}>
      {String(n).padStart(2, "0")}
    </span>
  );

  const review = stepState(proposal, "review");
  const dirut = stepState(proposal, "dirut");
  const pihc = stepState(proposal, "pihc");
  const dirutEntry = logOf("dirut");
  const pihcEntry = logOf("pihc");

  return (
    <ol className="space-y-5">
      <li className="grid grid-cols-[3.5rem_1fr] items-start">
        {num(1, "done")}
        <div>
          {heading("done", "HR · Usulan dikirim ke peninjau")}
          <p className="text-base text-muted">
            {fmtDateTime(hrEntry?.at ?? proposal.submittedAt)} · {proposal.candidates.length} kandidat · Pendaftaran lowongan ditutup
          </p>
        </div>
      </li>

      <li className="grid grid-cols-[3.5rem_1fr] items-start">
        {num(2, review)}
        <div>
          {heading(review, "Peninjauan paralel · VP SDM, SVP SDM, Direksi 1–3")}
          <p className="text-base text-muted">
            Kelima peninjau menerima usulan bersamaan dan menulis catatan untuk setiap kandidat tanpa saling menunggu.
            Catatan tidak menggugurkan kandidat.
          </p>
          <ul className="mt-3 divide-y divide-line rounded-lg border border-line bg-canvas/60 px-4 py-1">
            {REVIEWERS.map((r) => {
              const at = reviewSentAt(proposal, r);
              const state = at ? "sent" : proposal.stage === "review" ? (late ? "late" : "wait") : "wait";
              return (
                <li key={r} className="grid grid-cols-[6rem_1fr_auto] items-center gap-3 py-2.5 text-[1.05rem]">
                  <span className="font-semibold">{ROLE_LABEL[r]}</span>
                  <span className={state === "late" ? "text-danger" : "text-muted"}>
                    {at
                      ? `Catatan dikirim ${fmtDateTime(at)}`
                      : state === "late"
                        ? `Belum mengirim · ${slaText(proposal).toLowerCase()}`
                        : "Belum mengirim"}
                  </span>
                  {at ? (
                    <span className="rounded-full bg-ok/10 px-3 py-0.5 text-base font-semibold text-ok">Terkirim</span>
                  ) : state === "late" ? (
                    <span className="rounded-full bg-danger/10 px-3 py-0.5 text-base font-semibold text-danger">Terlambat</span>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {proposal.stage === "review" ? (
            <p className="mt-2 text-base text-muted">
              {sent.length} dari {REVIEWERS.length} catatan terkirim · batas {fmtDate(deadlineOf(proposal))}
            </p>
          ) : null}
        </div>
      </li>

      <li className="grid grid-cols-[3.5rem_1fr] items-start">
        {num(3, dirut)}
        <div>
          {heading(dirut, `Direktur Utama · Pemilihan dan penetapan calon${dirut === "done" ? " · Calon ditetapkan" : ""}`)}
          <p className="text-base text-muted">
            {dirut === "done"
              ? `${dirutEntry ? fmtDateTime(dirutEntry.at) : ""}${dirutEntry?.note ? ` · ${dirutEntry.note}` : ""}`
              : dirut === "current"
                ? `Menunggu · ${STAGE_TASK.dirut}`
                : "Belum dimulai · Dimulai otomatis setelah kelima catatan terkumpul"}
          </p>
        </div>
      </li>

      <li className="grid grid-cols-[3.5rem_1fr] items-start">
        {num(4, pihc)}
        <div>
          {heading(
            pihc,
            rejected
              ? "PIHC · Persetujuan akhir · Ditolak"
              : `PIHC · Persetujuan akhir${pihc === "done" ? " · Disetujui" : pihc === "current" ? " · Menunggu" : ""}`,
          )}
          <p className="text-base text-muted">
            {pihc === "done"
              ? `${pihcEntry ? fmtDateTime(pihcEntry.at) : ""}${pihcEntry?.note ? ` · ${pihcEntry.note}` : ""}`
              : pihc === "current"
                ? `Menunggu · ${STAGE_TASK.pihc}`
                : "Belum dimulai · Kelengkapan syarat Pedoman PI-SDM-PD-013"}
          </p>
        </div>
      </li>
    </ol>
  );
}

