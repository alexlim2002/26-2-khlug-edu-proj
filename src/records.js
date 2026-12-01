export const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export const parseDay = (key) => new Date(`${key}T12:00:00`);
export function shiftDay(date, offset) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset, 12);
}
export function weekStart(date) {
  return shiftDay(date, -((date.getDay() + 6) % 7));
}
export function historyStart(date) {
  const end = new Date(date.getFullYear() - 1, date.getMonth() + 1, 0).getDate();
  return shiftDay(new Date(date.getFullYear() - 1, date.getMonth(), Math.min(date.getDate(), end), 12), 1);
}
export function weekCount(records, id, date) {
  const start = weekStart(date);
  return Array.from({ length: 7 }, (_, index) => dateKey(shiftDay(start, index)))
    .filter((key) => records[key]?.includes(id)).length;
}
export function currentStreak(records, today, id) {
  const hasRecord = (date) => {
    const entries = records[dateKey(date)] ?? [];
    return id ? entries.includes(id) : entries.length > 0;
  };
  let day = hasRecord(today) ? today : shiftDay(today, -1);
  let count = 0;
  while (hasRecord(day)) {
    count += 1;
    day = shiftDay(day, -1);
  }
  return count;
}

export function removeHabit(state, id) {
  const records = {};
  for (const [day, ids] of Object.entries(state.records)) {
    const remaining = ids.filter((entry) => entry !== id);
    if (remaining.length) records[day] = remaining;
  }
  return { ...state, habits: state.habits.filter((habit) => habit.id !== id), records };
}
