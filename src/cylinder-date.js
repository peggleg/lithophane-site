const isoPattern = /^(20\d{2})-(\d{2})-(\d{2})$/;
const idPattern = /(20\d{2}-\d{2}-\d{2})/;

function validDate(value) {
  if (typeof value !== 'string') return null;
  const match = value.match(isoPattern);
  if (!match) return null;
  const [, year, month, day] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() + 1 === month && date.getUTCDate() === day ? value : null;
}

export function addedDate(design) {
  const explicit = validDate(design?.dateAdded);
  if (explicit) return explicit;
  const fromId = typeof design?.id === 'string' ? design.id.match(idPattern)?.[1] : null;
  return validDate(fromId);
}

const formatter = new Intl.DateTimeFormat('en-GB', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'});

export function addedDateText(design) {
  const iso = addedDate(design);
  return iso ? `Added ${formatter.format(new Date(`${iso}T00:00:00Z`))}` : '';
}
