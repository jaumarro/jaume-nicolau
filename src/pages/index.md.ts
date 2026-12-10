import type { APIRoute } from 'astro';
import { markdownResponse, siteMarkdown } from '../data/agent-markdown';

export const GET: APIRoute = async ({ site }) => markdownResponse(await siteMarkdown(site));
