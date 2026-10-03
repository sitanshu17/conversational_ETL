import type { Metadata } from 'next';
import { DatasetsBrowser } from '@/components/datasets/datasets-browser';

export const metadata: Metadata = { title: 'Datasets' };

export default function DatasetsPage() {
  return <DatasetsBrowser />;
}
