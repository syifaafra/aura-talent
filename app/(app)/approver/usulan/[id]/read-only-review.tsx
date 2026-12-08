"use client";

import Link from "next/link";
import { useState } from "react";
import { Notice, Pill, buttonClass, cn } from "@/components/ui";
import { CandidateCard, CandidatePanel, CompareModal, type CandidateView } from "./candidate-panel";

/** Peninjau paralel setelah menekan Kirim catatan: halaman baca saja, tanpa kolom catatan dan tombol kirim. */
export function ReadOnlyReview({
  sentAt,
  waiting,
  waitingNames,
  sentCount,
  total,
  deadline,
  progress,
  candidates,
}: {
  sentAt: string;
  waiting: number;
  waitingNames: string;
  sentCount: number;
  total: number;
  deadline: string;
  progress: CandidateView["reviewerStatus"];
  candidates: CandidateView[];
}) {
  const [badge, setBadge] = useState(candidates[0]?.badge ?? "");
  const [compare, setCompare] = useState(false);
  const active = candidates.find((c) => c.badge === badge) ?? candidates[0];

  return (
    <>
      <Notice tone="ok" className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[1.35rem] font-semibold text-ok">✓ Catatan Anda terkirim pada {sentAt} dan tidak dapat diubah.</p>
            <p className="mt-1">
              {waiting > 0
                ? "Catatan peninjau lain yang sudah terkirim kini dapat Anda baca. Usulan diteruskan ke Direktur Utama setelah kelima catatan terkumpul."
                : "Kelima catatan sudah terkumpul. Usulan kini berada pada Direktur Utama; catatan seluruh peninjau dapat Anda baca."}
            </p>
          </div>
          {waiting > 0 ? <Pill tone="danger">Menunggu {waiting} peninjau lagi</Pill> : <Pill tone="ok">Kelima catatan terkumpul</Pill>}
        </div>
      </Notice>

      <div className="mb-6 rounded-xl bg-white p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[1.4rem] font-semibold">Progres peninjauan paralel</h2>
          <p className="text-base text-muted">
            {sentCount} dari {total} catatan terkirim · batas {deadline}
          </p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {progress.map((r) => (
            <li
              key={r.label}
              className={cn("rounded-lg px-4 py-3 text-base", r.sent ? "bg-ok/10 text-ok" : r.late ? "bg-danger/10 text-danger" : "bg-canvas text-muted")}
            >
              <p className="font-semibold">{r.label}</p>
              <p>{r.sent ? `✓ ${r.at}` : r.late ? "Belum · terlambat" : "Belum mengirim"}</p>
            </li>
          ))}
        </ul>
      </div>

      <div className="grid gap-6 xl:grid-cols-[22rem_1fr]">
        <div className="space-y-4">
          {candidates.map((c) => (
            <CandidateCard
              key={c.badge}
              c={c}
              active={c.badge === active.badge}
              onOpen={() => setBadge(c.badge)}
              extra={<Pill tone="ok">✓ Terkirim</Pill>}
            />
          ))}
          <button type="button" onClick={() => setCompare(true)} className={buttonClass("secondary", "w-full")}>
            Bandingkan kandidat
          </button>
        </div>
        <CandidatePanel c={active} variant="terkirim" />
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4">
        <Link href="/approver/antrean" className="font-semibold text-brand hover:underline">
          Kembali ke daftar usulan
        </Link>
        <p className="text-[1.1rem] text-muted">
          {candidates.length} dari {candidates.length} catatan terkirim
          {waiting > 0 ? ` · Menunggu ${waiting} peninjau lagi (${waitingNames})` : ""}
        </p>
      </div>

      {compare ? <CompareModal candidates={candidates} onClose={() => setCompare(false)} /> : null}
    </>
  );
}
