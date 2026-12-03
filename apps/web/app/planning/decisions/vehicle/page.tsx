import { Decisions } from '../decisions';
import { decisionLocale, type DecisionQuery } from '../request';

export default async function Page({ searchParams }: { searchParams: Promise<DecisionQuery> }) {
  return <Decisions screen="vehicle" locale={await decisionLocale(searchParams)} />;
}
