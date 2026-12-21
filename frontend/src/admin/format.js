export const statuses = {
  enquiries: ["PENDING", "CONTACTED", "COMPLETED"],
  appointments: ["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED"],
};
export const label = (value) => value.charAt(0) + value.slice(1).toLowerCase();
export function date(value) {
  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}
