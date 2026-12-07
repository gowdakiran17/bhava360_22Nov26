export function resolveFlagEnvironment(environment: string) {
  return environment === 'test' ? 'development' : environment;
}
