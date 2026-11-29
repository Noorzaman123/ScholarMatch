import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Badge, Button, Card } from '../components/ui/index.js';

const HIGHLIGHTS = [
  {
    title: 'Rule-based eligibility',
    description:
      'Transparent checks compare your GPA, degree level, test scores, and nationality against published criteria—showing met, missing, or unknown without guesswork.',
  },
  {
    title: 'Profile once, reuse everywhere',
    description:
      'Maintain a structured academic profile with your target countries, field of study, and funding preferences ready for matching.',
  },
  {
    title: 'Deadline & status clarity',
    description:
      'Keep track of upcoming scholarship windows and verify every requirement directly against official provider links.',
  },
];

export function Home() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <section className="mx-auto max-w-3xl text-center">
        <Badge variant="primary" className="mb-4">
          International Scholarship Discovery
        </Badge>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
          Find scholarships with clear, rule-based eligibility
        </h1>
        <p className="mt-4 text-base text-slate-600 sm:text-lg">
          Build your student profile once, understand which criteria you meet or still need to verify, and stay organized ahead of international deadlines.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {isAuthenticated ? (
            <>
              <Link to="/dashboard">
                <Button size="lg">Go to Dashboard</Button>
              </Link>
              <Link to="/profile">
                <Button variant="outline" size="lg">
                  Edit My Profile
                </Button>
              </Link>
            </>
          ) : (
            <>
              <Link to="/register">
                <Button size="lg">Get Started</Button>
              </Link>
              <Link to="/login">
                <Button variant="outline" size="lg">
                  Sign In
                </Button>
              </Link>
            </>
          )}
        </div>
      </section>

      <section className="mt-14 grid gap-6 sm:grid-cols-3">
        {HIGHLIGHTS.map((item) => (
          <Card key={item.title} className="flex flex-col justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {item.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {item.description}
              </p>
            </div>
          </Card>
        ))}
      </section>

      <section className="mt-12 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-center text-sm text-amber-900">
        Eligibility summaries and sample scholarship records are a{' '}
        <span className="font-semibold">guide only, check the official site</span>{' '}
        before submitting any application.
      </section>
    </div>
  );
}
