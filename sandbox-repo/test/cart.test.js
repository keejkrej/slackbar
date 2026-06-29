const test = require("node:test");
const assert = require("node:assert");
const { cartTotal, applyDiscount } = require("../src/cart");

test("cartTotal sums line items", () => {
  const items = [
    { price: 10, quantity: 2 },
    { price: 5, quantity: 1 },
  ];
  assert.strictEqual(cartTotal(items), 25);
});

test("cartTotal of an empty cart is 0", () => {
  assert.strictEqual(cartTotal([]), 0);
});

test("applyDiscount reduces the total", () => {
  assert.strictEqual(applyDiscount(100, 10), 90);
});
