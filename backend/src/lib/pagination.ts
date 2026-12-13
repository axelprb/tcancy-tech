import { z } from "zod";

// Query strings are always text, so numbers are coerced. limit is capped so nobody can ask for everything at once.
export const pageQuery = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
};

export function toSkipTake({ page, limit }: { page: number; limit: number }) {
  return { skip: (page - 1) * limit, take: limit };
}

export function paginated<T>(items: T[], total: number, { page, limit }: { page: number; limit: number }) {
  return { items, page, limit, total, totalPages: Math.ceil(total / limit) };
}
