import { ChevronLeft, ChevronRight } from 'lucide-react'
import Button from './Button'

const Pagination = ({ page, pageSize, total, onPageChange }) => {
  const pageCount = Math.ceil(total / pageSize)
  if (pageCount <= 1) return null

  const firstItem = (page - 1) * pageSize + 1
  const lastItem = Math.min(page * pageSize, total)
  const pages = Array.from({ length: pageCount }, (_, index) => index + 1)

  return (
    <nav className="pagination" aria-label="Listing pages">
      <p className="pagination-summary">Showing {firstItem}–{lastItem} of {total}</p>
      <div className="pagination-controls">
        <Button
          variant="secondary"
          className="pagination-arrow"
          onClick={() => onPageChange(page - 1)}
          disabled={page === 1}
          aria-label="Previous page"
        >
          <ChevronLeft size={17} aria-hidden="true" />
        </Button>
        {pages.map((pageNumber) => (
          <button
            type="button"
            className={`pagination-page${pageNumber === page ? ' is-current' : ''}`}
            key={pageNumber}
            aria-current={pageNumber === page ? 'page' : undefined}
            aria-label={`Page ${pageNumber}`}
            onClick={() => onPageChange(pageNumber)}
          >
            {pageNumber}
          </button>
        ))}
        <Button
          variant="secondary"
          className="pagination-arrow"
          onClick={() => onPageChange(page + 1)}
          disabled={page === pageCount}
          aria-label="Next page"
        >
          <ChevronRight size={17} aria-hidden="true" />
        </Button>
      </div>
    </nav>
  )
}

export default Pagination
