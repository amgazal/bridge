import { AppShell, PageHeader } from '../../components/AppShell';
import { LinkButton } from '../../components/Button';

export function NotFoundPage() {
  return (
    <AppShell showNav={false}>
      <div className="container container--narrow">
        <PageHeader
          title="There’s no page here"
          intro="The link may be old or mistyped. Anything you’ve entered is still saved."
        />
        <LinkButton to="/journeys">See what Bridge can help with</LinkButton>
      </div>
    </AppShell>
  );
}
