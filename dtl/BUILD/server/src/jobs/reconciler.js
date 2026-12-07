const { Inventory, Reservation } = require('../db/mongo');

/**
 * Detects (and optionally repairs) reserved_quantity drift where Inventory.reserved_quantity
 * does not match the sum of active ('pending' | 'confirmed') reservations for that (facility_id, medicine_id).
 */
async function runReconciliation({ autoFix = false } = {}) {
  const mismatches = [];

  try {
    const activeTotals = await Reservation.aggregate([
      { $match: { status: { $in: ['pending', 'confirmed'] } } },
      {
        $group: {
          _id: { facility_id: '$facility_id', medicine_id: '$medicine_id' },
          expectedReserved: { $sum: '$quantity' }
        }
      }
    ]);

    const expectedMap = new Map();
    for (const row of activeTotals) {
      expectedMap.set(`${row._id.facility_id}::${row._id.medicine_id}`, row.expectedReserved);
    }

    const suspectInventories = await Inventory.find({
      $or: [
        { reserved_quantity: { $gt: 0 } },
        { reserved_quantity: { $lt: 0 } },
        { quantity: { $lt: 0 } }
      ]
    }).lean();

    const checkedPairs = new Set();

    for (const inv of suspectInventories) {
      const key = `${inv.facility_id}::${inv.medicine_id}`;
      checkedPairs.add(key);
      const expected = expectedMap.get(key) || 0;
      const actual = Number(inv.reserved_quantity || 0);

      if (actual !== expected || (inv.quantity !== null && inv.quantity < 0)) {
        mismatches.push({
          inventory_id: inv.id,
          facility_id: inv.facility_id,
          medicine_id: inv.medicine_id,
          actual_reserved: actual,
          expected_reserved: expected,
          quantity: inv.quantity
        });

        if (autoFix) {
          await Inventory.updateOne(
            { id: inv.id },
            {
              $set: {
                reserved_quantity: Math.max(0, expected),
                ...(inv.quantity !== null && inv.quantity < 0 ? { quantity: 0 } : {})
              },
              $inc: { version: 1 }
            }
          );
        }
      }
    }

    // Also catch active reservations whose Inventory row has reserved_quantity === 0
    for (const [key, expected] of expectedMap.entries()) {
      if (checkedPairs.has(key)) continue;
      const [facility_id, medicine_id] = key.split('::');
      const inv = await Inventory.findOne({ facility_id, medicine_id }).lean();
      if (!inv || Number(inv.reserved_quantity || 0) !== expected) {
        mismatches.push({
          inventory_id: inv?.id || null,
          facility_id,
          medicine_id,
          actual_reserved: inv ? Number(inv.reserved_quantity || 0) : null,
          expected_reserved: expected,
          quantity: inv ? inv.quantity : null
        });
        if (autoFix && inv) {
          await Inventory.updateOne(
            { id: inv.id },
            { $set: { reserved_quantity: expected }, $inc: { version: 1 } }
          );
        }
      }
    }

    if (mismatches.length > 0) {
      console.warn(`[RECONCILER] Detected ${mismatches.length} inventory/reservation mismatch(es):`, mismatches);
    }

    return { ok: mismatches.length === 0, mismatchCount: mismatches.length, mismatches, fixed: Boolean(autoFix) };
  } catch (err) {
    console.error('[RECONCILER] Error during reconciliation:', err);
    return { ok: false, mismatchCount: 0, mismatches: [], error: err.message };
  }
}

module.exports = { runReconciliation };

