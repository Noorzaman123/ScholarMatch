import { Link } from 'react-router-dom';
import { Button, EmptyState } from '../components/ui/index.js';

export function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
      <EmptyState
        title="404 — Page not found"
        description="The page you are looking for does not exist or has been moved."
        action={
          <Link to="/">
            <Button>Back to Home</Button>
          </Link>
        }
      />
    </div>
  );
}
