import { getLearningsServer, getResourceCollectionsServer } from '@/lib/api/resources.server';
import { LearningsLibrary } from '@/components/resources/LearningsLibrary';
import { TECHNOLOGY_PATH } from '@/lib/routes';
export const metadata = {
  title: 'Technology — GrowXQ',
  description:
    'Short videos on AI, drafting, Excel and data privacy for finance, tax & law professionals: the technology your profession never taught you.',
  alternates: { canonical: TECHNOLOGY_PATH },
};
export default async function LearningsPage() {
  const [videos, playlists] = await Promise.all([
    getLearningsServer(),
    getResourceCollectionsServer('learning_playlist'),
  ]);
  return <LearningsLibrary videos={videos} playlists={playlists} />;
}
