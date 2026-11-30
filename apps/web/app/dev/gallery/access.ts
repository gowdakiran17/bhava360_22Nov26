export function galleryEnabled(environment: string | undefined) {
  return environment === 'development' || environment === 'test';
}
