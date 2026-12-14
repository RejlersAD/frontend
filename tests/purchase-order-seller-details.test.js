import test from 'node:test';
import assert from 'node:assert/strict';
import { applyVendorSellerDetails, vendorSellerDetails } from '../src/pages/Procurement/purchaseOrderSellerDetails.js';

const first = { trade_license_number: 'CN-1', email: 'a@vendor.test', phone: '111', address: 'First street' };
const second = { trade_license_number: 'CN-2', email: '', phone: '222', address: null };
const empty = { seller_license_no: '', seller_email: '', seller_phone: '', seller_address: '', seller_reference: '', quote_ref: '' };

test('fills empty seller fields from the vendor record only', () => {
  const form = applyVendorSellerDetails(empty, vendorSellerDetails(first));
  assert.deepEqual(form, { ...empty, seller_license_no: 'CN-1', seller_email: 'a@vendor.test', seller_phone: '111', seller_address: 'First street' });
});

test('keeps typed values and replaces details left by the previous vendor', () => {
  const details = vendorSellerDetails(first);
  const typed = { ...applyVendorSellerDetails(empty, details), seller_phone: '999 typed', quote_ref: 'Q-1' };
  const form = applyVendorSellerDetails(typed, vendorSellerDetails(second), details);
  assert.deepEqual(form, { ...empty, seller_license_no: 'CN-2', seller_phone: '999 typed', quote_ref: 'Q-1' });
});

test('clears record details when the seller is removed and is otherwise a no-op', () => {
  const details = vendorSellerDetails(first);
  const filled = applyVendorSellerDetails(empty, details);
  assert.equal(applyVendorSellerDetails(filled, details, details), filled);
  assert.deepEqual(applyVendorSellerDetails(filled, vendorSellerDetails(undefined), details), empty);
});
