import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import { markdownResponse, postMarkdown } from '../../data/agent-markdown';
import type { Post } from '../../data/writing';

export const getStaticPaths = (async () => {
  const posts = await getCollection('writing');
  return posts.map((post) => ({ params: { id: post.id }, props: { post } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute<{ post: Post }> = ({ props }) => markdownResponse(postMarkdown(props.post));
