'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import AlertsList from '@/components/metrics/AlertsList';

export default function ClusterAlertsPage() {
  const params = useParams();
  const clusterId = params.id as string;

  return (
    <div className="max-w-7xl mx-auto py-8">
      <AlertsList clusterId={clusterId} />
    </div>
  );
}
