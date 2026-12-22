import { StudyQuest } from '@/components/shell';
import { DbNotice } from '@/components/db-notice';
import { SkinLayer } from '@/components/skin';
import { SafeBar } from '@/components/cms/safe-bar';
import { SkinPreviewBar } from '@/components/skin-settings';
export default function Page() {
  return (
    <>
      <DbNotice />
      {/* 🎨 tanlangan dizayn (faqat asosiy ilovada): server tasdiqlagach html[data-skin] qo'yiladi */}
      <SkinLayer />
      <StudyQuest />
      <SkinPreviewBar />
      <SafeBar />
    </>
  );
}
