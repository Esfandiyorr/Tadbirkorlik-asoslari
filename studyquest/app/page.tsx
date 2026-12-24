import { StudyQuest } from '@/components/shell';
import { SkinLayer } from '@/components/skin';
import { SafeBar } from '@/components/cms/safe-bar';
import { SkinPreviewBar } from '@/components/skin-preview-bar';
export default function Page() {
  return (
    <>
      {/* 🎨 tanlangan dizayn (faqat asosiy ilovada): server tasdiqlagach html[data-skin] qo'yiladi */}
      <SkinLayer />
      <StudyQuest />
      <SkinPreviewBar />
      <SafeBar />
    </>
  );
}
