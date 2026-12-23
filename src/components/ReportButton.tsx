"use client";

// "Report now" (Feature 3a): opens the rear camera, shrinks the photo in the
// browser and shows a preview with status buttons. Uploading comes in 3b.
import { useState } from "react";

type Status = "quiet" | "busy" | "packed";

const STATUSES: { value: Status; label: string; className: string }[] = [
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

export default function ReportButton() {
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [thumb, setThumb] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState(false);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // so taking another photo fires onChange again
    if (!file) return;
    setError(false);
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
    }
  }

  function cancel() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPhoto(null);
    setThumb(null);
    setPreviewUrl(null);
    setStatus(null);
  }

  function post() {
    // shortcut: no upload yet, Feature 3b replaces this with /api/uploads.
    console.log("Would post:", { status, photoKB: photo!.size / 1024, thumbKB: thumb!.size / 1024 });
  }

  // No photo yet: just the camera button.
  if (!previewUrl) {
    return (
      <div className="mt-6">
        {/* The label opens the hidden file input; capture="environment" = rear camera. */}
        <label className="block w-full cursor-pointer rounded-2xl bg-primary px-4 py-4 text-center text-lg font-semibold text-on-primary hover:bg-primary-hover">
          📷 Javi stanje
          <input type="file" accept="image/*" capture="environment" onChange={onFile} className="sr-only" />
        </label>
        {error && <p className="mt-2 text-sm text-packed">Slika se ne može obraditi. Pokušaj ponovno.</p>}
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
              status === s.value ? "ring-4 ring-primary ring-offset-2" : "opacity-70"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="mt-4 flex gap-2">
        <button type="button" onClick={cancel} className="flex-1 rounded-xl border border-border px-4 py-3 font-medium">
          Odustani
        </button>
        <button
          type="button"
          onClick={post}
          className="flex-1 rounded-xl bg-primary px-4 py-3 font-semibold text-on-primary hover:bg-primary-hover"
        >
          Objavi
        </button>
      </div>
    </div>
  );
}
