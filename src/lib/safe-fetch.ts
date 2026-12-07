import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/**
 * Kullanıcının verdiği (QR'dan gelen) bir URL'yi sunucudan güvenli şekilde çeker.
 * SSRF'e karşı: yalnızca http/https ve standart portlar, özel/yerel IP'ler engelli,
 * yönlendirmeler tek tek doğrulanır, süre ve boyut sınırı var.
 *
 * Bilinen sınır: DNS kontrolü ile bağlantı arasında DNS değişirse (rebinding) yakalanmaz.
 */

export class FetchBlockedError extends Error {
  constructor(
    public reason: "bad_url" | "blocked_host" | "too_large" | "http_error" | "timeout" | "network",
    message: string = reason,
  ) {
    super(message);
  }
}

export type FetchedResource = {
  url: string;
  contentType: string;
  bytes: Uint8Array;
};

const MAX_REDIRECTS = 5;
const TIMEOUT_MS = 15_000;
export const MAX_BYTES = 20 * 1024 * 1024;

const USER_AGENT =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

export function parseUserUrl(raw: string): URL {
  let input = raw.trim();
  if (!/^[a-z][a-z0-9+.-]*:/i.test(input)) input = `https://${input}`;
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new FetchBlockedError("bad_url");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new FetchBlockedError("bad_url");
  if (url.port && url.port !== "80" && url.port !== "443") throw new FetchBlockedError("bad_url");
  if (url.username || url.password) throw new FetchBlockedError("bad_url");
  return url;
}

function ipv4ToInt(ip: string): number {
  return ip.split(".").reduce((acc, p) => (acc << 8) + Number(p), 0) >>> 0;
}

function inV4(ip: string, cidr: string): boolean {
  const [base, bits] = cidr.split("/");
  const mask = Number(bits) === 0 ? 0 : (~0 << (32 - Number(bits))) >>> 0;
  return (ipv4ToInt(ip) & mask) === (ipv4ToInt(base) & mask);
}

const BLOCKED_V4 = [
  "0.0.0.0/8",
  "10.0.0.0/8",
  "100.64.0.0/10",
  "127.0.0.0/8",
  "169.254.0.0/16",
  "172.16.0.0/12",
  "192.0.0.0/24",
  "192.0.2.0/24",
  "192.168.0.0/16",
  "198.18.0.0/15",
  "198.51.100.0/24",
  "203.0.113.0/24",
  "224.0.0.0/4",
  "240.0.0.0/4",
];

/** Genel internette olmayan (yerel, özel, ayrılmış) bir adres mi? */
export function isPrivateAddress(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) return BLOCKED_V4.some((c) => inV4(ip, c));
  if (v === 6) {
    const lower = ip.toLowerCase();
    const mapped = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateAddress(mapped[1]);
    if (lower === "::" || lower === "::1") return true;
    const first = parseInt(lower.split(":")[0] || "0", 16);
    if ((first & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
    if ((first & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
    if ((first & 0xff00) === 0xff00) return true; // ff00::/8 multicast
    if (lower.startsWith("64:ff9b:") || lower.startsWith("2001:db8:")) return true;
    return false;
  }
  return true;
}

async function assertPublicHost(url: URL) {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal")) {
    throw new FetchBlockedError("blocked_host");
  }
  let addresses: { address: string }[];
  if (isIP(host)) {
    addresses = [{ address: host }];
  } else {
    try {
      addresses = await lookup(host, { all: true, verbatim: true });
    } catch {
      throw new FetchBlockedError("network");
    }
  }
  if (addresses.length === 0 || addresses.some((a) => isPrivateAddress(a.address))) {
    throw new FetchBlockedError("blocked_host");
  }
}

async function readLimited(res: Response): Promise<Uint8Array> {
  const declared = Number(res.headers.get("content-length") ?? "0");
  if (declared > MAX_BYTES) throw new FetchBlockedError("too_large");
  if (!res.body) return new Uint8Array();
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      await reader.cancel();
      throw new FetchBlockedError("too_large");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.byteLength;
  }
  return out;
}

export async function safeFetch(rawUrl: string | URL): Promise<FetchedResource> {
  let url = typeof rawUrl === "string" ? parseUserUrl(rawUrl) : rawUrl;
  const signal = AbortSignal.timeout(TIMEOUT_MS);

  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      await assertPublicHost(url);
      const res = await fetch(url, {
        redirect: "manual",
        signal,
        headers: {
          "user-agent": USER_AGENT,
          accept: "text/html,application/xhtml+xml,application/pdf,image/*;q=0.9,*/*;q=0.8",
          "accept-language": "tr-TR,tr;q=0.9,en;q=0.8",
        },
      });

      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location");
        await res.body?.cancel();
        if (!loc) throw new FetchBlockedError("http_error");
        url = parseUserUrl(new URL(loc, url).toString());
        continue;
      }
      if (!res.ok) {
        await res.body?.cancel();
        throw new FetchBlockedError("http_error", `HTTP ${res.status}`);
      }
      return {
        url: url.toString(),
        contentType: (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase(),
        bytes: await readLimited(res),
      };
    }
    throw new FetchBlockedError("http_error", "too many redirects");
  } catch (e) {
    if (e instanceof FetchBlockedError) throw e;
    if (e instanceof DOMException && (e.name === "TimeoutError" || e.name === "AbortError")) {
      throw new FetchBlockedError("timeout");
    }
    throw new FetchBlockedError("network");
  }
}
