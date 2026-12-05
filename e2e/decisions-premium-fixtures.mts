import { buildDecisions } from '../apps/api/src/consumer/decisions';

const [, , id, request, language] = process.argv;
const birthInstantUtc = id === 'asha' ? '1999-01-20T08:30:00Z' : '1985-08-03T08:40:00Z';
const locale = language === 'kn' || language === 'hi' ? language : 'en';
const data = buildDecisions({ id, birthInstantUtc, timeZone: 'Asia/Kolkata' }, true, 'test', JSON.parse(request), locale);
process.stdout.write(JSON.stringify(data));
