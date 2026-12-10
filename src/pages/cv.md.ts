import type { APIRoute } from 'astro';
import { cvMarkdown, markdownResponse } from '../data/agent-markdown';

export const GET: APIRoute = () => markdownResponse(cvMarkdown);
