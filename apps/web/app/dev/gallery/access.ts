export function galleryEnabled(environment: string | undefined) {
  return process.env.NODE_ENV !== 'production' && (environment === 'development' || environment === 'test');
}
