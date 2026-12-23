import { Button } from '@dice-jar/browser';
import { Link } from 'react-router-dom';
import { TextHeader } from '@/components/ui/composite/TextHeader';
import { Typography } from '@/components/ui/core/display';
import './ErrorPage.css';

interface ErrorPageProps {
  title: string;
  message: string;
  showHomeLink?: boolean;
}

/** What a page shows when something below it has crashed. */
export function ErrorPage({ title, message, showHomeLink = true }: ErrorPageProps) {
  return (
    <section className="error-page" role="alert">
      <TextHeader as="h1" variant="h2" size="lg">
        {title}
      </TextHeader>
      <Typography variant="body" color="secondary">
        {message}
      </Typography>
      <div className="error-page__actions">
        <Button variant="primary" size="md" onPress={() => window.location.reload()}>
          Refresh Page
        </Button>
        {showHomeLink && <Link to="/">Return to Homepage</Link>}
      </div>
    </section>
  );
}
