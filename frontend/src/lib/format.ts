const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" });
const dateTimeFmt = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export const formatDate = (d?: string | null) => (d ? dateFmt.format(new Date(d)) : "—");
export const formatDateTime = (d?: string | null) => (d ? dateTimeFmt.format(new Date(d)) : "—");

// "yyyy-mm-dd" for <input type="date">
export const toInputDate = (d?: string | null) => (d ? new Date(d).toISOString().slice(0, 10) : "");

export function timeAgo(d: string) {
  const sec = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (sec < 45) return "just now";
  const units: [number, string][] = [
    [60, "minute"],
    [3600, "hour"],
    [86400, "day"],
    [2592000, "month"],
    [31536000, "year"],
  ];
  let unit = "minute";
  let value = 1;
  for (const [s, name] of units) {
    if (sec >= s) {
      unit = name;
      value = Math.floor(sec / s);
    }
  }
  return `${value} ${unit}${value > 1 ? "s" : ""} ago`;
}

export function daysLeft(end?: string | null) {
  if (!end) return null;
  return Math.ceil((new Date(end).getTime() - Date.now()) / 86400000);
}

export const initials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
