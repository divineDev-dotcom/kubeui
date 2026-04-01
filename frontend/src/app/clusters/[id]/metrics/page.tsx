'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import Dashboard from '@/components/metrics/Dashboard';

export default function ClusterMetricsPage() {
  const params = useParams();
  const clusterId = params.id as string;

  return (
    <div className="max-w-7xl mx-auto py-8">
      <Dashboard clusterId={clusterId} />
    </div>
  );
}
