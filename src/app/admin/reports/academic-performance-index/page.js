"use client";
import dynamic from 'next/dynamic';

// The authenticated report has no server-rendered data. Load its module and CSS
// together so a late stylesheet cannot suspend the protected layout hydration.
const Dashboard = dynamic(() => import('./dashboard'), {
  ssr: false,
  loading: () => <p role="status">Loading Academic Performance Index…</p>,
});

export default function Page() {
  return <Dashboard />;
}
