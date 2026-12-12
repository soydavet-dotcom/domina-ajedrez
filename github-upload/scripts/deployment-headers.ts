import config from '../vercel.json' with { type: 'json' };

// Local rehearsal of the explicit patterns used in vercel.json; it does not
// replace testing the actual Vercel CDN response after deployment.
export function deploymentHeaders(pathname: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const rule of config.headers) {
    if (new RegExp(`^${rule.source}$`).test(pathname)) {
      for (const { key, value } of rule.headers) result[key] = value;
    }
  }
  return result;
}
