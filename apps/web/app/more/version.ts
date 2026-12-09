import { catalogue, type Locale } from '@bhava360/i18n';
import webPackage from '../../package.json';

export function versionLabel(locale: Locale) {
  return catalogue(locale).moreLaneVersion.replace('{version}', webPackage.version);
}
