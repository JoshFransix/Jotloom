const DAY = 24 * 60 * 60 * 1000;

const dayOf = (time: number) => new Date(time).setHours(0, 0, 0, 0);

export const timeOf = (time: number) =>
  new Date(time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export function dayName(time: number, now = Date.now()) {
  const date = new Date(time);
  // Rounded, because days are an hour shorter or longer when clocks change.
  const days = Math.round((dayOf(now) - dayOf(time)) / DAY);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  const isThisYear = date.getFullYear() === new Date(now).getFullYear();
  return date.toLocaleDateString([], {
    day: "numeric",
    month: "short",
    ...(!isThisYear && { year: "numeric" }),
  });
}

export const dateOf = (time: number) => `${dayName(time)}, ${timeOf(time)}`;

/** Short enough for a card: the time today, and the date before that. */
export function when(time: number, now = Date.now()) {
  const day = dayName(time, now);
  return day === "Today" ? timeOf(time) : day;
}
