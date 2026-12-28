'use client';

import { useState, useEffect } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { EXPERIENCE_PACKAGES } from '@/lib/experience-packages';

export function useExperiencePackage(slug: string) {
  const fallback = EXPERIENCE_PACKAGES.find(pkg => pkg.slug === slug) ?? EXPERIENCE_PACKAGES[0];
  const [current, setCurrent] = useState(fallback);
  useEffect(() => onSnapshot(doc(db, 'experience_packages', fallback.slug), snapshot => {
    setCurrent({ ...fallback, ...snapshot.data(), slug: fallback.slug });
  }, () => setCurrent(fallback)), [fallback]);
  return current.slug === fallback.slug ? current : fallback;
}
