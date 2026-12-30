import test from 'node:test'
import assert from 'node:assert/strict'
import { procurementOrderPermissions, requisitionPurchaseOrderAction } from '../src/pages/Procurement/requisitionPurchaseOrderAction.js'

const all = { create: true, read: true }
const approved = { id: 'a', status: 'approved', po_applicable: true, po_number_reference: '' }

test('only an approved requisition that needs a PO and has none can create one', () => {
  assert.equal(requisitionPurchaseOrderAction(approved, all).kind, 'create')
  assert.equal(requisitionPurchaseOrderAction({ ...approved, status: 'fully_approved' }, all).kind, 'create')
  for (const change of [{ status: 'draft' }, { status: 'in_review' }, { status: 'pm_approved' }, { status: 'cancelled' }, { status: 'converted' }, { po_applicable: false }, { po_number_reference: 'RAD-PRJ-PUR-0001_2026' }]) {
    const action = requisitionPurchaseOrderAction({ ...approved, ...change }, all)
    assert.equal(action.kind, 'blocked', JSON.stringify(change))
    assert.ok(action.message)
  }
  assert.equal(requisitionPurchaseOrderAction(null, all).kind, 'blocked')
})

test('a linked PO is opened instead of duplicated', () => {
  const action = requisitionPurchaseOrderAction({ ...approved, status: 'converted', linked_po_id: 'po1', linked_po_number: 'PO-1' }, all)
  assert.deepEqual([action.kind, action.orderId], ['open', 'po1'])
})

test('people without purchase order access do not see the button', () => {
  assert.equal(requisitionPurchaseOrderAction(approved, { create: false, read: true }), null)
  assert.deepEqual(procurementOrderPermissions({ module_actions: { procurement_orders: ['read'] } }), { create: false, read: true })
  assert.deepEqual(procurementOrderPermissions({ user: { is_superuser: true } }), all)
  assert.deepEqual(procurementOrderPermissions({ roles: [{ code: 'admin' }] }), all)
  assert.deepEqual(procurementOrderPermissions(null), { create: false, read: false })
})
