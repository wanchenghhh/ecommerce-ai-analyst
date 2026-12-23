import { configResponse } from '../shared/proxy';

export const config = { runtime: 'edge' };

export default async function handler(): Promise<Response> {
  return configResponse(process.env as Record<string, string | undefined>);
}
