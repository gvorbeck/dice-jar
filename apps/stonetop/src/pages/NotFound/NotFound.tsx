import { useNavigate } from 'react-router-dom';
import { useSiteTitle, Button } from '@dice-jar/browser';
import { SITE } from '@/lib/site';
import { PageLayout } from '@/ui/PageLayout/PageLayout';
import { Heading, Text } from '@/ui';

export const NotFound = () => {
  const navigate = useNavigate();
  useSiteTitle(SITE, '404 — Lost');
  const handleReturnHome = () => navigate('/');

  return (
    <PageLayout simple>
      <div className="not-found-page">
        <div className="not-found-content">
          <Text aria-label="404 error" className="not-found-code">
            404
          </Text>
          <Heading as="h1" size="xl" className="not-found-heading">
            You've wandered off the path.
          </Heading>
          <Text color="muted">Nothing here but cold ash.</Text>
          <Button variant="primary" onPress={handleReturnHome} size="lg">
            Return Home
          </Button>
        </div>
      </div>
    </PageLayout>
  );
};
