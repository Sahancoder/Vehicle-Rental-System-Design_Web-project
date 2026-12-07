import React from 'react';

export function AdminPagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1 && page === 1) return null;

  return (
    <nav aria-label="Pagination" className="flex items-center justify-end gap-3 px-4 py-3 text-sm">
      <button
        type="button"
        className="btn-secondary px-3 py-1 disabled:opacity-50"
        disabled={page === 1}
        onClick={() => onChange(Math.min(page - 1, Math.max(1, totalPages)))}
      >
        Previous
      </button>
      <span>
        Page {page}
        {page <= totalPages && ` of ${totalPages}`}
      </span>
      <button
        type="button"
        className="btn-secondary px-3 py-1 disabled:opacity-50"
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
      >
        Next
      </button>
    </nav>
  );
}
