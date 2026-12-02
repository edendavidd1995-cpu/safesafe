'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

// Old marketplace page, removed. Kept only as a redirect for old links.
export default function Gone() {
  const router = useRouter();
  useEffect(() => { router.replace('/market/sell/'); }, [router]);
  return null;
}
