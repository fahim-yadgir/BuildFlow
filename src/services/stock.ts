
type Row = Record<string, any>;

const same = (a: unknown, b: unknown) =>
  String(a ?? '').trim().toLowerCase() ===
  String(b ?? '').trim().toLowerCase();

const round = (n: number) => Math.round(n * 1000) / 1000;

const usage = (bill?: Row) =>
  bill && !bill.service && bill.status !== 'Cancelled'
    ? `${bill.businessId ?? ''}|${bill.location ?? ''}|${bill.product ?? ''}|${Number(bill.quantity) || 0}`
    : '';

const received = (purchase?: Row) =>
  purchase && purchase.status === 'Received'
    ? `${purchase.businessId ?? ''}|${purchase.location ?? ''}|${purchase.product ?? ''}|${Number(purchase.quantity) || 0}`
    : '';

export const availableStock = (
  stock: Row[],
  location: string,
  product: string,
  businessId?: unknown
) =>
  round(
    stock
      .filter(
        (item) =>
          same(item.location, location) &&
          same(item.product, product) &&
          (businessId === undefined ||
            same(item.businessId, businessId))
      )
      .reduce(
        (total, item) => total + (Number(item.quantity) || 0),
        0
      )
  );

// Positive amount removes stock.
// Negative amount restores stock.
function move(
  stock: Row[],
  location: string,
  product: string,
  amount: number,
  businessId?: unknown
) {
  let remaining = amount;

  return stock.map((item) => {
    const matches =
      same(item.location, location) &&
      same(item.product, product) &&
      (businessId === undefined ||
        same(item.businessId, businessId));

    if (!remaining || !matches) return item;

    const currentQuantity = Number(item.quantity) || 0;

    const change =
      remaining > 0
        ? Math.min(remaining, currentQuantity)
        : remaining;

    remaining = round(remaining - change);

    const quantity = round(currentQuantity - change);

    return {
      ...item,
      quantity,
      status: quantity > 0 ? 'In Stock' : 'Out of Stock',
    };
  });
}

// Compares bills before and after a change.
// Sales bills remove stock; editing/deleting restores it.
export function applyBills(
  stock: Row[],
  before: Row[],
  after: Row[]
) {
  let nextStock = [...stock];

  before.forEach((oldBill) => {
    const updatedBill = after.find(
      (bill) => bill.id === oldBill.id
    );

    if (
      oldBill.stockApplied &&
      usage(oldBill) !== usage(updatedBill)
    ) {
      nextStock = move(
        nextStock,
        oldBill.location,
        oldBill.product,
        -(Number(oldBill.quantity) || 0),
        oldBill.businessId
      );
    }
  });

  const bills = after.map((bill) => {
    const previousBill = before.find(
      (oldBill) => oldBill.id === bill.id
    );

    if (usage(previousBill) === usage(bill)) {
      return bill;
    }

    if (!usage(bill)) {
      return {
        ...bill,
        stockApplied: false,
      };
    }

    nextStock = move(
      nextStock,
      bill.location,
      bill.product,
      Number(bill.quantity) || 0,
      bill.businessId
    );

    return {
      ...bill,
      stockApplied: true,
    };
  });

  return {
    stock: nextStock,
    bills,
  };
}

// Received purchases add stock.
// Editing or deleting a received purchase reverses its stock.
export function applyPurchases(
  stock: Row[],
  before: Row[],
  after: Row[]
) {
  let nextStock = [...stock];

  // Reverse previous received purchases when changed or deleted.
  before.forEach((oldPurchase) => {
    const updatedPurchase = after.find(
      (purchase) => purchase.id === oldPurchase.id
    );

    if (
      oldPurchase.stockApplied &&
      received(oldPurchase) !== received(updatedPurchase)
    ) {
      nextStock = move(
        nextStock,
        oldPurchase.location,
        oldPurchase.product,
        Number(oldPurchase.quantity) || 0,
        oldPurchase.businessId
      );
    }
  });

  const purchases = after.map((purchase, index) => {
    const previousPurchase = before.find(
      (oldPurchase) => oldPurchase.id === purchase.id
    );

    if (received(previousPurchase) === received(purchase)) {
      return purchase;
    }

    if (!received(purchase)) {
      return {
        ...purchase,
        stockApplied: false,
      };
    }

    const quantity = Number(purchase.quantity) || 0;

    const existingIndex = nextStock.findIndex(
      (item) =>
        same(item.location, purchase.location) &&
        same(item.product, purchase.product) &&
        same(item.businessId, purchase.businessId)
    );

    if (existingIndex === -1) {
      nextStock = [
        ...nextStock,
        {
          id: `purchase-stock-${purchase.id ?? Date.now()}-${index}`,
          businessId: purchase.businessId,
          product: purchase.product,
          brand: purchase.brand ?? '',
          category: purchase.category ?? '',
          unit: purchase.unit ?? '',
          quantity,
          price: purchase.rate ?? purchase.price ?? 0,
          location: purchase.location,
          status: quantity > 0 ? 'In Stock' : 'Out of Stock',
        },
      ];
    } else {
      nextStock = nextStock.map((item, itemIndex) => {
        if (itemIndex !== existingIndex) return item;

        const updatedQuantity = round(
          (Number(item.quantity) || 0) + quantity
        );

        return {
          ...item,
          quantity: updatedQuantity,
          status:
            updatedQuantity > 0 ? 'In Stock' : 'Out of Stock',
        };
      });
    }

    return {
      ...purchase,
      stockApplied: true,
    };
  });

  return {
    stock: nextStock,
    purchases,
  };
}
