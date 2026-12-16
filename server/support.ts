// Support basics: where is my order. The shopper gives the order number and the order's email,
// and both must match, so nobody can read another person's order. Nothing is stored.
import { graphql } from './shopify.ts';

const ORDER_QUERY = `query($q: String!) {
  orders(first: 1, query: $q) {
    nodes {
      name email createdAt cancelledAt displayFinancialStatus displayFulfillmentStatus
      fulfillments(first: 5) { displayStatus inTransitAt deliveredAt estimatedDeliveryAt trackingInfo(first: 3) { company number url } }
      lineItems(first: 10) { nodes { title variantTitle quantity } }
    }
  }
}`;

const day = (t: string | null) => (t ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : null);

export async function orderStatus(body: { order?: string; email?: string }) {
  const number = String(body.order || '').trim().replace(/^#/, '');
  const email = String(body.email || '').trim().toLowerCase();
  if (!/^[A-Za-z0-9-]{3,20}$/.test(number)) throw new Error('Enter your order number, for example #1001.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter the email you used for the order.');
  const data = await graphql<any>(ORDER_QUERY, { q: `name:#${number}` });
  const order = data.orders.nodes[0];
  // The same answer for "no such order" and "wrong email", so the form cannot test which orders exist.
  if (!order || String(order.email || '').toLowerCase() !== email) {
    throw new Error("I couldn't find an order with that number and email. Check both, or talk to the team.");
  }
  const fulfillments = (order.fulfillments || []).map((f: any) => ({
    status: f.displayStatus,
    shipped: day(f.inTransitAt),
    delivered: day(f.deliveredAt),
    expected: day(f.estimatedDeliveryAt),
    tracking: (f.trackingInfo || []).map((t: any) => ({ company: t.company, number: t.number, url: t.url })),
  }));
  let summary: string;
  if (order.cancelledAt) summary = `Order ${order.name} was cancelled on ${day(order.cancelledAt)}.`;
  else if (fulfillments.some((f: any) => f.delivered)) summary = `Order ${order.name} was delivered on ${fulfillments.find((f: any) => f.delivered).delivered}.`;
  else if (fulfillments.length) summary = `Order ${order.name} is on its way${fulfillments[0].expected ? `, expected ${fulfillments[0].expected}` : ''}.`;
  else summary = `Order ${order.name} is confirmed and not shipped yet. It was placed on ${day(order.createdAt)}.`;
  return {
    name: order.name,
    placed: day(order.createdAt),
    payment: order.displayFinancialStatus,
    fulfilment: order.displayFulfillmentStatus,
    summary,
    fulfillments,
    items: (order.lineItems?.nodes || []).map((li: any) => `${li.quantity} x ${li.title}${li.variantTitle ? ` (${li.variantTitle})` : ''}`),
  };
}
