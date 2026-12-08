export default function OfflinePage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-bg px-6">
      <div className="max-w-sm text-center">
        <p className="font-serif text-2xl font-bold text-text">You are offline</p>
        <p className="mt-2 text-sm text-muted">
          FocusFlow will load again as soon as your connection is back. Sessions that
          were already running keep their remaining time stored on this device.
        </p>
      </div>
    </div>
  );
}
