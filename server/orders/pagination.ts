import { ORDER_STATUSES, type OrderStatus } from './types.js';

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export type ListQuery = {
  page: number;
  pageSize: number;
  status?: OrderStatus;
};

export class InvalidQueryError extends Error {}

function positiveInteger(value: unknown, name: string, fallback: number): number {
  if (value === undefined || value === '') return fallback;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1) {
    throw new InvalidQueryError(`${name} must be a whole number of 1 or more`);
  }
  return number;
}

/** Validates ?page=&pageSize=&status= from the orders list request. */
export function parseListQuery(query: Record<string, unknown>): ListQuery {
  const page = positiveInteger(query.page, 'page', 1);
  const pageSize = positiveInteger(query.pageSize, 'pageSize', DEFAULT_PAGE_SIZE);
  if (pageSize > MAX_PAGE_SIZE) {
    throw new InvalidQueryError(`pageSize must be ${MAX_PAGE_SIZE} or less`);
  }
  const status = query.status;
  if (status !== undefined && status !== '' && !ORDER_STATUSES.includes(status as OrderStatus)) {
    throw new InvalidQueryError(`status must be one of ${ORDER_STATUSES.join(', ')}`);
  }
  return { page, pageSize, status: status ? (status as OrderStatus) : undefined };
}

export function pageOffset({ page, pageSize }: ListQuery): number {
  return (page - 1) * pageSize;
}
