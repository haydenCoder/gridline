const canonicalUtcInput =
  /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?)Z$/;
const localMinutes = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const localSeconds = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?$/;

export function utcDateTimeLocalValue(timestamp: string): string {
  return timestamp.replace(canonicalUtcInput, "$1");
}

export function utcTimestampFromDateTimeLocal(value: string): string {
  const normalized = value.trim();
  if (localMinutes.test(normalized)) return `${normalized}:00Z`;
  if (localSeconds.test(normalized)) return `${normalized}Z`;
  return value;
}
