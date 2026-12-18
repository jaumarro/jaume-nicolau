import { getCollection, type CollectionEntry } from 'astro:content';

export type Post = CollectionEntry<'writing'>;

export const getPosts = async (): Promise<Post[]> => {
  const posts = await getCollection('writing');
  return posts.sort((a, b) => b.data.published.getTime() - a.data.published.getTime());
};

const monthYear = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const fullDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export const postMonth = (post: Post): string => monthYear.format(post.data.published);
export const postDate = (post: Post): string => fullDate.format(post.data.published);
