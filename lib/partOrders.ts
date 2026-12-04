import { supabase } from './supabase';

/**
 * A part the job waits for: a BikeOffice customer order (customer_orders)
 * linked to a product on the job. Its status is BikeOffice's own model.
 */
export type PartOrderStatus = 'not_delivered' | 'delivered' | 'waiting_for_outbound' | 'handled';

export type PartOrder = { id: number; productId: string; status: PartOrderStatus };

/** How BikeOffice Service shows each BikeOffice state. */
export type PartState = 'waiting' | 'arrived' | 'handled';

export function partState(status: PartOrderStatus): PartState {
  if (status === 'not_delivered') return 'waiting';
  if (status === 'handled') return 'handled';
  return 'arrived';
}

export const PART_STATE_LABELS: Record<PartState, string> = {
  waiting: 'Väntar på del',
  arrived: 'Del har kommit',
  handled: 'Hanterad',
};

/** The parts of a job, by product id. */
export async function fetchPartOrders(jobId: string): Promise<Map<string, PartOrder>> {
  const { data, error } = await supabase
    .from('customer_orders')
    .select('id, service_product_id, status')
    .eq('service_job_id', jobId);
  if (error) throw new Error(`Kunde inte hämta beställda delar: ${error.message}`);
  const map = new Map<string, PartOrder>();
  for (const row of data ?? []) {
    if (!row.service_product_id) continue;
    map.set(row.service_product_id, {
      id: row.id,
      productId: row.service_product_id,
      status: row.status as PartOrderStatus,
    });
  }
  return map;
}

/** Creates the customer order for the product; the database moves the job to Väntar på del. */
export async function markPartWaiting(jobId: string, productId: string, employeeId: string | null): Promise<void> {
  const { error } = await supabase.rpc('service_mark_part', {
    job_id: jobId,
    product_id: productId,
    employee_id: employeeId,
  });
  if (error) throw new Error(`Kunde inte skapa kundbeställningen: ${error.message}`);
}

export async function setPartStatus(orderId: number, status: PartOrderStatus): Promise<void> {
  const { error } = await supabase.from('customer_orders').update({ status }).eq('id', orderId);
  if (error) throw new Error(`Kunde inte ändra delens status: ${error.message}`);
}

/** Not yet delivered: the order is deleted. Otherwise it stays in BikeOffice, unlinked. */
export async function removePartOrder(order: PartOrder): Promise<void> {
  const query =
    order.status === 'not_delivered'
      ? supabase.from('customer_orders').delete().eq('id', order.id)
      : supabase
          .from('customer_orders')
          .update({ service_job_id: null, service_product_id: null })
          .eq('id', order.id);
  const { error } = await query;
  if (error) throw new Error(`Kunde inte ta bort väntande del: ${error.message}`);
}
