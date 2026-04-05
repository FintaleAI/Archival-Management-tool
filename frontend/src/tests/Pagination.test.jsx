import { describe, test, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import Pagination from '../components/Pagination'

describe('Pagination', () => {
  test('returns null when total fits in one page', () => {
    const { container } = render(
      <Pagination page={1} limit={25} total={20} onPageChange={vi.fn()} />
    )
    expect(container.firstChild).toBeNull()
  })

  test('returns null when total equals limit exactly', () => {
    const { container } = render(
      <Pagination page={1} limit={25} total={25} onPageChange={vi.fn()} />
    )
    expect(container.firstChild).toBeNull()
  })

  test('renders page buttons when multiple pages exist', () => {
    render(<Pagination page={1} limit={10} total={50} onPageChange={vi.fn()} />)
    expect(screen.getByLabelText('Page 1')).toBeInTheDocument()
    expect(screen.getByLabelText('Page 5')).toBeInTheDocument()
  })

  test('shows record range text', () => {
    render(<Pagination page={2} limit={10} total={50} onPageChange={vi.fn()} />)
    expect(screen.getByText(/Showing 11.*20 of 50/)).toBeInTheDocument()
  })

  test('disables previous button on first page', () => {
    render(<Pagination page={1} limit={10} total={50} onPageChange={vi.fn()} />)
    expect(screen.getByLabelText('Previous page')).toBeDisabled()
  })

  test('disables next button on last page', () => {
    render(<Pagination page={5} limit={10} total={50} onPageChange={vi.fn()} />)
    expect(screen.getByLabelText('Next page')).toBeDisabled()
  })

  test('calls onPageChange with next page when Next is clicked', () => {
    const onChange = vi.fn()
    render(<Pagination page={2} limit={10} total={50} onPageChange={onChange} />)
    fireEvent.click(screen.getByLabelText('Next page'))
    expect(onChange).toHaveBeenCalledWith(3)
  })

  test('calls onPageChange with prev page when Previous is clicked', () => {
    const onChange = vi.fn()
    render(<Pagination page={3} limit={10} total={50} onPageChange={onChange} />)
    fireEvent.click(screen.getByLabelText('Previous page'))
    expect(onChange).toHaveBeenCalledWith(2)
  })

  test('calls onPageChange when a page number is clicked', () => {
    const onChange = vi.fn()
    render(<Pagination page={1} limit={10} total={50} onPageChange={onChange} />)
    fireEvent.click(screen.getByLabelText('Page 3'))
    expect(onChange).toHaveBeenCalledWith(3)
  })

  test('current page button has aria-current="page"', () => {
    render(<Pagination page={2} limit={10} total={50} onPageChange={vi.fn()} />)
    expect(screen.getByLabelText('Page 2')).toHaveAttribute('aria-current', 'page')
  })

  test('non-current page buttons do not have aria-current', () => {
    render(<Pagination page={1} limit={10} total={50} onPageChange={vi.fn()} />)
    const page2 = screen.getByLabelText('Page 2')
    expect(page2).not.toHaveAttribute('aria-current')
  })

  test('shows ellipsis for gaps in large page sets', () => {
    render(<Pagination page={5} limit={10} total={200} onPageChange={vi.fn()} />)
    const ellipses = screen.getAllByText('…')
    expect(ellipses.length).toBeGreaterThan(0)
  })

  test('last page range shows correct end count', () => {
    render(<Pagination page={5} limit={10} total={45} onPageChange={vi.fn()} />)
    expect(screen.getByText(/Showing 41.*45 of 45/)).toBeInTheDocument()
  })
})
