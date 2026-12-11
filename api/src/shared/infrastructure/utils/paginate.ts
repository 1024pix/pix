const DEFAULT_PAGINATION = {
  PAGE: 1,
  PAGE_SIZE: 10,
};

type PaginationOptions = {
  number?: number;
  size?: number;
};

type PaginationResult<T> = {
  results: T[];
  pagination: {
    page: number;
    pageSize: number;
    rowCount: number;
    pageCount: number;
  };
};

function paginate<T>(
  data: T[],
  { number = DEFAULT_PAGINATION.PAGE, size = DEFAULT_PAGINATION.PAGE_SIZE }: PaginationOptions = {},
): PaginationResult<T> {
  const pageCount = Math.ceil(data.length / size);
  const page = Math.min(Math.max(number, 1), Math.max(pageCount, 1));
  return {
    results: data.slice((page - 1) * size, page * size),
    pagination: {
      page,
      pageSize: size,
      rowCount: data.length,
      pageCount,
    },
  };
}

export { paginate };
