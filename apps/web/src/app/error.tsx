"use client"; // Error boundaries must be Client Components (Next's rule)

// apps/web/src/app/error.tsx
// Next shows this instead of the page when the page throws an error.
// "retry" asks the server for the page again (maybe the API is back).
export default function Error({
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <div>
      <h1>Something went wrong</h1>
      <p>Please try again in a moment.</p>
      <button onClick={() => retry()}>Try again</button>
    </div>
  );
}
