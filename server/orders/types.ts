export const ORDER_STATUSES = ['new', 'packed', 'despatched'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export type Order = {
  id: number;
  reference: string;
  channel: 'web' | 'marketplace';
  customerName: string;
  itemCount: number;
  totalPence: number;
  status: OrderStatus;
  createdAt: string;
};

export type OrderPage = {
  orders: Order[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};
