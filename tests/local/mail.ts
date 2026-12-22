export async function readCode(email: string, subject: string) {
  const api = 'http://127.0.0.1:57324/api/v1/';
  for (let i = 0; i < 40; i++) {
    const { messages } = await (await fetch(api + 'messages')).json();
    const message = messages.find(
      (m: { To: { Address: string }[]; Subject: string }) =>
        m.To.some((t) => t.Address === email) && m.Subject.includes(subject),
    );
    if (message) {
      const { HTML } = await (await fetch(api + 'message/' + message.ID)).json();
      const code = HTML.match(/\b\d{8}\b/)?.[0];
      if (code) return code as string;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw Error('Missing local verification message');
}
