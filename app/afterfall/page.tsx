import type { Metadata } from 'next';
import Afterfall from '@/components/afterfall/Afterfall';

export const metadata: Metadata = { title: 'Afterfall — proof of concept' };

export default function Page() {
  return <Afterfall />;
}
