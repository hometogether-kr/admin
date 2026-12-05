import { z } from "zod";

// Separate rules keep legacy return-to behavior unchanged. Paths are exact;
// decoded query values can never become a redirect authority or pathname.
export function normalizeOperationReturnTo(input: string): string {
  if (
    /[\u0000-\u001f\u007f\\#]/u.test(input) ||
    /%(?![0-9a-f]{2})/iu.test(input)
  )
    return "/";
  const [path, ...parts] = input.split("?");
  if (parts.length > 1) return "/";
  let keys: readonly string[];
  if (path === "/operation") keys = [];
  else if (path === "/operation/customers")
    keys = ["page", "limit", "type", "name", "phone"];
  else if (path === "/operation/applications")
    keys = ["page", "limit", "processingStatus", "linkStatus", "name", "phone"];
  else if (path === "/operation/rooms")
    keys = ["page", "limit", "linkStatus", "hostId", "name", "scheduleHold"];
  else if (path === "/operation/customers/new") keys = [];
  else if (path === "/operation/contracts/new")
    keys = ["page", "limit", "name", "guestId", "roomId"];
  else if (/^\/operation\/applications\/[^/]+\/confirm$/u.test(path)) {
    const id = path.split("/")[3];
    if (!z.uuid().safeParse(id).success) return "/";
    keys = ["page", "limit", "name", "roomId"];
  } else if (/^\/operation\/contracts\/[^/]+\/(renew|move)$/u.test(path)) {
    const segments = path.split("/");
    if (!z.uuid().safeParse(segments[3]).success) return "/";
    keys = segments[4] === "renew" ? [] : ["page", "limit", "name", "roomId"];
  } else if (path === "/operation/rooms/new")
    keys = ["page", "limit", "name", "hostId"];
  else {
    const match =
      /^\/operation\/(customers|rooms|applications|contracts)\/([^/]+)$/u.exec(
        path,
      );
    if (!match || !z.uuid().safeParse(match[2]).success) return "/";
    keys = match[1] === "rooms" ? ["from", "to", "includeEnded"] : [];
  }
  if (!parts.length) return path;
  if (!parts[0]) return "/";
  const params = new URLSearchParams(parts[0]);
  const seen = new Set<string>();
  for (const [key, value] of [...params]) {
    if (
      !keys.includes(key) ||
      seen.has(key) ||
      /[\u0000-\u001f\u007f]/u.test(value)
    )
      return "/";
    seen.add(key);
    if (
      !value.trim() &&
      [
        "type",
        "processingStatus",
        "name",
        "phone",
        "linkStatus",
        "hostId",
        "guestId",
        "roomId",
        "scheduleHold",
        "from",
        "to",
      ].includes(key)
    ) {
      params.delete(key);
      continue;
    }
    if (key === "name") params.set(key, value.trim());
    if (key === "phone") {
      const digits = value.replace(/\D/g, "");
      if (!/^\d{1,32}$/u.test(digits)) return "/";
      params.set(key, digits);
      continue;
    }

    if (key === "name" && (value.trim().length < 1 || value.length > 100))
      return "/";
    if (key === "phone" && !/^\d{1,32}$/u.test(value)) return "/";
    if (
      ["page", "limit"].includes(key) &&
      (!/^[1-9]\d*$/u.test(value) ||
        Number(value) > (key === "limit" ? 100 : 100000))
    )
      return "/";
    if (
      ["hostId", "guestId", "roomId"].includes(key) &&
      !z.uuid().safeParse(value).success
    )
      return "/";
    if (["from", "to"].includes(key) && !z.iso.date().safeParse(value).success)
      return "/";
    if (
      ["scheduleHold", "includeEnded"].includes(key) &&
      !["true", "false"].includes(value)
    )
      return "/";
    if (
      key === "processingStatus" &&
      !["received", "contracted", "closed"].includes(value)
    )
      return "/";
    if (key === "type" && !["guest", "host"].includes(value)) return "/";
    if (
      key === "linkStatus" &&
      !(
        path === "/operation/applications"
          ? ["pending", "review", "linked"]
          : ["unlinked", "review", "confirmed"]
      ).includes(value)
    )
      return "/";
  }
  if (
    params.get("from") &&
    params.get("to") &&
    params.get("from")! > params.get("to")!
  )
    return "/";
  return params.size ? `${path}?${params.toString()}` : path;
}
