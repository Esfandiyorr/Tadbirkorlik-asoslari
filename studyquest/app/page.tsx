import { StudyQuest } from '@/components/shell';
import { DbNotice } from '@/components/db-notice';
import { SkinLayer } from '@/components/skin';
import { SkinPreviewBar } from '@/components/skin-settings';
export default function Page() {
  return (
    <>
      <DbNotice />
      {/* 🎨 tanlangan dizayn (faqat asosiy ilovada): server tasdiqlagach html[data-skin] qo'yiladi */}
      <SkinLayer />
      <StudyQuest />
      <SkinPreviewBar />
    </>
  );
}
