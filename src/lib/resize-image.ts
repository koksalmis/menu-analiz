/**
 * Telefon fotoğrafları çoğu zaman 4-10 MB. Vercel fonksiyon gövdesi 4,5 MB ile sınırlı ve
 * model için ~2000 px yeterli, bu yüzden göndermeden önce tarayıcıda küçültüp JPEG'e çeviriyoruz.
 * Birden çok fotoğrafta toplam bütçe fotoğraflara bölünür; sığmazsa boyut/kalite kademeli düşer.
 */
const STEPS: [maxEdge: number, quality: number][] = [
  [2000, 0.85],
  [1800, 0.8],
  [1600, 0.75],
  [1400, 0.7],
  [1200, 0.65],
  [1000, 0.6],
];

function encode(bitmap: ImageBitmap, maxEdge: number, quality: number): Promise<Blob> {
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new Error("canvas unavailable"));
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode failed"))), "image/jpeg", quality),
  );
}

export async function resizeForUpload(file: File, maxBytes: number): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    let blob: Blob | null = null;
    for (const [edge, q] of STEPS) {
      blob = await encode(bitmap, edge, q);
      if (blob.size <= maxBytes) return blob;
    }
    return blob!;
  } finally {
    bitmap.close();
  }
}

/** Gövde sınırının altında kalacak toplam bütçe. */
export const UPLOAD_BUDGET = 4.2 * 1024 * 1024;
