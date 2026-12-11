/** 'ascending' | 'descending' | undefined for a column whose sort key is `field` / `-field`. */
export const sortDirection = (field, sort) =>
  sort === field ? 'ascending' : sort === `-${field}` ? 'descending' : undefined;
