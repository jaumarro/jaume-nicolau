import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection, type CollectionEntry } from 'astro:content';
import { caseStudyMarkdown, markdownResponse } from '../../data/agent-markdown';

export const getStaticPaths = (async () => {
  const studies = await getCollection('caseStudies');
  return studies.map((study) => ({ params: { id: study.id }, props: { study } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute<{ study: CollectionEntry<'caseStudies'> }> = ({ props }) =>
  markdownResponse(caseStudyMarkdown(props.study));
