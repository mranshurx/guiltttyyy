import React from 'react';

interface AnsiSpan {
  text: string;
  className: string;
}

const ANSI_COLOR_MAP: Record<number, string> = {
  30: 'text-slate-800',
  31: 'text-rose-400',
  32: 'text-emerald-400',
  33: 'text-amber-300',
  34: 'text-sky-400',
  35: 'text-fuchsia-400',
  36: 'text-cyan-300',
  37: 'text-slate-100',
  90: 'text-slate-500',
  91: 'text-rose-300',
  92: 'text-emerald-300',
  93: 'text-amber-200',
  94: 'text-sky-300',
  95: 'text-fuchsia-300',
  96: 'text-cyan-200',
  97: 'text-white',
};

function parseAnsiLine(input: string): AnsiSpan[] {
  const normalized = input.replace(/\\033/g, '\x1b').replace(/\\e/g, '\x1b');
  const regex = /\x1b\[([0-9;]*)m/g;
  const spans: AnsiSpan[] = [];

  let lastIndex = 0;
  let currentColor = '';
  let isBold = false;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      spans.push({
        text: normalized.slice(lastIndex, match.index),
        className: [currentColor, isBold ? 'font-semibold' : ''].filter(Boolean).join(' '),
      });
    }

    const codes = (match[1] || '0').split(';').map((n) => Number.parseInt(n, 10));
    for (const code of codes) {
      if (code === 0 || Number.isNaN(code)) {
        currentColor = '';
        isBold = false;
      } else if (code === 1) {
        isBold = true;
      } else if (ANSI_COLOR_MAP[code]) {
        currentColor = ANSI_COLOR_MAP[code];
      }
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < normalized.length) {
    spans.push({
      text: normalized.slice(lastIndex),
      className: [currentColor, isBold ? 'font-semibold' : ''].filter(Boolean).join(' '),
    });
  }

  return spans.length > 0 ? spans : [{ text: input, className: '' }];
}

export const AnsiText: React.FC<{ text: string }> = ({ text }) => {
  const spans = parseAnsiLine(text);
  return (
    <>
      {spans.map((span, idx) => (
        <span key={idx} className={span.className}>
          {span.text}
        </span>
      ))}
    </>
  );
};
