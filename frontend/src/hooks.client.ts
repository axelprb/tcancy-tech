import type { HandleClientError } from "@sveltejs/kit/hooks";
import { ApiError } from "#lib/api/client.ts";

// A backend error thrown in any load keeps its own status and message (403, 404…) instead of becoming a 500.
export const handleError: HandleClientError = ({ error }) => {
  if (error instanceof ApiError) return { status: error.status, message: error.message };
  console.error(error);
};
