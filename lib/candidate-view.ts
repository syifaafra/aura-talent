import "server-only";
import { REVIEWERS, ROLE_LABEL, db, fmtDateTime, fmtLong, type Proposal, type RoleKey } from "./db";
import {
  categoryFor,
  devAreas,
  getEmployee,
  getPosition,
  isOverdue,
  mandatoryReqs,
  recommendationFor,
  reviewSentAt,
} from "./queries";

/** Serializable profile of one candidate for the Approver screens (readiness score is allowed here). */
export interface CandidateView {
  badge: string;
  name: string;
  position: string;
  unit: string;
  score?: number;
  category: string;
  source: string;
  reqs: Array<{ label: string; detail: string; ok: boolean }>;
  reqMet: number;
  competencies: string[];
  devAreas: string[];
  history: string[];
  education: string;
  performance: string[];
  interview: { status: string; schedule?: string; file?: string };
  /**
   * Catatan peninjau paralel untuk kandidat ini, urut VP SDM → Direksi 3. `text` kosong berarti belum
   * dikirim. Kosong seluruhnya bila peninjau yang melihat belum mengirim catatannya sendiri (isi terkunci).
   */
  reviewNotes: Array<{ label: string; text?: string; at?: string; own?: boolean; late?: boolean }>;
  ownNote: string;
  /** Status kirim peninjau lain (tanpa isi); selalu tersedia untuk peninjau. */
  reviewerStatus: Array<{ label: string; sent: boolean; at?: string; own: boolean; late: boolean }>;
  indicators?: { asesmen: number; kinerja: number; riwayat: number; pendidikan: number };
}

/** `viewer`: peran yang melihat. Peninjau paralel baru melihat isi catatan lain setelah mengirim catatannya sendiri. */
export function candidateViews(p: Proposal, viewer?: RoleKey): CandidateView[] {
  const reviewerViewer = viewer !== undefined && (REVIEWERS as RoleKey[]).includes(viewer);
  const unlocked = !reviewerViewer || Boolean(reviewSentAt(p, viewer as (typeof REVIEWERS)[number]));
  const position = getPosition(p.vacancyId);
  const interview = db().interviews.find((i) => i.proposalId === p.id);
  return p.candidates.flatMap((c) => {
    const e = getEmployee(c.badge);
    if (!e) return [];
    const rec = recommendationFor(p.vacancyId, c.badge);
    const reqs = mandatoryReqs(e).map((r) => ({ label: r.label, detail: r.detail, ok: r.state === "Memenuhi" }));
    const slot = interview?.slots.find((s) => s.badge === c.badge);
    const notes = p.notes.filter((n) => n.badge === c.badge);
    return [
      {
        badge: e.badge,
        name: e.name,
        position: e.position,
        unit: e.unit,
        score: rec?.score,
        category: categoryFor(p.vacancyId, c.badge),
        source: c.source,
        reqs,
        reqMet: reqs.filter((r) => r.ok).length,
        competencies: position?.competencies ?? [],
        devAreas: position ? devAreas(position) : [],
        history: e.history ? e.history.split(" · ") : [],
        education: e.education,
        performance: [2024, 2025].map(
          (y) => `${y}: KPI ${e.kpi[y] ?? "belum ada"} · nilai akhir ${e.grades[y] ?? "belum ada"}`,
        ),
        interview: {
          status: e.interview.status === "Memenuhi" ? "Hasil wawancara tersedia" : "Belum ada hasil wawancara",
          schedule: slot && interview ? `Dijadwalkan ${fmtLong(interview.date)} pukul ${slot.start} WIB` : undefined,
          file: e.interview.file,
        },
        reviewNotes: unlocked
          ? REVIEWERS.map((r) => {
              const at = reviewSentAt(p, r);
              return {
                label: r === viewer ? `${ROLE_LABEL[r]} (Anda)` : ROLE_LABEL[r],
                text: at ? notes.find((n) => n.by === r)?.text : undefined,
                at: at ? fmtDateTime(at) : undefined,
                own: r === viewer,
                late: !at && p.stage === "review" && isOverdue(p),
              };
            }).sort((a, b) => Number(Boolean(b.own)) - Number(Boolean(a.own)) || Number(Boolean(b.at)) - Number(Boolean(a.at)))
          : [],
        reviewerStatus: REVIEWERS.map((r) => {
          const at = reviewSentAt(p, r);
          return {
            label: r === viewer ? `${ROLE_LABEL[r]} (Anda)` : ROLE_LABEL[r],
            sent: Boolean(at),
            at: at ? fmtDateTime(at) : undefined,
            own: r === viewer,
            late: !at && p.stage === "review" && isOverdue(p),
          };
        }),
        ownNote: viewer ? (notes.find((n) => n.by === viewer)?.text ?? "") : "",
        indicators: rec?.indicators,
      },
    ];
  });
}
