"use client";

// "Report now" (Feature 3): opens the rear camera, shrinks the photo in the
// browser, shows a preview with status buttons and uploads it to Supabase Storage.
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { sendJson } from "@/lib/sendJson";

type Status = "quiet" | "busy" | "packed";

const NOTICE_KEY = "photoNoticeSeen";

export const STATUSES: { value: Status; label: string; className: string }[] = [
  { value: "quiet", label: "Mirno", className: "bg-quiet" },
  { value: "busy", label: "Gužva", className: "bg-busy" },
  { value: "packed", label: "Krcato", className: "bg-packed" },
];

// Draws the image onto a canvas no bigger than maxSize px and re-encodes it.
// Re-encoding drops all EXIF data (GPS location, phone model).
async function resize(bitmap: ImageBitmap, maxSize: number, quality: number) {
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  const encode = (type: string) =>
    new Promise<Blob | null>((ok) => canvas.toBlob(ok, type, quality));
  const webp = await encode("image/webp");
  // Older Safari can't make WebP and silently returns PNG; use JPEG then.
  if (webp?.type === "image/webp") return webp;
  const jpeg = await encode("image/jpeg");
  if (!jpeg) throw new Error("Encoding failed");
  return jpeg;
}

export default function ReportButton({ canteenId }: { canteenId: string }) {
  const router = useRouter();
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [thumb, setThumb] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState(false); // privacy notice before the first photo
  const [processing, setProcessing] = useState(false); // shrinking the photo
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null); // result shown to the user

  // First photo ever on this phone: the first tap shows the notice, the second opens the camera.
  function onCameraClick(e: React.MouseEvent) {
    if (notice) localStorage.setItem(NOTICE_KEY, "1");
    else if (!localStorage.getItem(NOTICE_KEY)) {
      e.preventDefault();
      setNotice(true);
    }
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // so taking another photo fires onChange again
    if (!file) return;
    setNotice(false);
    setProcessing(true);
    setError(false);
    setMessage(null);
    try {
      // "from-image" turns the photo the right way up (phones store rotation in EXIF).
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      const big = await resize(bitmap, 1280, 0.75);
      const small = await resize(bitmap, 320, 0.7);
      bitmap.close();

      console.log(
        `Original ${(file.size / 1024).toFixed(0)} KB -> photo ${(big.size / 1024).toFixed(0)} KB (${big.type}), thumbnail ${(small.size / 1024).toFixed(0)} KB`,
      );

      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPhoto(big);
      setThumb(small);
      setPreviewUrl(URL.createObjectURL(big));
      setStatus(null);
    } catch (err) {
      console.error(err);
      setError(true);
    } finally {
      setProcessing(false);
    }
  }

  function cancel() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPhoto(null);
    setThumb(null);
    setPreviewUrl(null);
    setStatus(null);
  }

  async function post() {
    setBusy(true);
    setMessage(null);
    try {
      // 1. Ask our server for permission (rate limit) and upload links.
      const links = await sendJson("/api/uploads", "POST", { canteenId, type: photo!.type });

      // 2. Upload both files straight to Supabase Storage.
      const bucket = createClient().storage.from("photos");
      for (const [link, blob] of [[links.photo, photo!], [links.thumb, thumb!]] as const) {
        const { error } = await bucket.uploadToSignedUrl(link.path, link.token, blob, { contentType: blob.type });
        if (error) throw new Error("Slanje slike nije uspjelo. Pokušaj ponovno.");
      }

      // 3. Tell our server the upload is done, so it saves the report.
      await sendJson("/api/reports", "POST", { canteenId, photoPath: links.photo.path, thumbPath: links.thumb.path, status });

      cancel();
      setMessage("Hvala! Slika je objavljena.");
      router.refresh(); // reload server data so the new photo shows up
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // No photo yet: just the camera button.
  if (!previewUrl) {
    return (
      <div className="mt-6">
        {notice && (
          <div role="alert" className="mb-3 rounded-2xl border border-border bg-surface p-4 text-sm">
            <p className="font-semibold">Prije prve slike</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Slikaj red, stolove ili hranu. Ljudi neka ne budu u prvom planu.</li>
              <li>Slika je anonimna, a podaci o lokaciji se uklanjaju.</li>
              <li>Slika nakon 24 sata nestaje sa stranice.</li>
            </ul>
            <Link href="/privatnost" className="inline-block py-3 text-link underline">Više o privatnosti</Link>
          </div>
        )}
        {/* The label opens the hidden file input; capture="environment" = rear camera. */}
        <label className="block w-full cursor-pointer rounded-2xl bg-primary px-4 py-4 text-center text-lg font-semibold text-on-primary outline-offset-2 outline-link hover:bg-primary-hover has-focus-visible:outline-2">
          {processing ? "Obrađujem sliku…" : notice ? "Razumijem, slikaj" : "📷 Javi stanje"}
          <input type="file" accept="image/*" capture="environment" disabled={processing} onClick={onCameraClick} onChange={onFile} className="sr-only" />
        </label>
        {error && <p className="mt-2 text-sm text-danger" role="alert">Slika se ne može obraditi. Pokušaj ponovno.</p>}
        {message && <p className="mt-2 text-sm" role="status">{message}</p>}
      </div>
    );
  }

  return (
    <div className="mt-6 rounded-2xl border border-border bg-surface p-4">
      {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview, next/image can't optimise it */}
      <img src={previewUrl} alt="Pregled slike" className="w-full rounded-xl" />

      <p className="mt-4 text-sm font-medium">Kakva je gužva? (nije obavezno)</p>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {STATUSES.map((s) => (
          <button
            key={s.value}
            type="button"
            aria-pressed={status === s.value}
            onClick={() => setStatus(status === s.value ? null : s.value)}
            className={`rounded-xl px-2 py-3 font-semibold text-on-primary ${s.className} ${
              status === s.value ? "ring-4 ring-link ring-offset-2 ring-offset-surface" : ""
            }`}
          >
            {status === s.value && "✓ "}{s.label}
          </button>
        ))}
      </div>

      {message && <p className="mt-3 text-sm text-danger" role="alert">{message}</p>}

      <div className="mt-4 flex gap-2">
        <button type="button" onClick={cancel} disabled={busy} className="flex-1 rounded-xl border border-border px-4 py-3 font-medium">
          Odustani
        </button>
        <button
          type="button"
          onClick={post}
          disabled={busy}
          className="flex-1 rounded-xl bg-primary px-4 py-3 font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-60"
        >
          {busy ? "Šaljem…" : "Objavi"}
        </button>
      </div>
    </div>
  );
}
