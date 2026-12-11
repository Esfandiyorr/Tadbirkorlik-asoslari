import { StudyQuest } from '@/components/shell';
import { DbNotice } from '@/components/db-notice';
export default function Page() {
  return (
    <>
      <DbNotice />
      <StudyQuest />
    </>
  );
}
