export type PixType = 'cpf' | 'cnpj' | 'phone' | 'email' | 'random';

export type Participant = {
  id: string;
  name: string;
  pix?: string | null;
  pixType?: PixType | null;
  color: string;
  emoji: string;
};

export type SplitMode = 'equal' | 'weights' | 'amounts';

/** weight is used for 'equal' (always 1) and 'weights'; amount (cents) for 'amounts' */
export type Share = {
  participantId: string;
  weight?: number;
  amount?: number;
};

export type Expense = {
  id: string;
  description: string;
  /** cents */
  amount: number;
  paidBy: string;
  category: string;
  /** ISO date */
  date: string;
  splitMode: SplitMode;
  shares: Share[];
  createdAt?: string;
};

export type Payment = {
  id: string;
  from: string;
  to: string;
  /** cents */
  amount: number;
  createdAt?: string;
};

export type EventData = {
  id: string;
  code: string;
  name: string;
  emoji: string;
  currency: string;
  createdAt?: string;
  participants: Participant[];
  expenses: Expense[];
  payments: Payment[];
};

export type NewEventInput = {
  name: string;
  emoji: string;
  participants: Participant[];
};

export type MyEvent = {
  code: string;
  name: string;
  emoji: string;
  meId?: string | null;
  local?: boolean;
  lastOpened: number;
};
