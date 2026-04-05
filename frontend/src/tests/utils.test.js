import { describe, test, expect, vi } from 'vitest'
import { formatDate, formatTime, formatDateTime, formatCell, cleanParams, INR } from '../utils'

describe('formatDate', () => {
  test('formats a valid ISO date string', () => {
    expect(formatDate('2024-03-15T00:00:00.000Z')).toBe('15 Mar 2024')
  })

  test('returns "-" for null', () => {
    expect(formatDate(null)).toBe('-')
  })

  test('returns "-" for undefined', () => {
    expect(formatDate(undefined)).toBe('-')
  })

  test('returns "-" for empty string', () => {
    expect(formatDate('')).toBe('-')
  })

  test('returns original string if date is unparseable', () => {
    expect(formatDate('not-a-date')).toBe('not-a-date')
  })
})

describe('formatTime', () => {
  test('formats a valid ISO datetime string', () => {
    const result = formatTime('2024-03-15T14:30:00.000Z')
    // Result depends on timezone but should match hh:mm AM/PM pattern
    expect(result).toMatch(/\d{2}:\d{2} (AM|PM)/)
  })

  test('returns "-" for null', () => {
    expect(formatTime(null)).toBe('-')
  })

  test('returns "-" for invalid string', () => {
    expect(formatTime('bad')).toBe('-')
  })
})

describe('formatDateTime', () => {
  test('formats a valid ISO datetime', () => {
    const result = formatDateTime('2024-03-15T00:00:00.000Z')
    expect(result).toContain('Mar 2024')
  })

  test('returns "-" for null', () => {
    expect(formatDateTime(null)).toBe('-')
  })
})

describe('formatCell', () => {
  test('returns "-" for null value', () => {
    expect(formatCell('vendor_name', null)).toBe('-')
  })

  test('returns "-" for undefined value', () => {
    expect(formatCell('vendor_name', undefined)).toBe('-')
  })

  test('returns "-" for empty string', () => {
    expect(formatCell('vendor_name', '')).toBe('-')
  })

  test('formats amount field as INR currency', () => {
    const result = formatCell('amount', 50000)
    expect(result).toContain('50,000')
  })

  test('formats _date fields using formatDate', () => {
    const result = formatCell('transaction_date', '2024-06-01T00:00:00.000Z')
    expect(result).toContain('Jun 2024')
  })

  test('formats _at fields using formatDate', () => {
    const result = formatCell('created_at', '2024-06-01T00:00:00.000Z')
    expect(result).toContain('Jun 2024')
  })

  test('converts other values to string', () => {
    expect(formatCell('vendor_name', 'Acme Corp')).toBe('Acme Corp')
    expect(formatCell('batch_id', 42)).toBe('42')
  })
})

describe('cleanParams', () => {
  test('removes empty string values', () => {
    expect(cleanParams({ a: 'foo', b: '' })).toEqual({ a: 'foo' })
  })

  test('removes null values', () => {
    expect(cleanParams({ a: 'foo', b: null })).toEqual({ a: 'foo' })
  })

  test('removes undefined values', () => {
    expect(cleanParams({ a: 'foo', b: undefined })).toEqual({ a: 'foo' })
  })

  test('keeps zero and false', () => {
    expect(cleanParams({ a: 0, b: false, c: '' })).toEqual({ a: 0, b: false })
  })

  test('returns empty object for all-empty input', () => {
    expect(cleanParams({ a: '', b: null })).toEqual({})
  })

  test('passes through all valid values', () => {
    const input = { page: 1, limit: 25, search: 'INV-001' }
    expect(cleanParams(input)).toEqual(input)
  })
})
