export interface Employee {
  id: string;
  name: string;
  role: string;
  department: string;
  baseSalary: number;
  bonus: number;
  taxRate: number; // Percentage 0-100
  deductions: number;
  // Computed fields (technically derived, but stored for ease of display/editing override)
  netPay: number; 
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  isLoading?: boolean;
}

export type SortConfig = {
  key: keyof Employee;
  direction: 'asc' | 'desc';
} | null;

export type ViewMode = 'grid' | 'dashboard';