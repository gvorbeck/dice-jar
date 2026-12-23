/**
 * UI utilities - consolidated from formatters.ts, buttonStyles.ts, tooltipUtils.ts, and fabValidation.ts
 * Contains formatting, styling, positioning, and validation utilities for UI components
 */

// ============================================================================
// FORMATTING UTILITIES
// ============================================================================

export const displayValue = (value: string | number | undefined | null, fallback = '—'): string => {
  return value !== null && value !== undefined && value !== '' ? String(value) : fallback;
};

export const formatLargeNumber = (value: number, threshold = 999999): string => {
  if (value <= threshold) {
    return value.toLocaleString();
  }

  if (value >= 1000000) {
    const millions = value / 1000000;
    return `${millions % 1 === 0 ? millions.toFixed(0) : millions.toFixed(1)}M`;
  }

  const thousands = value / 1000;
  return `${thousands % 1 === 0 ? thousands.toFixed(0) : thousands.toFixed(1)}K`;
};

export const truncateText = (text: string, maxLength: number = 150): string => {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength).trim() + '...';
};
