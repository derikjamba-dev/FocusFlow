import { Logo } from '../components/ui/Logo';

export default function Home() {
  return (
    <main className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <div className="mb-6 flex justify-center">
          <Logo size={72} />
        </div>
        <h1 className="font-serif text-5xl font-bold mb-4">
          Welcome to <span className="text-accent">FocusFlow</span>
        </h1>
        <p className="text-gray-400 mb-8">
          Production-ready productivity application
        </p>
        <div className="flex gap-4 justify-center">
          <a
            href="/register"
            className="px-6 py-3 bg-accent text-bg font-mono font-semibold rounded-lg"
          >
            Get Started
          </a>
          <a
            href="/login"
            className="px-6 py-3 border border-border text-text font-mono font-semibold rounded-lg"
          >
            Sign in
          </a>
        </div>
      </div>
    </main>
  );
}
