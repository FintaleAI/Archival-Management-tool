import { describe, test, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import StatusBadge from '../components/StatusBadge'

describe('StatusBadge', () => {
  test('renders "Pending" label for pending status', () => {
    render(<StatusBadge status="pending" />)
    expect(screen.getByText('Pending')).toBeInTheDocument()
  })

  test('renders "Archived" label for archived status', () => {
    render(<StatusBadge status="archived" />)
    expect(screen.getByText('Archived')).toBeInTheDocument()
  })

  test('renders "Under Review" label for under_review status', () => {
    render(<StatusBadge status="under_review" />)
    expect(screen.getByText('Under Review')).toBeInTheDocument()
  })

  test('falls back to the raw status string for unknown values', () => {
    render(<StatusBadge status="custom_status" />)
    expect(screen.getByText('custom_status')).toBeInTheDocument()
  })

  test('renders "Pending" when status is undefined', () => {
    render(<StatusBadge />)
    expect(screen.getByText('Pending')).toBeInTheDocument()
  })

  test('applies yellow color classes for pending', () => {
    const { container } = render(<StatusBadge status="pending" />)
    const badge = container.querySelector('span')
    expect(badge.className).toContain('bg-yellow-100')
    expect(badge.className).toContain('text-yellow-800')
  })

  test('applies green color classes for archived', () => {
    const { container } = render(<StatusBadge status="archived" />)
    const badge = container.querySelector('span')
    expect(badge.className).toContain('bg-green-100')
    expect(badge.className).toContain('text-green-800')
  })

  test('applies blue color classes for under_review', () => {
    const { container } = render(<StatusBadge status="under_review" />)
    const badge = container.querySelector('span')
    expect(badge.className).toContain('bg-blue-100')
    expect(badge.className).toContain('text-blue-800')
  })

  test('renders as a span element with pill shape classes', () => {
    const { container } = render(<StatusBadge status="pending" />)
    const badge = container.querySelector('span')
    expect(badge).toBeInTheDocument()
    expect(badge.className).toContain('rounded-full')
  })
})
