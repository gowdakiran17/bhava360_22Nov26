export const events = [
  ['Wedding', 'rings', 'wedding', 'marriage'],
  ['Griha', 'home2', 'home', 'griha-pravesha', '/range'],
  ['Shop', 'shop', 'opening', 'business-start'],
  ['Signing', 'pen', 'travel', 'signing'],
  ['GoldBuying', 'coin', 'purchase', 'purchase'],
  ['Vehicle', 'car', 'food', 'vehicle-purchase'],
  ['Child', 'baby', 'wedding', 'first-food', '/child'],
  ['Travel', 'globe', 'travel', 'travel'],
  ['Naming', 'pen', 'purchase', 'naming'],
] as const;

const job = ['Job', 'work', 'opening', 'joining-job'] as const;
export type Activity = (typeof events)[number][3] | typeof job[3];
export function eventFor(activity: Activity) {
  if (activity === 'joining-job') return job;
  return events.find(event => event[3] === activity) ?? events[1];
}
