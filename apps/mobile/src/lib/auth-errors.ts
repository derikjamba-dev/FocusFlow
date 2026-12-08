import axios from 'axios';

export function authErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError(error)) {
    return (
      (error.response?.data?.error as string | undefined) ||
      (error.response?.data?.message as string | undefined) ||
      error.message ||
      fallback
    );
  }
  if (error instanceof Error) return error.message;
  return fallback;
}
