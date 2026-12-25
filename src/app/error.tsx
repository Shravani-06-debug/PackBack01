"use client";
export default function Failure({ reset }: { reset: () => void }) {
  return <button onClick={reset}>Couldn’t load records · Retry</button>;
}
