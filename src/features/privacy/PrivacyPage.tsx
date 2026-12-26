import { AppShell, PageHeader } from '../../components/AppShell';

export function PrivacyPage() {
  return (
    <AppShell showNav={false}>
      <div className="container container--narrow">
        <PageHeader
          title="Your information"
          intro="Bridge has no accounts and no database. What you enter stays in your browser unless you ask Claude to read your offer letter."
        />
        <div className="prose">
          <h2>What’s stored, and where</h2>
          <p>
            Your profile, internship details, offer letter and answers are saved in this browser, on
            this device. Nobody at Bridge can see them. Anyone else who uses this browser can, so
            clear your data when you’re done on a shared computer. The button is at the bottom of
            every page.
          </p>

          <h2>If you ask Claude to read your letter</h2>
          <p>
            This is off unless you turn it on. Until then, Bridge checks the letter inside your
            browser and sends nothing.
          </p>
          <p>
            When it’s on, the text of the letter goes to Bridge’s server, which passes it to Anthropic, the company
            that makes Claude. Your profile and answers aren’t included. Before the letter is sent,
            your browser removes Social Security numbers, SEVIS IDs, A-numbers, and passport numbers
            and birth dates that are labeled as such. Bridge’s server doesn’t save the letter.
            Anthropic handles it under{' '}
            <a href="https://www.anthropic.com/legal/privacy" target="_blank" rel="noreferrer noopener">
              its own policies
              <span className="visually-hidden"> (opens in a new tab)</span>
            </a>
            .
          </p>
          <h2>What Bridge never asks for</h2>
          <p>
            Your passport number, Social Security number, SEVIS ID, or any password. If a page that
            looks like Bridge asks for one, don’t enter it.
          </p>

          <h2>Hosting</h2>
          <p>
            Bridge runs on Netlify, which keeps ordinary server records such as IP addresses. Bridge
            has no advertising, analytics or tracking.
          </p>
        </div>
      </div>
    </AppShell>
  );
}
