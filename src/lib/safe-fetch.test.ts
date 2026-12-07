import { describe, expect, it } from "vitest";
import { FetchBlockedError, isPrivateAddress, parseUserUrl, safeFetch } from "./safe-fetch";

describe("isPrivateAddress", () => {
  it.each([
    "127.0.0.1",
    "10.1.2.3",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "::1",
    "::",
    "fe80::1",
    "fd00::1",
    "::ffff:127.0.0.1",
    "::ffff:10.0.0.1",
    "not-an-ip",
  ])("%s engelli", (ip) => expect(isPrivateAddress(ip)).toBe(true));

  it.each(["8.8.8.8", "172.32.0.1", "93.184.216.34", "2606:4700::1111", "::ffff:8.8.8.8"])(
    "%s genel",
    (ip) => expect(isPrivateAddress(ip)).toBe(false),
  );
});

describe("parseUserUrl", () => {
  it("şemasız linke https ekler", () => {
    expect(parseUserUrl("menu.example.com/a").toString()).toBe("https://menu.example.com/a");
  });
  it.each(["javascript:alert(1)", "file:///etc/passwd", "ftp://x.com", "http://x.com:8080/", "https://u:p@x.com/"])(
    "%s reddedilir",
    (u) => expect(() => parseUserUrl(u)).toThrow(FetchBlockedError),
  );
});

describe("safeFetch", () => {
  it.each(["http://localhost/", "http://127.0.0.1/", "http://[::1]/", "http://169.254.169.254/latest/meta-data"])(
    "%s çekilmez",
    async (u) => {
      await expect(safeFetch(u)).rejects.toMatchObject({ reason: "blocked_host" });
    },
  );
});
