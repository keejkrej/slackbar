// Shopping cart math for the checkout flow.

/**
 * Sum the line items in a cart.
 * @param {Array<{price:number, quantity:number}>} items
 * @returns {number}
 */
function cartTotal(items) {
  let total = 0;
  // BUG: `i <= items.length` reads one element past the end of the array, so the
  // last iteration touches `items[items.length]` (undefined) and throws / NaNs.
  for (let i = 0; i <= items.length; i++) {
    total += items[i].price * items[i].quantity;
  }
  return total;
}

/**
 * Apply a percentage discount to a total.
 * @param {number} total
 * @param {number} percent
 * @returns {number}
 */
function applyDiscount(total, percent) {
  return total - (total * percent) / 100;
}

module.exports = { cartTotal, applyDiscount };
