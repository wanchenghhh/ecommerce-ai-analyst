import { proxyChat } from '../shared/proxy';

export const config = { runtime: 'edge' };

export default async function handler(req: Request): Promise<Response> {
  return proxyChat(req, process.env as Record<string, string | undefined>);
}
