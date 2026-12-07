import { Suspense } from "react";
import { PageFallback } from "@/components/page-fallback";
import Link from "next/link";
import { Card, Notice, PageHeader, Pill, Stat, Table, Td, Th, cn, inputClass } from "@/components/ui";
import { REVIEWERS, ROLE_LABEL, TODAY, fmtDate, fmtLong } from "@/lib/db";
import { isOverdue, queueFor, reviewProgress, slaText } from "@/lib/queries";
import { requireRole } from "@/lib/session";

export const metadata = { title: "Menunggu keputusan · AURA Talent" };

const ACTION: Record<string, string> = {
  dirut: "Bandingkan",
};

async function AntreanPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { role } = await requireRole("approver");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.toLowerCase() : "";
  const status = typeof sp.status === "string" ? sp.status : "";

  const all = queueFor(role);
  const rows = all
    .filter((p) => !q || `${p.id} ${p.title}`.toLowerCase().includes(q))
    .filter((p) => !status || (status === "terlambat" ? isOverdue(p) : !isOverdue(p)));
  const late = all.filter(isOverdue).length;
  const forPick = role === "dirut";
  const notesStage = role !== "dirut" && role !== "pihc";

  return (
    <>
      <PageHeader
        title={forPick ? "Usulan menunggu pemilihan" : notesStage ? "Usulan menunggu catatan" : "Usulan menunggu keputusan"}
        subtitle={
          forPick
            ? `Antrean ${ROLE_LABEL[role]} · Usulan yang kelima catatan peninjaunya (VP SDM, SVP SDM, Direksi 1–3) sudah terkumpul.`
            : notesStage
              ? `Antrean ${ROLE_LABEL[role]} · Peninjauan paralel: usulan yang catatan Anda belum terkirim`
              : `Antrean ${ROLE_LABEL[role]} · Hanya usulan pada tahap dan kewenangan Anda`
        }
      />

      {sp.disetujui === "1" ? (
        <Notice tone="ok" title={notesStage ? "Catatan tersimpan" : "Keputusan tersimpan"} className="mb-6">
          Usulan diteruskan ke tahap berikutnya.
        </Notice>
      ) : null}

      <div className="mb-6 grid gap-6 md:grid-cols-3">
        {forPick ? (
          <>
            <Stat value={all.length} label="Usulan menunggu" />
            <Stat value={all.reduce((n, p) => n + p.candidates.length, 0)} label="Total kandidat" />
            <Stat value={all.filter((p) => p.held).length} label="Butuh penjadwalan wawancara" />
          </>
        ) : (
          <>
            <Stat value={all.length} label={notesStage ? "Menunggu catatan" : "Menunggu keputusan"} />
            <Stat value={late} label="Terlambat" danger={late > 0} />
            <Stat value={all.length - late} label="Masih dalam batas waktu" />
          </>
        )}
      </div>

      <form action="/approver/antrean" role="search" className="mb-6 grid gap-4 md:grid-cols-[1fr_18rem_auto]">
        <div>
          <label htmlFor="q" className="sr-only">
            Cari nomor usulan atau jabatan
          </label>
          <input id="q" name="q" defaultValue={sp.q as string | undefined} placeholder="Cari nomor usulan atau jabatan…" className={cn(inputClass, "py-3.5")} />
        </div>
        <div>
          <label htmlFor="status" className="sr-only">
            Status
          </label>
          <select id="status" name="status" defaultValue={status} className={cn(inputClass, "py-3.5")}>
            <option value="">Status: Semua</option>
            <option value="terlambat">Terlambat</option>
            <option value="tepat">Dalam batas waktu</option>
          </select>
        </div>
        <button type="submit" className="rounded-lg bg-brand-soft px-6 font-semibold text-brand hover:bg-[#d3e7f7]">
          Terapkan
        </button>
      </form>

      <Card>
        <Table>
          <thead>
            <tr>
              <Th>No. usulan</Th>
              <Th>Jabatan</Th>
              <Th>Kandidat</Th>
              {notesStage || forPick ? <Th>Catatan peninjau</Th> : <Th>Pengusul</Th>}
              <Th>Tanggal masuk</Th>
              {forPick ? <Th>Status</Th> : <Th>Sisa waktu</Th>}
              <Th>Aksi</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id}>
                <Td>
                  {p.id}
                  {p.held ? <div className="mt-1 text-sm font-semibold text-warn">Ditahan</div> : null}
                </Td>
                <Td>{p.title}</Td>
                <Td>{p.candidates.length} kandidat</Td>
                <Td>
                  {notesStage || forPick ? (
                    <Pill tone={forPick || reviewProgress(p).pending.length === 0 ? "ok" : "brand"}>
                      {forPick ? REVIEWERS.length : reviewProgress(p).sent.length} / {REVIEWERS.length} terkumpul
                    </Pill>
                  ) : (
                    "HR"
                  )}
                </Td>
                <Td>{fmtDate(p.enteredAt)}</Td>
                {forPick ? (
                  <Td>{p.held ? "Ditahan" : "Menunggu pemilihan"}</Td>
                ) : (
                  <Td className={cn(isOverdue(p) ? "font-semibold text-danger" : "font-medium")}>{slaText(p)}</Td>
                )}
                <Td>
                  <Link href={`/approver/usulan/${p.id}`} className="font-semibold text-brand hover:underline">
                    {role === "dirut" && p.selectedBadge ? "Tetapkan" : (ACTION[role] ?? "Tinjau")} →
                  </Link>
                </Td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <Td colSpan={7} className="text-muted">
                  {notesStage ? "Tidak ada usulan yang menunggu catatan." : "Tidak ada usulan yang menunggu keputusan."}
                </Td>
              </tr>
            ) : null}
          </tbody>
        </Table>
        <p className="mt-4 text-[1.1rem] text-muted">
          Menampilkan {rows.length} usulan
          {forPick ? " · Usulan yang masih dalam peninjauan paralel belum tampil di antrean ini." : ` · ${fmtLong(TODAY)}`}
        </p>
      </Card>
    </>
  );
}

export default function Page(props: Parameters<typeof AntreanPage>[0]) {
  return (
    <Suspense fallback={<PageFallback title="Usulan menunggu keputusan" />}>
      <AntreanPage {...props} />
    </Suspense>
  );
}
