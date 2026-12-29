'use client';

import { useMemo } from 'react';
import { highlightLiteral } from '@/lib/normalize';

interface LiteralTextProps {
  text: string;
  terms: string[];
  className?: string;
}

/**
 * يعرض النص حرفياً كما نُشر تماماً، مع تمييز الكلمات المطابقة فقط
 * (التمييز لا يغيّر حرفاً واحداً من النص).
 */
export function LiteralText({ text, terms, className }: LiteralTextProps) {
  const termKey = terms.join('\u0001');

  const segments = useMemo(
    () => highlightLiteral(text ?? '', new Set(terms)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [text, termKey],
  );

  return (
    <span className={className}>
      {segments.map((segment, index) =>
        segment.hit ? (
          <mark key={index} className="hit">
            {segment.text}
          </mark>
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </span>
  );
}
