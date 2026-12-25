export interface CalendarEvent {
  title: string;
  date: string;
  description: string;
}

const escape = (value: string) =>
  value.replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\n/g, '\\n');

/** Lines longer than 75 bytes have to be folded (RFC 5545). */
const fold = (line: string) => line.match(/.{1,70}/gu)?.join('\r\n ') ?? line;

/** An all-day calendar file with a reminder a week before each date. */
export function buildCalendar(events: CalendarEvent[], now = new Date()): string {
  const stamp = `${now.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`;
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Bridge//EN'];
  events.forEach((event) => {
    const day = event.date.replace(/-/g, '');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${day}-${event.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}@bridge`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${day}`,
      `SUMMARY:${escape(event.title)}`,
      `DESCRIPTION:${escape(event.description)}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escape(event.title)}`,
      'TRIGGER:-P7D',
      'END:VALARM',
      'END:VEVENT',
    );
  });
  lines.push('END:VCALENDAR');
  return `${lines.map(fold).join('\r\n')}\r\n`;
}

export function downloadCalendar(events: CalendarEvent[], filename: string): void {
  const url = URL.createObjectURL(new Blob([buildCalendar(events)], { type: 'text/calendar' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
