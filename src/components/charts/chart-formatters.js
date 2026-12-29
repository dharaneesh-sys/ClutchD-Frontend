// Charts stay en-US on purpose: axis ticks use compact US-style labels
// (e.g. "Jan 5", 24h "14:30:00") for stable chart rendering.
// User-facing dates elsewhere use en-IN via src/lib/utils formatDate/formatTime.

/**
 * A bare `Intl.DateTimeFormat` throws `RangeError: Invalid time value` when it
 * is handed an Invalid Date, and that error unmounts the whole page hosting the
 * chart (taking the bottom navigation with it). Wrapping the formatter turns a
 * bad data point into an empty label instead of a blank screen.
 */
const safeDateFormatter = (formatter) => ({
  format: (value) => {
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? "" : formatter.format(date);
  },
  formatToParts: formatter.formatToParts.bind(formatter),
  resolvedOptions: formatter.resolvedOptions.bind(formatter),
});

export const shortDateFmt = safeDateFormatter(
  new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  })
);

export const weekdayDateFmt = safeDateFormatter(
  new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  })
);

export const hmsTimeFmt = safeDateFormatter(
  new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  })
);

// `Intl.NumberFormat.prototype.format` is a bound getter — safe to extract.
export const intFmt = new Intl.NumberFormat("en-US").format;
