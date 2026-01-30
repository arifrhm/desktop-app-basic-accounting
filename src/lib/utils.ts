import { type ClassValue, clsx as clsxFn } from 'clsx'

export function cn(...inputs: ClassValue[]) {
  return clsxFn(inputs)
}

export const clsx = clsxFn
